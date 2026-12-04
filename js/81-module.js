/* Ardoise — page d'un module : Cours, Mémoriser, Exercices, Examen, Progression. */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store, S = A.schema, R = A.srs, Q = A.q;
  const state = A.state, nav = A.nav, stats = A.stats;

  const TAB_DEF = [['cours', 'Cours', 'book'], ['memoriser', 'Mémoriser', 'cards'], ['exercices', 'Exercices', 'pencil'], ['examen', 'Examen', 'clock'], ['progression', 'Progression', 'chart'], ['classement', 'Classement', 'trophy']];

  A.views.module = function (route) {
    const mod = state.modules[route.id];
    const prog = St.prog(mod.id);
    const st = stats.module(mod, prog);
    const mdo = Q.mdOpts(mod);
    if (!prog.pos || prog.pos.tab !== route.tab) { prog.pos = Object.assign({}, prog.pos, { tab: route.tab }); }
    const counts = { cours: mod.course.length, memoriser: mod.cards.length, exercices: mod.exercises.length };
    const tabs = h('nav.tabs', { 'aria-label': 'Sections du module' }, TAB_DEF.filter(([key]) => key !== 'classement' || A.online.active).map(([key, label, ic]) => h('a.tab', { href: nav.hrefModule(mod.id, key), 'aria-current': key === route.tab ? 'page' : null },
      UI.icon(ic, 18), h('span', label),
      key === 'memoriser' && st.cards.due ? h('span.count.count-due', { title: 'Cartes à réviser' }, String(st.cards.due)) : counts[key] != null ? h('span.count', String(counts[key])) : null)));
    const head = h('header.mod-head',
      h('a.mod-back', { href: '#modules' }, UI.icon('left', 18), 'Modules'),
      h('div.mod-title',
        h('span.mod-icon', { 'aria-hidden': 'true' }, mod.icon),
        h('div.mod-names', h('h1', mod.title), h('p', [mod.subject, mod.level].filter(Boolean).join(', '), mod.demo ? h('span.chip.chip-acc', 'Démonstration') : null)),
        h('div.mod-actions',
          St.canEdit(mod.id) ? UI.btn('Modifier', { icon: 'pencil', small: true, href: '#edition-' + mod.id }) : null,
          UI.iconBtn('more', 'Autres actions', (e) => A.moduleMenu(mod, e.currentTarget)))),
      mod.description && route.tab === 'cours' ? h('p.mod-desc', mod.description) : null,
      issuesNotice(mod),
      tabs);
    const classement = A.online.active && A.social ? (m) => A.social.moduleTab(m) : tabCours;
    const body = ({ cours: tabCours, memoriser: tabMemoriser, exercices: tabExercices, examen: tabExamen, progression: tabProgression, classement }[route.tab] || tabCours)(mod, prog, st, mdo);
    return h('div.mod', { dataset: { hue: mod.color } }, head, h('div.page.mod-body', body));
  };

  /** Module écrit directement dans la base : ce que sa lecture a ignoré ou corrigé, avec le détail sur demande. */
  function issuesNotice(mod) {
    const list = state.readOnlyModules ? null : state.issues[mod.id];
    if (!list || !list.length) return null;
    const show = () => UI.modal({
      title: 'Lecture de ce module',
      body: [
        h('p', 'Ces éléments ne respectaient pas le format : ils ont été ignorés ou corrigés à l\'affichage. Le reste du module fonctionne normalement.'),
        h('ul.issues', list.map((t) => h('li', t))),
        h('p.muted.small', 'Vous pouvez recréer ces éléments dans l\'éditeur, ou redemander le module en joignant cette liste. L\'avis disparaît dès que le module est enregistré depuis l\'éditeur.'),
      ],
      actions: [
        UI.copyBtn('Copier la liste', () => 'Module « ' + mod.title + ' » (' + mod.id + ') :\n- ' + list.join('\n- ')),
        { label: 'Fermer', kind: 'ghost' },
        { label: 'Ouvrir l\'éditeur', kind: 'primary', onclick: (m) => { m.close(); nav.go('#edition-' + mod.id); } },
      ],
    });
    return h('div.mod-issues', UI.notice([
      list.length > 1 ? list.length + ' éléments de ce module ont été ignorés ou corrigés à la lecture. ' : 'Un élément de ce module a été ignoré ou corrigé à la lecture. ',
      h('button.link-btn', { type: 'button', onclick: show }, 'Voir le détail'),
    ], 'warn'));
  }

  const editLink = (mod, label) => (St.canEdit(mod.id) ? UI.btn(label || 'Modifier le module', { icon: 'pencil', href: '#edition-' + mod.id }) : null);

  /* ====================== Cours ====================== */
  function tabCours(mod, prog, st, mdo) {
    if (!mod.course.length) return UI.empty({ title: 'Ce module n\'a pas encore de cours', text: 'Ajoutez des parties de cours rédigées en Markdown, avec formules, encadrés, images et graphiques.', actions: [editLink(mod, 'Ajouter un cours')] });
    const mem = (nav.mem['cours:' + mod.id] = nav.mem['cours:' + mod.id] || {});
    let cur = mod.course.find((s) => s.id === mem.section) || mod.course.find((s) => s.id === (prog.pos || {}).section) || mod.course.find((s) => !prog.course[s.id]) || mod.course[0];
    const wrap = h('div.course');
    const t0 = Date.now();
    nav.onLeave(() => { const sec = (Date.now() - t0) / 1000; if (sec >= 8) St.addTime(mod.id, Math.min(sec, 900)); });

    function open(sec, scroll) {
      cur = sec;
      mem.section = sec.id;
      prog.pos = Object.assign({}, prog.pos, { tab: 'cours', section: sec.id });
      St.saveProg(mod.id);
      paint(scroll ? 'box' : 'view');
      if (scroll) { const m = document.getElementById('main'); if (m) m.scrollTop = Math.max(0, wrap.offsetTop - 12); }
    }
    /* Grand écran : un long sommaire défile dans sa colonne. Il garde sa position d'un affichage à l'autre et,
       quand la partie ouverte change, la fait apparaître sans bouger s'il la montre déjà. Mode 'box' : la page
       remonte au début du cours, le sommaire y sera entièrement visible. Mode 'view' (premier affichage) : on vise
       d'abord sa partie visible à l'écran, sinon tout le sommaire, visible dès qu'on fait défiler la page. */
    function fitToc(toc, mode) {
      if (mem.tocTop) toc.scrollTop = mem.tocTop;
      const it = mem.tocFor !== cur.id && toc.querySelector('.toc-item.current');
      mem.tocFor = cur.id;
      if (!it || toc.scrollHeight <= toc.clientHeight + 1) return;
      const box = toc.getBoundingClientRect(), r = it.getBoundingClientRect(), st = toc.scrollTop;
      const max = toc.scrollHeight - toc.clientHeight, pad = 12;
      const y0 = r.top - box.top + st, y1 = r.bottom - box.top + st; // place de la partie dans le sommaire
      const listTop = toc.querySelector('.toc-list').getBoundingClientRect().top - box.top + st;
      // défilement qui montre la partie entre les ordonnées a et b de l'écran (null si c'est impossible) ;
      // près du début, on garde l'en-tête du sommaire entier plutôt que de le rogner
      const target = (a, b) => {
        const lo = box.top + y1 - b, hi = box.top + y0 - a;
        if (lo > hi) return null;
        if (st >= lo && st <= hi) return st;
        let s = U.clamp(st < lo ? Math.min(lo + pad, hi) : Math.max(hi - pad, lo), 0, max);
        if (s < lo - 1 || s > hi + 1) return null;
        if (s < listTop && lo <= 0) s = 0;
        return s;
      };
      let s = null;
      const main = mode === 'view' && document.getElementById('main');
      if (main) { const v = main.getBoundingClientRect(); s = target(Math.max(box.top, v.top), Math.min(box.bottom, v.bottom)); }
      if (s === null) s = target(box.top, box.bottom);
      if (s === null || s === st) return;
      toc.scrollTop = s;
      mem.tocTop = toc.scrollTop;
    }
    function paint(mode) {
      const i = mod.course.indexOf(cur), prev = mod.course[i - 1], next = mod.course[i + 1];
      const read = !!prog.course[cur.id];
      const nRead = mod.course.filter((s) => prog.course[s.id]).length;
      // sur petit écran, le sommaire se replie pour laisser la place au cours
      const wide = typeof matchMedia !== 'function' || matchMedia('(min-width: 880px)').matches;
      const toc = h('details.toc', { open: wide || !!mem.tocOpen },
        h('summary.toc-head', h('span.form-label', 'Sommaire'), h('span.small.muted.num', nRead + ' / ' + mod.course.length + ' lues'), h('span.toc-caret', UI.icon('down', 18))),
        UI.meter(nRead / mod.course.length, 'meter-thin'),
        h('ol.toc-list', mod.course.map((s, k) => h('li', h('button.toc-item' + (s === cur ? '.current' : ''), { type: 'button', 'aria-current': s === cur ? 'true' : null, onclick: () => { mem.tocOpen = false; open(s, true); } },
          h('span.toc-num.num', String(k + 1)), h('span.toc-title', s.title), prog.course[s.id] ? h('span.toc-ok', { title: 'Lu' }, UI.icon('check', 16)) : null)))));
      toc.addEventListener('toggle', () => { mem.tocOpen = toc.open; });
      toc.addEventListener('scroll', () => { mem.tocTop = toc.scrollTop; }, { passive: true });
      const related = mod.exercises.filter((q) => q.section === cur.id);
      const sheet = h('article.sheet',
        h('header.sheet-head', h('p.sheet-kicker.num', 'Partie ' + (i + 1) + ' sur ' + mod.course.length), h('h2.sheet-title', cur.title)),
        h('div.sheet-body.md.prose', { html: A.md.render(cur.content, mdo) || '<p class="muted">Cette partie est vide.</p>' }),
        h('footer.sheet-foot',
          prev ? UI.btn('Partie précédente', { icon: 'left', kind: 'ghost', onclick: () => open(prev, true) }) : h('span'),
          h('div.row',
            related.length ? UI.btn(U.plural(related.length, 'exercice') + ' sur cette partie', { icon: 'pencil', onclick: () => A.session.practice(mod, related) }) : null,
            read
              ? (next ? UI.btn('Partie suivante', { kind: 'primary', onclick: () => open(next, true) }) : UI.btn('Relu, revenir au sommaire', { onclick: () => open(mod.course[0], true) }))
              : UI.btn(next ? 'J\'ai lu, passer à la suite' : 'J\'ai lu cette partie', { kind: 'primary', icon: 'check', onclick: () => { prog.course[cur.id] = Date.now(); A.online.award(mod.id, { k: 'read' }); St.saveProg(mod.id); if (next) open(next, true); else { paint('view'); done(); } } }))));
      wrap.replaceChildren(toc, sheet);
      // au premier affichage, le cours n'est pas encore dans la page : on ajuste le sommaire juste après son insertion
      const fit = () => { if (toc.isConnected) fitToc(toc, mode || 'view'); };
      if (wrap.isConnected) fit(); else Promise.resolve().then(fit);
    }
    function done() {
      const acts = [];
      if (mod.cards.length) acts.push(UI.btn('Mémoriser les cartes', { kind: 'primary', icon: 'cards', href: nav.hrefModule(mod.id, 'memoriser') }));
      if (mod.exercises.length) acts.push(UI.btn('S\'entraîner', { icon: 'pencil', href: nav.hrefModule(mod.id, 'exercices') }));
      if (acts.length) UI.toast('Cours terminé. À vous de jouer : mémorisation ou exercices.');
    }
    paint();
    return wrap;
  }

  /* ====================== Sélections à cocher ======================
     Types de questions, thèmes et états se choisissent par cases à cocher, toutes cochées au départ. On n'enregistre que
     ce qui est décoché (prog.sel, avec la progression) : un type ou un thème ajouté plus tard au module est pris
     d'office, et le choix suit l'élève d'un appareil à l'autre. Les filtres ne valent que pour ce qui est lancé depuis
     l'onglet où ils se trouvent : l'accueil, « Refaire mes erreurs » ou les exercices d'une partie du cours n'en dépendent pas. */
  const NO_TOPIC = 'Sans thème';
  const topicOf = R.topicOf;
  /** Thèmes d'une liste (cartes ou exercices), dans l'ordre où ils apparaissent ; '' (sans thème) en dernier.
      Liste vide quand aucun élément n'a de thème : il n'y a alors rien à choisir. */
  function topicsOf(list) {
    const seen = [...new Set(list.map(topicOf))];
    const named = seen.filter(Boolean);
    return named.length && seen.includes('') ? named.concat('') : named;
  }
  const savedSel = (prog, tab) => (U.isObj(prog.sel) && U.isObj(prog.sel[tab]) && prog.sel[tab]) || {};
  /** Valeurs décochées d'un groupe, limitées à celles qui existent encore dans le module. */
  const offSet = (saved, key, values) => new Set(U.arr(saved[key]).map(String).filter((v) => values.includes(v)));
  /** Enregistre la sélection d'un onglet ({ groupe : [valeurs décochées] }) ; rien n'est gardé quand tout est coché. */
  function saveSel(mod, prog, tab, value) {
    const sel = Object.assign({}, U.isObj(prog.sel) ? prog.sel : null);
    const v = {};
    for (const k in value) if (Array.isArray(value[k]) ? value[k].length : value[k]) v[k] = value[k];
    if (Object.keys(v).length) sel[tab] = v; else delete sel[tab];
    sel.at = Date.now();
    prog.sel = sel;
    St.saveProg(mod.id);
  }
  /** Panneau « Filtres » repliable : ouvert sur grand écran, replié sur téléphone ; son titre résume la sélection. */
  function filterBox(mem, groups) {
    const wide = typeof matchMedia !== 'function' || matchMedia('(min-width: 720px)').matches;
    const sum = h('span.filter-sum');
    const el = h('details.filter-box', { open: mem.filtersOpen != null ? mem.filtersOpen : wide },
      h('summary', UI.icon('filter', 18), h('span.form-label', 'Filtres'), sum, UI.icon('down', 18)),
      h('div.filter-body', groups));
    el.addEventListener('toggle', () => { mem.filtersOpen = el.open; });
    return { el, say: (text) => { sum.textContent = text; }, sync: () => groups.forEach((g) => g && g.sync()) };
  }

  /* ====================== Mémoriser ====================== */
  function nextReview(st, now) {
    if (!st || !st.lvl) return 'Nouvelle';
    return st.due <= now ? 'À réviser' : 'Révision ' + U.fmtIn(st.due - now);
  }
  /** Étapes d'apprentissage pour le graphique, plus les cartes « déjà connues » s'il y en a. */
  const stageParts = (c) => R.STAGES.map((s) => ({ key: s.key, label: s.label, value: c[s.key] })).concat(c.marked ? [{ key: 'marked', label: R.statusLabel('marked'), value: c.marked }] : []);
  /** Met des cartes de côté (« déjà connues », « ignorées ») ou les remet à apprendre, avec un message qui permet d'annuler. */
  function markCards(mod, ids, mark) {
    const prog = St.prog(mod.id);
    const before = ids.map((id) => [id, R.mark(prog.cards[id])]).filter(([, m]) => m !== (mark || null));
    if (!before.length) return;
    const t = Date.now();
    before.forEach(([id]) => R.setMark(prog, id, mark, t));
    St.saveProg(mod.id);
    nav.render({ keepScroll: true });
    const n = before.length;
    const text = mark === 'known' ? (n > 1 ? n + ' cartes marquées « déjà connues ».' : 'Carte marquée « déjà connue ».')
      : mark === 'ignored' ? (n > 1 ? n + ' cartes ignorées.' : 'Carte ignorée.')
        : (n > 1 ? n + ' cartes remises à apprendre.' : 'Carte remise à apprendre.');
    UI.toast(text, { action: { label: 'Annuler', fn: () => {
      const p = St.prog(mod.id), t2 = Date.now();
      before.forEach(([id, m]) => R.setMark(p, id, m, t2));
      St.saveProg(mod.id);
      nav.render({ keepScroll: true });
    } } });
  }
  function tabMemoriser(mod, prog, st, mdo) {
    if (!mod.cards.length) return UI.empty({ title: 'Ce module n\'a pas encore de cartes', text: 'Les cartes servent à mémoriser définitions, formules et vocabulaire, par petites séances espacées dans le temps.', actions: [editLink(mod, 'Ajouter des cartes')] });
    const now = Date.now(), set = state.settings, all = mod.cards, whole = st.cards;
    const mem = (nav.mem['memo:' + mod.id] = nav.mem['memo:' + mod.id] || {});
    const statusOf = (card) => R.status(prog.cards[card.id]);
    const topics = topicsOf(all);
    const saved = savedSel(prog, 'memo');
    const off = { topics: offSet(saved, 'topics', topics.length > 1 ? topics : []), stages: offSet(saved, 'stages', R.STAGES.map((s) => s.key)) };
    // les cartes « déjà connues » restent de côté tant qu'on ne coche pas leur case : c'est la seule décochée d'office
    if (whole.marked && !saved.marked) off.stages.add('marked');
    // plus aucune carte « déjà connue » : le choix de les afficher est oublié, la prochaine sera de nouveau mise de côté
    if (!whole.marked && saved.marked) saveSel(mod, prog, 'memo', Object.assign({}, saved, { marked: false }));
    const countCards = (fn) => all.filter((card) => statusOf(card) !== 'ignored' && fn(card)).length;
    const stateOptions = R.STAGES.map((s) => [s.key, s.label, whole[s.key]]).concat(whole.marked ? [['marked', R.statusLabel('marked'), whole.marked]] : []);
    const store = () => saveSel(mod, prog, 'memo', { topics: [...off.topics], stages: [...off.stages].filter((k) => k !== 'marked'), marked: !!whole.marked && !off.stages.has('marked') });
    const changed = () => { store(); paint(); };
    const box = filterBox(mem, [
      topics.length > 1 ? UI.checks('Thèmes', topics.map((t) => [t, t || NO_TOPIC, countCards((card) => topicOf(card) === t)]), off.topics, changed) : null,
      UI.checks('État des cartes', stateOptions, off.stages, changed),
    ]);
    const head = h('div'), actions = h('div.row'), info = h('p.muted.small'), chart = h('div'), list = h('div.card-groups'), listTitle = h('h2');
    const launch = (mode, o) => A.session.memorize(mod, mode, o);
    /* Saisie au clavier : un réglage général (le même que dans Réglages et dans le menu d'une séance), proposé là où
       les séances se lancent. Il n'apparaît que si des cartes du module se prêtent à la saisie. */
    const typingNote = h('span.small.muted');
    const sayTyping = () => { typingNote.textContent = 'Dans tous les modules : ' + (set.typing !== false ? 'certaines réponses sont à écrire.' : 'rien à écrire, vous retournez la carte et dites si vous saviez.'); };
    const typingRow = all.some((card) => R.typable(card))
      ? h('div.memo-option', UI.check('Saisie au clavier', set.typing !== false, (on) => { set.typing = on; St.saveSettings(); sayTyping(); }), typingNote) : null;
    sayTyping();

    function cardRow(card) {
      const s = prog.cards[card.id], status = R.status(s);
      const chip = status === 'ignored' || status === 'marked' ? h('span.chip' + (status === 'marked' ? '.chip-acc' : ''), R.statusLabel(status, true)) : h('span.chip' + (R.isDue(s, now) ? '.chip-warn' : ''), nextReview(s, now));
      return h('button.row-item.memo-row' + (status === 'ignored' ? '.is-ignored' : ''), { type: 'button', onclick: () => cardDetails(mod, card, mdo) },
        UI.lvl(status),
        h('div.row-main', h('div.row-title.md', { html: A.md.inline(U.cut(card.front, 140), mdo) }), h('div.row-sub.md', { html: A.md.inline(U.cut(card.back, 140), mdo) })),
        chip);
    }
    /** Séance la plus utile sur un ensemble de cartes : révision s'il y en a à revoir, sinon nouvelles cartes, sinon révision libre. */
    function best(cards) {
      const only = new Set(cards.map((x) => x.id));
      const c = R.summary(mod, prog, Date.now(), only);
      launch(c.due ? 'review' : c.new ? 'learn' : 'cram', { only, marked: true });
    }
    function themeMenu(anchor, label, cards) {
      const ids = cards.map((x) => x.id), marks = cards.map((x) => R.mark(prog.cards[x.id]));
      const these = cards.length > 1 ? 'ces ' + cards.length + ' cartes' : 'cette carte', s = cards.length > 1 ? 's' : '';
      UI.menu(anchor, [
        { title: label },
        { label: 'Travailler ce thème', icon: 'play', onclick: () => best(cards) },
        'sep',
        marks.some((m) => m !== 'known') ? { label: 'Marquer ' + these + ' « déjà connue' + s + ' »', icon: 'check', onclick: () => markCards(mod, ids, 'known') } : null,
        marks.some((m) => m !== 'ignored') ? { label: 'Ignorer ' + these, icon: 'x', onclick: () => markCards(mod, ids, 'ignored') } : null,
        marks.some(Boolean) ? { label: 'Remettre ' + these + ' à apprendre', icon: 'undo', onclick: () => markCards(mod, ids, null) } : null,
      ]);
    }

    function paint() {
      const cards = all.filter((card) => { const s = statusOf(card); return s !== 'ignored' && !off.topics.has(topicOf(card)) && !off.stages.has(s); });
      const only = new Set(cards.map((x) => x.id));
      const o = { only, marked: !off.stages.has('marked') };
      const c = R.summary(mod, prog, now, only);
      // sélection réduite : un thème décoché, ou un état autre que « déjà connues » (décoché d'office)
      const reduced = off.topics.size > 0 || [...off.stages].some((k) => k !== 'marked');
      box.say(reduced ? U.plural(cards.length, 'carte') + ' sur ' + whole.total : 'toutes les cartes');

      let title, text;
      U.clear(actions);
      const learn = (kind) => UI.btn('Apprendre ' + U.plural(Math.min(c.new, set.newCards), 'nouvelle carte', 'nouvelles cartes'), { kind, large: true, icon: kind ? 'play' : null, onclick: () => launch('learn', o) });
      if (!cards.length) {
        // rien de coché dans un groupe, ou bien toutes les cartes des thèmes cochés sont mises de côté
        const unchecked = (topics.length > 1 && off.topics.size >= topics.length) || stateOptions.every(([k]) => off.stages.has(k));
        title = !whole.total ? 'Toutes les cartes sont ignorées' : unchecked ? 'Aucune carte sélectionnée' : 'Aucune carte à travailler dans cette sélection';
        text = !whole.total ? 'Rétablissez des cartes depuis la liste ci-dessous pour les travailler.'
          : unchecked ? 'Cochez au moins un thème et un état dans les filtres.'
            : 'Les cartes qui restent sont déjà connues ou ignorées : cochez « Déjà connues » pour les revoir, ou changez de thème ou d\'état.';
      } else if (c.due) {
        title = U.plural(c.due, 'carte') + ' à réviser';
        text = 'C\'est le bon moment : ces cartes arrivent à échéance.';
        actions.appendChild(UI.btn('Réviser', { kind: 'primary', large: true, icon: 'play', onclick: () => launch('review', o) }));
        if (c.new) actions.appendChild(learn(null));
      } else if (c.new) {
        title = c.new === c.total ? 'Prêt à commencer' : U.plural(c.new, 'carte nouvelle', 'cartes nouvelles') + ' à découvrir';
        text = 'Chaque séance présente quelques cartes, puis vous interroge de plusieurs façons jusqu\'à ce qu\'elles soient retenues.';
        actions.appendChild(learn('primary'));
      } else {
        title = 'Tout est à jour';
        text = c.nextDue ? 'Prochaine révision ' + U.fmtIn(c.nextDue - now) + '.' : 'Toutes les cartes sont apprises.';
      }
      if (c.total - c.new > 0) actions.appendChild(UI.btn('Révision libre', { large: !c.due && !c.new, kind: !c.due && !c.new ? 'primary' : null, onclick: () => launch('cram', o) }));
      if (c.hard) actions.appendChild(UI.btn(U.plural(c.hard, 'carte difficile', 'cartes difficiles'), { onclick: () => launch('hard', o) }));
      head.replaceChildren(h('h2', title), h('p.muted', text));
      actions.hidden = !actions.firstChild;

      U.clear(info);
      info.hidden = !reduced;
      if (reduced) U.append(info, 'Séances et liste limitées à ' + U.plural(cards.length, 'carte') + ' sur ' + whole.total + '. ',
        h('button.link-btn', { type: 'button', onclick: () => { off.topics.clear(); [...off.stages].forEach((k) => { if (k !== 'marked') off.stages.delete(k); }); box.sync(); changed(); } }, 'Tout réafficher'));
      // le graphique suit les thèmes cochés, tous états confondus
      chart.replaceChildren(A.chart.segments(stageParts(off.topics.size ? R.summary(mod, prog, now, new Set(all.filter((card) => !off.topics.has(topicOf(card))).map((x) => x.id))) : whole)));

      listTitle.textContent = reduced ? 'Cartes sélectionnées' : 'Les cartes';
      U.clear(list);
      const groups = topics.length ? topics.map((t) => [t, cards.filter((card) => topicOf(card) === t)]).filter(([, l]) => l.length) : [['', cards]];
      groups.forEach(([t, l]) => {
        if (!l.length) return;
        if (topics.length) list.appendChild(h('div.group-head', h('h3', t || NO_TOPIC), h('span.small.muted.num', U.plural(l.length, 'carte')),
          UI.iconBtn('more', 'Actions pour le thème ' + (t || NO_TOPIC), (e) => themeMenu(e.currentTarget, t || NO_TOPIC, l))));
        list.appendChild(h('div.rows', l.map(cardRow)));
      });
      if (!cards.length) list.appendChild(h('p.muted', whole.total ? 'Aucune carte ne correspond à ces filtres.' : 'Aucune carte à travailler.'));
      const ignored = all.filter((card) => statusOf(card) === 'ignored');
      if (ignored.length) {
        const d = h('details.ignored-box', { open: !!mem.ignoredOpen || !whole.total }, h('summary', U.plural(ignored.length, 'carte ignorée', 'cartes ignorées')),
          h('p.muted.small', 'Ces cartes ne sont plus proposées et ne comptent plus dans votre progression. Ouvrez une carte pour la rétablir.'),
          h('div.rows', ignored.map(cardRow)));
        d.addEventListener('toggle', () => { mem.ignoredOpen = d.open; });
        list.appendChild(d);
      }
    }
    paint();
    return h('div.stack-lg', h('section.card.memo-hero', head, box.el, info, typingRow, actions, chart),
      h('section.section', h('div.section-head', listTitle, h('span.small.muted', 'Ouvrez une carte pour la marquer « déjà connue » ou l\'ignorer.')), list));
  }
  function cardDetails(mod, card, mdo) {
    const prog = St.prog(mod.id);
    const info = h('p.muted.small');
    let touched = false;
    const describe = () => {
      const s = prog.cards[card.id], now = Date.now(), status = R.status(s);
      const answers = s && (s.ok || s.ko) ? ' ' + U.plural(s.ok || 0, 'bonne réponse', 'bonnes réponses') + ', ' + U.plural(s.ko || 0, 'erreur') + '.' : '';
      info.textContent = status === 'ignored' ? 'Ignorée : cette carte n\'est plus proposée et ne compte plus dans votre progression.'
        : status === 'marked' ? 'Déjà connue : elle compte comme sue et n\'est plus proposée, sauf si vous cochez « Déjà connues » dans les filtres.' + answers
          : R.statusLabel(status, true) + (s && s.lvl ? ' (niveau ' + s.lvl + ' sur ' + R.MAX + '), ' + nextReview(s, now).toLowerCase() + '.' + answers : '.');
    };
    describe();
    const s0 = prog.cards[card.id];
    const mark = UI.seg([['', 'À apprendre'], ['known', 'Déjà connue'], ['ignored', 'Ignorée']], R.mark(s0) || '', (v) => {
      R.setMark(prog, card.id, v || null);
      St.saveProg(mod.id);
      touched = true;
      describe();
    }, 'Que faire de cette carte');
    UI.modal({
      title: 'Carte',
      body: [
        h('div.flash.flash-static', h('div.flash-front.md', { html: A.md.auto(card.front, mdo) }), card.image ? h('div', { html: A.md.figure(card.image, mdo.assets) }) : null, h('hr'), h('div.flash-back.md', { html: A.md.auto(card.back, mdo) }), card.note ? h('div.flash-note.md', { html: A.md.auto(card.note, mdo) }) : null),
        card.topic ? h('p', h('span.chip', card.topic)) : null,
        h('div.card-mark', h('span.form-label', 'Cette carte est'), mark),
        info,
      ],
      onClose: () => { if (touched) nav.render({ keepScroll: true }); },
      actions: [
        // remise à zéro datée (et non suppression) : en ligne, elle l'emporte ainsi sur l'ancien état gardé par le serveur
        s0 && s0.lvl ? { label: 'Réapprendre cette carte', kind: 'ghost', onclick: (m) => { const t = Date.now(); prog.cards[card.id] = Object.assign({ lvl: 0, due: 0, ok: 0, ko: 0, last: t }, s0.mAt ? { mAt: t } : null); St.saveProg(mod.id); touched = true; m.close(); } } : null,
        { label: 'Fermer', kind: 'primary' },
      ].filter(Boolean),
    });
  }

  /* ====================== Exercices ====================== */
  const EX_STATUS = [['todo', 'Jamais faits'], ['retry', 'À retravailler'], ['ok', 'Réussis']];
  function exStatus(e) { return !e || !e.n ? 'todo' : e.lastOk ? 'ok' : 'retry'; }
  /** Types de questions présents dans une liste d'exercices, dans l'ordre habituel. */
  const typesOf = (list) => A.QT_ORDER.filter((t) => list.some((q) => q.type === t));
  function tabExercices(mod, prog, st, mdo) {
    if (!mod.exercises.length) return UI.empty({ title: 'Ce module n\'a pas encore d\'exercices', text: 'QCM, calculs, textes à trous, associations, questions ouvertes : neuf formes de questions sont disponibles.', actions: [editLink(mod, 'Ajouter des exercices')] });
    const mem = (nav.mem['exo:' + mod.id] = nav.mem['exo:' + mod.id] || {});
    const all = mod.exercises, topics = topicsOf(all), types = typesOf(all);
    const saved = savedSel(prog, 'ex');
    // un groupe qui n'offre aucun choix (un seul type, un seul thème) n'est pas affiché et ne filtre rien
    const off = { types: offSet(saved, 'types', types.length > 1 ? types : []), topics: offSet(saved, 'topics', topics.length > 1 ? topics : []), status: offSet(saved, 'status', EX_STATUS.map((x) => x[0])) };
    const count = (fn) => all.filter(fn).length;
    const changed = () => { saveSel(mod, prog, 'ex', { types: [...off.types], topics: [...off.topics], status: [...off.status] }); paint(); };
    const box = filterBox(mem, [
      types.length > 1 ? UI.checks('Types de questions', types.map((t) => [t, A.QT[t].label, count((q) => q.type === t)]), off.types, changed) : null,
      topics.length > 1 ? UI.checks('Thèmes', topics.map((t) => [t, t || NO_TOPIC, count((q) => topicOf(q) === t)]), off.topics, changed) : null,
      UI.checks('État', EX_STATUS.map(([k, label]) => [k, label, count((q) => exStatus(prog.ex[q.id]) === k)]), off.status, changed),
    ]);
    const list = h('div.rows'), bar = h('div.row'), info = h('p.muted'), listTitle = h('h2');
    const filtered = () => all.filter((q) => !off.types.has(q.type) && !off.topics.has(topicOf(q)) && !off.status.has(exStatus(prog.ex[q.id])));
    /** Un groupe entier est décoché (sinon, c'est le croisement des choix qui ne donne rien). */
    const emptyGroup = () => (types.length > 1 && off.types.size >= types.length) || (topics.length > 1 && off.topics.size >= topics.length) || off.status.size >= EX_STATUS.length;
    function paint() {
      const f = filtered(), partial = f.length < all.length;
      const n = Math.min(state.settings.practiceSize, f.length);
      box.say(partial ? U.plural(f.length, 'exercice') + ' sur ' + all.length : 'tous les exercices');
      U.clear(bar);
      bar.appendChild(UI.btn(f.length ? 'S\'entraîner sur ' + U.plural(n, 'question') : 'S\'entraîner', { kind: 'primary', large: true, icon: 'play', disabled: !f.length, onclick: () => A.session.practice(mod, pickForPractice(f, prog, n)) }));
      const failed = all.filter((q) => exStatus(prog.ex[q.id]) === 'retry');
      if (failed.length) bar.appendChild(UI.btn(failed.length > 1 ? 'Refaire mes ' + U.plural(failed.length, 'erreur') : 'Refaire mon erreur', { large: true, icon: 'refresh', onclick: () => A.session.practice(mod, failed.slice(0, 30)) }));
      U.clear(info);
      if (!partial) info.textContent = U.plural(f.length, 'exercice') + ', dont ' + st.ex.ok + ' réussi' + (st.ex.ok > 1 ? 's' : '') + (st.ex.rate != null ? '. Taux de réussite : ' + Math.round(st.ex.rate * 100) + ' %.' : '.');
      else U.append(info, (f.length ? U.plural(f.length, 'exercice') + ' sur ' + all.length + ' avec ces filtres. ' : emptyGroup() ? 'Aucun exercice : cochez au moins une case dans chaque groupe. ' : 'Aucun exercice ne réunit ces choix. '),
        h('button.link-btn', { type: 'button', onclick: () => { off.types.clear(); off.topics.clear(); off.status.clear(); box.sync(); changed(); } }, 'Tout réafficher'));
      listTitle.textContent = partial ? 'Exercices sélectionnés' : 'Tous les exercices';
      U.clear(list);
      f.forEach((q) => {
        const e = prog.ex[q.id], status = exStatus(e);
        list.appendChild(h('button.row-item.exo-row', { type: 'button', onclick: () => A.session.practice(mod, [q]) },
          h('span.exo-state.exo-' + status, { title: { todo: 'Jamais fait', ok: 'Réussi', retry: 'À retravailler' }[status] }, status === 'ok' ? UI.icon('check', 16) : status === 'retry' ? UI.icon('refresh', 15) : null),
          h('div.row-main', h('div.row-title.clamp.md', { html: Q.preview(q, mdo) }),
            h('div.row-sub.row', h('span', A.QT[q.type].label), q.topic ? h('span', q.topic) : null, q.difficulty ? UI.dots(q.difficulty) : null, e && e.n ? h('span.num', e.ok + '/' + e.n + ' réussite' + (e.ok > 1 ? 's' : '')) : null)),
          UI.icon('right', 18)));
      });
      if (!f.length) list.appendChild(h('p.row-item.muted', 'Aucun exercice ne correspond à ces filtres.'));
    }
    paint();
    return h('div.stack-lg', h('section.card.stack', h('h2', 'Entraînement'), box.el, info, bar), h('section.section', listTitle, list));
  }
  /** Sélection d'entraînement : d'abord les exercices ratés, puis jamais faits, puis les plus anciens. */
  function pickForPractice(list, prog, n) {
    const score = (q) => { const e = prog.ex[q.id]; return !e || !e.n ? 1 : e.lastOk ? 2 + (e.last || 0) / 1e13 : 0; };
    return U.shuffle(list).sort((a, b) => score(a) - score(b)).slice(0, n);
  }

  /* ====================== Examen ====================== */
  function tabExamen(mod, prog, st) {
    const all = mod.exercises;
    if (!all.length) return UI.empty({ title: 'Pas d\'examen sans exercices', text: 'L\'examen tire ses questions parmi les exercices du module.', actions: [editLink(mod, 'Ajouter des exercices')] });
    const cfg = S.examConfig(mod);
    const mem = (nav.mem['exam:' + mod.id] = nav.mem['exam:' + mod.id] || { questions: cfg.questions, duration: cfg.duration });
    const live = A.session.examInProgress(mod.id);
    const topics = topicsOf(all), types = typesOf(all);
    const saved = savedSel(prog, 'exam');
    const off = { types: offSet(saved, 'types', types.length > 1 ? types : []), topics: offSet(saved, 'topics', topics.length > 1 ? topics : []) };
    const count = (fn) => all.filter(fn).length;
    const pool = () => all.filter((q) => !off.types.has(q.type) && !off.topics.has(topicOf(q)));
    const changed = () => { saveSel(mod, prog, 'exam', { types: [...off.types], topics: [...off.topics] }); refresh(); };
    const groups = [
      types.length > 1 ? UI.checks('Types de questions', types.map((t) => [t, A.QT[t].label, count((q) => q.type === t)]), off.types, changed) : null,
      topics.length > 1 ? UI.checks('Thèmes', topics.map((t) => [t, t || NO_TOPIC, count((q) => topicOf(q) === t)]), off.topics, changed) : null,
    ].filter(Boolean);
    const box = groups.length ? filterBox(mem, groups) : null;
    const nIn = h('input.field', { type: 'number', min: 1, max: all.length, value: mem.questions, inputmode: 'numeric' });
    const dIn = h('input.field', { type: 'number', min: 1, max: 600, value: mem.duration, inputmode: 'numeric' });
    const avail = h('span');
    nIn.addEventListener('change', () => { mem.questions = U.clamp(Math.round(+nIn.value || 1), 1, Math.max(1, pool().length)); nIn.value = mem.questions; });
    dIn.addEventListener('change', () => { mem.duration = U.clamp(Math.round(+dIn.value || 1), 1, 600); dIn.value = mem.duration; });
    const go = live ? UI.btn('Reprendre l\'examen en cours', { kind: 'primary', large: true, icon: 'play', onclick: () => A.session.exam(mod) })
      : UI.btn('Commencer l\'examen', { kind: 'primary', large: true, icon: 'clock', onclick: () => {
        const p = pool();
        if (!p.length) return;
        // « pool » n'est transmis que si la sélection est réduite : l'examen est alors noté comme tel dans l'historique
        A.session.exam(mod, { questions: Math.min(mem.questions, p.length), duration: mem.duration, pool: p.length < all.length ? new Set(p.map((q) => q.id)) : null });
      } });
    /** Les questions sont tirées parmi les exercices cochés : le nombre proposé ne peut pas les dépasser. */
    function refresh() {
      const p = pool(), partial = p.length < all.length;
      nIn.max = Math.max(1, p.length);
      nIn.value = U.clamp(mem.questions, 1, Math.max(1, p.length)); // le nombre voulu est gardé : il revient si l'on recoche
      const emptyGroup = (types.length > 1 && off.types.size >= types.length) || (topics.length > 1 && off.topics.size >= topics.length);
      avail.textContent = !partial ? all.length + ' disponibles' : p.length ? p.length + ' disponibles avec ces filtres, sur ' + all.length
        : emptyGroup ? 'Aucune question : cochez au moins une case dans chaque groupe.' : 'Aucune question n\'a à la fois un type et un thème cochés.';
      if (box) box.say(partial ? U.plural(p.length, 'question possible', 'questions possibles') + ' sur ' + all.length : 'toutes les questions');
      if (!live) go.disabled = !p.length;
    }
    refresh();
    const passNote = U.fmtNum((cfg.passingScore / 100) * cfg.scale, 1) + '/' + U.fmtNum(cfg.scale, 1);
    const start = h('section.card.stack',
      h('h2', 'Passer un examen'),
      h('p.muted', 'Des questions tirées au hasard, un temps limité, et aucune correction avant la fin. La note est sur ' + U.fmtNum(cfg.scale, 1) + ' ; l\'examen est réussi à partir de ' + passNote + '.'),
      box ? box.el : null,
      h('div.form-row', UI.field('Nombre de questions', nIn, { hint: avail }), UI.field('Durée (minutes)', dIn)),
      h('div.row', go,
        live ? UI.btn('Abandonner', { kind: 'ghost', onclick: () => { A.session.dropExam(mod.id); nav.render({ keepScroll: true }); } }) : null));
    const exams = prog.exams || [];
    let history;
    if (!exams.length) history = h('section.section', h('h2', 'Historique'), h('p.muted', 'Vos notes apparaîtront ici après votre premier examen.'));
    else {
      const pts = exams.slice(-20).map((e) => {
        const g = stats.grade(e.pct, e.scale || 20, e.passing == null ? 50 : e.passing);
        return { label: U.fmtDate(e.at, { short: true }).replace(/ \d{4}$/, ''), value: g.value, text: g.text, tip: '<b>' + g.text + '</b> (' + g.mention + ')<br>' + U.esc(U.fmtDate(e.at, { time: true })) + (e.partial ? '<br>Sélection de questions' : '') };
      });
      history = h('section.section', h('h2', 'Historique'),
        h('div.card', A.chart.line(pts, { max: cfg.scale, threshold: { value: (cfg.passingScore / 100) * cfg.scale, label: 'Seuil de réussite' }, label: 'Notes des examens' })),
        h('div.table-wrap', h('table.data', h('thead', h('tr', h('th', 'Date'), h('th.n', 'Note'), h('th', 'Mention'), h('th.n', 'Questions'), h('th.n', 'Durée'))),
          h('tbody', exams.slice().reverse().slice(0, 12).map((e) => {
            const g = stats.grade(e.pct, e.scale || 20, e.passing == null ? 50 : e.passing);
            return h('tr', h('td', U.fmtDate(e.at, { time: true })), h('td.n', h('strong', g.text)), h('td', h('span.chip' + (g.pass ? '.chip-good' : '.chip-bad'), g.mention)),
              h('td.n', e.partial ? h('span.chip.exam-partial', { title: 'Questions tirées parmi une sélection de types ou de thèmes' }, 'sélection') : null, String(e.n)), h('td.n', U.fmtDur(e.sec)));
          })))));
    }
    return h('div.stack-lg', start, history);
  }

  /* ====================== Progression du module ====================== */
  function tabProgression(mod, prog, st) {
    const tile = (label, value, note, pct) => h('div.card.tile', h('div.tile-label', label), h('div.tile-value.num', value), pct != null ? UI.meter(pct, 'meter-thin') : null, note ? h('div.tile-note', note) : null);
    const best = st.exams.best ? stats.grade(st.exams.best.pct, st.exams.best.scale || 20, st.exams.best.passing == null ? 50 : st.exams.best.passing) : null;
    const c = st.cards;
    // mémorisation : les cartes « déjà connues » comptent comme sues, les cartes ignorées ne comptent pas
    const memoNote = !c.all ? 'pas de cartes' : !c.total ? 'toutes les cartes sont ignorées'
      : c.mastered + ' maîtrisée' + (c.mastered > 1 ? 's' : '') + (c.marked ? ', ' + c.marked + ' déjà connue' + (c.marked > 1 ? 's' : '') : '') + ' sur ' + c.total + (c.ignored ? ' (' + U.plural(c.ignored, 'ignorée') + ')' : '');
    const tiles = h('div.tiles',
      tile('Cours', st.course.total ? st.course.read + ' / ' + st.course.total : '–', st.course.total ? 'parties lues' : 'pas de cours', st.course.total ? st.course.read / st.course.total : null),
      tile('Mémorisation', c.total ? Math.round(c.mastery * 100) + ' %' : '–', memoNote, c.total ? c.mastery : null),
      tile('Exercices', st.ex.total ? st.ex.ok + ' / ' + st.ex.total : '–', st.ex.rate != null ? 'réussis, ' + Math.round(st.ex.rate * 100) + ' % de bonnes réponses' : st.ex.total ? 'réussis' : 'pas d\'exercices', st.ex.total ? st.ex.ok / st.ex.total : null),
      tile('Meilleure note', best ? best.text : '–', best ? best.mention + ', ' + U.plural(st.exams.n, 'examen') : 'aucun examen passé'));
    const out = h('div.stack-lg', tiles);
    if (c.total) out.appendChild(h('section.card.stack', h('h2', 'État des cartes'), A.chart.segments(stageParts(c)),
      c.ignored ? h('p.muted.small', U.plural(c.ignored, 'carte ignorée', 'cartes ignorées') + ' : ' + (c.ignored > 1 ? 'elles ne sont pas comptées.' : 'elle n\'est pas comptée.')) : null));
    const topics = stats.topics(mod, prog).filter((t) => t.total);
    if (topics.length > 1 || (topics.length === 1 && topics[0].n)) {
      const done = topics.filter((t) => t.n).sort((a, b) => a.ok / a.n - b.ok / b.n);
      const todo = topics.filter((t) => !t.n);
      out.appendChild(h('section.card.stack', h('h2', 'Réussite par thème'), h('p.muted.small', 'Du thème le plus fragile au plus solide, d\'après vos réponses aux exercices.'),
        h('div.topic-bars', done.map((t) => h('div.topic-row', h('span.topic-name', t.topic), UI.meter(t.ok / t.n), h('span.num.topic-val', Math.round((t.ok / t.n) * 100) + ' %'))),
          todo.map((t) => h('div.topic-row.topic-todo', h('span.topic-name', t.topic), h('span.small.muted', 'pas encore travaillé'), h('span'))))));
    }
    out.appendChild(h('section.card.stack', h('h2', 'Temps passé'), h('p', h('strong.num', st.time ? U.fmtDur(st.time) : 'Aucun pour l\'instant'), st.last ? h('span.muted', ', dernière séance ' + U.fmtAgo(st.last) + '.') : null),
      h('div.row', UI.btn('Réinitialiser ma progression', { kind: 'danger', small: true, icon: 'refresh', onclick: () => A.actions.resetProgress(mod) }))));
    return out;
  }
})((globalThis.A = globalThis.A || {}));
