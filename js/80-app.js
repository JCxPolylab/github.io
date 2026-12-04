/* Ardoise — coquille de l'appli : navigation, accueil, bibliothèque, suivi global, réglages. */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store, S = A.schema;
  const state = A.state;
  const V = (A.views = {});

  /* ---------- statistiques ---------- */
  const stats = (A.stats = {});
  stats.module = function (mod, prog, now = Date.now()) {
    prog = prog || St.prog(mod.id);
    const course = { total: mod.course.length, read: mod.course.filter((s) => prog.course[s.id]).length };
    const cards = A.srs.summary(mod, prog, now);
    let tried = 0, okN = 0, attempts = 0, okAttempts = 0, failed = 0;
    for (const q of mod.exercises) {
      const e = prog.ex[q.id];
      if (!e || !e.n) continue;
      tried++; attempts += e.n; okAttempts += e.ok || 0;
      if (e.best >= 0.999) okN++;
      if (!e.lastOk) failed++;
    }
    const ex = { total: mod.exercises.length, tried, ok: okN, failed, rate: attempts ? okAttempts / attempts : null, attempts };
    const list = prog.exams || [];
    const exams = { n: list.length, last: list[list.length - 1] || null, best: list.reduce((b, e) => (!b || e.pct > b.pct ? e : b), null) };
    const parts = [];
    if (course.total) parts.push(course.read / course.total);
    if (cards.total) parts.push(cards.mastery);
    if (ex.total) parts.push(okN / ex.total);
    return { course, cards, ex, exams, overall: parts.length ? U.sum(parts) / parts.length : 0, time: prog.time || 0, last: prog.last || 0 };
  };
  /** Réussite par thème d'exercice. */
  stats.topics = function (mod, prog) {
    const map = new Map();
    for (const q of mod.exercises) {
      const e = prog.ex[q.id];
      const t = q.topic || 'Sans thème';
      const row = map.get(t) || { topic: t, n: 0, ok: 0, total: 0 };
      row.total++;
      if (e && e.n) { row.n += e.n; row.ok += e.ok || 0; }
      map.set(t, row);
    }
    return [...map.values()];
  };
  stats.week = function (days = 7) {
    const out = { n: 0, ok: 0, s: 0, active: 0 };
    for (let i = 0; i < days; i++) {
      const d = state.activity.days[U.dayKey(U.addDays(Date.now(), -i))];
      if (d) { out.n += d.n || 0; out.ok += d.ok || 0; out.s += d.s || 0; if (d.n) out.active++; }
    }
    return out;
  };
  /** Note sur le barème et mention, à la française. */
  stats.grade = function (pct, scale = 20, passing = 50) {
    const v = Math.round((pct / 100) * scale * 2) / 2; // au demi-point
    const mention = pct >= 80 ? 'Très bien' : pct >= 70 ? 'Bien' : pct >= 60 ? 'Assez bien' : pct >= passing ? 'Passable' : 'Insuffisant';
    return { value: v, text: U.fmtNum(v, 1) + '/' + U.fmtNum(scale, 1), mention, pass: pct >= passing };
  };

  /* ---------- navigation ---------- */
  const NAV = [
    ['accueil', 'Accueil', 'home'], ['modules', 'Modules', 'modules'], ['progression', 'Progression', 'chart'],
    ['atelier', 'Atelier', 'atelier'], ['reglages', 'Réglages', 'settings'],
  ];
  const TABS = ['cours', 'memoriser', 'exercices', 'examen', 'progression', 'classement'];
  // version en ligne : défis, classements, profils et administration (vues de 86-compte.js et 87-defis.js)
  const ONLINE_VIEWS = ['defis', 'classements', 'profil', 'admin'];
  const nav = (A.nav = { route: { view: 'accueil' }, mem: {} });
  nav.parse = function (hash) {
    const s = String(hash || '').replace(/^#/, '');
    let m;
    if ((m = /^m-([a-z]+)-(.+)$/.exec(s)) && TABS.includes(m[1])) return { view: 'module', tab: m[1], id: m[2] };
    if ((m = /^edition-(.+)$/.exec(s))) return { view: 'edition', id: m[1] };
    if ((m = /^joueur-([0-9a-f-]{36})$/.exec(s)) && A.online.active) return { view: 'joueur', id: m[1] };
    if (ONLINE_VIEWS.includes(s) && A.online.active) return { view: s };
    if (['accueil', 'modules', 'progression', 'atelier', 'importer', 'ia', 'format', 'reglages', 'seance'].includes(s)) return { view: s };
    return { view: 'accueil' };
  };
  nav.hrefModule = (id, tab) => '#m-' + (tab || 'cours') + '-' + id;
  nav.go = function (hash, o = {}) {
    hash = hash.replace(/^#/, '');
    if (location.hash.replace(/^#/, '') === hash) { nav.render(); return; }
    if (o.replace) { try { history.replaceState(null, '', '#' + hash); } catch (e) { location.hash = hash; return; } nav.render(); }
    else location.hash = hash;
  };
  let leaveHook = null;
  /** Une vue peut demander à être prévenue quand on la quitte (temps de lecture, brouillon…). */
  nav.onLeave = (fn) => { leaveHook = fn; };
  nav.guard = null; // fonction renvoyant un message si des modifications seraient perdues

  nav.render = function (o = {}) {
    const main = document.getElementById('main');
    if (!main || !state.ready) return;
    let route = nav.parse(location.hash);
    if (route.view === 'seance') {
      if (A.session && A.session.active) return;
      route = nav.route && nav.route.view !== 'seance' ? nav.route : { view: 'accueil' };
      try { history.replaceState(null, '', nav.hashOf(route)); } catch (e) { /* sans importance */ }
    }
    if (A.session && A.session.active && !o.keepSession) A.session.dismiss();
    if (leaveHook) { const fn = leaveHook; leaveHook = null; try { fn(); } catch (e) { console.error(e); } }
    if (route.view === 'module' && !state.modules[route.id]) { UI.toast('Ce module est introuvable.', { kind: 'bad' }); route = { view: 'modules' }; try { history.replaceState(null, '', '#modules'); } catch (e) { /* idem */ } }
    const same = nav.route && nav.hashOf(nav.route) === nav.hashOf(route);
    const scroll = o.keepScroll && same ? main.scrollTop : 0;
    nav.route = route;
    const top = route.view === 'module' || route.view === 'edition' ? 'modules' : ['importer', 'ia', 'format'].includes(route.view) ? 'atelier'
      : ['classements', 'profil', 'joueur'].includes(route.view) ? 'defis' : route.view === 'admin' ? 'reglages' : route.view;
    document.querySelectorAll('.nav-item').forEach((a) => (a.dataset.view === top ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    let node;
    try {
      node = (V[route.view] || V.accueil)(route);
    } catch (e) {
      console.error(e);
      node = h('div.page', UI.empty({ title: 'Cette page n\'a pas pu s\'afficher', text: String(e && e.message ? e.message : e), actions: [UI.btn('Retour à l\'accueil', { href: '#accueil' })] }));
    }
    const mod = route.view === 'module' ? state.modules[route.id] : null;
    document.title = (mod ? mod.title + ' – ' : '') + 'Ardoise';
    main.replaceChildren(node);
    main.scrollTop = scroll;
    renderRailFoot();
  };
  nav.hashOf = (r) => (r.view === 'module' ? nav.hrefModule(r.id, r.tab) : r.view === 'edition' ? '#edition-' + r.id : r.view === 'joueur' ? '#joueur-' + r.id : '#' + r.view);
  nav.refresh = U.debounce(() => {
    if (!state.ready || (A.session && A.session.active) || UI.modalOpen()) return;
    if (nav.route && nav.route.view === 'edition') return;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && document.getElementById('main').contains(a)) return;
    nav.render({ keepScroll: true });
  }, 120);

  function renderRailFoot() {
    const foot = document.getElementById('rail-foot');
    if (!foot) return;
    const streak = St.streak(), today = St.today();
    U.clear(foot);
    if (A.online.active && A.social) A.social.railFoot(foot, { streak, today });
    if (A.online.active) {
      foot.appendChild(h('div.rail-stat', UI.icon('target', 18), h('span', h('strong', String(today.n)), ' / ' + state.settings.goal + ' réponses aujourd\'hui')));
      const off = A.online.offline || state.sync.error;
      foot.appendChild(h('div.rail-stat', { title: off ? 'Le serveur ne répond pas : vos données sont gardées sur cet appareil.' : 'Modules partagés et progression synchronisés avec le serveur' },
        UI.icon(off ? 'device' : 'cloud', 18), h('span', off ? 'Hors ligne' : 'Synchronisé')));
      return;
    }
    foot.appendChild(h('div.rail-stat', UI.icon('flame', 18), h('span', streak ? ['Série de ', h('strong', U.plural(streak, 'jour'))] : 'Pas encore de série')));
    foot.appendChild(h('div.rail-stat', UI.icon('target', 18), h('span', h('strong', String(today.n)), ' / ' + state.settings.goal + ' réponses aujourd\'hui')));
    foot.appendChild(h('div.rail-stat', { title: state.mode === 'cloud' ? 'Modules et progression enregistrés dans votre compte Claude' : 'Données enregistrées dans ce navigateur' },
      UI.icon(state.mode === 'cloud' ? 'cloud' : 'device', 18), h('span', state.mode === 'cloud' ? (state.sync.error ? 'Synchronisation en attente' : 'Synchronisé') : 'Enregistré sur cet appareil')));
  }
  A.renderRailFoot = renderRailFoot;
  A.shell = function () {
    const app = document.getElementById('app');
    U.clear(app);
    const items = A.online.active ? NAV.slice(0, 3).concat([['defis', 'Défis', 'trophy']], NAV.slice(3)) : NAV;
    const navEl = h('nav.nav', { 'aria-label': 'Navigation principale' }, items.map(([view, label, ic]) => h('a.nav-item', { href: '#' + view, dataset: { view } }, UI.icon(ic, 22), h('span', label), view === 'defis' ? h('span.nav-badge#nav-badge', { hidden: true }) : null)));
    app.appendChild(h('aside.rail', h('a.brand', { href: '#accueil', 'aria-label': 'Ardoise, accueil' }, UI.logo(), h('span.brand-name', 'Ardoise')), navEl, h('div.rail-foot#rail-foot')));
    app.appendChild(h('main.main#main', { tabindex: '-1' }));
  };

  /* ---------- carte de module, façon cahier ---------- */
  function moduleMenu(mod, anchor) {
    const ro = state.readOnlyModules, mine = St.canEdit(mod.id);
    UI.menu(anchor, [
      { label: 'Ouvrir', icon: 'book', onclick: () => nav.go(nav.hrefModule(mod.id)) },
      mine ? { label: 'Modifier', icon: 'pencil', onclick: () => nav.go('#edition-' + mod.id) } : null,
      ro ? null : { label: 'Dupliquer', icon: 'copy', onclick: () => A.actions.duplicate(mod) },
      { label: 'Exporter (JSON)', icon: 'download', onclick: () => A.actions.exportModule(mod) },
      'sep',
      { label: 'Réinitialiser ma progression', icon: 'refresh', onclick: () => A.actions.resetProgress(mod) },
      mine ? { label: 'Supprimer', icon: 'trash', danger: true, onclick: () => A.actions.remove(mod) } : null,
    ]);
  }
  A.moduleMenu = moduleMenu;
  function cahier(mod) {
    const st = stats.module(mod);
    const meta = [];
    if (mod.course.length) meta.push(U.plural(mod.course.length, 'partie'));
    if (mod.cards.length) meta.push(U.plural(mod.cards.length, 'carte'));
    if (mod.exercises.length) meta.push(U.plural(mod.exercises.length, 'exercice'));
    const author = A.online.active ? A.online.author(mod.id) : null;
    if (author && author.pseudo) meta.push('par ' + (A.online.me && author.id === A.online.me.id ? 'vous' : author.pseudo));
    const el = h('article.cahier', { dataset: { hue: mod.color } },
      h('a.cahier-cover', { href: nav.hrefModule(mod.id, (St.prog(mod.id).pos || {}).tab || 'cours') },
        h('span.cahier-spine', { 'aria-hidden': 'true' }),
        h('div.cahier-label',
          h('span.cahier-icon', { 'aria-hidden': 'true' }, mod.icon),
          h('div.cahier-titles', h('h3', mod.title), h('p', [mod.subject, mod.level].filter(Boolean).join(', ') || 'Module'))),
        h('p.cahier-meta', meta.join(', ') || 'Module vide'),
        h('div.cahier-progress', UI.meter(st.overall), h('span.num', Math.round(st.overall * 100) + ' %')),
        st.cards.due ? h('span.cahier-due', U.plural(st.cards.due, 'carte') + ' à réviser') : null),
      UI.iconBtn('more', 'Actions pour ' + mod.title, (e) => moduleMenu(mod, e.currentTarget), { class: 'cahier-menu' }));
    return el;
  }
  A.cahier = cahier;

  /* ---------- actions sur les modules ---------- */
  A.actions = {
    exportModule(mod) { UI.download(mod.id + '.json', S.stringify(mod)); },
    duplicate(mod) {
      const copy = U.clone(mod);
      copy.id = St.uniqueId(mod.id + '-copie');
      copy.title = mod.title + ' (copie)';
      delete copy.demo; delete copy.createdAt;
      St.saveModule(copy);
      UI.toast('Module dupliqué.');
      nav.go('#edition-' + copy.id);
    },
    async resetProgress(mod) {
      if (!(await UI.confirm({ title: 'Réinitialiser la progression ?', text: 'Votre avancement sur « ' + mod.title + ' » (cours lus, cartes, exercices, examens) sera effacé, ainsi que vos cartes mises de côté et vos filtres. Le module lui-même est conservé.', ok: 'Réinitialiser', danger: true }))) return;
      St.resetProgress(mod.id);
      UI.toast('Progression réinitialisée.');
      nav.render({ keepScroll: true });
    },
    async remove(mod) {
      const text = A.online.active ? '« ' + mod.title + ' » sera retiré pour tous les joueurs, avec ses classements. Pensez à l\'exporter si vous voulez le garder.'
        : '« ' + mod.title + ' » et votre progression associée seront supprimés. Pensez à l\'exporter si vous voulez le garder.';
      if (!(await UI.confirm({ title: 'Supprimer ce module ?', text, ok: 'Supprimer', danger: true }))) return;
      const backup = U.clone(mod), prog = U.clone(state.progress[mod.id]);
      St.deleteModule(mod.id);
      if (nav.route.view !== 'modules') nav.go('#modules'); else nav.render();
      UI.toast('Module supprimé.', { action: { label: 'Annuler', fn: () => { St.saveModule(backup, { keepDate: true }); if (prog) { state.progress[mod.id] = prog; St.saveProg(mod.id); } nav.render(); } } });
    },
  };

  /* ---------- accueil ---------- */
  function activityBars(days = 14) {
    const data = [];
    for (let i = days - 1; i >= 0; i--) {
      const t = U.addDays(Date.now(), -i), d = state.activity.days[U.dayKey(t)] || { n: 0, ok: 0 };
      const date = new Date(t);
      data.push({ label: i % 2 === 0 || days <= 7 ? String(date.getDate()) : '', value: d.n, tip: '<b>' + U.esc(U.fmtDate(t, { weekday: true })) + '</b><br>' + (d.n ? U.plural(d.n, 'réponse') + ', ' + Math.round((d.ok / d.n) * 100) + ' % justes' : 'aucune activité') });
    }
    return A.chart.bars(data, { label: 'Réponses par jour sur ' + days + ' jours', height: 150 });
  }
  A.activityBars = activityBars;

  /** Documents de la base qui n'ont pas pu être lus comme des modules (écrits de l'extérieur avec une erreur). */
  function unreadableNotice() {
    const ids = state.readOnlyModules ? [] : Object.keys(state.unreadable);
    if (!ids.length) return null;
    return UI.notice([
      h('strong', ids.length > 1 ? ids.length + ' modules de la base n\'ont pas pu être lus. ' : 'Un module de la base n\'a pas pu être lu. '),
      ids.slice(0, 6).map((id) => '« ' + id + ' » : ' + state.unreadable[id].join(' ; ')).join(' — '),
      ' Réimportez-le depuis l\'Atelier pour voir le détail des erreurs.',
    ], 'warn');
  }

  function welcome() {
    if (A.online.active && A.social) return A.social.welcome(unreadableNotice());
    const ro = state.readOnlyModules;
    return h('div.page.page-narrow',
      h('header.page-head', h('div', h('h1', 'Bienvenue sur Ardoise'), h('p', 'Un seul moteur pour tous vos sujets : chaque module apporte son cours, ses cartes à mémoriser, ses exercices et son examen.'))),
      unreadableNotice(),
      h('div.empty',
        h('h3', ro ? 'Aucun module pour l\'instant' : 'Commencez par ajouter un module'),
        h('p', ro ? 'La personne qui partage cette page n\'a pas encore ajouté de module.' : 'Installez les deux modules de démonstration pour essayer toutes les fonctions, ou créez le vôtre.'),
        ro ? null : h('div.row',
          UI.btn('Installer les modules de démonstration', { kind: 'primary', icon: 'download', onclick: () => { const n = St.installDemos(); UI.toast(n ? U.plural(n, 'module installé', 'modules installés') + '.' : 'Les modules de démonstration sont déjà installés.'); nav.render(); } }),
          UI.btn('Créer un module', { icon: 'plus', href: '#edition-nouveau' }),
          UI.btn('Importer', { icon: 'upload', href: '#importer' }))));
  }

  V.accueil = function () {
    const mods = St.list();
    if (!mods.length) return welcome();
    const now = Date.now();
    const rows = mods.map((m) => ({ mod: m, st: stats.module(m, null, now) }));
    const due = rows.filter((r) => r.st.cards.due > 0).sort((a, b) => b.st.cards.due - a.st.cards.due);
    const totalDue = U.sum(due, (r) => r.st.cards.due);
    const today = St.today(), goal = state.settings.goal, streak = St.streak();

    // « À réviser » : l'essentiel de la journée
    const todo = h('section.card.todo');
    if (totalDue) {
      todo.appendChild(h('div.todo-head', h('div', h('h2', U.plural(totalDue, 'carte') + ' à réviser'), h('p.muted', 'Revoir une carte juste avant de l\'oublier, c\'est ce qui l\'ancre durablement.')),
        UI.btn('Réviser maintenant', { kind: 'primary', large: true, icon: 'play', onclick: () => A.session.memorize(due[0].mod, 'review') })));
      todo.appendChild(h('div.rows', due.slice(0, 5).map((r) => h('div.row-item', { dataset: { hue: r.mod.color } },
        h('span.mod-dot', { 'aria-hidden': 'true' }, r.mod.icon),
        h('div.row-main', h('div.row-title', r.mod.title), h('div.row-sub', U.plural(r.st.cards.due, 'carte') + ' à réviser')),
        UI.btn('Réviser', { small: true, kind: 'soft', onclick: () => A.session.memorize(r.mod, 'review') })))));
    } else {
      const next = rows.filter((r) => r.st.cards.nextDue).sort((a, b) => a.st.cards.nextDue - b.st.cards.nextDue)[0];
      const fresh = rows.filter((r) => r.st.cards.new > 0).sort((a, b) => b.st.last - a.st.last)[0];
      todo.appendChild(h('div.todo-head', h('div', h('h2', 'Aucune carte à réviser'),
        h('p.muted', next ? 'Prochaine révision ' + U.fmtIn(next.st.cards.nextDue - now) + ' (' + next.mod.title + ').' : 'Apprenez de nouvelles cartes pour lancer le cycle de révision.')),
        fresh ? UI.btn('Apprendre de nouvelles cartes', { kind: 'primary', large: true, icon: 'play', onclick: () => A.session.memorize(fresh.mod, 'learn') }) : null));
      if (fresh) todo.appendChild(h('p.small.muted', U.plural(fresh.st.cards.new, 'carte nouvelle', 'cartes nouvelles') + ' dans « ' + fresh.mod.title + ' ».'));
    }

    const side = h('section.card.day',
      h('div.day-top',
        h('div.day-goal', UI.ring(today.n / goal, { size: 76, stroke: 8, text: String(today.n), fontSize: '1.25rem', label: today.n + ' réponses sur ' + goal }), h('div', h('div.tile-label', 'Objectif du jour'), h('div', h('strong.num', today.n + ' / ' + goal), ' réponses'), h('div.tile-note', today.n >= goal ? 'Objectif atteint.' : 'Encore ' + (goal - today.n) + '.'))),
        h('div.day-streak', UI.icon('flame', 26), h('div', h('div.tile-label', 'Série'), h('div', h('strong.num', U.plural(streak, 'jour'))), h('div.tile-note', streak ? 'Revenez demain pour la prolonger.' : 'Répondez à une question pour la lancer.')))),
      h('div', h('div.tile-label', { style: { marginBottom: '6px' } }, 'Réponses par jour, 14 derniers jours'), activityBars(14)));

    const recent = rows.slice().sort((a, b) => (b.st.last || b.mod.updatedAt || 0) - (a.st.last || a.mod.updatedAt || 0)).slice(0, 6);
    return h('div.page',
      h('header.page-head', h('div', h('h1', (() => { const who = state.settings.name || (A.online.active && A.online.me ? A.online.me.pseudo : ''); return who ? 'Bonjour ' + who : 'Bonjour'; })()), h('p', U.fmtDate(now, { weekday: true }).replace(/^./, (c) => c.toUpperCase())))),
      h('div.grid-2', todo, side),
      h('section.section',
        h('div.section-head', h('h2', 'Vos modules'), h('a', { href: '#modules' }, 'Tout afficher')),
        h('div.cahiers', recent.map((r) => cahier(r.mod)))));
  };

  /* ---------- bibliothèque ---------- */
  V.modules = function () {
    const mem = (nav.mem.modules = nav.mem.modules || { q: '', subject: '' });
    const all = St.list();
    const ro = state.readOnlyModules;
    const subjects = [...new Set(all.map((m) => m.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const grid = h('div.cahiers');
    const search = h('input.field', { type: 'search', placeholder: 'Rechercher un module', value: mem.q, 'aria-label': 'Rechercher un module' });
    const chips = h('div.row');
    function paint() {
      const q = U.norm(mem.q);
      const list = all.filter((m) => (!mem.subject || m.subject === mem.subject) && (!q || U.norm([m.title, m.subject, m.level, m.description, (m.tags || []).join(' ')].join(' ')).includes(q)));
      U.clear(grid);
      if (!list.length) grid.appendChild(h('p.muted', all.length ? 'Aucun module ne correspond à cette recherche.' : 'Aucun module.'));
      list.forEach((m) => grid.appendChild(cahier(m)));
      U.clear(chips);
      if (subjects.length > 1) {
        chips.appendChild(h('button.chip', { type: 'button', 'aria-pressed': mem.subject ? 'false' : 'true', onclick: () => { mem.subject = ''; paint(); } }, 'Toutes les matières'));
        subjects.forEach((s) => chips.appendChild(h('button.chip', { type: 'button', 'aria-pressed': mem.subject === s ? 'true' : 'false', onclick: () => { mem.subject = mem.subject === s ? '' : s; paint(); } }, s)));
      }
    }
    search.addEventListener('input', () => { mem.q = search.value; paint(); });
    paint();
    if (!all.length) return V.accueil();
    return h('div.page',
      h('header.page-head', h('div', h('h1', 'Modules'), h('p', U.plural(all.length, 'module') + (ro ? ', en lecture seule.' : '. Chacun s\'ajoute, se modifie et s\'exporte sans toucher à l\'appli.'))),
        ro ? null : h('div.page-actions', UI.btn('Importer', { icon: 'upload', href: '#importer' }), UI.btn('Nouveau module', { kind: 'primary', icon: 'plus', href: '#edition-nouveau' }))),
      unreadableNotice(),
      all.length > 3 ? h('div.stack', h('div.search', search), chips) : null,
      grid);
  };

  /* ---------- suivi global ---------- */
  V.progression = function () {
    const mods = St.list();
    const w = stats.week(7), streak = St.streak();
    const totalTime = U.sum(Object.values(state.progress), (p) => p.time || 0);
    const tile = (label, value, note) => h('div.card.tile', h('div.tile-label', label), h('div.tile-value.num', value), note ? h('div.tile-note', note) : null);
    const rows = mods.map((m) => {
      const st = stats.module(m);
      const g = st.exams.last ? stats.grade(st.exams.last.pct, st.exams.last.scale || 20, st.exams.last.passing == null ? 50 : st.exams.last.passing) : null;
      return h('tr', { dataset: { hue: m.color } },
        h('td', h('a.mod-link', { href: nav.hrefModule(m.id, 'progression') }, h('span.mod-dot', { 'aria-hidden': 'true' }, m.icon), h('span', m.title))),
        h('td.n', st.course.total ? st.course.read + '/' + st.course.total : '–'),
        h('td.n', st.cards.total ? Math.round(st.cards.mastery * 100) + ' %' : '–'),
        h('td.n', st.ex.total ? st.ex.ok + '/' + st.ex.total : '–'),
        h('td.n', g ? g.text : '–'),
        h('td.n', st.time ? U.fmtDur(st.time) : '–'),
        h('td', { style: { minWidth: '110px' } }, UI.meter(st.overall)));
    });
    return h('div.page',
      h('header.page-head', h('div', h('h1', 'Progression'), h('p', 'Votre régularité et votre avancement sur l\'ensemble des modules.'))),
      h('div.tiles',
        tile('Série en cours', U.plural(streak, 'jour'), streak ? 'Jours d\'affilée avec au moins une réponse' : 'Aucune activité aujourd\'hui ni hier'),
        tile('Réponses sur 7 jours', String(w.n), w.active + ' jour' + (w.active > 1 ? 's' : '') + ' actif' + (w.active > 1 ? 's' : '')),
        tile('Réussite sur 7 jours', w.n ? Math.round((w.ok / w.n) * 100) + ' %' : '–', w.n ? w.ok + ' bonnes réponses' : 'Pas encore de réponse'),
        tile('Temps de travail total', totalTime ? U.fmtDur(totalTime) : '–', 'Dont ' + U.fmtDur(w.s) + ' cette semaine')),
      h('div.grid-2',
        h('section.card.stack', h('h2', 'Réponses par jour'), h('p.muted.small', '14 derniers jours'), activityBars(14)),
        h('section.card.stack', h('h2', 'Régularité'), h('p.muted.small', '16 dernières semaines, du lundi au dimanche'), h('div.heat-wrap', A.chart.heat(state.activity.days, 16)),
          h('div.legend', h('span', h('i', { style: { background: 'var(--surface-3)' } }), 'Aucune réponse'), h('span', h('i', { style: { background: 'var(--acc-ink)' } }), '50 réponses et plus')))),
      h('section.section',
        h('h2', 'Par module'),
        mods.length ? h('div.table-wrap', h('table.data', h('thead', h('tr', h('th', 'Module'), h('th.n', 'Cours lus'), h('th.n', 'Mémorisation'), h('th.n', 'Exercices réussis'), h('th.n', 'Dernier examen'), h('th.n', 'Temps'), h('th', 'Avancement'))), h('tbody', rows)))
          : UI.empty({ title: 'Aucun module', text: 'Ajoutez un module pour suivre votre progression.', actions: [UI.btn('Voir l\'atelier', { href: '#atelier' })] })));
  };

  /* ---------- réglages ---------- */
  A.applyTheme = function () {
    const t = state.settings.theme, root = document.documentElement;
    if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
    else if (A.themeSetByApp) root.removeAttribute('data-theme');
    A.themeSetByApp = t === 'light' || t === 'dark';
    root.style.setProperty('--text-scale', { s: '0.94', m: '1', l: '1.1' }[state.settings.textSize] || '1');
  };
  V.reglages = function () {
    const s = state.settings;
    const set = (k, v) => { s[k] = v; St.saveSettings(); A.applyTheme(); renderRailFoot(); };
    const numField = (label, key, min, max, hint) => {
      const input = h('input.field', { type: 'number', min, max, value: s[key], inputmode: 'numeric' });
      input.addEventListener('change', () => { const v = U.clamp(Math.round(+input.value || min), min, max); input.value = v; set(key, v); });
      return UI.field(label, input, { hint });
    };
    const name = h('input.field', { type: 'text', value: s.name || '', placeholder: 'Facultatif', maxlength: 30 });
    name.addEventListener('change', () => set('name', name.value.trim()));
    const storageText = state.mode === 'online' ? 'Les modules sont partagés avec tous les joueurs de ce serveur ; votre progression est enregistrée sur le serveur et sur cet appareil.'
      : state.mode === 'cloud'
      ? (state.userCloud ? 'Vos modules et votre progression sont enregistrés dans votre compte Claude : vous les retrouvez sur tous vos appareils.' : 'Les modules viennent de la page partagée ; votre progression est enregistrée sur cet appareil.')
      : state.storage === 'memory' ? 'Ce navigateur refuse l\'enregistrement local : vos données seront perdues à la fermeture. Exportez une sauvegarde.'
      : 'Vos données sont enregistrées dans ce navigateur, sur cet appareil. Exportez une sauvegarde pour les transférer ou les mettre à l\'abri.';
    const install = h('div');
    const desktop = A.caps.desktop;
    if (desktop && desktop.install) {
      desktop.install.state().then((st) => {
        if (st === 'available') install.appendChild(h('div.switch-row', h('div', h('div.form-label', 'Application de bureau'), h('div.form-hint', 'Installez Ardoise sur cet ordinateur, avec sa propre fenêtre et son icône.')),
          UI.btn('Installer', { icon: 'download', onclick: () => desktop.install.request().then((r) => { if (r === 'installed') UI.toast('Installation lancée.'); else if (r === 'failed' || r === 'unavailable') UI.toast('L\'installation n\'a pas pu démarrer.', { kind: 'bad' }); }).catch(() => UI.toast('L\'installation n\'a pas pu démarrer.', { kind: 'bad' })) })));
        else if (st === 'installed') install.appendChild(h('p.form-hint', 'Ardoise est installée comme application sur cet ordinateur.'));
      }).catch(() => {});
    }
    // même réglage que la case « Saisie au clavier » de l'onglet Mémoriser et que le menu d'une séance
    const typingSeg = UI.seg([['on', 'Oui'], ['off', 'Non']], s.typing !== false ? 'on' : 'off', (v) => set('typing', v === 'on'), 'Saisie au clavier');
    typingSeg.classList.add('seg-keep');
    return h('div.page.page-narrow',
      h('header.page-head', h('div', h('h1', 'Réglages'))),
      A.online.active && A.social ? A.social.accountCard() : null,
      h('section.card.stack',
        h('h2', 'Apparence'),
        h('div.switch-row', h('div', h('div.form-label', 'Thème'), h('div.form-hint', 'Clair comme un cahier, ou sombre comme une ardoise.')), UI.seg([['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']], s.theme, (v) => set('theme', v), 'Thème')),
        h('div.switch-row', h('div', h('div.form-label', 'Taille du texte')), UI.seg([['s', 'Petit'], ['m', 'Normal'], ['l', 'Grand']], s.textSize, (v) => set('textSize', v), 'Taille du texte')),
        UI.field('Votre prénom', name, { hint: A.online.active ? 'Affiché sur votre page d\'accueil à la place de votre pseudo ; les autres joueurs ne voient que le pseudo.' : 'Affiché sur la page d\'accueil.' })),
      h('section.card.stack',
        h('h2', 'Rythme de travail'),
        h('div.form-row',
          numField('Objectif quotidien', 'goal', 5, 300, 'Nombre de réponses par jour.'),
          numField('Nouvelles cartes par séance', 'newCards', 1, 20, 'Cinq est un bon rythme.'),
          numField('Cartes par révision', 'reviewMax', 5, 100),
          numField('Questions par entraînement', 'practiceSize', 3, 50))),
      h('section.card.stack',
        h('h2', 'Mémorisation'),
        h('div.switch-row', h('div', h('div.form-label', 'Saisie au clavier'), h('div.form-hint', 'Écrire la réponse des cartes qui s\'y prêtent. Sur « Non », vous retournez la carte et dites vous-même si vous saviez.')), typingSeg)),
      h('section.card.stack',
        h('h2', 'Données'),
        UI.notice(storageText, state.mode === 'local' && state.storage === 'memory' ? 'warn' : null, state.mode === 'local' ? 'device' : 'cloud'),
        h('div.switch-row', h('div', h('div.form-label', 'Sauvegarde complète'), h('div.form-hint', 'Tous les modules, la progression et les réglages dans un seul fichier.')),
          h('div.row', UI.btn('Exporter', { icon: 'download', onclick: () => UI.download('ardoise-sauvegarde-' + U.dayKey() + '.json', JSON.stringify(St.exportBackup(), null, 1)) }), UI.btn('Restaurer', { icon: 'upload', href: '#importer' }))),
        state.readOnlyModules || (A.online.active && !(A.online.me && A.online.me.is_admin)) ? null : h('div.switch-row', h('div', h('div.form-label', 'Modules de démonstration'), h('div.form-hint', 'Dérivation (maths) et électricité (physique).')),
          UI.btn('Réinstaller', { onclick: () => { const n = St.installDemos(); UI.toast(n ? U.plural(n, 'module installé', 'modules installés') + '.' : 'Ils sont déjà installés.'); } })),
        install,
        h('div.switch-row', h('div', h('div.form-label', A.online.active ? 'Effacer ma progression' : 'Tout effacer'), h('div.form-hint', A.online.active ? 'Efface votre progression, votre activité et vos réglages. Les modules partagés et vos points restent.' : state.readOnlyModules ? 'Efface votre progression et vos réglages.' : 'Supprime tous les modules, la progression et les réglages.')),
          UI.btn('Effacer', { kind: 'danger', icon: 'trash', onclick: async () => {
            if (!(await UI.confirm({ title: 'Tout effacer ?', text: 'Cette action supprime définitivement vos données Ardoise. Exportez une sauvegarde avant si vous voulez pouvoir revenir en arrière.', ok: 'Tout effacer', danger: true }))) return;
            if (state.readOnlyModules) { Object.keys(state.progress).forEach((id) => St.resetProgress(id)); } else St.wipe();
            UI.toast('Données effacées.');
            nav.go('#accueil');
          } }))),
      h('section.card.stack',
        h('h2', 'À propos'),
        h('p.muted', 'Ardoise, moteur de révision générique. Format de module « ' + S.FORMAT + ' », version ' + S.VERSION + '. Formules affichées avec KaTeX.'),
        h('div.row', UI.btn('Format des modules', { icon: 'file', href: '#format' }), UI.btn('Créer avec une IA', { icon: 'sparkle', href: '#ia' }))));
  };
})((globalThis.A = globalThis.A || {}));
