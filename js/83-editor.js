/* Ardoise — éditeur de modules : infos, cours, cartes, exercices, examen, JSON brut.
   L'éditeur travaille sur un brouillon ; rien n'est enregistré avant « Enregistrer ». */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store, S = A.schema, Q = A.q;
  const state = A.state, nav = A.nav;
  const drafts = {}; // brouillons non enregistrés, conservés tant que la page reste ouverte

  const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);

  A.views.edition = function (route) {
    if (state.readOnlyModules) return h('div.page.page-narrow', UI.empty({ title: 'Modules en lecture seule', text: 'Sur cette page partagée, seuls le propriétaire et les éditeurs peuvent modifier les modules.', actions: [UI.btn('Retour aux modules', { href: '#modules' })] }));
    const isNew = route.id === 'nouveau';
    const original = isNew ? null : state.modules[route.id];
    if (!isNew && !original) return h('div.page.page-narrow', UI.empty({ title: 'Module introuvable', actions: [UI.btn('Retour aux modules', { href: '#modules' })] }));
    if (!isNew && !St.canEdit(route.id)) {
      const a = A.online.author(route.id);
      return h('div.page.page-narrow', UI.empty({ title: 'Ce module appartient à ' + (a && a.pseudo ? a.pseudo : 'un autre joueur'), text: 'Seul son auteur ou un administrateur peut le modifier. Vous pouvez en faire une copie à votre nom et la modifier librement.',
        actions: [UI.btn('Dupliquer pour le modifier', { kind: 'primary', icon: 'copy', onclick: () => A.actions.duplicate(original) }), UI.btn('Retour au module', { href: nav.hrefModule(route.id) })] }));
    }
    const key = route.id;
    const saved = drafts[key];
    const ed = saved || (drafts[key] = { draft: isNew ? S.blank() : U.clone(original), dirty: false, tab: 'infos', restored: false });
    if (saved && saved.dirty) ed.restored = true;
    const draft = ed.draft;
    draft.course = draft.course || []; draft.cards = draft.cards || []; draft.exercises = draft.exercises || [];
    const openItems = new WeakSet();
    const mdo = () => ({ assets: draft.assets || null, decimalComma: draft.lang !== 'en' });

    const saveBtn = UI.btn('Enregistrer', { kind: 'primary', icon: 'check', onclick: () => save() });
    const panel = h('div.ed-panel');
    const tabsEl = h('nav.tabs', { 'aria-label': 'Parties du module' });
    const titleEl = h('h1');
    const page = h('div.page.editor', { dataset: { hue: draft.color } });

    function touch() { ed.dirty = true; saveBtn.classList.add('is-dirty'); }
    function setTitle() { titleEl.textContent = isNew ? (draft.title && draft.title !== 'Nouveau module' ? draft.title : 'Nouveau module') : draft.title || 'Module sans titre'; }

    /* ---------- petits champs liés au brouillon ---------- */
    function text(obj, k, o = {}) {
      const el = h(o.area ? 'textarea.field' : 'input.field', { type: o.area ? null : 'text', rows: o.rows || null, placeholder: o.placeholder || '', maxlength: o.max || null, value: obj[k] == null ? '' : String(obj[k]), list: o.list || null, class: o.code ? 'code' : null, spellcheck: o.code ? 'false' : null });
      el.addEventListener('input', () => { const v = el.value; if (v === '' && o.optional) delete obj[k]; else obj[k] = v; touch(); o.oninput && o.oninput(v); });
      return el;
    }
    function num(obj, k, o = {}) {
      const el = h('input.field', { type: 'number', min: o.min, max: o.max, step: o.step || 'any', value: obj[k] == null ? '' : obj[k], placeholder: o.placeholder || '', inputmode: 'decimal' });
      el.addEventListener('input', () => { const v = el.value.trim(); if (v === '' || isNaN(+v)) delete obj[k]; else obj[k] = +v; touch(); });
      return el;
    }
    function linesArea(obj, k, o = {}) {
      const el = h('textarea.field', { rows: o.rows || 3, placeholder: o.placeholder || '', value: (obj[k] || []).join('\n') });
      el.addEventListener('input', () => { const v = lines(el.value); if (v.length || !o.optional) obj[k] = v; else delete obj[k]; touch(); });
      return el;
    }
    function check(obj, k, label, o = {}) {
      const id = 'ck-' + U.uid();
      const cb = h('input', { type: 'checkbox', id, checked: o.invert ? obj[k] === false : !!obj[k] });
      cb.addEventListener('change', () => { if (o.invert) { if (cb.checked) obj[k] = false; else delete obj[k]; } else if (cb.checked) obj[k] = true; else delete obj[k]; touch(); o.onchange && o.onchange(); });
      return h('label.check', { for: id }, cb, h('span', label));
    }
    /** Zone Markdown avec aperçu. o.toolbar : barre d'insertion (cours). */
    function mdArea(obj, k, o = {}) {
      const ta = text(obj, k, { area: true, rows: o.rows || 3, placeholder: o.placeholder, optional: o.optional, oninput: () => { if (!preview.hidden) render(); } });
      const preview = h('div.md-preview.md' + (o.prose ? '.prose' : ''), { hidden: !o.split });
      const render = U.debounce(() => { preview.innerHTML = A.md.render(ta.value, mdo()) || '<p class="muted">Rien à afficher pour l\'instant.</p>'; }, 180);
      const toggle = o.split ? null : h('button.link-btn.small', { type: 'button', onclick: () => { preview.hidden = !preview.hidden; toggle.textContent = preview.hidden ? 'Aperçu' : 'Masquer l\'aperçu'; if (!preview.hidden) render(); } }, 'Aperçu');
      if (o.split) render();
      const bar = o.toolbar ? toolbar(ta, () => { ta.dispatchEvent(new Event('input')); }) : null;
      const wrap = h('div.md-field' + (o.split ? '.md-split' : ''), h('div.md-edit', bar, ta), preview);
      return { el: wrap, ta, toggle };
    }
    function mdField(label, obj, k, o = {}) {
      const m = mdArea(obj, k, o);
      m.ta.id = 'f-' + U.uid();
      return h('div.form-field', h('div.row', h('label', { for: m.ta.id }, label), h('span.spacer'), m.toggle), m.el, o.hint ? h('span.form-hint', o.hint) : null);
    }
    function wrapSel(ta, before, after, placeholder) {
      const a = ta.selectionStart, b = ta.selectionEnd, v = ta.value, sel = v.slice(a, b) || placeholder || '';
      ta.value = v.slice(0, a) + before + sel + after + v.slice(b);
      ta.focus();
      ta.setSelectionRange(a + before.length, a + before.length + sel.length);
    }
    function insertBlock(ta, block) {
      const a = ta.selectionStart, v = ta.value;
      const pre = v.slice(0, a), needNl = pre && !pre.endsWith('\n\n') ? (pre.endsWith('\n') ? '\n' : '\n\n') : '';
      ta.value = pre + needNl + block + '\n\n' + v.slice(ta.selectionEnd).replace(/^\n+/, '');
      ta.focus();
      const pos = pre.length + needNl.length + block.length;
      ta.setSelectionRange(pos, pos);
    }
    function toolbar(ta, changed) {
      const act = (label, title, fn) => h('button.tool', { type: 'button', title, 'aria-label': title, onclick: () => { fn(); changed(); } }, label);
      const callouts = [['definition', 'Définition'], ['theoreme', 'Théorème'], ['propriete', 'Propriété'], ['a-retenir', 'À retenir'], ['methode', 'Méthode'], ['exemple', 'Exemple'], ['remarque', 'Remarque'], ['attention', 'Attention'], ['astuce', 'Astuce']];
      return h('div.toolbar', { role: 'toolbar', 'aria-label': 'Mise en forme' },
        act('Titre', 'Sous-titre', () => insertBlock(ta, '## Titre')),
        act(h('b', 'G'), 'Gras', () => wrapSel(ta, '**', '**', 'texte')),
        act(h('i', 'I'), 'Italique', () => wrapSel(ta, '*', '*', 'texte')),
        act('Liste', 'Liste à puces', () => insertBlock(ta, '- élément\n- élément')),
        act('x²', 'Formule dans le texte', () => wrapSel(ta, '$', '$', 'x^2')),
        act('∑', 'Formule centrée', () => insertBlock(ta, '$$\nf(x) = \\frac{a}{b}\n$$')),
        h('button.tool', { type: 'button', title: 'Encadré', onclick: (e) => UI.menu(e.currentTarget, callouts.map(([t, l]) => ({ label: l, onclick: () => { insertBlock(ta, '> [!' + t + ']\n> Texte de l\'encadré.'); changed(); } }))) }, 'Encadré'),
        act('Tableau', 'Tableau', () => insertBlock(ta, '| Grandeur | Unité |\n|---|---|\n| … | … |')),
        act('Graphique', 'Courbe de fonction', () => insertBlock(ta, '```graph\nf(x) = x^2 - 2*x\nx : -2 .. 4\n```')),
        act('Image', 'Image', async () => { const name = await addAsset(); if (name) { insertBlock(ta, '![Description de l\'image](asset:' + name + ')'); changed(); } }));
    }

    /* ---------- images du module ---------- */
    function assetName(base) {
      draft.assets = draft.assets || {};
      let n = U.safeId(String(base || 'image').replace(/\.[a-z0-9]+$/i, '')).toLowerCase() || 'image', k = 1, out = n;
      while (draft.assets[out]) out = n + '-' + ++k;
      return out;
    }
    async function addAsset() {
      const files = await UI.pickFiles({ accept: 'image/*,.svg' });
      if (!files.length) return null;
      try {
        const data = await UI.readImage(files[0]);
        const name = assetName(files[0].name);
        draft.assets[name] = data;
        touch();
        if (data.length > 350000) UI.toast('Image lourde (' + Math.round(data.length / 1024) + ' Ko) : préférez un schéma SVG ou une image plus petite.');
        return name;
      } catch (e) { UI.toast('Cette image n\'a pas pu être lue.', { kind: 'bad' }); return null; }
    }
    function imageField(obj, k, label) {
      const box = h('div.img-field');
      function paint() {
        const img = obj[k];
        U.clear(box);
        if (img && img.src) {
          const alt = h('input.field', { type: 'text', placeholder: 'Description de l\'image (pour l\'accessibilité)', value: img.alt || '' });
          alt.addEventListener('input', () => { if (alt.value) img.alt = alt.value; else delete img.alt; touch(); });
          box.appendChild(h('div.img-set', h('div.img-thumb', { html: A.md.figure(img, draft.assets) }), h('div.stack', alt, h('div.row', UI.btn('Remplacer', { small: true, onclick: pick }), UI.btn('Retirer', { small: true, kind: 'ghost', onclick: () => { delete obj[k]; touch(); paint(); } })))));
        } else box.appendChild(h('div.row', UI.btn('Ajouter une image', { small: true, icon: 'image', onclick: pick }), UI.btn('Coller du SVG ou une adresse', { small: true, kind: 'ghost', onclick: paste })));
      }
      async function pick() { const name = await addAsset(); if (name) { obj[k] = { src: 'asset:' + name }; paint(); } }
      function paste() {
        const ta = h('textarea.field.code', { rows: 7, placeholder: '<svg viewBox="0 0 200 120" …>…</svg>\nou https://…/image.png' });
        UI.modal({ title: 'Image par code SVG ou adresse', body: [h('p.muted', 'Un schéma SVG est idéal : léger, net, et une IA sait l\'écrire. Une adresse web ne s\'affichera que si l\'appareil est en ligne.'), ta],
          actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Utiliser', kind: 'primary', onclick: (m) => {
            const v = ta.value.trim();
            if (!A.md.imgSrc(v, draft.assets)) { UI.toast('Format non reconnu : collez du code SVG, une image data: ou une adresse https://', { kind: 'bad' }); return; }
            if (/^https?:/i.test(v) || /^asset:/i.test(v)) obj[k] = { src: v };
            else { const name = assetName('schema'); draft.assets[name] = v; obj[k] = { src: 'asset:' + name }; }
            touch(); m.close(); paint();
          } }] });
      }
      paint();
      return h('div.form-field', h('span.form-label', label || 'Image'), box);
    }

    /* ---------- liste d'éléments repliables ---------- */
    function listEditor(o) {
      const wrap = h('div.ed-list');
      function paint() {
        U.clear(wrap);
        if (!o.list.length && o.empty) wrap.appendChild(h('p.muted', o.empty));
        o.list.forEach((item, i) => {
          const isOpen = openItems.has(item);
          const body = h('div.ed-item-body', { hidden: !isOpen });
          if (isOpen) body.appendChild(o.body(item, i, refreshHead));
          const headText = h('span.ed-item-title');
          function refreshHead() { U.clear(headText); U.append(headText, o.title(item, i)); }
          refreshHead();
          const toggle = h('button.ed-item-toggle', { type: 'button', 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { if (openItems.has(item)) openItems.delete(item); else openItems.add(item); paint(); } }, UI.icon(isOpen ? 'down' : 'right', 18), h('span.ed-item-num.num', String(i + 1)), headText);
          const move = (d) => { const j = i + d; if (j < 0 || j >= o.list.length) return; [o.list[i], o.list[j]] = [o.list[j], o.list[i]]; touch(); paint(); o.onChange && o.onChange(); };
          wrap.appendChild(h('div.ed-item' + (isOpen ? '.open' : ''),
            h('div.ed-item-head', toggle,
              UI.iconBtn('up', 'Monter', () => move(-1), { disabled: i === 0 }), UI.iconBtn('down', 'Descendre', () => move(1), { disabled: i === o.list.length - 1 }),
              UI.iconBtn('copy', 'Dupliquer', () => { const c = U.clone(item); c.id = ''; o.list.splice(i + 1, 0, c); openItems.add(c); touch(); paint(); o.onChange && o.onChange(); }),
              UI.iconBtn('trash', 'Supprimer', () => { const removed = o.list.splice(i, 1)[0]; touch(); paint(); o.onChange && o.onChange(); UI.toast('Élément supprimé.', { action: { label: 'Annuler', fn: () => { o.list.splice(Math.min(i, o.list.length), 0, removed); paint(); o.onChange && o.onChange(); } } }); })),
            body));
        });
      }
      paint();
      return { el: wrap, paint, add(item) { o.list.push(item); openItems.add(item); touch(); paint(); o.onChange && o.onChange(); const last = wrap.lastElementChild; if (last) { last.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); const f = last.querySelector('input, textarea'); f && f.focus({ preventScroll: true }); } } };
    }
    /** Petite liste de lignes simples (choix, éléments, paires). */
    function rowsEditor(list, make, renderRow, addLabel, min = 0, onChange = null) {
      const wrap = h('div.ed-rows');
      function paint() {
        U.clear(wrap);
        list.forEach((item, i) => wrap.appendChild(h('div.ed-row', renderRow(item, i), UI.iconBtn('x', 'Retirer', () => { list.splice(i, 1); onChange && onChange(); touch(); paint(); }, { disabled: list.length <= min }))));
        wrap.appendChild(h('div', UI.btn(addLabel, { small: true, icon: 'plus', onclick: () => { list.push(make()); onChange && onChange(); touch(); paint(); const r = wrap.children[list.length - 1]; const f = r && r.querySelector('input, textarea'); f && f.focus(); } })));
      }
      paint();
      return wrap;
    }

    /* ---------- onglet Infos ---------- */
    function tabInfos() {
      const swatches = h('div.swatches', { role: 'radiogroup', 'aria-label': 'Couleur du module' }, A.HUES.map((hue) => {
        const b = h('button.swatch', { type: 'button', role: 'radio', 'aria-checked': draft.color === hue ? 'true' : 'false', 'aria-label': hue, title: hue, dataset: { hue } });
        b.addEventListener('click', () => { draft.color = hue; page.dataset.hue = hue; touch(); [...swatches.children].forEach((x) => x.setAttribute('aria-checked', x === b ? 'true' : 'false')); });
        return b;
      }));
      const assets = h('div.stack');
      function paintAssets() {
        U.clear(assets);
        const names = Object.keys(draft.assets || {});
        if (!names.length) assets.appendChild(h('p.muted.small', 'Aucune image. Ajoutez-en depuis un cours, une carte ou un exercice : elles sont enregistrées dans le module.'));
        names.forEach((name) => assets.appendChild(h('div.asset-row', h('div.img-thumb.img-thumb-sm', { html: A.md.figure({ src: 'asset:' + name }, draft.assets) }),
          h('div.row-main', h('div.row-title.code', 'asset:' + name), h('div.row-sub.num', Math.max(1, Math.round(String(draft.assets[name]).length / 1024)) + ' Ko')),
          UI.copyBtn('Copier la référence', () => '![](asset:' + name + ')', { small: true, kind: 'ghost' }),
          UI.iconBtn('trash', 'Supprimer l\'image ' + name, () => { delete draft.assets[name]; if (!Object.keys(draft.assets).length) delete draft.assets; touch(); paintAssets(); }))));
        assets.appendChild(h('div', UI.btn('Ajouter une image', { small: true, icon: 'image', onclick: async () => { if (await addAsset()) paintAssets(); } })));
      }
      paintAssets();
      return h('div.stack-lg',
        h('section.card.stack',
          UI.field('Titre', text(draft, 'title', { max: 90, oninput: setTitle })),
          h('div.form-row', UI.field('Matière', text(draft, 'subject', { placeholder: 'Mathématiques', max: 40 })), UI.field('Niveau', text(draft, 'level', { placeholder: 'Première', max: 40 }))),
          UI.field('Description', text(draft, 'description', { area: true, rows: 2, placeholder: 'Ce que couvre le module, en une ou deux phrases.' })),
          h('div.form-row',
            UI.field('Symbole', text(draft, 'icon', { placeholder: '∂', max: 4 }), { hint: 'Un ou deux caractères : lettre, symbole ou émoji.' }),
            h('div.form-field', h('span.form-label', 'Couleur'), swatches),
            UI.field('Auteur', text(draft, 'author', { optional: true, max: 60 })))),
        h('section.card.stack', h('h2', 'Images du module'), assets));
    }

    /* ---------- onglet Cours ---------- */
    function tabCours() {
      const list = listEditor({
        list: draft.course,
        empty: 'Pas encore de cours. Chaque partie se rédige en Markdown, avec formules, encadrés, images et graphiques.',
        title: (s) => s.title || 'Partie sans titre',
        onChange: paintTabs,
        body: (s, i, refresh) => h('div.stack',
          UI.field('Titre de la partie', text(s, 'title', { oninput: refresh })),
          mdArea(s, 'content', { rows: 16, split: true, toolbar: true, prose: true, placeholder: 'Rédigez le cours ici…' }).el),
      });
      return h('div.stack-lg', list.el, h('div', UI.btn('Ajouter une partie', { icon: 'plus', kind: 'soft', onclick: () => list.add({ id: '', title: 'Nouvelle partie', content: '' }) })),
        h('p.form-hint', 'Formules entre dollars : $x^2$ dans le texte, $$…$$ sur une ligne à part. Encadrés : une ligne « > [!definition] Titre » suivie de lignes commençant par « > ».'));
    }

    /** Thèmes déjà utilisés dans le module (cartes et exercices), proposés à la saisie : un thème écrit de deux façons
        donnerait deux cases à cocher dans les filtres. */
    const allTopics = () => [...new Set(draft.cards.concat(draft.exercises).map((x) => String(x.topic || '').trim()).filter(Boolean))];
    const topicList = (id) => h('datalist', { id }, allTopics().map((t) => h('option', { value: t })));

    /* ---------- onglet Cartes ---------- */
    function tabCartes() {
      const list = listEditor({
        list: draft.cards,
        empty: 'Pas encore de cartes. Une carte associe une question courte (recto) à sa réponse (verso).',
        title: (c) => [h('span.md', { html: A.md.inline(U.cut(c.front || 'Recto vide', 70), mdo()) }), h('span.muted', ' → '), h('span.md.muted', { html: A.md.inline(U.cut(c.back || 'verso vide', 60), mdo()) })],
        onChange: paintTabs,
        body: (c, i, refresh, dl = 'dl-' + U.uid()) => h('div.stack', { oninput: refresh },
          h('div.form-row', mdField('Recto (ce qui est demandé)', c, 'front', { rows: 2 }), mdField('Verso (la réponse)', c, 'back', { rows: 2 })),
          h('div.form-row', UI.field('Indice', text(c, 'hint', { optional: true })), UI.field('Thème', text(c, 'topic', { optional: true, list: dl }), { hint: 'Regroupe les cartes et permet de choisir quoi réviser.' })),
          topicList(dl),
          mdField('Complément affiché avec la réponse', c, 'note', { rows: 2, optional: true, hint: 'Explication, exemple ou moyen mnémotechnique.' }),
          h('div.form-row',
            UI.field('Réponses acceptées au clavier', linesArea(c, 'accept', { rows: 2, optional: true, placeholder: 'Une par ligne' }), { hint: 'Utile quand le verso contient une formule : indiquez ce que l\'élève peut taper (2x, 2*x…).' }),
            UI.field('Fausses réponses pour les QCM', linesArea(c, 'distractors', { rows: 2, optional: true, placeholder: 'Une par ligne' }), { hint: 'Facultatif : sinon, les versos des autres cartes servent de leurres.' })),
          imageField(c, 'image', 'Image du recto')),
      });
      return h('div.stack-lg', list.el, h('div.row',
        UI.btn('Ajouter une carte', { icon: 'plus', kind: 'soft', onclick: () => list.add({ id: '', front: '', back: '' }) }),
        UI.btn('Ajouter plusieurs cartes', { icon: 'list', onclick: () => bulkCards(list) })));
    }
    function bulkCards(list) {
      const ta = h('textarea.field', { rows: 10, placeholder: 'recto ; verso\nH₂O ; eau\nTension\tse mesure en volts' });
      const info = h('p.form-hint', 'Une carte par ligne. Séparez le recto du verso par un point-virgule, une tabulation (copie depuis un tableur) ou « = ».');
      const parse = () => lines(ta.value).map((l) => { const m = /^(.*?)(?:\t+|\s+;\s*|;\s+|\s+=\s+|\s+\|\s+)(.+)$/.exec(l) || /^(.*?);(.+)$/.exec(l); return m ? { id: '', front: m[1].trim(), back: m[2].trim() } : null; }).filter((c) => c && c.front && c.back);
      ta.addEventListener('input', () => { const n = parse().length; info.textContent = n ? U.plural(n, 'carte reconnue', 'cartes reconnues') + '.' : 'Une carte par ligne. Séparez le recto du verso par un point-virgule, une tabulation ou « = ».'; });
      UI.modal({ title: 'Ajouter plusieurs cartes', wide: true, body: [ta, info], actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Ajouter', kind: 'primary', onclick: (m) => { const cards = parse(); if (!cards.length) { ta.focus(); return; } cards.forEach((c) => draft.cards.push(c)); touch(); m.close(); list.paint(); paintTabs(); UI.toast(U.plural(cards.length, 'carte ajoutée', 'cartes ajoutées') + '.'); } }] });
    }

    /* ---------- onglet Exercices ---------- */
    /** Valeur attendue d'un calcul : un nombre (virgule ou point) ou une formule sur les variables. */
    function answerInput(obj) {
      const ans = h('input.field', { type: 'text', value: obj.answer == null ? '' : String(obj.answer).replace('.', typeof obj.answer === 'number' ? ',' : '.'), placeholder: '12,5 ou U / R * 1000' });
      ans.addEventListener('input', () => { const v = ans.value.trim(); const n = parseFloat(v.replace(',', '.')); obj.answer = /^[-+]?[\d.,]+(e[-+]?\d+)?$/i.test(v) && !isNaN(n) ? n : v; touch(); });
      return ans;
    }
    /** Valeurs tirées au hasard à chaque tentative (questions de calcul et à réponses multiples). */
    function variablesField(q) {
      const vars = [];
      for (const name in q.variables || {}) { const d = q.variables[name]; vars.push(d.values ? { name, kind: 'values', values: d.values.join(' ; ') } : { name, kind: 'range', min: d.min, max: d.max, step: d.step }); }
      const sync = () => {
        const out = {};
        vars.forEach((v) => { if (!/^[A-Za-z_]\w*$/.test(v.name || '')) return; if (v.kind === 'values') { const vals = String(v.values || '').split(/[;\s]+/).map((x) => parseFloat(x.replace(',', '.'))).filter((x) => !isNaN(x)); if (vals.length) out[v.name] = { values: vals }; } else if (v.min != null && v.max != null) out[v.name] = { min: +v.min, max: +v.max, step: +v.step || 1 }; });
        if (Object.keys(out).length) q.variables = out; else delete q.variables;
        touch();
      };
      return h('div.form-field.ed-vars', h('span.form-label', 'Valeurs variables'), h('span.form-hint', 'Chaque tentative tire de nouvelles valeurs. Dans l\'énoncé, écrivez [[U]] pour la valeur et [[=U/R]] pour un calcul.'),
        rowsEditor(vars, () => ({ name: '', kind: 'range', min: 1, max: 10, step: 1 }), (v) => {
          const mk = (k, ph, w) => { const el = h('input.field', { type: 'text', value: v[k] == null ? '' : v[k], placeholder: ph, style: { maxWidth: w } }); el.addEventListener('input', () => { v[k] = el.value.trim(); sync(); }); return el; };
          const kind = h('select.field', { 'aria-label': 'Type de variable', style: { maxWidth: '150px' } }, h('option', { value: 'range', selected: v.kind === 'range' }, 'Intervalle'), h('option', { value: 'values', selected: v.kind === 'values' }, 'Liste'));
          const zone = h('div.row', { style: { flex: '1' } });
          const paintZone = () => { U.clear(zone); if (v.kind === 'values') zone.appendChild(mk('values', '100 ; 220 ; 470', 'none')); else U.append(zone, mk('min', 'min', '90px'), mk('max', 'max', '90px'), mk('step', 'pas', '90px')); };
          kind.addEventListener('change', () => { v.kind = kind.value; paintZone(); sync(); });
          paintZone();
          return [mk('name', 'nom', '90px'), kind, zone];
        }, 'Ajouter une variable'));
    }
    const FORMS = {
      mcq(q) {
        q.choices = q.choices || [];
        return h('div.form-field', h('span.form-label', 'Choix proposés'), h('span.form-hint', 'Cochez la ou les bonnes réponses.'),
          rowsEditor(q.choices, () => ({ text: '', correct: false }), (c) => {
            const cb = h('input', { type: 'checkbox', checked: !!c.correct, title: 'Bonne réponse', 'aria-label': 'Bonne réponse' });
            cb.addEventListener('change', () => { c.correct = cb.checked; touch(); });
            const img = UI.iconBtn('image', c.image ? 'Changer l\'image du choix' : 'Ajouter une image à ce choix', async () => { if (c.image) { delete c.image; touch(); img.classList.remove('on'); return; } const name = await addAsset(); if (name) { c.image = { src: 'asset:' + name }; img.classList.add('on'); } }, { class: c.image ? 'on' : '' });
            return [h('label.ed-correct', cb), text(c, 'text', { placeholder: 'Texte du choix' }), img];
          }, 'Ajouter un choix', 2),
          check(q, 'shuffle', 'Garder les choix dans cet ordre (sans mélange)', { invert: true }));
      },
      true_false(q) {
        return h('div.form-field', h('span.form-label', 'L\'affirmation de l\'énoncé est'), UI.seg([[true, 'Vraie'], [false, 'Fausse']], q.answer !== false, (v) => { q.answer = v; touch(); }, 'Bonne réponse'));
      },
      numeric(q) {
        return h('div.stack',
          h('div.form-row', UI.field('Réponse attendue', answerInput(q), { hint: 'Un nombre, ou une formule utilisant les variables.' }), UI.field('Unité', text(q, 'unit', { optional: true, placeholder: 'V, m/s, kg…' }))),
          h('div.form-row', UI.field('Tolérance (±)', num(q, 'tolerance', { min: 0 }), { hint: 'Écart accepté, en valeur.' }), UI.field('Tolérance (%)', num(q, 'tolerancePercent', { min: 0 }), { hint: 'Écart accepté, en pourcentage.' })),
          variablesField(q));
      },
      multi(q) {
        q.parts = q.parts || [];
        const part = (p) => {
          const zone = h('div.ed-part-fields');
          const kind = h('select.field', { 'aria-label': 'Nature de la réponse' }, h('option', { value: 'numeric', selected: p.kind !== 'text' }, 'Nombre'), h('option', { value: 'text', selected: p.kind === 'text' }, 'Texte'));
          const paintZone = () => {
            U.clear(zone);
            if (p.kind === 'text') {
              const el = h('input.field', { type: 'text', value: (p.answers || []).join(' ; '), placeholder: 'Réponses acceptées, séparées par un point-virgule', 'aria-label': 'Réponses acceptées' });
              el.addEventListener('input', () => { p.answers = el.value.split(';').map((x) => x.trim()).filter(Boolean); touch(); });
              zone.appendChild(el);
            } else {
              const ans = answerInput(p);
              ans.setAttribute('aria-label', 'Valeur attendue');
              const small = (el, label) => { el.setAttribute('aria-label', label); el.title = label; return el; };
              U.append(zone, ans, small(text(p, 'unit', { optional: true, placeholder: 'Unité' }), 'Unité'), small(num(p, 'tolerance', { min: 0, placeholder: '± écart' }), 'Tolérance, en valeur'), small(num(p, 'tolerancePercent', { min: 0, placeholder: '± %' }), 'Tolérance, en pourcentage'));
            }
          };
          kind.addEventListener('change', () => {
            p.kind = kind.value;
            if (p.kind === 'text') { delete p.answer; delete p.unit; delete p.tolerance; delete p.tolerancePercent; p.answers = p.answers || []; }
            else { delete p.answers; if (p.answer == null) p.answer = 0; }
            touch();
            paintZone();
          });
          paintZone();
          return h('div.ed-part',
            h('div.ed-part-top', text(p, 'label', { placeholder: 'Ce qui est demandé : tension au point A, courant dans R2…' }), kind),
            zone,
            text(p, 'explanation', { optional: true, placeholder: 'Correction de cette réponse (facultatif)' }));
        };
        return h('div.stack',
          h('div.form-field', h('span.form-label', 'Réponses à saisir'), h('span.form-hint', 'Chaque réponse est corrigée à part : la note de l\'exercice est la part des réponses justes. Une valeur peut être un nombre ou une formule utilisant les variables.'),
            rowsEditor(q.parts, () => ({ label: '', kind: 'numeric', answer: 0 }), (p) => [part(p)], 'Ajouter une réponse', 1)),
          variablesField(q));
      },
      text(q) {
        q.answers = q.answers || [];
        return h('div.stack', UI.field('Réponses acceptées', linesArea(q, 'answers', { rows: 3, placeholder: 'Une par ligne' }), { hint: 'La casse, les accents et les espaces superflus sont ignorés, sauf indication contraire.' }),
          h('div.row', check(q, 'caseSensitive', 'Respecter les majuscules'), check(q, 'accentSensitive', 'Respecter les accents')));
      },
      cloze(q) {
        return h('div.stack', UI.field('Texte à compléter', text(q, 'text', { area: true, rows: 4, placeholder: 'La dérivée de sin est {{cos}}. L\'unité de la tension est le {{volt|V}}.' }), { hint: 'Mettez chaque mot à trouver entre doubles accolades. Plusieurs réponses possibles : {{volt|V}}.' }),
          h('div.form-field', h('span.form-label', 'Façon de répondre'), UI.seg([['type', 'Saisie au clavier'], ['bank', 'Banque de mots']], q.mode || 'type', (v) => { q.mode = v; touch(); }, 'Façon de répondre')),
          UI.field('Mots intrus pour la banque', linesArea(q, 'distractors', { rows: 2, optional: true, placeholder: 'Un par ligne' })));
      },
      order(q) {
        q.items = q.items || [];
        return h('div.form-field', h('span.form-label', 'Éléments, dans le bon ordre'), h('span.form-hint', 'Ils seront présentés mélangés.'),
          rowsEditor(q.items, () => '', (it, i) => { const el = h('input.field', { type: 'text', value: it, placeholder: 'Élément ' + (i + 1) }); el.addEventListener('input', () => { q.items[i] = el.value; touch(); }); return [h('span.ed-item-num.num', String(i + 1)), el]; }, 'Ajouter un élément', 2));
      },
      match(q) {
        q.pairs = q.pairs || [];
        return h('div.form-field', h('span.form-label', 'Paires à associer'), h('span.form-hint', 'La colonne de droite sera mélangée.'),
          rowsEditor(q.pairs, () => ({ left: '', right: '' }), (p) => [text(p, 'left', { placeholder: 'Élément' }), h('span.muted', '→'), text(p, 'right', { placeholder: 'Correspondance' })], 'Ajouter une paire', 2));
      },
      open(q) {
        return h('div.stack', mdField('Corrigé', q, 'modelAnswer', { rows: 4, optional: true, hint: 'Affiché après la réponse, pour que l\'élève compare.' }),
          UI.field('Critères de réussite', linesArea(q, 'criteria', { rows: 3, optional: true, placeholder: 'Un par ligne' }), { hint: 'L\'élève coche ceux que sa réponse respecte ; chacun compte pour une part de la note.' }),
          UI.field('Mots-clés attendus', linesArea(q, 'keywords', { rows: 2, optional: true, placeholder: 'Un par ligne' })));
      },
    };
    /** Aide proposée pendant l'entraînement : l'indice, puis des éléments (formule, méthode, exemple…) que l'élève déplie un par un. */
    function helpField(q) {
      const items = q.help || [];
      const sync = () => { if (items.length) q.help = items; else delete q.help; };
      const row = (it) => {
        const kind = h('select.field', { 'aria-label': 'Genre d\'aide' }, A.HELP_ORDER.map((t) => h('option', { value: t, selected: it.type === t }, A.HELP[t].label)));
        kind.addEventListener('change', () => { it.type = kind.value; touch(); });
        const md = mdArea(it, 'content', { rows: 2, placeholder: it.type === 'formula' ? '$v = \\lambda f$' : 'Rappel, étapes, exemple traité… Formules entre dollars.' });
        md.ta.setAttribute('aria-label', 'Contenu de l\'aide');
        return [h('div.ed-part.ed-help', h('div.ed-help-top', kind, text(it, 'title', { optional: true, placeholder: 'Titre (facultatif)' })), md.el, h('div.row', h('span.spacer'), md.toggle))];
      };
      return h('div.form-field.ed-help-field', h('span.form-label', 'Aide pendant l\'entraînement'),
        h('span.form-hint', 'L\'élève l\'ouvre avec le bouton « Aide », élément par élément. Elle guide sans donner la réponse et n\'est pas proposée en examen.'),
        UI.field('Indice', text(q, 'hint', { optional: true, placeholder: 'Une piste en une phrase, proposée en premier.' })),
        rowsEditor(items, () => ({ type: 'formula', content: '' }), row, 'Ajouter une aide', 0, sync));
    }
    function exerciseBody(q, i, refresh) {
      const dlId = 'dl-' + U.uid();
      const sec = h('select.field', h('option', { value: '' }, 'Aucune'), draft.course.map((s) => h('option', { value: s.id || '', selected: !!s.id && s.id === q.section }, s.title || 'Partie')));
      sec.addEventListener('change', () => { if (sec.value) q.section = sec.value; else delete q.section; touch(); });
      const head = h('div', { oninput: refresh });
      U.append(head,
        mdField(q.type === 'true_false' ? 'Affirmation à juger' : q.type === 'cloze' ? 'Consigne' : 'Énoncé', q, 'question', { rows: 3 }),
        imageField(q, 'image', 'Image de l\'énoncé'));
      return h('div.stack', head, FORMS[q.type](q),
        mdField('Explication affichée après la réponse', q, 'explanation', { rows: 3, optional: true }),
        helpField(q),
        h('div.form-row',
          UI.field('Thème', text(q, 'topic', { optional: true, list: dlId }), { hint: 'Sert aux filtres de l\'entraînement et de l\'examen.' }),
          h('div.form-field', h('span.form-label', 'Difficulté'), Object.assign(UI.seg([[0, 'Aucune'], [1, '1'], [2, '2'], [3, '3']], q.difficulty || 0, (v) => { if (v) q.difficulty = v; else delete q.difficulty; touch(); }, 'Difficulté'), { className: 'seg seg-compact' })),
          UI.field('Points', num(q, 'points', { min: 0.25, step: 0.25, placeholder: '1' })),
          draft.course.some((s) => s.id) ? UI.field('Partie du cours liée', sec) : null),
        topicList(dlId),
        h('div', UI.btn('Tester cette question', { small: true, icon: 'play', onclick: () => tryExercise(q) })));
    }
    function tryExercise(q) {
      const rep = S.normalizeExercise(U.clone(q));
      if (!rep.exercise) { UI.modal({ title: 'Question incomplète', body: h('ul', rep.warnings.map((w) => h('li', w.replace(/^Exercice\s*/, '')))), actions: [{ label: 'Fermer', kind: 'primary' }] }); return; }
      const box = h('div');
      function paint() {
        const inst = Q.instantiate(rep.exercise);
        const fb = h('div.q-feedback');
        const w = Q.widget(inst, { mdo: mdo() });
        const ok = UI.btn('Valider', { kind: 'primary', onclick: () => {
          const r = Q.grade(inst, w.get());
          if (r.empty) { UI.toast('Répondez d\'abord à la question.'); return; }
          if (r.invalid) { w.invalid(r); return; }
          w.lock(); w.reveal(r); U.clear(fb); fb.appendChild(Q.verdict(inst, r));
          if (inst.explanation) fb.appendChild(h('div.explain', h('h4', 'Explication'), h('div.md', { html: A.md.render(inst.explanation, mdo()) })));
          ok.disabled = true;
        } });
        const sec = inst.section && draft.course.find((s) => s.id === inst.section);
        const course = sec ? UI.btn('Revoir le cours : ' + U.cut(sec.title || 'Partie', 40), { small: true, kind: 'ghost', icon: 'book', onclick: () => UI.modal({ title: sec.title || 'Partie du cours', wide: true, body: h('div.md.prose', { html: A.md.render(sec.content || '', mdo()) }), actions: [{ label: 'Fermer', kind: 'primary' }] }) }) : null;
        box.replaceChildren(h('div.q-card.q-card-flat', Q.stem(inst, mdo()), w.el, Q.help(inst, { mdo: mdo(), course }), fb, h('div.row', ok, UI.btn('Nouvel essai', { kind: 'ghost', icon: 'refresh', onclick: paint }))));
      }
      paint();
      UI.modal({ title: 'Aperçu de la question', wide: true, body: h('div', { dataset: { hue: draft.color } }, box), actions: [{ label: 'Fermer', kind: 'ghost' }] });
    }
    function tabExercices() {
      const list = listEditor({
        list: draft.exercises,
        empty: 'Pas encore d\'exercices. Ils servent à l\'entraînement et alimentent l\'examen.',
        title: (q) => [h('span.chip', (A.QT[q.type] || {}).label || q.type), ' ', h('span.md', { html: Q.preview(q, mdo()) })],
        onChange: paintTabs,
        body: exerciseBody,
      });
      const add = UI.btn('Ajouter un exercice', { icon: 'plus', kind: 'soft', onclick: (e) => UI.menu(e.currentTarget, A.QT_ORDER.map((t) => ({ label: A.QT[t].label, onclick: () => list.add(S.blankExercise(t)) }))) });
      return h('div.stack-lg', list.el, h('div', add));
    }

    /* ---------- onglet Examen ---------- */
    function tabExamen() {
      draft.exam = draft.exam || {};
      const cfg = S.examConfig(draft);
      return h('div.stack-lg', h('section.card.stack',
        h('p.muted', 'L\'examen tire ses questions au hasard parmi les ' + U.plural(draft.exercises.length, 'exercice') + ' du module. Laissez un champ vide pour garder la valeur par défaut.'),
        h('div.form-row',
          UI.field('Nombre de questions', num(draft.exam, 'questions', { min: 1, step: 1, placeholder: String(cfg.questions) })),
          UI.field('Durée (minutes)', num(draft.exam, 'duration', { min: 1, step: 1, placeholder: String(cfg.duration) })),
          UI.field('Note sur', num(draft.exam, 'scale', { min: 1, step: 1, placeholder: '20' })),
          UI.field('Seuil de réussite (%)', num(draft.exam, 'passingScore', { min: 0, max: 100, step: 1, placeholder: '50' }), { hint: '50 % correspond à 10/20.' }))));
    }

    /* ---------- onglet JSON ---------- */
    function tabJson() {
      const ta = h('textarea.field.code.json-area', { rows: 22, spellcheck: 'false', value: S.stringify(prepared()) });
      const out = h('div');
      return h('div.stack-lg',
        h('p.muted', 'Le module tel qu\'il sera enregistré et exporté. Vous pouvez le modifier ici, ou y coller un module complet.'),
        ta,
        h('div.row', UI.btn('Appliquer ce JSON au brouillon', { icon: 'check', onclick: () => {
          U.clear(out);
          let rep;
          try { rep = S.normalizeModule(S.parseLoose(ta.value).value); } catch (e) { out.appendChild(UI.notice(e.message, 'bad')); return; }
          if (rep.errors.length) { out.appendChild(UI.notice(rep.errors.join(' '), 'bad')); return; }
          const id = draft.id;
          for (const k in draft) delete draft[k];
          Object.assign(draft, rep.module, { id: isNew ? rep.module.id : id });
          page.dataset.hue = draft.color;
          touch(); setTitle(); paintTabs();
          out.appendChild(UI.notice(rep.warnings.length ? 'JSON appliqué, avec ' + U.plural(rep.warnings.length, 'remarque') + ' : ' + rep.warnings.slice(0, 6).join(' ') : 'JSON appliqué au brouillon.', rep.warnings.length ? 'warn' : 'good', rep.warnings.length ? 'warn' : 'check'));
        } }), UI.copyBtn('Copier', () => ta.value)),
        out);
    }

    /* ---------- enregistrement ---------- */
    function prepared() {
      const d = U.clone(draft);
      (d.exercises || []).forEach((q) => { if (q.type === 'mcq' && Array.isArray(q.choices)) q.multiple = q.choices.filter((c) => c.correct).length > 1; });
      if (d.exam && !Object.keys(d.exam).length) delete d.exam;
      return d;
    }
    async function save() {
      const rep = S.normalizeModule(prepared());
      if (rep.errors.length) { UI.modal({ title: 'Enregistrement impossible', body: h('p', rep.errors.join(' ')), actions: [{ label: 'Compris', kind: 'primary' }] }); return; }
      if (rep.warnings.length) {
        const ok = await UI.confirm({ title: 'Certains éléments sont incomplets', text: 'Ils seront écartés ou corrigés à l\'enregistrement :', body: h('ul.warn-list', rep.warnings.slice(0, 12).map((w) => h('li', w)), rep.warnings.length > 12 ? h('li', '… et ' + (rep.warnings.length - 12) + ' autres.') : null), ok: 'Enregistrer quand même', cancel: 'Revenir à l\'édition' });
        if (!ok) return;
      }
      const mod = rep.module;
      mod.id = isNew ? St.uniqueId(U.slug(mod.title) || mod.id) : route.id; // un nouveau module tire son identifiant de son titre
      if (original && original.createdAt) mod.createdAt = original.createdAt;
      St.saveModule(mod);
      delete drafts[key];
      UI.toast('Module enregistré.');
      nav.go(nav.hrefModule(mod.id, 'cours'));
    }
    async function cancel() {
      if (ed.dirty && !(await UI.confirm({ title: 'Abandonner les modifications ?', text: 'Les changements non enregistrés seront perdus.', ok: 'Abandonner', danger: true, cancel: 'Continuer l\'édition' }))) return;
      delete drafts[key];
      nav.go(isNew ? '#modules' : nav.hrefModule(route.id));
    }

    const TABS = [['infos', 'Infos', tabInfos], ['cours', 'Cours', tabCours], ['cartes', 'Cartes', tabCartes], ['exercices', 'Exercices', tabExercices], ['examen', 'Examen', tabExamen], ['json', 'JSON', tabJson]];
    function paintTabs() {
      const counts = { cours: draft.course.length, cartes: draft.cards.length, exercices: draft.exercises.length };
      tabsEl.replaceChildren(...TABS.map(([k, label]) => h('button.tab', { type: 'button', 'aria-selected': ed.tab === k ? 'true' : 'false', onclick: () => { ed.tab = k; paint(); } }, label, counts[k] != null ? h('span.count', String(counts[k])) : null)));
    }
    function paint() {
      paintTabs();
      const fn = TABS.find((t) => t[0] === ed.tab)[2];
      panel.replaceChildren(fn());
    }
    nav.onLeave(() => {
      if (drafts[key] && drafts[key].dirty) UI.toast('Brouillon conservé : il vous attend dans l\'éditeur.', { action: { label: 'Reprendre', fn: () => nav.go('#edition-' + key) } });
      else delete drafts[key];
    });
    setTitle();
    paint();
    if (ed.dirty) saveBtn.classList.add('is-dirty');
    U.append(page,
      h('header.page-head.ed-head', h('div', h('p.small.muted', isNew ? 'Nouveau module' : 'Modification du module'), titleEl), h('div.page-actions', UI.btn('Annuler', { kind: 'ghost', onclick: cancel }), saveBtn)),
      ed.restored ? UI.notice('Brouillon non enregistré retrouvé : vous reprenez là où vous vous étiez arrêté.', 'warn') : null,
      tabsEl, panel);
    return page;
  };
})((globalThis.A = globalThis.A || {}));
