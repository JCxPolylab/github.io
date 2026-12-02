/* Ardoise — version en ligne : défis entre amis, défi de la semaine, duels en direct et classements. */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store, O = A.online;
  const state = A.state, nav = A.nav, V = A.views;
  const SO = (A.social = A.social || {});
  const Ses = () => A.session;

  SO.subnav = function (current) {
    return h('nav.tabs.subnav', { 'aria-label': 'Défis, classements et profil' },
      [['defis', 'Défis', 'bolt'], ['classements', 'Classements', 'podium'], ['profil', 'Mon profil', 'user']].map(([v, label, ic]) =>
        h('a.tab', { href: '#' + v, 'aria-current': v === current ? 'page' : null }, UI.icon(ic, 18), h('span', label))));
  };
  const ordinal = (n) => n + (n === 1 ? 'er' : 'e');
  const day = (iso) => U.fmtDate(Date.parse(iso + 'T12:00:00'), {});
  const playable = () => St.list().filter((m) => O.contestable(m).length >= 3);
  const NOT_ENOUGH = 'Il faut un module avec au moins 3 exercices corrigés automatiquement (les questions ouvertes ne comptent pas).';
  function moduleSelect(mods, value, onchange) {
    const sel = h('select.field', mods.map((m) => h('option', { value: m.id, selected: m.id === value }, m.title)));
    sel.addEventListener('change', () => onchange(sel.value));
    return sel;
  }
  /** Sélection reproductible de questions (graine) parmi celles qui se corrigent seules. */
  const pickQuestions = (mod, n, seed) => U.pick(O.contestable(mod), Math.min(n, O.contestable(mod).length), U.rng(seed)).map((q) => q.id);
  const findQuestions = (mod, ids) => ids.map((id) => mod.exercises.find((q) => q.id === id)).filter(Boolean);
  const seedOf = (s) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x % 2000000000; };

  /* ====================================================================
     Classements
     ==================================================================== */
  const KINDS = [['points', 'Points'], ['week', 'Cette semaine'], ['exam', 'Meilleure note'], ['mastery', 'Maîtrise']];
  const KIND_HELP = {
    points: 'Points gagnés depuis le début en travaillant : exercices (selon la difficulté), cartes, cours, examens et défis.',
    week: 'Points gagnés depuis lundi : le classement repart de zéro chaque semaine.',
    exam: 'Meilleure note obtenue en mode examen.',
    mastery: 'Part des cartes maîtrisées et des exercices réussis du module.',
  };
  function value(kind, r) {
    if (kind === 'exam') { const sc = r.scale || 20; return U.fmtNum(Math.round((r.value / 100) * sc * 2) / 2, 1) + '/' + U.fmtNum(sc, 1); }
    if (kind === 'mastery') return Math.round(r.value * 100) + ' %';
    return SO.fmt(r.value) + ' pts';
  }
  function boardView(data, o = {}) {
    const rows = data.rows || [];
    if (!rows.length) return UI.empty({ title: 'Personne n\'est encore classé', text: data.kind === 'week' ? 'Les points gagnés depuis lundi apparaîtront ici.' : data.kind === 'exam' ? 'Passez un examen sur ce module pour ouvrir le classement.' : 'Travaillez pour ouvrir le classement.' });
    const top = rows.slice(0, 3);
    // trois marches, même s'il n'y a qu'un ou deux joueurs : le premier reste au centre
    const podium = h('div.podium', [1, 0, 2].map((k) => {
      const r = top[k];
      if (!r) return h('div.podium-step.podium-empty', { 'aria-hidden': 'true' }, h('span.podium-block'));
      return h('div.podium-step.step-' + Math.min(3, r.rank) + (SO.isMe(r.user) ? '.me' : ''),
        SO.avatar(r.user, 'lg'),
        h('a.podium-name', { href: SO.isMe(r.user) ? '#profil' : '#joueur-' + r.user.id }, SO.isMe(r.user) ? 'Vous' : r.user.pseudo),
        h('span.podium-val.num', value(data.kind, r)),
        h('span.podium-block', h('span.podium-rank.num', String(r.rank))));
    }));
    const rest = rows.slice(3);
    const meIn = rows.some((r) => SO.isMe(r.user));
    return h('div.board-wrap',
      podium,
      rest.length ? h('ol.board', rest.map((r) => {
        const me = SO.isMe(r.user);
        return h('li.board-row' + (me ? '.me' : ''), h('span.board-rank.num', String(r.rank)), SO.player(r.user), h('span.board-val.num', value(data.kind, r)),
          !me && o.mod ? UI.iconBtn('flag', 'Défier ' + r.user.pseudo, () => SO.newChallenge({ mod: o.mod, user: r.user })) : h('span.board-act'));
      })) : null,
      !meIn && data.me ? h('div.board-me', 'Votre rang : ', h('strong', ordinal(data.me.rank)), ' sur ' + data.total + ', avec ', h('strong.num', value(data.kind, data.me)), '.') : null,
      !meIn && !data.me ? h('p.board-me.muted', 'Vous n\'êtes pas encore classé ici.') : null,
      h('p.small.muted', U.plural(data.total, 'joueur classé', 'joueurs classés') + (data.kind === 'week' ? ', semaine du lundi ' + day(data.week_start) + ' au dimanche ' + day(data.week_end) + '.' : '.')));
  }

  V.classements = function () {
    const mem = nav.mem.classements || (nav.mem.classements = { module: '', kind: 'points' });
    const mods = St.list();
    if (mem.module && !state.modules[mem.module]) mem.module = '';
    if (!mem.module && (mem.kind === 'exam' || mem.kind === 'mastery')) mem.kind = 'points';
    const sel = h('select.field', { 'aria-label': 'Module' }, h('option', { value: '' }, 'Tous les modules'), mods.map((m) => h('option', { value: m.id, selected: m.id === mem.module }, m.title)));
    sel.addEventListener('change', () => { mem.module = sel.value; nav.render({ keepScroll: true }); });
    const kinds = UI.seg(KINDS.filter(([k]) => mem.module || k === 'points' || k === 'week'), mem.kind, (v) => { mem.kind = v; nav.render({ keepScroll: true }); }, 'Type de classement');
    const key = 'board:' + (mem.module || '*') + ':' + mem.kind;
    return h('div.page.boards',
      SO.subnav('classements'),
      h('header.page-head', h('div', h('h1', 'Classements'), h('p', KIND_HELP[mem.kind] + (mem.module ? '' : ' Choisissez un module pour voir aussi les notes d\'examen et la maîtrise.')))),
      h('div.board-controls', sel, kinds),
      SO.remote(key, () => O.rpc('ard_board', { p_module: mem.module || null, p_kind: mem.kind, p_limit: 50 }), (d) => boardView(d, { mod: state.modules[mem.module] }), { loading: 'Chargement du classement…' }));
  };

  /** Onglet « Classement » d'un module : ses quatre classements, son défi de la semaine, défis et duels. */
  SO.moduleTab = function (mod) {
    const mem = nav.mem['mclass:' + mod.id] || (nav.mem['mclass:' + mod.id] = { kind: 'points' });
    const kinds = UI.seg(KINDS, mem.kind, (v) => { mem.kind = v; nav.render({ keepScroll: true }); }, 'Type de classement');
    const can = O.contestable(mod).length >= 3;
    const side = h('div.stack',
      weeklyCard(mod),
      h('section.card.stack',
        h('h2', 'Se mesurer aux autres'),
        h('p.muted', can ? 'Les mêmes questions pour vous et un autre joueur : chacun à son rythme avec un défi, ou en même temps avec un duel.' : NOT_ENOUGH),
        can ? h('div.row', UI.btn('Lancer un défi', { icon: 'flag', kind: 'primary', onclick: () => SO.newChallenge({ mod }) }), UI.btn('Duel en direct', { icon: 'bolt', onclick: () => SO.newDuel({ mod }) })) : null));
    return h('div.grid-2.class-grid',
      h('section.stack', h('div.section-head', h('h2', 'Classement'), kinds), h('p.small.muted', KIND_HELP[mem.kind]),
        SO.remote('board:' + mod.id + ':' + mem.kind, () => O.rpc('ard_board', { p_module: mod.id, p_kind: mem.kind, p_limit: 30 }), (d) => boardView(d, { mod }), { loading: 'Chargement du classement…' })),
      side);
  };

  /* ====================================================================
     Défi de la semaine
     ==================================================================== */
  function weekEnd(w) { return 'jusqu\'à dimanche ' + day(w.week_end) + ' minuit'; }
  function weeklyCard(mod) {
    if (O.contestable(mod).length < 3) return null;
    return h('section.card.stack.weekly-card', h('h2', UI.icon('calendar'), 'Défi de la semaine'),
      SO.remote('weekly:' + mod.id, () => O.rpc('ard_weekly', { p_module: mod.id }), (w) => {
        const mine = w.mine;
        const out = [];
        if (mine && mine.finished_at) {
          const rank = (w.board.find((r) => SO.isMe(r.user)) || {}).rank;
          out.push(h('p', 'Votre score : ', h('strong.num', SO.fmtScore(mine.score) + ' / ' + SO.fmtScore(mine.max)), ' en ' + SO.fmtTime(mine.ms) + (rank ? ', ' + ordinal(rank) + ' sur ' + w.total + '.' : '.')));
        } else if (mine) out.push(h('p.muted', 'Commencé, mais pas terminé : cet essai ne compte pas.'));
        else out.push(h('p.muted', 'Une série de questions tirée pour tout le monde, un seul essai, ' + weekEnd(w) + '.'), UI.btn('Jouer le défi de la semaine', { kind: 'primary', icon: 'play', onclick: () => SO.playWeekly(mod) }));
        if (w.board.length) out.push(h('ol.mini-board', w.board.slice(0, 5).map((r) => h('li' + (SO.isMe(r.user) ? '.me' : ''), h('span.num', String(r.rank)), SO.player(r.user, { level: false }), h('span.num', SO.fmtScore(r.score) + '/' + SO.fmtScore(r.max))))));
        return h('div.stack', out);
      }, { ttl: 4000 }));
  }
  SO.playWeekly = async function (mod) {
    if (O.contestable(mod).length < 3) { UI.toast(NOT_ENOUGH); return; }
    let w;
    try {
      w = await O.rpc('ard_weekly', { p_module: mod.id });
      if (!w.questions) {
        const seed = seedOf(mod.id + '|' + w.week);
        w = await O.rpc('ard_weekly', { p_module: mod.id, p_questions: pickQuestions(mod, 10, seed), p_seed: seed });
      }
    } catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); return; }
    if (w.mine) { UI.toast(w.mine.finished_at ? 'Vous avez déjà joué le défi de cette semaine.' : 'Vous avez déjà commencé le défi de cette semaine.'); return; }
    const qs = findQuestions(mod, w.questions);
    if (!qs.length) { UI.toast('Les questions de cette semaine ont été retirées du module.', { kind: 'bad' }); return; }
    const ok = await UI.confirm({ title: 'Défi de la semaine', ok: 'Commencer',
      text: U.plural(qs.length, 'question') + ' sur « ' + mod.title + ' », les mêmes pour tous les joueurs cette semaine. Un seul essai : une fois commencé, il compte. À score égal, le plus rapide passe devant.' });
    if (!ok) return;
    try { await O.rpc('ard_weekly_start', { p_module: mod.id, p_week: w.week }); } catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); return; }
    SO.forget('weekly');
    Ses().contest(mod, {
      kind: 'weekly', title: 'Défi de la semaine', questions: qs, seed: w.seed,
      onFinish: async (res, ov) => {
        let r = null, err = null;
        try { r = await O.rpc('ard_weekly_submit', { p_module: mod.id, p_week: w.week, p_score: res.score, p_max: res.max, p_ms: res.ms }); } catch (e) { err = e; }
        SO.forget('weekly');
        SO.forget('board:');
        return {
          body: h('div.bilan.contest-end',
            h('span.end-icon', UI.icon('calendar', 34)),
            h('h2', err ? 'Résultat non enregistré' : r.rank === 1 ? 'En tête du défi !' : ordinal(r.rank) + ' sur ' + r.total), err || r.rank !== 1 ? null : h('p.muted', U.plural(r.total, 'joueur classé', 'joueurs classés') + ' cette semaine.'),
            h('p.end-score.num', SO.fmtScore(res.score) + ' / ' + res.max), h('p.muted', 'en ' + SO.fmtTime(res.ms) + (err ? '' : ', et 20 points de participation.')),
            err ? UI.notice(O.errorText(err), 'bad') : null),
          actions: [UI.btn('Fermer', { large: true, onclick: () => ov.close() }), h('span.spacer'), UI.btn('Voir le classement', { kind: 'primary', large: true, onclick: () => { ov.close(); nav.go(nav.hrefModule(mod.id, 'classement')); } })],
        };
      },
    });
  };

  /* ====================================================================
     Défis entre amis
     ==================================================================== */
  SO.playerPicker = function (initial, onPick, o = {}) {
    let chosen = initial || null, timer = 0;
    const input = h('input.field', { type: 'search', placeholder: o.onlineOnly ? 'Rechercher un joueur connecté' : 'Rechercher un pseudo', autocomplete: 'off', 'aria-label': 'Rechercher un joueur' });
    const list = h('div.picker-list', { role: 'listbox', 'aria-label': 'Joueurs' });
    function paint(res) {
      if (chosen && !res.some((u) => u.id === chosen.id)) res = [chosen].concat(res);
      list.replaceChildren(...(res.length ? res.map((u) => h('button.picker-item', { type: 'button', role: 'option', 'aria-selected': String(!!chosen && chosen.id === u.id), onclick: () => { chosen = u; onPick(u); paint(res); } },
        SO.player(u, { link: false }), chosen && chosen.id === u.id ? UI.icon('check', 18) : null)) : [h('p.small.muted', o.onlineOnly ? 'Aucun autre joueur n\'est connecté en ce moment.' : 'Aucun joueur ne correspond.')]));
    }
    async function search() {
      try { const res = await O.rpc('ard_players', { p_query: input.value.trim(), p_limit: 8 }); paint(o.onlineOnly ? res.filter((u) => u.online) : res); }
      catch (e) { list.replaceChildren(UI.notice(O.errorText(e), 'warn')); }
    }
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 250); });
    list.appendChild(h('p.small.muted', 'Recherche…'));
    search();
    return { el: h('div.picker', input, list), focus: () => input.focus(), refresh: search };
  };
  function sizeChooser(getMod, options, initial) {
    let n = initial;
    const box = h('div');
    function paint() {
      const max = O.contestable(getMod()).length;
      let opts = options.filter((k) => k <= max);
      if (!opts.length) opts = [max];
      if (!opts.includes(n)) n = opts.filter((k) => k <= n).pop() || opts[0];
      box.replaceChildren(UI.seg(opts.map((k) => [k, k + ' questions']), n, (v) => { n = v; }, 'Nombre de questions'));
    }
    paint();
    return { el: box, value: () => n, refresh: paint };
  }

  SO.newChallenge = function (o = {}) {
    const mods = playable();
    if (!mods.length) { UI.toast(NOT_ENOUGH); return; }
    let mod = o.mod && mods.includes(o.mod) ? o.mod : mods[0], user = o.user || null;
    const size = sizeChooser(() => mod, [5, 10, 15], 10);
    const sel = moduleSelect(mods, mod.id, (id) => { mod = state.modules[id]; size.refresh(); });
    const picker = SO.playerPicker(user, (u) => { user = u; });
    UI.modal({
      title: 'Lancer un défi',
      body: [UI.field('Module', sel), h('div.form-field', h('span.form-label', 'Adversaire'), picker.el), h('div.form-field', h('span.form-label', 'Longueur'), size.el),
        h('p.small.muted', 'Vous jouez la même série de questions, chacun quand il veut, sans aide. Le meilleur score gagne ; à égalité, le plus rapide. Le défi expire au bout de 7 jours.')],
      actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Lancer et jouer', kind: 'primary', icon: 'flag', onclick: async (m) => {
        if (!user) { UI.toast('Choisissez un adversaire.'); picker.focus(); return; }
        const seed = O.seed();
        try {
          const ch = await O.rpc('ard_challenge_create', { p_module: mod.id, p_to: user.id, p_questions: pickQuestions(mod, size.value(), seed), p_seed: seed });
          m.close();
          SO.forget('challenges');
          SO.playChallenge(ch);
        } catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); }
      } }],
    });
  };
  const OUTCOME = { win: 'Victoire !', loss: 'Défaite', tie: 'Égalité' };
  // victoire ou défaite au temps : on le dit, sinon « 3/5 contre 3/5 : Défaite » paraît incompréhensible
  const byTime = (outcome, a, b) => (outcome !== 'tie' && Math.abs(a - b) < 1e-9 ? h('p.small.muted', 'À score égal, le plus rapide l\'emporte.') : null);
  function challengeEnd(v, res) {
    const other = v.mine ? v.to : v.from;
    if (v.status === 'done') {
      const pts = { win: 30, loss: 10, tie: 20 }[v.outcome];
      return h('div.bilan.contest-end.end-' + v.outcome,
        h('span.end-icon', UI.icon(v.outcome === 'win' ? 'trophy' : 'flag', 34)),
        h('h2', OUTCOME[v.outcome]),
        h('div.versus', h('div', h('span.muted', 'Vous'), h('strong.num', SO.fmtScore(v.my_result.score) + '/' + SO.fmtScore(v.my_result.max)), h('span.small.muted', SO.fmtTime(v.my_result.ms))),
          h('span.vs', 'contre'),
          h('div', h('span.muted', other.pseudo), h('strong.num', SO.fmtScore(v.other_result.score) + '/' + SO.fmtScore(v.other_result.max)), h('span.small.muted', SO.fmtTime(v.other_result.ms)))),
        byTime(v.outcome, v.my_result.score, v.other_result.score),
        h('p.muted', '+' + pts + ' points de défi.'));
    }
    return h('div.bilan.contest-end',
      h('span.end-icon', UI.icon('clock', 34)),
      h('h2', 'Défi envoyé'),
      h('p.end-score.num', SO.fmtScore(res.score) + ' / ' + res.max), h('p.muted', 'en ' + SO.fmtTime(res.ms) + '.'),
      h('p', other.pseudo + ' a 7 jours pour relever le défi. Le résultat vous sera annoncé dans l\'onglet Défis.'));
  }
  SO.playChallenge = function (ch) {
    const mod = state.modules[ch.module.id];
    if (!mod) { UI.toast('Ce module n\'est plus disponible.', { kind: 'bad' }); return; }
    const qs = findQuestions(mod, ch.questions);
    if (!qs.length) { UI.toast('Les questions de ce défi ont été retirées du module.', { kind: 'bad' }); return; }
    const other = ch.mine ? ch.to : ch.from;
    Ses().contest(mod, {
      kind: 'challenge', title: 'Défi contre ' + other.pseudo, questions: qs, seed: ch.seed,
      onFinish: async (res, ov) => {
        let v = null, err = null;
        try { v = await O.rpc('ard_challenge_submit', { p_id: ch.id, p_score: res.score, p_max: res.max, p_ms: res.ms }); } catch (e) { err = e; }
        SO.forget('challenges');
        SO.forget('board:');
        if (err) return { body: h('div.bilan', h('h2', 'Résultat non envoyé'), UI.notice(O.errorText(err), 'bad')), actions: [h('span.spacer'), UI.btn('Fermer', { kind: 'primary', large: true, onclick: () => ov.close() })] };
        return { body: challengeEnd(v, res), actions: [UI.btn('Fermer', { large: true, onclick: () => ov.close() }), h('span.spacer'),
          v.status === 'done' ? UI.btn('Revanche', { kind: 'primary', large: true, icon: 'refresh', onclick: () => { ov.close(); SO.newChallenge({ mod, user: other }); } }) : UI.btn('Voir mes défis', { kind: 'primary', large: true, onclick: () => { ov.close(); nav.go('#defis'); } })] };
      },
    });
  };
  function challengeRow(c) {
    const other = c.mine ? c.to : c.from;
    const mod = state.modules[c.module.id];
    const myTurn = c.status === 'open' && !c.my_result;
    let status, actions = [];
    if (c.status === 'open') {
      if (myTurn) {
        status = h('span.chip.chip-warn', 'À vous de jouer');
        if (mod) actions.push(UI.btn('Jouer', { small: true, kind: 'primary', icon: 'play', onclick: () => SO.playChallenge(c) }));
        if (!c.mine) actions.push(UI.btn('Décliner', { small: true, kind: 'ghost', onclick: async () => { try { await O.rpc('ard_challenge_decline', { p_id: c.id }); SO.forget('challenges'); nav.render({ keepScroll: true }); } catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); } } }));
      } else status = h('span.chip', 'En attente de ' + other.pseudo);
    } else if (c.status === 'done') {
      status = h('span.chip' + (c.outcome === 'win' ? '.chip-good' : c.outcome === 'loss' ? '.chip-bad' : ''), { win: 'Gagné', loss: 'Perdu', tie: 'Égalité' }[c.outcome] + ' ' + SO.fmtScore(c.my_result.score) + ' à ' + SO.fmtScore(c.other_result.score));
      if (mod) actions.push(UI.btn('Revanche', { small: true, kind: 'ghost', icon: 'refresh', onclick: () => SO.newChallenge({ mod, user: other }) }));
    } else status = h('span.chip', c.status === 'declined' ? 'Décliné' : 'Expiré');
    return h('div.row-item.challenge-row', { dataset: { hue: mod ? mod.color : '' } },
      SO.avatar(other),
      h('div.row-main', h('div.row-title', c.mine ? 'Vous défiez ' + other.pseudo : other.pseudo + ' vous défie'),
        h('div.row-sub', '« ' + (c.module.title || c.module.id) + ' », ' + U.plural(c.n, 'question') + ', ' + U.fmtAgo(Date.parse(c.created_at)) + (c.status === 'open' ? ', expire ' + U.fmtIn(Date.parse(c.expires_at) - Date.now()) : ''))),
      status, h('div.row', actions));
  }

  /* ====================================================================
     Duels en direct
     ==================================================================== */
  let room = null;
  const seenInvites = new Set();
  function Room(view) {
    this.v = view;
    this.id = view.id;
    this.offset = Date.parse(view.now) - Date.now(); // heure du serveur moins heure de l'appareil
    this.listeners = new Set();
    this.chain = Promise.resolve();
    this.timer = setInterval(() => this.poll(), 1000);
    room = this;
  }
  Room.prototype.local = function (iso) { return Date.parse(iso) - this.offset; };
  Room.prototype.poll = async function () {
    if (this.busy || this.closed) return;
    this.busy = true;
    try { this.apply(await O.rpc('ard_duel_state', { p_id: this.id }, { timeout: 8000 })); }
    catch (e) { if (e.code === 'unknown_duel') this.close(); }
    finally { this.busy = false; }
  };
  Room.prototype.apply = function (v) {
    if (this.closed) return;
    this.v = v;
    this.offset = Date.parse(v.now) - Date.now();
    this.listeners.forEach((fn) => { try { fn(v); } catch (e) { console.error(e); } });
    if (['done', 'declined', 'cancelled', 'expired'].includes(v.status)) clearInterval(this.timer);
  };
  Room.prototype.answer = function (k, score, ms) {
    const send = (tries) => O.rpc('ard_duel_answer', { p_id: this.id, p_index: k, p_score: score, p_ms: Math.round(ms) }).then((v) => this.apply(v))
      .catch((e) => { if (tries < 4 && (e.code === 'unavailable' || e.status === 401)) return new Promise((r) => setTimeout(r, 800 * (tries + 1))).then(() => send(tries + 1)); throw e; });
    this.chain = this.chain.then(() => send(0)).catch((e) => console.warn('Réponse du duel non transmise', e));
    return this.chain;
  };
  Room.prototype.close = function () { this.closed = true; clearInterval(this.timer); this.listeners.clear(); if (room === this) room = null; };

  SO.newDuel = function (o = {}) {
    if (room) { UI.toast('Un duel est déjà en cours.'); return; }
    const mods = playable();
    if (!mods.length) { UI.toast(NOT_ENOUGH); return; }
    let mod = o.mod && mods.includes(o.mod) ? o.mod : mods[0], user = o.user || null;
    const size = sizeChooser(() => mod, [5, 8, 10], 8);
    const sel = moduleSelect(mods, mod.id, (id) => { mod = state.modules[id]; size.refresh(); });
    const picker = SO.playerPicker(user && user.online ? user : null, (u) => { user = u; }, { onlineOnly: true });
    UI.modal({
      title: 'Duel en direct',
      body: [UI.field('Module', sel), h('div.form-field', h('span.form-label', 'Adversaire connecté'), picker.el), h('div.form-field', h('span.form-label', 'Longueur'), size.el),
        h('p.small.muted', 'Votre adversaire a 2 minutes pour accepter. Vous répondez ensuite aux mêmes questions, au même moment, en voyant son score avancer. 45 secondes par question au plus ; à score égal, le plus rapide gagne.')],
      actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Inviter', kind: 'primary', icon: 'bolt', onclick: async (m) => {
        if (!user) { UI.toast('Choisissez un joueur connecté.'); picker.focus(); return; }
        const seed = O.seed();
        try {
          const v = await O.rpc('ard_duel_invite', { p_module: mod.id, p_to: user.id, p_questions: pickQuestions(mod, size.value(), seed), p_seed: seed });
          m.close();
          waitForOpponent(new Room(v));
        } catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); }
      } }],
    });
  };
  function waitForOpponent(r) {
    const other = r.v.b;
    const left = h('span.num');
    const text = h('p', 'Invitation envoyée à ', h('strong', other.pseudo), '. Le duel commence dès qu\'il accepte.');
    const tick = () => { const s = Math.max(0, Math.round((r.local(r.v.created_at) + 120000 - Date.now()) / 1000)); left.textContent = U.clock(s); };
    const t = setInterval(tick, 500);
    tick();
    let done = false;
    const md = UI.modal({ title: 'Duel en direct', dismissable: false,
      body: [h('div.invite', SO.avatar(other, 'xl'), text, h('p.small.muted', 'L\'invitation expire dans ', left, '.'), h('span.spinner', { 'aria-hidden': 'true' }))],
      onClose: () => clearInterval(t),
      actions: [{ label: 'Annuler l\'invitation', kind: 'ghost', onclick: async (m) => { done = true; m.close(); r.close(); try { await O.rpc('ard_duel_cancel', { p_id: r.id }); } catch (e) { /* déjà terminé */ } } }] });
    r.listeners.add((v) => {
      if (done) return;
      if (v.status === 'running') { done = true; md.close(); startDuel(r); }
      else if (['declined', 'expired', 'cancelled'].includes(v.status)) {
        done = true; md.close(); r.close();
        UI.toast(v.status === 'declined' ? other.pseudo + ' a décliné le duel.' : v.status === 'expired' ? other.pseudo + ' n\'a pas répondu à temps.' : 'Invitation annulée.');
      }
    });
  }
  /** Invitation reçue (signalée par la présence) : on propose de l'accepter. */
  SO.duelInvite = function (inv) {
    if (seenInvites.has(inv.id) || room) return;
    seenInvites.add(inv.id);
    const until = Date.now() + Math.max(0, inv.expires_in) * 1000;
    const left = h('span.num');
    let md = null;
    const tick = () => { const s = Math.max(0, Math.round((until - Date.now()) / 1000)); left.textContent = U.clock(s); if (s <= 0 && md) md.close(); };
    const t = setInterval(tick, 500);
    tick();
    md = UI.modal({ title: 'Duel en direct', onClose: () => clearInterval(t),
      body: [h('div.invite', SO.avatar(inv.from, 'xl'), h('p', h('strong', inv.from.pseudo), ' vous défie en duel sur « ' + inv.module.title + ' » : ' + U.plural(inv.n, 'question') + ', en même temps.'), h('p.small.muted', 'L\'invitation expire dans ', left, '.'))],
      actions: [
        { label: 'Décliner', kind: 'ghost', onclick: (m) => { m.close(); O.rpc('ard_duel_respond', { p_id: inv.id, p_accept: false }).catch(() => {}); } },
        { label: 'Accepter', kind: 'primary', icon: 'bolt', onclick: async (m) => {
          m.close();
          if (!state.modules[inv.module.id]) await St.syncNow();
          if (!state.modules[inv.module.id]) { UI.toast('Ce module n\'est pas encore arrivé sur cet appareil : réessayez dans un instant.', { kind: 'bad' }); return; }
          try { const v = await O.rpc('ard_duel_respond', { p_id: inv.id, p_accept: true }); startDuel(new Room(v)); }
          catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); }
        } }] });
  };
  /** Duel en cours retrouvé après un rechargement de la page. */
  SO.resumeDuel = function (id) {
    if (room || seenInvites.has('resume:' + id) || (A.session && A.session.active)) return;
    seenInvites.add('resume:' + id);
    UI.toast('Un duel est en cours.', { action: { label: 'Reprendre', fn: async () => {
      try { const v = await O.rpc('ard_duel_state', { p_id: id }); if (v.status === 'running') startDuel(new Room(v)); else UI.toast('Ce duel est terminé.'); }
      catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); }
    } }, ms: 12000 });
  };
  function hudSide(p, me, n) {
    const st = p.state || { i: 0, score: 0, answers: [] };
    return h('div.duel-side' + (me ? '.me' : ''), SO.avatar(p),
      h('div.duel-who', h('strong', me ? 'Vous' : p.pseudo),
        h('div.duel-dots', { 'aria-label': st.i + ' questions sur ' + n }, Array.from({ length: n }, (_, k) => h('i' + (k < st.i ? ((st.answers || [])[k] >= 0.999 ? '.ok' : (st.answers || [])[k] > 0 ? '.half' : '.ko') : ''))))),
      h('span.duel-score.num', SO.fmtScore(st.score)));
  }
  function startDuel(r) {
    const v = r.v, me = v.me, them = me === 'a' ? 'b' : 'a';
    const mod = state.modules[v.module.id];
    if (!mod) { UI.toast('Ce module n\'est pas disponible sur cet appareil.', { kind: 'bad' }); r.close(); return; }
    const qs = findQuestions(mod, v.questions);
    const other = v[them];
    const hud = h('div.duel-hud', { 'aria-live': 'off' });
    const paintHud = (x) => hud.replaceChildren(hudSide(x[me], true, x.n), h('span.duel-vs', 'contre'), hudSide(x[them], false, x.n));
    r.listeners.add(paintHud);
    paintHud(v);
    const mine = v[me].state;
    let finalShown = false;
    const ctl = Ses().contest(mod, {
      kind: 'duel', title: 'Duel contre ' + other.pseudo, questions: qs, seed: v.seed, hud,
      startAt: () => r.local(r.v.start_at), deadline: () => r.local(r.v.deadline),
      done: mine.i ? { i: mine.i, score: mine.score, ms: mine.ms, answers: mine.answers || [] } : null,
      onAnswer: (k, res, ms) => r.answer(k, res.score || 0, ms),
      onFinish: (res, ov) => {
        const box = h('div.bilan.contest-end');
        let finalActions = null; // le duel peut se terminer avant même que l'écran de fin s'affiche (dernier à répondre)
        const update = (x) => {
          if (finalShown) return;
          if (x.status !== 'done') {
            const st = x[them].state;
            box.replaceChildren(h('span.end-icon', UI.icon('clock', 34)), h('h2', 'En attente de ' + other.pseudo), h('p.end-score.num', SO.fmtScore(res.score) + ' / ' + res.max),
              h('p.muted', other.pseudo + ' en est à la question ' + Math.min(x.n, st.i + 1) + ' sur ' + x.n + '.'), h('span.spinner', { 'aria-hidden': 'true' }));
            return;
          }
          finalShown = true;
          const outcome = !x.winner ? 'tie' : x.winner === x[me].id ? 'win' : 'loss';
          const pts = x.forfeit && outcome === 'loss' ? 0 : { win: 40, loss: 15, tie: 25 }[outcome];
          box.className = 'bilan contest-end end-' + outcome;
          box.replaceChildren(
            h('span.end-icon', UI.icon(outcome === 'win' ? 'trophy' : 'bolt', 34)),
            h('h2', OUTCOME[outcome] + (x.forfeit ? ' (forfait)' : '')),
            h('div.versus', h('div', h('span.muted', 'Vous'), h('strong.num', SO.fmtScore(x[me].state.score) + '/' + x.n), h('span.small.muted', SO.fmtTime(x[me].state.ms))),
              h('span.vs', 'contre'),
              h('div', h('span.muted', other.pseudo), h('strong.num', SO.fmtScore(x[them].state.score) + '/' + x.n), h('span.small.muted', SO.fmtTime(x[them].state.ms)))),
            x.forfeit ? null : byTime(outcome, x[me].state.score, x[them].state.score),
            h('p.muted', pts ? '+' + pts + ' points de duel.' : 'Pas de points de duel.'));
          finalActions = [UI.btn('Fermer', { large: true, onclick: () => ov.close() }), h('span.spacer'),
            UI.btn('Revanche', { kind: 'primary', large: true, icon: 'refresh', onclick: () => { ov.close(); SO.newDuel({ mod, user: Object.assign({}, other, { online: true }) }); } })];
          ov.foot.replaceChildren(...finalActions);
          SO.forget('board:');
          SO.forget('profil:');
          r.close();
        };
        r.listeners.add(update);
        r.chain.then(() => r.poll());
        update(r.v);
        return { body: box, actions: finalActions || [UI.btn('Quitter', { large: true, onclick: () => ov.close() }), h('span.spacer')] };
      },
    });
    ctl.ov.cleanup.push(() => { if (r.v.status !== 'running') r.close(); });
    // adversaire parti (forfait) ou temps écoulé côté serveur : la partie s'arrête aussi ici, sauf si toutes
    // les réponses sont déjà données (on laisse lire la correction de la dernière question, puis « Voir le résultat »)
    r.listeners.add((x) => { if (x.status === 'done' && !ctl.finished && ctl.res.answers.length < qs.length) ctl.end(); });
  }

  /* ====================================================================
     Page « Défis »
     ==================================================================== */
  function weeklyRow(o) {
    const mod = state.modules[o.module];
    if (!mod || O.contestable(mod).length < 3) return null;
    let status, act = null;
    if (o.finished) status = h('span.chip.chip-good', ordinal(o.rank) + ' sur ' + o.total);
    else if (o.played) status = h('span.chip', 'Essai interrompu');
    else act = UI.btn('Jouer', { small: true, kind: 'primary', icon: 'play', onclick: () => SO.playWeekly(mod) });
    const sub = o.finished ? 'Votre score : ' + SO.fmtScore(o.score) + '/' + SO.fmtScore(o.max) : o.total ? U.plural(o.total, 'joueur classé', 'joueurs classés') : 'Personne n\'a encore joué';
    return h('div.row-item', { dataset: { hue: mod.color } }, h('span.mod-dot', { 'aria-hidden': 'true' }, mod.icon),
      h('div.row-main', h('a.row-title.plain-link', { href: nav.hrefModule(mod.id, 'classement') }, mod.title), h('div.row-sub', sub)), status, act);
  }
  const INBOX_ICON = { challenge_new: 'flag', challenge_played: 'flag', challenge_declined: 'x', challenge_done: 'trophy', duel_done: 'bolt' };
  V.defis = function () {
    const me = O.me;
    const ping = O.lastPing || {};
    const page = h('div.page.defis', SO.subnav('defis'),
      h('header.page-head', h('div', h('h1', 'Défis'), h('p', 'Mesurez-vous aux autres joueurs : défis à jouer chacun à son rythme, duels en direct et défi de la semaine. Chaque victoire rapporte des points.'))));
    page.appendChild(h('section.card.me-card', { dataset: { hue: SO.hueOf(me) } }, SO.avatar(me, 'xl'),
      h('div.me-text', h('h2', me.pseudo), SO.xpBar(me.xp || 0)),
      h('div.me-side', h('div.rail-stat', UI.icon('flame', 18), h('span', St.streak() ? ['Série de ', h('strong', U.plural(St.streak(), 'jour'))] : 'Pas encore de série')), UI.btn('Profil et badges', { small: true, kind: 'ghost', icon: 'medal', href: '#profil' }))));
    if ((ping.invites || []).length) page.appendChild(h('section.section', h('h2', 'Invitations en direct'), h('div.rows', ping.invites.map((inv) => h('div.row-item', SO.avatar(inv.from),
      h('div.row-main', h('div.row-title', inv.from.pseudo + ' vous défie en duel'), h('div.row-sub', '« ' + inv.module.title + ' », ' + U.plural(inv.n, 'question'))),
      UI.btn('Répondre', { small: true, kind: 'primary', icon: 'bolt', onclick: () => { seenInvites.delete(inv.id); SO.duelInvite(inv); } }))))));
    page.appendChild(h('div.grid-2',
      h('section.card.stack.duel-card',
        h('div.section-head', h('h2', UI.icon('bolt'), ' Duel en direct'), UI.btn('Lancer un duel', { kind: 'primary', icon: 'bolt', onclick: () => SO.newDuel({}) })),
        h('p.muted', 'Les mêmes questions, au même moment : le score de l\'autre s\'affiche pendant que vous jouez.'),
        h('h3.small-head', 'Joueurs connectés'),
        SO.remote('online', () => O.rpc('ard_online'), (list) => (list.length ? h('div.online-list', list.map((u) => h('div.online-item', SO.player(u), UI.btn('Défier', { small: true, icon: 'bolt', onclick: () => SO.newDuel({ user: u }) }))))
          : h('p.small.muted', 'Personne d\'autre n\'est connecté pour l\'instant.')), { ttl: 5000 })),
      h('section.card.stack',
        h('div.section-head', h('h2', UI.icon('calendar'), ' Défi de la semaine'), h('span.small.muted', 'Jusqu\'à dimanche soir')),
        h('p.muted', 'Une série par module, la même pour tous, un seul essai. Le classement repart chaque lundi.'),
        SO.remote('weekly-overview', () => O.rpc('ard_weekly_overview'), (list) => { const rows = list.map(weeklyRow).filter(Boolean); return rows.length ? h('div.rows', rows) : h('p.small.muted', NOT_ENOUGH); }))));
    page.appendChild(h('section.section',
      h('div.section-head', h('h2', 'Défis entre amis'), UI.btn('Lancer un défi', { icon: 'flag', onclick: () => SO.newChallenge({}) })),
      SO.remote('challenges', () => O.rpc('ard_challenges', { p_limit: 30 }), (list) => (list.length ? h('div.rows', list.map(challengeRow))
        : UI.empty({ title: 'Aucun défi pour l\'instant', text: 'Choisissez un module et un adversaire : vous jouez d\'abord, il a ensuite 7 jours pour faire mieux.', actions: [UI.btn('Lancer un défi', { kind: 'primary', icon: 'flag', onclick: () => SO.newChallenge({}) })] })), { ttl: 3000 })));
    page.appendChild(h('section.section', h('h2', 'Activité récente'),
      SO.remote('inbox', () => O.rpc('ard_inbox', { p_limit: 15 }).then((items) => { if (items.some((it) => !it.read)) O.rpc('ard_inbox_read').then(() => O.ping()).catch(() => {}); return items; }),
        (items) => (items.length ? h('div.rows.activity', items.map((it) => h('div.row-item' + (it.read ? '' : '.unread'), h('span.act-icon', UI.icon(INBOX_ICON[it.kind] || 'info', 18)),
          h('div.row-main', h('div.row-title', SO.inboxText(it)), h('div.row-sub', U.fmtAgo(Date.parse(it.created_at)))))))
          : h('p.muted', 'Rien pour l\'instant.')), { force: true })));
    return page;
  };
})((globalThis.A = globalThis.A || {}));
