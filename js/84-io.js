/* Ardoise — atelier : import, export, création assistée par IA, documentation du format. */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store, S = A.schema;
  const state = A.state, nav = A.nav;
  const IO = (A.io = {});

  const counts = (m, patches) => [m.course.length ? U.plural(m.course.length, 'partie') + ' de cours' : null, m.cards.length ? U.plural(m.cards.length, 'carte') : null, m.exercises.length ? U.plural(m.exercises.length, 'exercice') : null,
    patches && patches.length ? 'aide pour ' + U.plural(patches.length, 'exercice') + ' existant' + (patches.length > 1 ? 's' : '') : null].filter(Boolean).join(', ') || 'module vide';
  const helpOnly = (m) => !m.course.length && !m.cards.length && !m.exercises.length;
  const backLink = () => h('a.mod-back', { href: '#atelier' }, UI.icon('left', 18), 'Atelier');

  /* ---------- vérification et import ---------- */
  /** Lit un texte (fichier, collage, réponse d'IA), puis ouvre la fenêtre de vérification. */
  IO.importText = function (text, o = {}) {
    let parsed;
    try { parsed = S.parseLoose(text); }
    catch (e) { UI.modal({ title: 'Import impossible', body: [h('p', e.message), h('p.muted', 'Vérifiez que le texte contient bien un module au format JSON. La page « Format des modules » décrit ce qui est attendu.')], actions: [{ label: 'Compris', kind: 'primary' }] }); return false; }
    IO.review(parsed.value, Object.assign({ notes: parsed.notes }, o));
    return true;
  };
  IO.importFiles = async function (files) {
    const list = [...files].filter((f) => /\.(json|txt)$/i.test(f.name) || /json|text/.test(f.type));
    if (!list.length) { UI.toast('Choisissez un fichier .json exporté depuis Ardoise ou produit par une IA.', { kind: 'bad' }); return; }
    if (list.length === 1) { IO.importText(await UI.readText(list[0])); return; }
    const values = [];
    for (const f of list) { try { values.push(S.parseLoose(await UI.readText(f)).value); } catch (e) { UI.toast(f.name + ' : ' + e.message, { kind: 'bad' }); } }
    if (values.length) IO.review(values.flatMap((v) => (Array.isArray(v) ? v : [v])), {});
  };

  IO.review = function (value, o = {}) {
    if (state.readOnlyModules && !(U.isObj(value) && value.format === 'ardoise-backup')) { UI.toast('Sur cette page partagée, seuls le propriétaire et les éditeurs peuvent ajouter des modules.', { kind: 'bad' }); return; }
    const imp = S.readImport(value);
    const body = [];
    (o.notes || []).forEach((n) => body.push(UI.notice(n, 'warn')));
    if (imp.kind === 'backup') {
      const b = imp.backup, nProg = Object.keys(b.progress || {}).length;
      const good = imp.items.filter((x) => x.module).length;
      const cb = h('input', { type: 'checkbox', id: 'bk-prog', checked: true });
      body.push(h('p', 'Sauvegarde complète' + (b.exportedAt ? ' du ' + U.fmtDate(Date.parse(b.exportedAt) || Date.now(), { year: true }) : '') + ' : ' + U.plural(good, 'module') + (nProg ? ', progression sur ' + U.plural(nProg, 'module') : '') + '.'));
      body.push(h('label.check', { for: 'bk-prog' }, cb, h('span', 'Restaurer aussi ma progression, mon activité et mes réglages')));
      body.push(UI.notice('Les modules portant le même identifiant seront remplacés par ceux de la sauvegarde.', 'warn'));
      UI.modal({ title: 'Restaurer une sauvegarde', body, actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Restaurer', kind: 'primary', onclick: (m) => { const r = St.importBackup(b, { progress: cb.checked }); m.close(); UI.toast(U.plural(r.modules, 'module restauré', 'modules restaurés') + '.'); A.applyTheme(); nav.go('#modules'); } }] });
      return;
    }
    // un module partiel peut apporter de l'aide à des exercices existants ({ id, help }) : elle s'applique en fusionnant
    const plans = imp.items.map((it) => ({ it, mode: it.module && state.modules[it.module.id] ? (o.preferMerge || it.helpPatches ? 'merge' : 'replace') : 'new', skip: !it.module }));
    plans.forEach((p) => {
      const it = p.it;
      if (!it.module) { body.push(h('div.import-item', UI.notice('Module illisible : ' + it.errors.join(' '), 'bad'))); return; }
      const m = it.module, existing = state.modules[m.id], patches = it.helpPatches || null;
      const box = h('div.import-item', { dataset: { hue: m.color } },
        h('div.import-head', h('span.mod-dot', { 'aria-hidden': 'true' }, m.icon), h('div.row-main', h('div.row-title', m.title), h('div.row-sub', [m.subject, m.level].filter(Boolean).join(', ')), h('div.row-sub', counts(m, patches)))));
      if (patches && helpOnly(m) && !existing) {
        p.skip = true;
        box.appendChild(UI.notice('Ce contenu n\'apporte que de l\'aide à des exercices du module « ' + m.id + ' », qui n\'est pas installé ici.', 'bad'));
        body.push(box);
        return;
      }
      if (patches && existing) {
        const missing = patches.filter((x) => !existing.exercises.some((q) => q.id === x.id)).map((x) => x.id);
        if (missing.length) box.appendChild(UI.notice(U.plural(missing.length, 'exercice introuvable', 'exercices introuvables') + ' dans « ' + existing.title + ' » : ' + missing.join(', ') + '. Leur aide sera ignorée.', 'warn'));
      }
      if (it.warnings.length) {
        const list = h('ul.warn-list', { hidden: true }, it.warnings.map((w) => h('li', w)));
        const tg = h('button.link-btn.small', { type: 'button', onclick: () => { list.hidden = !list.hidden; } }, U.plural(it.warnings.length, 'remarque') + ' à la lecture');
        box.appendChild(h('div.stack', { style: { gap: '4px' } }, tg, list));
      }
      if (existing && !St.canEdit(m.id)) {
        // en ligne : le module existant appartient à un autre joueur, on ajoute une copie à son nom
        if (patches && helpOnly(m)) {
          p.skip = true;
          box.appendChild(UI.notice('Ce contenu n\'apporte que de l\'aide aux exercices de « ' + existing.title + ' », qui appartient à un autre joueur : seul son auteur peut l\'ajouter.', 'bad'));
          body.push(box);
          return;
        }
        p.mode = 'copy';
        const a = A.online.author(m.id);
        box.appendChild(h('span.form-hint', 'Un module « ' + existing.title + ' » existe déjà' + (a && a.pseudo ? ' (de ' + a.pseudo + ')' : '') + ' : celui-ci sera ajouté à votre nom, sous un autre identifiant.'));
      } else if (existing && patches && helpOnly(m)) {
        // rien d'autre que de l'aide : seule la fusion a un sens (remplacer viderait le module)
        p.mode = 'merge';
        box.appendChild(h('span.form-hint', 'L\'aide s\'ajoute aux exercices de « ' + existing.title + ' », sans rien changer d\'autre.'));
      } else if (existing) {
        const opts = [['replace', 'Remplacer'], ['merge', 'Fusionner'], ['copy', 'Garder les deux']];
        box.appendChild(h('div.form-field', h('span.form-label', 'Un module « ' + existing.title + ' » existe déjà'), UI.seg(opts, p.mode, (v) => { p.mode = v; hint.textContent = HINTS[v]; }, 'Que faire du module existant')));
        const only = patches ? ' L\'aide prévue pour les exercices existants n\'est ajoutée qu\'en fusionnant.' : '';
        const HINTS = { replace: 'Le contenu existant est remplacé ; votre progression est conservée pour les éléments de même identifiant.' + only, merge: 'Les nouveaux éléments s\'ajoutent à l\'existant, sans doublon' + (patches ? ', et l\'aide aux exercices existants.' : '.'), copy: 'Le module importé est ajouté sous un autre identifiant.' + only };
        const hint = h('span.form-hint', HINTS[p.mode]);
        box.appendChild(hint);
      }
      body.push(box);
    });
    const ok = plans.filter((p) => !p.skip);
    if (!ok.length) { UI.modal({ title: 'Rien à importer', body, actions: [{ label: 'Fermer', kind: 'primary' }] }); return; }
    UI.modal({
      title: ok.length > 1 ? 'Importer ' + ok.length + ' modules' : 'Importer ce module', wide: ok.length > 1,
      body,
      actions: [{ label: 'Annuler', kind: 'ghost' }, o.edit && ok.length === 1 ? { label: 'Ouvrir dans l\'éditeur', onclick: (m) => { m.close(); apply(ok, true); } } : null, { label: 'Importer', kind: 'primary', icon: 'check', onclick: (m) => { m.close(); apply(ok, false); } }].filter(Boolean),
    });
    function apply(list, edit) {
      let last = null, added = 0, helped = 0;
      list.forEach((p) => {
        let mod = p.it.module;
        const helpPatches = p.it.helpPatches || [];
        if (p.mode === 'merge') { const r = S.merge(state.modules[mod.id], mod, { helpPatches }); mod = S.normalizeModule(r.module).module; added += r.stats.added; helped += r.stats.helped; }
        else {
          if (p.mode === 'copy') { mod.id = St.uniqueId(mod.id); mod.title += ' (import)'; }
          else if (p.mode === 'replace') { const cur = state.modules[mod.id]; if (cur && cur.createdAt) mod.createdAt = cur.createdAt; }
          // sans fusion, l'aide séparée ne vaut que pour les exercices du module importé lui-même
          if (helpPatches.length) mod = S.normalizeModule(S.merge(mod, { course: [], cards: [], exercises: [] }, { helpPatches }).module).module;
        }
        St.saveModule(mod, { silent: true });
        last = mod;
      });
      A.emit('modules');
      const merged = () => helped ? '« ' + last.title + ' » : ' + (added ? U.plural(added, 'élément ajouté', 'éléments ajoutés') + ', ' : '') + 'aide ajoutée à ' + U.plural(helped, 'exercice') + '.'
        : U.plural(added, 'élément ajouté', 'éléments ajoutés') + ' à « ' + last.title + ' ».';
      UI.toast(list.length > 1 ? list.length + ' modules importés.' : list[0].mode === 'merge' ? merged() : 'Module « ' + last.title + ' » importé.');
      o.onDone && o.onDone();
      nav.go(list.length > 1 ? '#modules' : edit ? '#edition-' + last.id : nav.hrefModule(last.id));
    }
  };

  /* ---------- atelier ---------- */
  A.views.atelier = function () {
    const ro = state.readOnlyModules;
    const entry = (ic, title, text, btn) => h('div.row-item.atelier-row', h('span.atelier-ico', UI.icon(ic, 24)), h('div.row-main', h('div.row-title', title), h('div.row-sub', text)), btn);
    const mods = St.list();
    return h('div.page.page-narrow',
      h('header.page-head', h('div', h('h1', 'Atelier'), h('p', 'Ardoise est un moteur : tout le contenu vient des modules. Créez-les ici, importez-les, ou faites-les rédiger par une IA.'))),
      ro ? UI.notice('Sur cette page partagée, seuls le propriétaire et les éditeurs peuvent ajouter ou modifier des modules. Vous pouvez tout de même les exporter.', null, 'lock') : null,
      h('div.rows',
        ro ? null : entry('plus', 'Créer un module', 'Un éditeur complet : cours, cartes, exercices et examen, avec aperçu.', UI.btn('Créer', { kind: 'primary', href: '#edition-nouveau' })),
        ro ? null : entry('sparkle', 'Créer avec une IA', 'Décrivez le sujet : l\'appli prépare la demande, vous récupérez un module prêt à importer.', UI.btn('Commencer', { href: '#ia' })),
        entry('upload', ro ? 'Restaurer une sauvegarde' : 'Importer', ro ? 'Reprenez votre progression depuis un fichier de sauvegarde.' : 'Un fichier de module, une réponse d\'IA collée, ou une sauvegarde complète.', UI.btn('Importer', { href: '#importer' })),
        entry('file', 'Format des modules', 'La description complète du format JSON, à lire ou à donner à une IA.', UI.btn('Consulter', { href: '#format' }))),
      mods.length ? h('section.section', h('h2', 'Exporter'),
        h('div.rows', mods.map((m) => h('div.row-item', { dataset: { hue: m.color } }, h('span.mod-dot', { 'aria-hidden': 'true' }, m.icon), h('div.row-main', h('div.row-title', m.title), h('div.row-sub', counts(m))),
          UI.btn('JSON', { small: true, icon: 'download', onclick: () => A.actions.exportModule(m), aria: 'Exporter ' + m.title }), ro || !St.canEdit(m.id) ? null : UI.btn('Modifier', { small: true, kind: 'ghost', href: '#edition-' + m.id })))),
        h('div.row', UI.btn('Exporter tous les modules', { icon: 'download', onclick: () => UI.download('ardoise-modules-' + U.dayKey() + '.json', JSON.stringify(mods.map((m) => S.clean(m)), null, 1)) }),
          UI.btn('Sauvegarde complète', { kind: 'ghost', onclick: () => UI.download('ardoise-sauvegarde-' + U.dayKey() + '.json', JSON.stringify(St.exportBackup(), null, 1)) }))) : null);
  };

  /* ---------- importer ---------- */
  A.views.importer = function () {
    const ta = h('textarea.field.code', { rows: 9, placeholder: 'Collez ici un module au format JSON, ou la réponse complète d\'une IA…', spellcheck: 'false', 'aria-label': 'JSON à importer' });
    const drop = h('div.dropzone', { tabindex: '0', role: 'button', 'aria-label': 'Choisir un fichier à importer' }, UI.icon('upload', 28), h('div', h('strong', 'Déposez un fichier ici'), h('div.muted', 'ou touchez pour le choisir. Fichiers .json : module, liste de modules ou sauvegarde.')));
    const pick = async () => { const f = await UI.pickFiles({ accept: '.json,application/json,text/plain', multiple: true }); if (f.length) IO.importFiles(f); };
    drop.addEventListener('click', pick);
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length) IO.importFiles(e.dataTransfer.files); });
    return h('div.page.page-narrow',
      h('header.page-head', h('div', backLink(), h('h1', 'Importer'), h('p', 'Le contenu est vérifié avant d\'être ajouté : vous voyez ce qui sera importé et les éventuelles corrections.'))),
      drop,
      h('section.card.stack', h('h2', 'Ou coller le contenu'), ta,
        h('div.row', UI.btn('Vérifier et importer', { kind: 'primary', icon: 'check', onclick: () => { if (!ta.value.trim()) { ta.focus(); return; } IO.importText(ta.value, { onDone: () => { ta.value = ''; } }); } }))));
  };

  /* ---------- créer avec une IA ---------- */
  const TYPE_NAMES = { mcq: 'QCM', true_false: 'vrai/faux', numeric: 'calcul', text: 'réponse courte', multi: 'réponses multiples (plusieurs valeurs à saisir pour un même énoncé)', cloze: 'texte à trous', order: 'remise en ordre', match: 'association', open: 'question ouverte' };
  /* Quantités demandées : un nombre, 0 (aucun élément de ce type) ou 'auto' (au choix de l'IA, selon le sujet). */
  // pour chaque type : libellé, texte pour un nombre, pour 0, pour « au choix de l'IA »
  const QTY = {
    sections: ['Cours', (n) => n + (n > 1 ? ' parties.' : ' partie.'), 'aucune partie (laisse "course" vide).', 'nombre de parties à ton choix, selon l\'étendue du sujet (en général de 3 à 6).'],
    cards: ['Cartes à mémoriser', (n) => n + '.', 'aucune (laisse "cards" vide).', 'nombre à ton choix, une carte par notion à retenir (en général de 10 à 30).'],
    exercises: ['Exercices', (n) => n + '.', 'aucun (laisse "exercises" vide).', 'nombre à ton choix, assez pour travailler chaque notion à plusieurs niveaux de difficulté (en général de 10 à 25).'],
  };
  const wanted = (f, helping) => ['sections', 'cards', 'exercises'].map((k) => {
    const [label, num, none, auto] = QTY[k], n = f[k];
    const zero = k === 'exercises' && helping ? 'aucun nouvel exercice ("exercises" ne contient alors que l\'aide aux exercices existants).' : none;
    return '  - ' + label + ' : ' + (n === 'auto' ? auto : n ? num(n) : zero);
  });
  /** Exercices existants sans aide, auxquels l'IA peut en ajouter (mode « Compléter »). */
  IO.helpTargets = (mod) => (mod ? mod.exercises.filter((q) => !(q.help && q.help.length)) : []);
  /** Exercice résumé pour la demande : ce qu'il faut pour rédiger son aide, sans l'aide ni les réglages. */
  function briefExercise(q) {
    const cut = (v) => (typeof v === 'string' ? U.cut(v, 700) : Array.isArray(v) ? v.map(cut) : U.isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cut(x)])) : v);
    const out = U.clone(q);
    for (const k of ['help', 'hint', 'points', 'difficulty', 'topic', 'reversible']) delete out[k];
    if (out.image) { if (out.image.alt) out.image = { alt: out.image.alt }; else delete out.image; }
    if (Array.isArray(out.choices)) out.choices = out.choices.map((c) => { const x = Object.assign({}, c); if (x.image) x.image = x.image.alt ? { alt: x.image.alt } : '(image)'; return x; });
    return JSON.stringify(cut(out));
  }
  /** Thèmes d'un module, cartes et exercices confondus, dans l'ordre où ils apparaissent. */
  IO.topicsOf = (mod) => [...new Set(mod.cards.concat(mod.exercises).map((x) => String(x.topic || '').trim()).filter(Boolean))];
  IO.buildPrompt = function (f) {
    const types = (f.types && f.types.length ? f.types : A.QT_ORDER).map((t) => '`' + t + '` (' + TYPE_NAMES[t] + ')').join(', ');
    const P = [];
    const existing = f.mode === 'extend' ? state.modules[f.moduleId] : null;
    const targets = existing && f.helpExisting ? IO.helpTargets(existing).slice(0, 80) : [];
    const newExercises = !!f.exercises;
    P.push('Tu es un enseignant expérimenté. Tu rédiges un module de révision pour l\'application Ardoise, sous la forme d\'un objet JSON au format « ardoise-module » décrit à la fin de ce message.');
    P.push('');
    P.push('# Demande');
    if (existing) {
      P.push('Complète le module existant « ' + existing.title + ' »' + (existing.level ? ' (' + existing.level + ')' : '') + '.');
      P.push('Produis un objet JSON avec "id": "' + existing.id + '" et "title": "' + existing.title.replace(/"/g, '\\"') + '", qui contient UNIQUEMENT les nouveaux éléments, sans doublon avec l\'existant :');
      wanted(f, targets.length > 0).forEach((l) => P.push(l));
      if (targets.length) P.push('  - Aide aux exercices existants : voir plus bas.');
      if (f.subject) P.push('Orientation souhaitée : ' + f.subject);
      P.push('');
      P.push('Contenu déjà présent, à ne pas répéter :');
      if (existing.course.length) P.push('- Parties de cours (`id` : titre) : ' + existing.course.map((s) => '`' + s.id + '` : ' + s.title).join(' ; '));
      if (existing.cards.length) P.push('- Cartes (rectos) : ' + existing.cards.slice(0, 80).map((c) => U.cut(A.md.plain(c.front), 60)).join(' ; '));
      if (existing.exercises.length) P.push('- Exercices (énoncés) : ' + existing.exercises.slice(0, 80).map((q) => U.cut(A.md.plain(q.question || q.text || ''), 70)).join(' ; '));
      const themes = IO.topicsOf(existing);
      if (themes.length && (f.cards || f.exercises)) P.push('- Thèmes (`topic`) déjà utilisés, à reprendre à l\'identique quand ils conviennent : ' + themes.join(' ; '));
    } else {
      P.push('- Sujet : ' + (f.subject || '(à préciser)'));
      if (f.level) P.push('- Niveau : ' + f.level);
      P.push('- Contenu attendu :');
      wanted(f).forEach((l) => P.push(l));
    }
    if (['sections', 'cards', 'exercises'].some((k) => f[k] === 'auto')) P.push('- Quand le nombre est à ton choix, couvre tout le sujet, sans répétition ni remplissage : chaque élément doit apporter quelque chose.');
    if (f.exercises) P.push('- Types d\'exercices à employer, en les variant : ' + types + '.');
    if (f.notes) P.push('- Consignes particulières : ' + f.notes);
    if (f.source && f.source.trim()) { P.push('- Appuie-toi d\'abord sur ce document, sans le recopier mot pour mot :'); P.push('"""'); P.push(f.source.trim().slice(0, 30000)); P.push('"""'); }
    P.push('');
    P.push('# Qualité attendue');
    P.push('- Exactitude d\'abord : vérifie chaque réponse attendue, chaque calcul et chaque définition.');
    P.push('- Langue : français, vocabulaire adapté au niveau. Notation française (virgule décimale, intervalles avec point-virgule).');
    if (!existing || f.sections) P.push('- Cours : progressif et structuré, avec des encadrés (`definition`, `theoreme`, `methode`, `exemple`, `attention`) et des exemples traités.');
    if (f.cards) P.push('- Cartes : une seule notion par carte, recto et verso courts ; ajoute `accept` dès que le verso est une formule.');
    if (f.cards || newExercises) P.push('- Thèmes : donne à chaque carte et à chaque exercice un `topic` pris dans une courte liste commune (3 à 8 intitulés courts pour tout le module, écrits partout à l\'identique) : l\'élève choisit par thème ce qu\'il mémorise, ce sur quoi il s\'entraîne et ce qui tombe à l\'examen.');
    if (newExercises) P.push('- Exercices : difficulté croissante (`difficulty` de 1 à 3), `topic` renseigné, `explanation` rédigée pour chacun, leurres plausibles dans les QCM. Utilise des `variables` pour quelques calculs.');
    const helpRule = 'qui guident sans donner la réponse : formule utile, rappel de cours, méthode en étapes, exemple traité avec d\'autres valeurs que l\'énoncé, astuce, piège à éviter';
    if (newExercises && f.help !== false) P.push('- Aide : donne à chaque exercice qui le mérite un champ `help` de 1 à 4 éléments (`formula`, `reminder`, `method`, `example`, `tip`, `warning`) ' + helpRule + '.');
    else if (newExercises) P.push('- N\'ajoute pas d\'aide (`help`) aux nouveaux exercices.');
    if (newExercises && (existing ? existing.course.length || f.sections : f.sections)) P.push('- Relie chaque exercice à la partie du cours qu\'il fait travailler avec `section` (l\'`id` de la partie) : l\'élève peut alors la relire depuis l\'aide.');
    P.push('- Schémas : uniquement en SVG, rangés dans `assets` et appelés par `asset:nom`. Aucune image externe.');
    P.push('- Donne à chaque élément un `id` court et unique' + (existing ? ', différent de ceux déjà utilisés (préfixe-les par « n »)' : '') + '.');
    if (targets.length) {
      P.push('');
      P.push('# Aide pour les exercices existants');
      P.push('Ajoute de l\'aide aux exercices existants ci-dessous, quand elle est utile : 1 à 4 éléments (`formula`, `reminder`, `method`, `example`, `tip`, `warning`) ' + helpRule + '.');
      P.push('Pour chacun, place dans "exercises" un objet qui ne contient que son "id" et "help", par exemple { "id": "' + targets[0].id + '", "help": [ { "type": "formula", "title": "…", "content": "…" } ] }. Ne recopie rien d\'autre de l\'exercice : l\'application ajoute l\'aide à l\'exercice de même "id".');
      P.push('Exercices concernés' + (IO.helpTargets(existing).length > targets.length ? ' (les ' + targets.length + ' premiers)' : '') + ' :');
      targets.forEach((q) => P.push(briefExercise(q)));
    }
    P.push('');
    P.push('# Forme de la réponse');
    P.push('Réponds uniquement par l\'objet JSON, dans un bloc ```json, sans texte avant ni après. JSON strict : guillemets doubles, aucune virgule finale, antislashs LaTeX doublés ("$\\\\frac{1}{2}$").');
    P.push('');
    P.push('# Référence du format');
    P.push(S.SPEC || '');
    return P.join('\n');
  };

  A.views.ia = function () {
    if (state.readOnlyModules) return h('div.page.page-narrow', h('header.page-head', h('div', backLink(), h('h1', 'Créer avec une IA'))), UI.notice('Sur cette page partagée, seuls le propriétaire et les éditeurs peuvent ajouter des modules.', null, 'lock'));
    const f = (nav.mem.ia = nav.mem.ia || { mode: 'new', moduleId: '', subject: '', level: '', sections: 4, cards: 12, exercises: 12, types: A.QT_ORDER.slice(), help: true, helpExisting: false, notes: '', source: '' });
    if (f.help === undefined) f.help = true;
    const mods = St.list();
    if (f.mode === 'extend' && !state.modules[f.moduleId]) { f.mode = 'new'; f.moduleId = ''; }
    const bind = (k, o = {}) => {
      const el = h(o.area ? 'textarea.field' : 'input.field', { type: o.area ? null : o.num ? 'number' : 'text', rows: o.rows, min: o.num ? 0 : null, max: o.num ? o.max || 60 : null, value: f[k], placeholder: o.placeholder || '', inputmode: o.num ? 'numeric' : null });
      el.addEventListener('input', () => { f[k] = o.num ? U.clamp(Math.round(+el.value || 0), 0, o.max || 60) : el.value; });
      return el;
    };
    /** Quantité demandée : un nombre, ou « Au choix de l'IA » (le dernier nombre saisi est retrouvé si l'on décoche). */
    const COUNT_DEFAULT = { sections: 4, cards: 12, exercises: 12 };
    const countField = (k, label, max) => {
      const id = 'ia-' + k;
      const auto = () => f[k] === 'auto';
      const input = h('input.field', { id, type: 'number', min: 0, max, inputmode: 'numeric' });
      const box = h('input', { type: 'checkbox', checked: auto() });
      const sync = () => { input.disabled = auto(); input.value = auto() ? '' : f[k]; input.placeholder = auto() ? 'Au choix de l\'IA' : ''; };
      input.addEventListener('input', () => { f[k] = U.clamp(Math.round(+input.value || 0), 0, max); });
      box.addEventListener('change', () => {
        f.kept = f.kept || {};
        if (box.checked) { f.kept[k] = f[k]; f[k] = 'auto'; }
        else f[k] = typeof f.kept[k] === 'number' ? f.kept[k] : COUNT_DEFAULT[k];
        sync();
        if (!box.checked) input.focus();
      });
      sync();
      return h('div.form-field', h('label', { for: id }, label), input, h('label.check.check-auto', box, h('span', 'Au choix de l\'IA')));
    };
    const form = h('div.stack');
    const resp = h('textarea.field.code', { rows: 8, placeholder: 'Collez ici la réponse complète de l\'IA…', spellcheck: 'false', 'aria-label': 'Réponse de l\'IA' });
    const direct = h('div.stack');
    const reviewOpts = () => ({ edit: true, preferMerge: f.mode === 'extend', onDone: () => { resp.value = ''; } });

    function paintForm() {
      U.clear(form);
      const modSel = h('select.field', mods.map((m) => h('option', { value: m.id, selected: f.moduleId === m.id }, m.title)));
      modSel.addEventListener('change', () => { f.moduleId = modSel.value; paintForm(); });
      const toggle = (k, label, o = {}) => {
        const id = 'ia-' + k;
        const cb = h('input', { type: 'checkbox', id, checked: !!f[k] && !o.disabled, disabled: o.disabled });
        cb.addEventListener('change', () => { f[k] = cb.checked; });
        return h('label.check', { for: id }, cb, h('span', label));
      };
      const targets = f.mode === 'extend' ? IO.helpTargets(state.modules[f.moduleId]) : [];
      const helpBox = h('div.form-field', h('span.form-label', 'Aide pendant les exercices'),
        toggle('help', 'Prévoir de l\'aide dans les nouveaux exercices'),
        f.mode === 'extend' ? toggle('helpExisting', targets.length ? 'Ajouter de l\'aide aux exercices existants (' + U.plural(targets.length, 'exercice') + ' sans aide)' : 'Tous les exercices du module ont déjà de l\'aide', { disabled: !targets.length }) : null,
        h('span.form-hint', 'Formules, méthodes, exemples… que l\'élève ouvre avec le bouton « Aide » pendant l\'entraînement.'));
      const types = h('div.row', { role: 'group', 'aria-label': 'Types d\'exercices' }, A.QT_ORDER.map((t) => h('button.chip', { type: 'button', 'aria-pressed': f.types.includes(t) ? 'true' : 'false', onclick: (e) => { f.types = f.types.includes(t) ? f.types.filter((x) => x !== t) : f.types.concat(t); e.currentTarget.setAttribute('aria-pressed', f.types.includes(t) ? 'true' : 'false'); } }, A.QT[t].label)));
      U.append(form,
        mods.length ? h('div.form-field', h('span.form-label', 'Vous voulez'), UI.seg([['new', 'Un nouveau module'], ['extend', 'Compléter un module']], f.mode, (v) => { f.mode = v; if (v === 'extend' && !f.moduleId) f.moduleId = mods[0].id; paintForm(); }, 'Type de création')) : null,
        f.mode === 'extend' ? UI.field('Module à compléter', modSel) : null,
        f.mode === 'extend' ? UI.field('Ce qu\'il faut ajouter', bind('subject', { placeholder: 'Des exercices plus difficiles sur les tangentes' }), { hint: 'Facultatif.' })
          : h('div.form-row', UI.field('Sujet', bind('subject', { placeholder: 'Les suites arithmétiques et géométriques' })), UI.field('Niveau', bind('level', { placeholder: 'Première, spécialité maths' }))),
        h('div.stack-sm', h('div.form-row', countField('sections', 'Parties de cours', 12), countField('cards', 'Cartes', 60), countField('exercises', 'Exercices', 60)),
          h('p.form-hint', '« Au choix de l\'IA » : le nombre est adapté au sujet. Mettez 0 pour ne pas en demander.')),
        h('div.form-field', h('span.form-label', 'Types d\'exercices'), types),
        helpBox,
        UI.field('Consignes particulières', bind('notes', { area: true, rows: 2, placeholder: 'Insister sur les erreurs classiques, proposer des situations concrètes…' }), { hint: 'Facultatif.' }),
        UI.field('Document de départ', bind('source', { area: true, rows: 3, placeholder: 'Collez un cours, des notes ou un chapitre de manuel dont l\'IA doit partir.' }), { hint: 'Facultatif. Le texte est joint à la demande.' }));
    }
    function check() {
      if (f.mode === 'new' && !f.subject.trim()) { UI.toast('Indiquez d\'abord le sujet du module.'); const el = form.querySelector('input'); el && el.focus(); return false; }
      const helping = f.mode === 'extend' && f.helpExisting && IO.helpTargets(state.modules[f.moduleId]).length > 0;
      if (!f.sections && !f.cards && !f.exercises && !helping) { UI.toast(f.mode === 'extend' ? 'Demandez au moins une partie de cours, une carte, un exercice ou de l\'aide pour les exercices existants.' : 'Demandez au moins une partie de cours, une carte ou un exercice.'); return false; }
      return true;
    }
    function paintDirect() {
      U.clear(direct);
      if (!A.ai.available()) return;
      const out = h('div.ai-out', { hidden: true });
      let ctl = null;
      const stop = UI.btn('Arrêter', { kind: 'ghost', icon: 'stop', onclick: () => ctl && ctl.abort() });
      stop.hidden = true;
      const go = UI.btn('Générer avec Claude', { kind: 'primary', large: true, icon: 'sparkle', onclick: async () => {
        if (!check()) return;
        ctl = new AbortController();
        go.disabled = true; stop.hidden = false; out.hidden = false;
        out.textContent = 'Claude prépare le module. Comptez une à deux minutes…';
        try {
          const r = await A.caps.sample(IO.buildPrompt(f), { signal: ctl.signal, modelTier: 'default', cache: false, onText: ({ text }) => { out.textContent = 'Claude rédige le module… ' + text.length.toLocaleString('fr-FR') + ' caractères reçus.'; } });
          out.textContent = r.truncated ? 'La réponse a été coupée par la limite de longueur : seuls les éléments complets sont repris. Demandez moins d\'éléments à la fois pour un module entier.' : 'Module reçu : vérifiez-le avant de l\'importer.';
          if (!IO.importText(r.text, reviewOpts())) resp.value = r.text;
        } catch (e) {
          const msg = A.ai.message(e);
          if (e && e.text && e.code !== 'cancelled') resp.value = e.text;
          if (msg) out.textContent = msg + (e && e.text ? ' Le texte reçu a été placé dans la zone ci-dessous.' : ''); else out.hidden = true;
        } finally { go.disabled = false; stop.hidden = true; }
      } });
      U.append(direct, h('div.row', go, stop), out, h('p.form-hint', 'La génération utilise votre compte Claude. Vous pouvez aussi copier la demande pour une autre IA, ci-dessous.'));
    }
    paintForm();
    paintDirect();
    const offCaps = A.on('caps', (name) => { if (name === 'sample') paintDirect(); });
    nav.onLeave(offCaps);
    return h('div.page.page-narrow',
      h('header.page-head', h('div', backLink(), h('h1', 'Créer avec une IA'), h('p', 'Le format des modules est conçu pour être rédigé par une IA. La demande ci-dessous contient toute la description du format : il suffit de préciser le sujet.'))),
      h('section.card.stack', h('h2', '1. Décrivez le module'), form),
      h('section.card.stack', h('h2', '2. Obtenez le module'), direct,
        h('div.row', UI.copyBtn('Copier la demande', () => (check() ? IO.buildPrompt(f) : ''), { kind: A.ai.available() ? null : 'primary' }),
          UI.btn('Lire la demande', { kind: 'ghost', icon: 'eye', onclick: () => { if (!check()) return; const p = IO.buildPrompt(f); UI.modal({ title: 'Demande à envoyer à l\'IA', wide: true, body: h('textarea.field.code', { rows: 18, readonly: true, value: p }), actions: [{ label: 'Fermer', kind: 'ghost' }, UI.copyBtn('Copier', () => p, { kind: 'primary' })] }); } })),
        h('p.form-hint', 'Collez la demande dans la conversation de votre choix (Claude ou une autre IA), puis copiez sa réponse.')),
      h('section.card.stack', h('h2', '3. Collez la réponse'), resp,
        h('div.row', UI.btn('Vérifier et importer', { kind: 'primary', icon: 'check', onclick: () => { if (!resp.value.trim()) { resp.focus(); return; } IO.importText(resp.value, reviewOpts()); } })),
        h('p.form-hint', 'Les erreurs courantes des IA (antislashs non doublés, virgules en trop, réponse coupée) sont corrigées automatiquement, et tout est vérifié avant l\'import.')));
  };

  /* ---------- documentation du format ---------- */
  A.views.format = function () {
    const spec = S.SPEC || '';
    const demo = (A.DEMO || [])[0];
    return h('div.page.page-narrow',
      h('header.page-head', h('div', backLink(), h('h1', 'Format des modules'), h('p', 'Tout ce qu\'un module peut contenir. Ce document suffit à une personne ou à une IA pour en écrire un.')),
        h('div.page-actions', UI.copyBtn('Copier', () => spec), UI.btn('Télécharger', { icon: 'download', onclick: () => UI.download('ardoise-format.md', spec) }), demo ? UI.btn('Module d\'exemple', { icon: 'download', onclick: () => UI.download(demo.id + '.json', JSON.stringify(demo, null, 2)) }) : null)),
      h('article.sheet.sheet-doc', h('div.sheet-body.md.prose', { html: A.md.render(spec.replace(/^# .*\n/, '')) })));
  };

  /* ---------- glisser-déposer un fichier n'importe où ---------- */
  IO.bindDrop = function () {
    window.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
    window.addEventListener('drop', (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      if (A.session.active || (nav.route && nav.route.view === 'edition')) { UI.toast('Terminez d\'abord ce que vous faites, puis importez depuis l\'atelier.'); return; }
      IO.importFiles(e.dataTransfer.files);
    });
  };
})((globalThis.A = globalThis.A || {}));
