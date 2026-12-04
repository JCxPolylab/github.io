/* Ardoise — mémorisation : répétition espacée et déroulé des séances (logique pure, sans interface).
   Une carte passe par des niveaux 0 (nouvelle) à 9 ; chaque niveau repousse la prochaine révision.
   L'élève peut aussi mettre une carte de côté (champ « mark » de sa progression) : « déjà connue » (comptée comme sue,
   hors des séances sauf demande) ou « ignorée » (hors de tout : séances, compteurs, maîtrise). */
(function (A) {
  'use strict';
  const U = A.util;
  const R = (A.srs = {});
  const H = 3600000, D = 86400000;

  R.INTERVALS = [0, 4 * H, 12 * H, D, 3 * D, 7 * D, 16 * D, 35 * D, 90 * D, 180 * D];
  R.MAX = 9;
  R.STAGES = [
    { key: 'new', label: 'Nouvelles', one: 'Nouvelle' },
    { key: 'learning', label: 'En apprentissage', one: 'En apprentissage' },
    { key: 'known', label: 'Acquises', one: 'Acquise' },
    { key: 'mastered', label: 'Maîtrisées', one: 'Maîtrisée' },
  ];
  R.stage = (st) => (!st || !st.lvl ? 'new' : st.lvl <= 2 ? 'learning' : st.lvl <= 5 ? 'known' : 'mastered');
  /* Cartes mises de côté. Attention aux noms : l'étape « known » ci-dessus (« Acquises », niveaux 3 à 5) vient des
     réponses ; la marque « known » est un choix de l'élève (« Déjà connue »), et son état affiché s'appelle « marked ». */
  R.MARKS = [
    { key: 'known', status: 'marked', label: 'Déjà connues', one: 'Déjà connue' },
    { key: 'ignored', status: 'ignored', label: 'Ignorées', one: 'Ignorée' },
  ];
  R.mark = (st) => (st && (st.mark === 'known' || st.mark === 'ignored') ? st.mark : null);
  /** État affiché d'une carte : 'ignored', 'marked' (déjà connue), sinon son étape d'apprentissage. */
  R.status = (st) => { const m = R.mark(st); return m === 'ignored' ? 'ignored' : m === 'known' ? 'marked' : R.stage(st); };
  R.statusLabel = (key, one) => { const x = R.STAGES.find((s) => s.key === key) || R.MARKS.find((s) => s.status === key); return x ? (one ? x.one : x.label) : ''; };
  R.isDue = (st, now) => !!st && !R.mark(st) && st.lvl >= 1 && (st.due || 0) <= now;
  R.isHard = (st) => !!st && !R.mark(st) && st.ko >= 2 && st.ko / Math.max(1, st.ok + st.ko) >= 0.3;
  /** Thème d'une carte ou d'un exercice ('' : sans thème). */
  R.topicOf = (x) => String((x && x.topic) || '').trim();

  /**
   * Bilan de mémorisation d'un module, ou d'une partie de ses cartes (only : Set d'identifiants).
   * total : cartes qui comptent (toutes sauf les ignorées) ; marked : « déjà connues », comptées comme sues ;
   * all et proven (niveau 6 et plus) ne tiennent aucun compte des marques : ils servent au classement en ligne.
   */
  R.summary = function (mod, prog, now = Date.now(), only) {
    const s = { all: 0, total: 0, new: 0, learning: 0, known: 0, mastered: 0, marked: 0, ignored: 0, proven: 0, due: 0, hard: 0, nextDue: null, mastery: 0 };
    let acc = 0;
    for (const c of mod.cards || []) {
      if (only && !only.has(c.id)) continue;
      const st = prog && prog.cards ? prog.cards[c.id] : null;
      s.all++;
      if (st && st.lvl >= 6) s.proven++;
      const status = R.status(st);
      if (status === 'ignored') { s.ignored++; continue; }
      s.total++;
      s[status]++;
      if (status === 'marked') { acc += 1; continue; }
      if (st && st.lvl >= 1) {
        if (st.due <= now) s.due++;
        else if (s.nextDue == null || st.due < s.nextDue) s.nextDue = st.due;
        acc += Math.min(st.lvl, 6) / 6;
      }
      if (R.isHard(st)) s.hard++;
    }
    s.mastery = s.total ? acc / s.total : 0;
    return s;
  };

  function state(prog, id) {
    prog.cards = prog.cards || {};
    return prog.cards[id] || (prog.cards[id] = { lvl: 0, due: 0, ok: 0, ko: 0 });
  }
  /** Met une carte de côté ('known' : déjà connue ; 'ignored' : ignorée) ou la remet à apprendre (null).
      Son niveau est gardé : retirer la marque la replace où elle en était. mAt date le choix (fusion entre appareils). */
  R.setMark = function (prog, id, mark, now = Date.now()) {
    const st = state(prog, id);
    mark = mark === 'known' || mark === 'ignored' ? mark : null;
    if (R.mark(st) === mark) return st;
    if (mark) st.mark = mark; else delete st.mark;
    st.mAt = now;
    return st;
  };
  /** Enregistre une réponse de révision sur une carte déjà apprise. */
  R.review = function (prog, id, correct, now, early) {
    const st = state(prog, id);
    const before = st.lvl;
    st.last = now;
    if (st.mark === 'known') {
      // carte « déjà connue » revue à la demande : une bonne réponse ne change rien, une erreur la remet dans le cycle
      if (correct) { st.ok++; return { before, after: st.lvl, due: st.due, kept: true }; }
      delete st.mark;
      st.mAt = now;
      st.ko++;
      st.lvl = Math.max(1, st.lvl - 2);
      st.due = now + 10 * 60000;
      return { before, after: st.lvl, due: st.due, unmarked: true };
    }
    if (correct) {
      st.ok++;
      if (!early) { st.lvl = Math.min(R.MAX, Math.max(1, st.lvl + 1)); st.due = now + R.INTERVALS[st.lvl]; }
    } else {
      st.ko++;
      st.lvl = Math.max(1, st.lvl - 2);
      st.due = now + 10 * 60000;
    }
    return { before, after: st.lvl, due: st.due };
  };
  /** Fin d'apprentissage d'une nouvelle carte : elle entre dans le cycle de révision. */
  R.graduate = function (prog, id, now, errors) {
    const st = state(prog, id);
    st.lvl = 1;
    st.due = now + R.INTERVALS[1];
    st.last = now;
    st.learned = now;
    if (errors) st.ko += errors;
    st.ok += 1;
    return st;
  };

  /* ---------- formes de test ---------- */
  /** Réponses acceptées au clavier pour une carte, ou null si elle ne se prête pas à la saisie. */
  R.typable = function (card) {
    const out = (card.accept || []).slice();
    const back = String(card.back || '');
    if (!A.md.hasMath(back) && !/\n|```|!\[/.test(back)) {
      const plain = A.md.plain(back);
      if (plain && plain.length <= 42 && plain.split(' ').length <= 6) out.unshift(plain);
    }
    return out.length ? out : null;
  };
  const compact = (s) => U.norm(s).replace(/\s+/g, '').replace(/\*\*/g, '^').replace(/[*·×]/g, '');
  R.checkTyped = function (card, input) {
    const expected = R.typable(card) || [];
    const a = U.norm(input), ac = compact(input);
    if (!a) return { ok: false, empty: true, expected: expected[0] || '' };
    for (const e of expected) if (U.norm(e) === a || compact(e) === ac) return { ok: true, exact: true, expected: e };
    for (const e of expected) {
      const b = U.norm(e);
      if (/\d/.test(b)) continue; // pas d'indulgence sur les valeurs chiffrées
      const tol = b.length >= 10 ? 2 : b.length >= 5 ? 1 : 0;
      if (tol && U.lev(a, b, tol) <= tol) return { ok: true, near: true, expected: e };
    }
    return { ok: false, expected: expected[0] || '' };
  };

  /** Propositions d'un QCM de mémorisation (la bonne réponse + des leurres pris sur les autres cartes). */
  R.choices = function (card, mod, reverse, rnd = Math.random) {
    const side = reverse ? 'front' : 'back';
    const good = card[side];
    const seen = new Set([U.norm(A.md.plain(good))]);
    const pool = [];
    const push = (text) => { const k = U.norm(A.md.plain(text)); if (k && !seen.has(k)) { seen.add(k); pool.push(text); } };
    if (!reverse) (card.distractors || []).forEach(push);
    const own = pool.length;
    const others = U.shuffle((mod.cards || []).filter((c) => c.id !== card.id), rnd);
    others.sort((a, b) => (a.topic === card.topic ? 0 : 1) - (b.topic === card.topic ? 0 : 1));
    others.forEach((c) => push(c[side]));
    if (pool.length < 2) return null;
    const picks = pool.slice(0, own).concat(pool.slice(own)).slice(0, 3);
    return U.shuffle([{ text: good, ok: true }].concat(picks.map((t) => ({ text: t, ok: false }))), rnd);
  };

  function canReverse(card) {
    return card.reversible !== false && A.md.plain(card.back).length <= 140 && !card.image;
  }
  /** Choisit la forme concrète d'un test : 'mcq' | 'mcq-rev' | 'type' (réponse à écrire) | 'flip' (carte à retourner,
      l'élève dit lui-même s'il savait). typing à false : jamais de saisie, les cartes à écrire se retournent. */
  function resolve(want, card, mod, rnd, typing) {
    if (want === 'mcq' || want === 'mcq-rev') {
      const rev = want === 'mcq-rev' && canReverse(card);
      const ch = R.choices(card, mod, rev, rnd);
      if (ch) return { kind: rev ? 'mcq-rev' : 'mcq', choices: ch };
    }
    return { kind: typing !== false && R.typable(card) ? 'type' : 'flip' };
  }

  const LEARN_STEPS = ['present', 'mcq', 'mcq-rev', 'recall', 'recall'];

  /**
   * Séance de mémorisation.
   * mode : 'learn' (nouvelles cartes), 'review' (cartes dues), 'cram' (toutes les cartes apprises), 'hard' (cartes difficiles)
   * o.only : Set d'identifiants, pour limiter la séance à une sélection (thèmes, états) ;
   * o.marked : en révision libre, reprendre aussi les cartes « déjà connues ». Les cartes ignorées ne sont jamais prises.
   * o.typing : false pour ne jamais demander de réponse à écrire (réglage « Saisie au clavier » de l'élève).
   */
  R.Session = class {
    constructor(mod, prog, o = {}) {
      this.mod = mod;
      this.prog = prog;
      this.mode = o.mode || 'review';
      this.typing = o.typing !== false;
      this.rnd = o.rnd || Math.random;
      this.clock = o.clock || (() => Date.now());
      this.tick = 0;
      this.lastId = null;
      this.stats = { answers: 0, correct: 0, graduated: 0, promoted: 0, demoted: 0, cards: 0, aside: 0, unmarked: 0 };
      const now = this.clock();
      const cards = (mod.cards || []).filter((c) => !o.only || o.only.has(c.id));
      const st = (c) => (prog.cards || {})[c.id];
      const free = (c) => !R.mark(st(c)); // ni « déjà connue » ni ignorée
      let pick;
      if (this.mode === 'learn') pick = cards.filter((c) => free(c) && (!st(c) || !st(c).lvl)).slice(0, o.count || 5);
      else if (this.mode === 'review') pick = cards.filter((c) => R.isDue(st(c), now)).sort((a, b) => st(a).due - st(b).due).slice(0, o.count || 25);
      else if (this.mode === 'hard') pick = U.shuffle(cards.filter((c) => R.isHard(st(c))), this.rnd).slice(0, o.count || 25);
      else pick = U.shuffle(cards.filter((c) => (free(c) && st(c) && st(c).lvl >= 1) || (o.marked && R.mark(st(c)) === 'known')), this.rnd).slice(0, o.count || 25);
      this.items = pick.map((card, i) => ({ card, stage: 0, at: i, errors: 0, done: false, intro: this.mode !== 'learn', graded: false }));
      this.stats.cards = this.items.length;
      this.total = this.mode === 'learn' ? this.items.length * LEARN_STEPS.length : this.items.length;
      this.step = null;
    }
    get size() { return this.items.length; }
    get finished() { return this.items.every((it) => it.done); }
    progress() {
      const done = this.mode === 'learn' ? U.sum(this.items, (it) => (it.done ? LEARN_STEPS.length : it.stage)) : this.items.filter((it) => it.graded).length;
      return this.total ? done / this.total : 1;
    }
    /** Étape courante (créée à la demande). null quand la séance est finie. */
    current() {
      if (this.step) return this.step;
      const open = this.items.filter((it) => !it.done);
      if (!open.length) return null;
      let it;
      if (this.mode === 'learn') {
        const ready = open.filter((x) => x.intro && x.at <= this.tick).sort((a, b) => a.at - b.at);
        it = ready.find((x) => x.card.id !== this.lastId) || null;
        if (!it) it = open.find((x) => !x.intro) || ready[0] || open.slice().sort((a, b) => a.at - b.at)[0];
      } else {
        const sorted = open.slice().sort((a, b) => a.at - b.at);
        it = sorted.find((x) => x.card.id !== this.lastId) || sorted[0];
      }
      let step;
      if (this.mode === 'learn') {
        const want = LEARN_STEPS[it.stage];
        if (want === 'present') step = { kind: 'present' };
        else step = resolve(want, it.card, this.mod, this.rnd, this.typing);
      } else {
        const lvl = ((this.prog.cards || {})[it.card.id] || {}).lvl || 1;
        const r = this.rnd();
        const want = it.retry ? 'mcq' : lvl <= 2 ? (r < 0.5 ? 'mcq' : 'recall') : r < 0.2 ? 'mcq-rev' : 'recall';
        step = resolve(want, it.card, this.mod, this.rnd, this.typing);
      }
      step.item = it;
      step.card = it.card;
      step.isNew = this.mode === 'learn';
      this.step = step;
      return step;
    }
    /** Valide l'étape courante. correct : booléen (ignoré pour une présentation). */
    answer(correct) {
      const step = this.step;
      if (!step) return null;
      const it = step.item, now = this.clock();
      const res = { correct: !!correct, kind: step.kind, card: it.card };
      this.step = null;
      this.tick++;
      this.lastId = it.card.id;
      if (step.kind === 'present') {
        it.intro = true; it.stage = 1; it.at = this.tick;
        this.lastId = null; // on enchaîne tout de suite sur un premier test de cette carte
        return res;
      }
      this.stats.answers++;
      if (correct) this.stats.correct++;
      if (this.mode === 'learn') {
        if (correct) {
          it.stage++;
          it.at = this.tick + 1 + it.stage;
          if (it.stage >= LEARN_STEPS.length) {
            it.done = true;
            R.graduate(this.prog, it.card.id, now, it.errors);
            this.stats.graduated++;
            res.graduated = true;
            res.due = (this.prog.cards[it.card.id] || {}).due;
          }
        } else {
          it.errors++;
          it.stage = Math.max(1, it.stage - 1);
          it.at = this.tick + 2;
        }
        return res;
      }
      if (!it.graded) {
        it.graded = true;
        const st = (this.prog.cards || {})[it.card.id];
        const early = this.mode !== 'review' && st && st.due > now;
        const r = R.review(this.prog, it.card.id, !!correct, now, early);
        Object.assign(res, r);
        if (r.unmarked) this.stats.unmarked++; // elle n'était pas si bien connue : retour dans le cycle de révision
        else if (r.after > r.before) this.stats.promoted++;
        else if (r.after < r.before) this.stats.demoted++;
      }
      if (correct) it.done = true;
      else { it.retry = true; it.at = this.tick + 3; }
      return res;
    }
    /** Rétablit ou coupe la saisie au clavier pour la suite de la séance (réglage changé en cours de route).
        Coupée, la question à écrire en cours devient une carte à retourner si elle attend encore sa réponse
        (pending) : la méthode renvoie alors true, et l'écran est à réafficher. */
    setTyping(on, pending = true) {
      this.typing = !!on;
      const step = this.step;
      if (!this.typing && pending && step && step.kind === 'type') { step.kind = 'flip'; return true; }
      return false;
    }
    /** Met de côté la carte de l'étape courante (« déjà connue » ou « ignorée ») : elle quitte la séance sans être notée. */
    setAside(mark) {
      const step = this.step || this.current();
      if (!step) return null;
      const it = step.item;
      R.setMark(this.prog, it.card.id, mark, this.clock());
      this.items.splice(this.items.indexOf(it), 1);
      this.total = this.mode === 'learn' ? this.items.length * LEARN_STEPS.length : this.items.length;
      this.stats.cards = this.items.length;
      this.stats.aside++;
      this.step = null;
      this.lastId = null;
      return it.card;
    }
  };
})((globalThis.A = globalThis.A || {}));
