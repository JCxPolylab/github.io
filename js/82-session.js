/* Ardoise — séances de travail en plein écran : mémorisation, entraînement, examen et copie corrigée. */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store, S = A.schema, R = A.srs, Q = A.q;
  const state = A.state, nav = A.nav;
  const Ses = (A.session = { active: null });
  const exams = {}; // examens en cours, par module (conservés tant que la page reste ouverte)

  /* ---------- Claude dans la page (facultatif) ---------- */
  const AI = (A.ai = {});
  AI.available = () => typeof A.caps.sample === 'function';
  AI.message = function (e) {
    const code = e && e.code;
    if (code === 'cancelled') return '';
    if (code === 'not_granted' || code === 'sampling_disabled' || code === 'not_declared' || code === 'capability_disabled') return 'Claude n\'est pas disponible pour cette page.';
    if (code === 'rate_limited') return e.reason === 'usage_limit' ? 'Votre limite d\'utilisation de Claude est atteinte. Réessayez plus tard.' : 'Trop de demandes d\'un coup. Réessayez dans un instant.';
    if (code === 'session_expired') return 'Votre session Claude a expiré : reconnectez-vous.';
    if (code === 'refused') return 'Claude n\'a pas souhaité répondre à cette demande.';
    if (code === 'prompt_too_large') return 'La demande est trop longue : réduisez le texte fourni.';
    if (code === 'invalid_json') return 'La réponse de Claude n\'était pas exploitable. Réessayez.';
    return 'La demande à Claude a échoué. Réessayez.';
  };
  /** Bloc « Demander à Claude » : bouton, zone de réponse diffusée en direct, arrêt possible. */
  AI.panel = function (label, buildPrompt, o = {}) {
    if (!AI.available()) return null;
    const out = h('div.ai-out', { hidden: true });
    let ctl = null;
    const btn = UI.btn(label, { icon: 'sparkle', small: true, kind: 'soft' });
    const stop = UI.btn('Arrêter', { small: true, kind: 'ghost', icon: 'stop', onclick: () => ctl && ctl.abort() });
    stop.hidden = true;
    btn.addEventListener('click', async () => {
      ctl = new AbortController();
      btn.disabled = true; stop.hidden = false; out.hidden = false;
      out.textContent = 'Claude réfléchit…';
      try {
        const sample = A.caps.sample;
        if (o.json) {
          const data = await sample.json(buildPrompt(), { signal: ctl.signal, modelTier: o.tier || 'default', cache: false });
          U.clear(out);
          o.onJson(data, out);
        } else {
          const r = await sample(buildPrompt(), { signal: ctl.signal, modelTier: o.tier || 'default', cache: false, onText: ({ text }) => { out.textContent = text; } });
          out.innerHTML = A.md.render(r.text, o.mdo);
          out.classList.add('md');
          if (r.truncated) out.appendChild(h('p.small.muted', 'Réponse coupée par la limite de longueur.'));
        }
      } catch (e) {
        const msg = AI.message(e);
        if (e && e.text && !o.json) { out.innerHTML = A.md.render(e.text, o.mdo); out.appendChild(h('p.small.muted', 'Réponse interrompue.')); }
        else if (msg) out.textContent = msg; else out.hidden = true;
      } finally {
        btn.disabled = false; stop.hidden = true;
      }
    });
    return h('div.ai', h('div.row', btn, stop), out);
  };
  function describe(inst) {
    return 'Type : ' + A.QT[inst.type].label + '\nÉnoncé : ' + (inst.question || '') + (inst.type === 'cloze' ? '\nTexte à trous : ' + inst.text : '') +
      (inst.type === 'mcq' ? '\nChoix : ' + inst.choices.map((c, i) => '(' + (i + 1) + ') ' + c.text).join(' ; ') : '') + '\nBonne réponse : ' + Q.answerText(inst) + (inst.explanation ? '\nExplication du module : ' + inst.explanation : '');
  }
  function aiExplain(mod, inst, value) {
    return AI.panel('Demander une explication à Claude', () =>
      'Tu aides un élève à comprendre une erreur. Réponds en français, en 4 à 8 phrases, sans le féliciter ni le gronder. ' +
      'Explique pourquoi sa réponse est fausse, puis le raisonnement qui mène à la bonne. Formules en LaTeX entre dollars ($...$).\n\n' +
      'Module : ' + mod.title + (mod.level ? ' (' + mod.level + ')' : '') + '\n' + describe(inst) + '\nRéponse de l\'élève : ' + (Q.valueText(inst, value) || '(aucune)'), { mdo: Q.mdOpts(mod) });
  }
  function aiGrade(mod) {
    return (inst, getText, setScore) => AI.panel('Faire corriger par Claude', () =>
      'Tu corriges la réponse d\'un élève à une question ouverte. Sois juste et précis, en français.\n' +
      'Réponds uniquement par un objet JSON : {"score": nombre entre 0 et 1, "feedback": "2 à 4 phrases : ce qui est juste, ce qui manque"' + (inst.criteria ? ', "criteria": [true ou false pour chaque critère, dans l\'ordre]' : '') + '}.\n\n' +
      'Module : ' + mod.title + (mod.level ? ' (' + mod.level + ')' : '') + '\nQuestion : ' + inst.question + '\nCorrigé de référence : ' + (inst.modelAnswer || '(non fourni)') +
      (inst.criteria ? '\nCritères : ' + inst.criteria.map((c, i) => i + 1 + '. ' + c).join(' ; ') : '') + '\n\nRéponse de l\'élève :\n"""\n' + getText().slice(0, 6000) + '\n"""',
      { json: true, onJson: (d, out) => {
        const score = U.clamp(Number(d && d.score) || 0, 0, 1);
        out.appendChild(h('p', h('strong', 'Avis de Claude : ' + Math.round(score * 100) + ' %. '), String((d && d.feedback) || '')));
        const apply = UI.btn('Retenir cette évaluation', { small: true, onclick: () => { setScore(score, d && d.criteria); apply.disabled = true; UI.toast('Évaluation reportée ci-dessus : vous pouvez encore l\'ajuster.'); } });
        out.appendChild(apply);
      } });
  }

  /* ---------- cadre plein écran ---------- */
  function overlay(mod, title, o = {}) {
    if (Ses.active) Ses.dismiss();
    const meter = h('i', { style: { width: '0%' } });
    const right = h('div.seance-right.num');
    const col = h('div.seance-col');
    const foot = h('div.seance-col.seance-actions');
    const quit = UI.iconBtn('x', 'Quitter la séance', () => (o.onQuit ? o.onQuit() : api.close()));
    const strip = h('div.seance-strip', { hidden: true });
    const scroll = h('div.seance-scroll', col);
    const toolbar = h('div.seance-tools');
    // le corps de la séance : la question à gauche, le bandeau d'outils (calculatrice, bloc-notes) à droite quand il est ouvert
    const body = h('div.seance-body', h('div.seance-main', strip, scroll, h('footer.seance-foot', foot)));
    const el = h('div.seance', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title + ', ' + mod.title, dataset: { hue: mod.color } },
      h('header.seance-bar', quit, h('div.seance-title', h('strong', title), h('span', mod.title)), h('div.seance-meter', h('div.meter', meter)), toolbar, right),
      body);
    let keyHandler = null;
    const onKey = (e) => {
      if (UI.modalOpen() || UI.menuOpen()) return; // une fenêtre ou un menu ouvert garde le clavier pour lui
      if (e.target && e.target.closest && e.target.closest('.outils')) return; // la calculatrice et les notes ont leur propre clavier
      if ((e.altKey || e.ctrlKey || e.metaKey) && e.key !== 'Enter') return;
      if (e.key === 'Escape') { e.preventDefault(); quit.click(); return; }
      if (keyHandler) keyHandler(e);
    };
    const api = {
      el, col, foot, right, strip, mod, toolbar, body,
      setProgress: (p) => { meter.style.width = Math.round(U.clamp(p, 0, 1) * 100) + '%'; },
      setKeys: (fn) => { keyHandler = fn; },
      /** Remplace le contenu et les actions de l'écran courant. */
      screen(content, actions) {
        col.replaceChildren(...[].concat(content).filter(Boolean));
        foot.replaceChildren(...[].concat(actions || []).filter(Boolean));
        scroll.scrollTop = 0;
      },
      cleanup: [],
      destroy() { document.removeEventListener('keydown', onKey, true); api.cleanup.forEach((fn) => fn()); el.remove(); UI.tipHide(); },
      close() {
        if (Ses.active !== api) return;
        Ses.active = null;
        api.destroy();
        St.flush();
        // on remplace l'entrée « séance » de l'historique par la page d'origine (sans history.back(), peu sûr dans une page intégrée)
        if (location.hash === '#seance') { try { history.replaceState(null, '', nav.hashOf(nav.route)); } catch (e) { location.hash = nav.hashOf(nav.route).slice(1); return; } }
        nav.render({ keepScroll: true });
      },
    };
    document.getElementById('layers').appendChild(el);
    document.addEventListener('keydown', onKey, true);
    if (o.tools && A.tools) api.tools = A.tools.attach(api, o.tools);
    Ses.active = api;
    if (location.hash !== '#seance') location.hash = 'seance';
    return api;
  }
  /** Fermeture provoquée par la navigation (bouton Retour du navigateur). */
  Ses.dismiss = function () {
    const a = Ses.active;
    if (!a) return;
    Ses.active = null;
    a.destroy();
    St.flush();
  };
  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '');
  const hintBlock = (text, mdo) => {
    if (!text) return null;
    const out = h('div.hint-text.md', { hidden: true, html: A.md.auto(text, mdo) });
    const b = UI.btn('Voir un indice', { small: true, kind: 'ghost', icon: 'bulb', onclick: () => { out.hidden = false; b.hidden = true; } });
    return h('div.hint', b, out);
  };

  /* ====================================================================
     Mémorisation
     ==================================================================== */
  const MEMO_TITLES = { learn: 'Nouvelles cartes', review: 'Révision', cram: 'Révision libre', hard: 'Cartes difficiles' };
  /** o.only (Set d'identifiants de cartes) et o.marked : sélection faite dans l'onglet Mémoriser (thèmes, états).
      Sans option, la séance porte sur tout le module (accueil, suite d'une séance). */
  Ses.memorize = function (mod, mode, o = {}) {
    const prog = St.prog(mod.id), set = state.settings, mdo = Q.mdOpts(mod);
    const s = new R.Session(mod, prog, { mode, count: mode === 'learn' ? set.newCards : set.reviewMax, only: o.only, marked: o.marked, typing: set.typing !== false });
    if (!s.size) { UI.toast(mode === 'learn' ? 'Toutes les cartes ont déjà été vues.' : 'Aucune carte à réviser pour l\'instant.'); return; }
    const ov = overlay(mod, MEMO_TITLES[mode]);
    let t0 = 0;
    /* Mettre de côté la carte affichée, à n'importe quelle étape : « déjà connue » (comptée comme sue) ou « ignorée »
       (hors de tout). Elle quitte la séance sans être notée et sans rapporter de points. */
    function setAside(mark) {
      const card = s.setAside(mark);
      if (!card) return;
      St.saveProg(mod.id);
      UI.toast(mark === 'known' ? 'Carte marquée « déjà connue ».' : 'Carte ignorée.', { action: { label: 'Annuler', fn: () => { R.setMark(St.prog(mod.id), card.id, null); St.saveProg(mod.id); UI.toast('Carte remise à apprendre : elle reviendra dans une prochaine séance.'); } } });
      next();
    }
    /* Saisie au clavier : réglage général (Réglages, onglet Mémoriser), que l'on change ici sans quitter la séance.
       Coupée, la question à écrire affichée devient une carte à retourner, sauf si elle vient d'être corrigée. */
    function setTyping(on) {
      set.typing = on;
      St.saveSettings();
      const step = s.step;
      if (s.setTyping(on, !(step && step.answered))) show();
      UI.toast(on ? 'Saisie au clavier rétablie pour les prochaines cartes.' : 'Plus de saisie au clavier : vous retournez les cartes.');
    }
    const canType = s.items.some((it) => R.typable(it.card)); // sinon le réglage ne changerait rien à cette séance
    const aside = UI.iconBtn('more', 'Options de la séance', (e) => UI.menu(e.currentTarget, [
      { title: 'Cette carte' },
      { label: 'Je la connais déjà', icon: 'check', onclick: () => setAside('known') },
      { label: 'L\'ignorer', icon: 'x', onclick: () => setAside('ignored') },
      canType ? 'sep' : null,
      canType ? { title: 'Saisie au clavier' } : null,
      canType ? { label: s.typing ? 'Ne plus écrire les réponses' : 'Écrire de nouveau les réponses', icon: 'keyboard', onclick: () => setTyping(!s.typing) } : null,
    ]));
    ov.toolbar.appendChild(aside);
    const face = (text, cls) => h('div.' + cls + '.md', { html: A.md.auto(text, mdo) });
    const figure = (card) => (card.image ? h('div.flash-img', { html: A.md.figure(card.image, mdo.assets) }) : null);
    const answerBlock = (card) => h('div.flash-answer', h('div.flash-back.md', { html: A.md.auto(card.back, mdo) }), card.note ? h('div.flash-note.md', { html: A.md.auto(card.note, mdo) }) : null);

    function commit(correct) {
      const sec = (Date.now() - t0) / 1000;
      const res = s.answer(correct);
      A.online.award(mod.id, { k: 'card', ok: !!correct });
      St.record(mod.id, correct, sec);
      St.saveProg(mod.id);
      return res;
    }
    function next() { show(); }

    function show() {
      const step = s.current();
      ov.setProgress(s.progress());
      ov.right.textContent = s.mode === 'learn' ? '' : s.items.filter((it) => it.graded).length + ' / ' + s.size;
      ov.step = step; // étape courante, consultable par les tests
      if (!step) return summary();
      t0 = Date.now();
      ({ present, mcq: quiz, 'mcq-rev': quiz, type: typed, flip })[step.kind](step);
    }

    function present(step) {
      const c = step.card;
      const go = UI.btn('J\'ai compris', { kind: 'primary', large: true, onclick: () => { s.answer(true); next(); } });
      const setAsideRow = h('div.flash-aside',
        UI.btn('Je la connais déjà', { small: true, kind: 'ghost', icon: 'check', onclick: () => setAside('known') }),
        UI.btn('Ignorer cette carte', { small: true, kind: 'ghost', icon: 'x', onclick: () => setAside('ignored') }));
      ov.screen([h('div.flash', h('span.chip.chip-acc', 'Nouvelle carte'), face(c.front, 'flash-front'), figure(c), h('hr'), answerBlock(c)), setAsideRow], [h('span.spacer'), go]);
      ov.setKeys((e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go.click(); } });
    }

    /** Écran de correction après une erreur (ou une réponse approximative). */
    function correction(step, correct, verdictText, allowOverride) {
      const c = step.card;
      let ok = correct;
      const cont = UI.btn('Continuer', { kind: 'primary', large: true, onclick: () => { commit(ok); next(); } });
      const override = allowOverride ? UI.btn('Ma réponse était juste', { kind: 'ghost', onclick: () => { ok = true; commit(true); next(); } }) : null;
      const box = h('div.flash-fix.' + (correct ? 'is-near' : 'is-wrong'), h('div.verdict.verdict-' + (correct ? 'partial' : 'ko'), h('span.verdict-icon', UI.icon(correct ? 'half' : 'x')), h('strong', verdictText)),
        h('div.flash-recap', face(c.front, 'flash-front-sm'), answerBlock(c)));
      ov.col.appendChild(box);
      ov.foot.replaceChildren(override || h('span'), h('span.spacer'), cont);
      box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      ov.setKeys((e) => { if (e.key === 'Enter') { e.preventDefault(); cont.click(); } });
      setTimeout(() => cont.focus({ preventScroll: true }), 30);
    }

    function quiz(step) {
      const c = step.card, rev = step.kind === 'mcq-rev';
      let locked = false;
      const btns = step.choices.map((ch, i) => {
        const b = h('button.choice', { type: 'button' }, h('span.choice-key', String(i + 1)), h('span.choice-body', h('span.choice-text.md', { html: A.md.auto(ch.text, mdo) })), h('span.choice-mark', { 'aria-hidden': 'true' }));
        b.addEventListener('click', () => {
          if (locked) return;
          locked = true;
          btns.forEach((x, k) => { x.classList.add(step.choices[k].ok ? 'is-correct' : x === b ? 'is-wrong' : 'is-neutral'); x.disabled = true; });
          b.querySelector('.choice-mark').appendChild(UI.icon(ch.ok ? 'check' : 'x'));
          if (ch.ok) { commit(true); ov.setKeys(null); setTimeout(next, 620); }
          else correction(step, false, 'Ce n\'était pas ça');
        });
        return b;
      });
      ov.screen([h('div.flash-q', h('p.q-kicker', rev ? 'À quoi correspond cette réponse ?' : 'Quelle est la bonne réponse ?'), face(rev ? c.back : c.front, 'flash-front'), rev ? null : figure(c), rev ? null : hintBlock(c.hint, mdo)), h('div.choices', btns)], []);
      ov.setKeys((e) => { if (typing(e)) return; const n = +e.key - 1; if (n >= 0 && n < btns.length) { e.preventDefault(); btns[n].click(); } });
    }

    function typed(step) {
      const c = step.card;
      const input = h('input.field.answer-input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Tapez la réponse', 'aria-label': 'Votre réponse' });
      let done = false;
      const submit = (giveUp) => {
        if (done) return;
        const r = giveUp ? { ok: false } : R.checkTyped(c, input.value);
        if (r.empty) { input.focus(); return; }
        done = true;
        step.answered = true; // la correction est affichée : couper la saisie ne change plus cette question
        input.readOnly = true;
        input.classList.add(r.ok ? 'is-correct' : 'is-wrong');
        ok.disabled = true; skip.disabled = true;
        if (r.ok && r.exact) { commit(true); ov.setKeys(null); setTimeout(next, 620); }
        else if (r.ok) correction(step, true, 'Presque : vérifiez l\'orthographe');
        else correction(step, false, giveUp ? 'Voici la réponse' : 'Ce n\'était pas ça', !giveUp);
      };
      const ok = UI.btn('Valider', { kind: 'primary', large: true, onclick: () => submit(false) });
      const skip = UI.btn('Je ne sais pas', { kind: 'ghost', onclick: () => submit(true) });
      ov.screen([h('div.flash-q', h('p.q-kicker', 'Écrivez la réponse'), face(c.front, 'flash-front'), figure(c), hintBlock(c.hint, mdo)), h('div.answer', h('div.answer-row', input))], [skip, h('span.spacer'), ok]);
      ov.setKeys((e) => { if (e.key === 'Enter' && !done) { e.preventDefault(); submit(false); } });
      setTimeout(() => input.focus({ preventScroll: true }), 40);
    }

    function flip(step) {
      const c = step.card;
      const reveal = UI.btn('Afficher la réponse', { kind: 'primary', large: true, onclick: () => {
        ov.col.appendChild(h('div.flash-reveal', h('hr'), answerBlock(c)));
        const no = UI.btn('Je ne savais pas', { large: true, kind: 'danger', onclick: () => { commit(false); next(); } });
        const yes = UI.btn('Je savais', { large: true, kind: 'primary', onclick: () => { commit(true); next(); } });
        ov.foot.replaceChildren(no, h('span.spacer'), yes);
        ov.setKeys((e) => { if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); no.click(); } if (e.key === '2' || e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); yes.click(); } });
      } });
      ov.screen(h('div.flash-q', h('p.q-kicker', 'Répondez de tête, puis vérifiez'), face(c.front, 'flash-front'), figure(c), hintBlock(c.hint, mdo)), [h('span.spacer'), reveal]);
      ov.setKeys((e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal.click(); } });
    }

    function summary() {
      ov.setProgress(1);
      ov.right.textContent = '';
      aside.hidden = true;
      // la suite proposée reste dans la sélection de départ (thèmes, états)
      const st = s.stats, sum = R.summary(mod, prog, Date.now(), o.only);
      const rate = st.answers ? Math.round((st.correct / st.answers) * 100) : 100;
      const lines = [];
      if (mode === 'learn') { if (st.graduated || !st.aside) lines.push(U.plural(st.graduated, 'carte apprise', 'cartes apprises') + '. Première révision ' + U.fmtIn(R.INTERVALS[1]) + '.'); }
      else if (st.cards || !st.aside) lines.push(U.plural(st.cards, 'carte revue', 'cartes revues') + (st.promoted ? ', ' + st.promoted + ' en progrès' : '') + (st.demoted ? ', ' + st.demoted + ' à consolider' : '') + '.');
      if (st.aside) lines.push(U.plural(st.aside, 'carte mise de côté', 'cartes mises de côté') + ' : vous les retrouvez dans la liste des cartes.');
      if (st.unmarked) lines.push(st.unmarked > 1 ? st.unmarked + ' cartes « déjà connues » ont été ratées : elles reviennent en apprentissage.' : 'Une carte « déjà connue » a été ratée : elle revient en apprentissage.');
      if (sum.due) lines.push(U.plural(sum.due, 'carte') + ' encore à réviser maintenant.');
      else if (sum.nextDue) lines.push('Prochaine révision ' + U.fmtIn(sum.nextDue - Date.now()) + '.');
      const more = [];
      if (sum.due) more.push(UI.btn('Réviser ' + U.plural(Math.min(sum.due, set.reviewMax), 'carte'), { kind: 'primary', large: true, onclick: () => Ses.memorize(mod, 'review', o) }));
      else if (sum.new) more.push(UI.btn('Apprendre ' + U.plural(Math.min(sum.new, set.newCards), 'autre carte', 'autres cartes'), { kind: 'primary', large: true, onclick: () => Ses.memorize(mod, 'learn', o) }));
      ov.screen(h('div.bilan', h('h2', 'Séance terminée'),
        // toutes les cartes mises de côté avant la première réponse : pas de score à afficher
        st.answers || !st.aside ? h('div.tiles', h('div.card.tile', h('div.tile-label', 'Réponses'), h('div.tile-value.num', String(st.answers))), h('div.card.tile', h('div.tile-label', 'Justes'), h('div.tile-value.num', rate + ' %'), UI.meter(rate / 100, 'meter-thin'))) : null,
        lines.map((l) => h('p', l))), [UI.btn('Terminer', { large: true, kind: more.length ? null : 'primary', onclick: () => ov.close() }), h('span.spacer')].concat(more));
      ov.setKeys((e) => { if (e.key === 'Enter') { e.preventDefault(); (more[0] || ov.foot.querySelector('.btn')).click(); } });
    }
    show();
  };

  /* ====================================================================
     Entraînement (exercices corrigés un par un)
     ==================================================================== */
  function recordExercise(mod, q, r, sec) {
    const prog = St.prog(mod.id);
    const e = prog.ex[q.id] || (prog.ex[q.id] = { n: 0, ok: 0, best: 0 });
    e.n++;
    if (r.ok) e.ok++;
    e.last = Date.now();
    e.lastOk = !!r.ok;
    e.best = Math.max(e.best || 0, Math.round(r.score * 1000) / 1000);
    A.online.award(mod.id, { k: 'ex', d: q.difficulty || 1, s: Math.round((r.score || 0) * 1000) / 1000 });
    St.record(mod.id, !!r.ok, sec);
  }
  function qMeta(inst, label) {
    return h('div.q-meta', h('span.q-count.num', label), h('span.chip', A.QT[inst.type].label), inst.topic ? h('span.chip', inst.topic) : null, inst.difficulty ? UI.dots(inst.difficulty) : null,
      inst.points && inst.points !== 1 ? h('span.chip.num', U.fmtNum(inst.points, 2) + ' pts') : null);
  }
  function courseLink(mod, inst) {
    const sec = inst.section && mod.course.find((s) => s.id === inst.section);
    if (!sec) return null;
    return UI.btn('Revoir le cours : ' + U.cut(sec.title, 40), { small: true, kind: 'ghost', icon: 'book', onclick: () => UI.modal({ title: sec.title, wide: true, body: h('div.md.prose', { html: A.md.render(sec.content, Q.mdOpts(mod)) }), actions: [{ label: 'Fermer', kind: 'primary' }] }) });
  }
  Ses.courseLink = courseLink;

  Ses.practice = function (mod, list) {
    if (!list || !list.length) { UI.toast('Aucun exercice à lancer.'); return; }
    const mdo = Q.mdOpts(mod);
    const insts = list.map((q) => Q.instantiate(q));
    const results = new Array(insts.length).fill(null);
    const ov = overlay(mod, 'Entraînement', { tools: { module: mod.id } });
    let i = 0;

    function show() {
      const inst = insts[i];
      ov.setProgress(i / insts.length);
      ov.right.textContent = i + 1 + ' / ' + insts.length;
      const t0 = Date.now();
      let phase = 'answer';
      const fb = h('div.q-feedback');
      const validate = UI.btn('Valider', { kind: 'primary', large: true, disabled: true, onclick: () => check() });
      const skip = insts.length > 1 ? UI.btn('Passer', { kind: 'ghost', onclick: () => advance() }) : h('span');
      const w = Q.widget(inst, {
        mdo,
        onChange: () => { if (phase === 'answer') validate.disabled = !Q.isAnswered(inst, w.get()); },
        onAssess: () => { if (phase === 'assess') cont.disabled = w.get().self == null; },
        aiGrade: aiGrade(mod),
      });
      const cont = UI.btn(i + 1 < insts.length ? 'Question suivante' : 'Voir le bilan', { kind: 'primary', large: true, onclick: () => finishQuestion() });
      let pending = null;
      // aide ouverte avant de répondre : signalée au bilan (la progression n'en tient pas compte)
      let helped = false;
      const help = Q.help(inst, { mdo, course: courseLink(mod, inst), onUse: () => { if (phase === 'answer') helped = true; } });

      function check() {
        const v = w.get();
        const r = Q.grade(inst, v);
        if (r.empty) return;
        if (r.invalid) { w.invalid(r); return; }
        w.lock();
        if (r.manual) {
          phase = 'assess';
          w.assess();
          cont.disabled = w.get().self == null;
          ov.foot.replaceChildren(h('span.spacer'), cont);
          ov.setKeys((e) => { if (e.key === 'Enter' && !typing(e) && !cont.disabled) { e.preventDefault(); cont.click(); } });
          return;
        }
        feedback(r, v);
      }
      function feedback(r, v) {
        phase = 'done';
        pending = r;
        w.reveal(r);
        fb.appendChild(Q.verdict(inst, r));
        if (inst.explanation) fb.appendChild(h('div.explain', h('h4', 'Explication'), h('div.md', { html: A.md.render(inst.explanation, mdo) })));
        const extras = h('div.row', courseLink(mod, inst));
        if (!r.ok) { const p = aiExplain(mod, inst, v); if (p) extras.appendChild(p); }
        if (extras.childNodes.length) fb.appendChild(extras);
        ov.foot.replaceChildren(h('span.spacer'), cont);
        ov.setKeys((e) => { if (e.key === 'Enter' && !typing(e)) { e.preventDefault(); cont.click(); } });
        setTimeout(() => { fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); cont.focus({ preventScroll: true }); }, 40);
      }
      function finishQuestion() {
        let r = pending;
        if (phase === 'assess') { r = Q.grade(inst, w.get()); if (r.manual) return; }
        results[i] = { r, value: w.get(), helped };
        recordExercise(mod, list[i], r, (Date.now() - t0) / 1000);
        St.saveProg(mod.id);
        advance();
      }
      const card = h('div.q-card', qMeta(inst, insts.length > 1 ? 'Question ' + (i + 1) + ' sur ' + insts.length : 'Exercice'), Q.stem(inst, mdo), w.el, help, fb);
      ov.screen(card, [skip, h('span.spacer'), validate]);
      ov.setKeys((e) => {
        if (phase !== 'answer') return;
        if (e.target && e.target.closest && e.target.closest('.help')) return; // Entrée ouvre l'élément d'aide, sans valider
        if (e.key === 'Enter' && (!typing(e) || e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey)) {
          if (e.target.tagName === 'TEXTAREA' && !(e.metaKey || e.ctrlKey)) return;
          e.preventDefault();
          if (w.enter && w.enter(e)) return; // plusieurs champs : Entrée passe d'abord au champ vide suivant
          if (!validate.disabled) validate.click();
          return;
        }
        if (!typing(e) && w.key && w.key(e)) e.preventDefault();
      });
      if (inst.type === 'numeric' || inst.type === 'text' || inst.type === 'multi') setTimeout(() => w.focus(), 60);
    }
    function advance() { i++; if (i < insts.length) show(); else summary(); }

    function summary() {
      ov.setProgress(1);
      ov.right.textContent = '';
      const done = results.filter(Boolean);
      const max = U.sum(insts, (q, k) => (results[k] ? q.points || 1 : 0)), got = U.sum(insts, (q, k) => (results[k] ? (q.points || 1) * results[k].r.score : 0));
      const failed = list.filter((q, k) => results[k] && !results[k].r.ok);
      const rows = h('div.rows', insts.map((q, k) => {
        const res = results[k];
        return h('div.row-item', h('span.exo-state.exo-' + (!res ? 'todo' : res.r.ok ? 'ok' : 'retry'), res ? UI.icon(res.r.ok ? 'check' : 'x', 16) : null),
          h('div.row-main', h('div.row-title.clamp.md', { html: Q.preview(q, mdo) }), h('div.row-sub', (!res ? 'Passée' : res.r.ok ? 'Réussie' : res.r.score > 0 ? 'En partie juste' : 'À retravailler') + (res && res.helped ? ', aide utilisée' : ''))));
      }));
      const helpedOk = done.filter((d) => d.r.ok && d.helped).length;
      const acts = [UI.btn('Terminer', { large: true, kind: failed.length ? null : 'primary', onclick: () => ov.close() }), h('span.spacer')];
      if (failed.length) acts.push(UI.btn('Refaire ' + U.plural(failed.length, 'question ratée', 'questions ratées'), { kind: 'primary', large: true, icon: 'refresh', onclick: () => Ses.practice(mod, failed) }));
      ov.screen(h('div.bilan', h('h2', done.length ? 'Entraînement terminé' : 'Aucune question traitée'),
        done.length ? h('div.tiles', h('div.card.tile', h('div.tile-label', 'Score'), h('div.tile-value.num', U.fmtNum(got, 1), h('small', ' / ' + U.fmtNum(max, 1))), UI.meter(max ? got / max : 0, 'meter-thin')),
          h('div.card.tile', h('div.tile-label', 'Questions réussies'), h('div.tile-value.num', done.filter((d) => d.r.ok).length + '', h('small', ' / ' + done.length)), helpedOk ? h('div.tile-note', 'dont ' + helpedOk + ' avec l\'aide') : null)) : null,
        rows), acts);
      ov.setKeys(null);
    }
    show();
  };

  /* ====================================================================
     Défi (version en ligne) : une série de questions fixée à l'avance, la même pour tous les joueurs
     (valeurs tirées avec la même graine), corrigées une à une, sans aide, chronométrées.
     o : kind ('challenge' | 'weekly' | 'duel'), title, questions (exercices), seed,
         hud (élément affiché sous la barre), startAt() et deadline() (heures locales, duel),
         done ({ i, score, ms, answers } : reprise d'un duel), onAnswer(k, r, ms), onFinish(res, ov) → { body, actions }
     ==================================================================== */
  Ses.contest = function (mod, o) {
    const mdo = Q.mdOpts(mod);
    const list = o.questions;
    const insts = list.map((q, k) => Q.instantiate(q, U.rng(((o.seed >>> 0) + (k + 1) * 7919) >>> 0)));
    const n = insts.length;
    const d = o.done || null;
    const res = { score: d ? d.score : 0, max: n, ms: d ? d.ms : 0, answers: d ? d.answers.slice() : [] };
    let i = d ? d.i : 0, finished = false, t0 = 0, timer = null;
    const ov = overlay(mod, o.title, { tools: { module: mod.id }, onQuit: () => quit() });
    if (o.hud) { ov.strip.hidden = false; ov.strip.replaceChildren(o.hud); }
    ov.cleanup.push(() => clearInterval(timer));

    function tick() {
      if (o.deadline) {
        const left = (o.deadline() - Date.now()) / 1000;
        ov.right.textContent = U.clock(Math.max(0, left));
        ov.right.classList.toggle('is-late', left < 30);
        if (left <= 0 && !finished) { UI.toast('Temps écoulé.'); end(); }
      } else if (t0) ov.right.textContent = U.clock((Date.now() - t0) / 1000);
    }
    function countdown() {
      const big = h('div.countdown.num', { 'aria-live': 'polite' });
      ov.screen(h('div.countdown-box', h('p', o.kind === 'duel' ? 'Le duel commence dans' : 'Début dans'), big, h('p.muted.small', 'Mêmes questions pour les deux joueurs. Pas d\'aide, la calculatrice reste disponible.')), []);
      const step = () => { const s = Math.ceil((o.startAt() - Date.now()) / 1000); if (s <= 0) { clearInterval(cd); begin(); return; } if (big.textContent !== String(s)) big.textContent = String(s); };
      const cd = setInterval(step, 100);
      ov.cleanup.push(() => clearInterval(cd));
      step();
    }
    function begin() {
      if (Ses.active !== ov) return;
      t0 = Date.now();
      timer = setInterval(tick, 250);
      tick();
      show();
    }
    function show() {
      if (finished) return;
      if (i >= n) { end(); return; }
      const inst = insts[i], tq = Date.now();
      let phase = 'answer';
      ov.setProgress(i / n);
      const fb = h('div.q-feedback');
      const validate = UI.btn('Valider', { kind: 'primary', large: true, disabled: true, onclick: () => check() });
      const skip = UI.btn('Je ne sais pas', { kind: 'ghost', onclick: () => commit(Q.grade(inst, undefined)) });
      const w = Q.widget(inst, { mdo, onChange: () => { if (phase === 'answer') validate.disabled = !Q.isAnswered(inst, w.get()); } });
      const next = UI.btn(i + 1 < n ? 'Question suivante' : 'Voir le résultat', { kind: 'primary', large: true, onclick: () => { i++; show(); } });
      function check() {
        const r = Q.grade(inst, w.get());
        if (r.empty) return;
        if (r.invalid) { w.invalid(r); return; }
        commit(r.manual ? Object.assign({}, r, { manual: false, ok: false, score: 0 }) : r);
      }
      function commit(r) {
        if (phase !== 'answer' || finished) return;
        phase = 'done';
        const ms = Date.now() - tq, k = i;
        res.score += r.score || 0;
        res.ms += ms;
        res.answers.push(Math.round((r.score || 0) * 1000) / 1000);
        recordExercise(mod, list[k], r, ms / 1000);
        St.saveProg(mod.id);
        if (o.onAnswer) Promise.resolve().then(() => o.onAnswer(k, r, ms)).catch((e) => console.warn('Réponse non transmise', e));
        w.lock();
        w.reveal(r);
        fb.appendChild(r.empty ? h('div.verdict.verdict-ko', h('span.verdict-icon', UI.icon('x')), h('strong', 'Sans réponse')) : Q.verdict(inst, r));
        if (!r.ok && inst.type !== 'multi' && inst.type !== 'open') fb.appendChild(h('p.answer-expected', h('span', 'Réponse attendue : '), h('strong.md', { html: A.md.auto(Q.answerText(inst), mdo) })));
        if (inst.explanation) fb.appendChild(h('details.explain', h('summary', 'Explication'), h('div.md', { html: A.md.render(inst.explanation, mdo) })));
        ov.foot.replaceChildren(h('span.spacer'), next);
        ov.setKeys((e) => { if (e.key === 'Enter' && !typing(e)) { e.preventDefault(); next.click(); } });
        setTimeout(() => { fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); next.focus({ preventScroll: true }); }, 40);
      }
      ov.screen(h('div.q-card', qMeta(inst, 'Question ' + (i + 1) + ' sur ' + n), Q.stem(inst, mdo), w.el, fb), [skip, h('span.spacer'), validate]);
      ov.setKeys((e) => {
        if (phase !== 'answer') return;
        if (e.key === 'Enter' && (!typing(e) || e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey)) {
          if (e.target.tagName === 'TEXTAREA' && !(e.metaKey || e.ctrlKey)) return;
          e.preventDefault();
          if (w.enter && w.enter(e)) return;
          if (!validate.disabled) validate.click();
          return;
        }
        if (!typing(e) && w.key && w.key(e)) e.preventDefault();
      });
      if (inst.type === 'numeric' || inst.type === 'text' || inst.type === 'multi') setTimeout(() => w.focus(), 60);
    }
    function end() {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      while (res.answers.length < n) res.answers.push(0);
      ov.setProgress(1);
      ov.right.textContent = '';
      ov.right.classList.remove('is-late');
      ov.setKeys(null);
      ov.screen(h('div.loading', h('span.spinner', { 'aria-hidden': 'true' }), 'Envoi du résultat…'), []);
      Promise.resolve().then(() => o.onFinish(res, ov))
        .then((out) => { if (Ses.active === ov && out) ov.screen(out.body, out.actions); })
        .catch((e) => { if (Ses.active === ov) ov.screen(UI.notice(String((e && e.message) || e), 'bad'), [h('span.spacer'), UI.btn('Fermer', { kind: 'primary', onclick: () => ov.close() })]); });
    }
    async function quit() {
      if (finished || !t0) { ov.close(); return; }
      const yes = await UI.confirm({ title: 'Abandonner ?', text: 'Les questions sans réponse compteront comme fausses' + (o.kind === 'duel' ? ' ; votre adversaire continue de jouer.' : '.'), ok: 'Abandonner', danger: true });
      if (yes) end();
    }
    if (o.startAt && o.startAt() > Date.now()) countdown(); else begin();
    return { ov, end, res, get finished() { return finished; } };
  };

  /* ====================================================================
     Examen
     ==================================================================== */
  Ses.examInProgress = (id) => { const e = exams[id]; return !!e && e.phase !== 'done'; };
  Ses.dropExam = (id) => { delete exams[id]; };

  Ses.exam = function (mod, o = {}) {
    const mdo = Q.mdOpts(mod);
    let ex = exams[mod.id];
    if (!ex || ex.phase === 'done') {
      const cfg = Object.assign(S.examConfig(mod), o);
      // o.pool (Set d'identifiants) : types ou thèmes choisis dans l'onglet Examen ; l'examen est alors noté « sélection »
      const chosen = cfg.pool ? mod.exercises.filter((q) => cfg.pool.has(q.id)) : [];
      const base = chosen.length ? chosen : mod.exercises;
      cfg.questions = U.clamp(cfg.questions, 1, base.length);
      const pool = cfg.shuffle ? U.shuffle(base) : base.slice();
      const picked = pool.slice(0, cfg.questions);
      ex = exams[mod.id] = { cfg, source: picked, insts: picked.map((q) => Q.instantiate(q)), values: [], flags: {}, i: 0, startedAt: Date.now(), deadline: Date.now() + cfg.duration * 60000, phase: 'run',
        partial: base.length < mod.exercises.length, poolSize: base.length, poolOf: mod.exercises.length };
    }
    const ov = overlay(mod, 'Examen', { onQuit: quit, tools: { exam: ex } });
    const n = ex.insts.length;
    let timer = null, current = null;

    function quit() {
      if (ex.phase !== 'run') { ov.close(); return; }
      UI.modal({
        title: 'Quitter l\'examen ?',
        body: h('p', 'Vous pouvez le reprendre depuis l\'onglet Examen tant que la page reste ouverte, mais le chronomètre continue de tourner.'),
        actions: [
          { label: 'Abandonner l\'examen', kind: 'danger', onclick: (m) => { m.close(); delete exams[mod.id]; ov.close(); } },
          { label: 'Quitter sans abandonner', kind: 'ghost', onclick: (m) => { m.close(); save(); ov.close(); } },
          { label: 'Continuer', kind: 'primary' },
        ],
      });
    }
    const save = () => { if (current) ex.values[ex.i] = current.get(); };
    const answered = (k) => Q.isAnswered(ex.insts[k], ex.values[k]);

    function tick() {
      const left = (ex.deadline - Date.now()) / 1000;
      ov.right.textContent = U.clock(left);
      ov.right.classList.toggle('is-late', left < Math.min(120, ex.cfg.duration * 6));
      if (left <= 0) { clearInterval(timer); save(); UI.toast('Temps écoulé : l\'examen est terminé.'); finish(); }
    }
    function palette() {
      ov.strip.hidden = false;
      ov.strip.replaceChildren(h('div.seance-col.palette', { role: 'group', 'aria-label': 'Questions' }, ex.insts.map((_, k) =>
        h('button.pal' + (k === ex.i ? '.current' : '') + (answered(k) ? '.done' : '') + (ex.flags[k] ? '.flagged' : ''), { type: 'button', 'aria-label': 'Question ' + (k + 1) + (answered(k) ? ', répondue' : ', sans réponse') + (ex.flags[k] ? ', marquée' : ''), 'aria-current': k === ex.i ? 'true' : null, onclick: () => go(k) }, String(k + 1)))));
      const cur = ov.strip.querySelector('.current');
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    function go(k) { save(); ex.i = U.clamp(k, 0, n - 1); run(); }

    function run() {
      ex.phase = 'run';
      const inst = ex.insts[ex.i];
      ov.setProgress(ex.insts.filter((_, k) => answered(k)).length / n);
      const w = Q.widget(inst, { mdo, onChange: () => { ex.values[ex.i] = w.get(); ov.setProgress(ex.insts.filter((_, k) => answered(k)).length / n); const p = ov.strip.querySelector('.pal.current'); if (p) p.classList.toggle('done', answered(ex.i)); } });
      current = w;
      if (ex.values[ex.i] !== undefined) w.set(ex.values[ex.i]);
      const flag = UI.btn(ex.flags[ex.i] ? 'Retirer la marque' : 'Marquer pour y revenir', { kind: 'ghost', icon: 'flag', onclick: () => { ex.flags[ex.i] = !ex.flags[ex.i]; save(); run(); } });
      const prev = UI.btn('Précédente', { icon: 'left', disabled: ex.i === 0, onclick: () => go(ex.i - 1) });
      const next = ex.i < n - 1 ? UI.btn('Suivante', { kind: 'primary', large: true, onclick: () => go(ex.i + 1) }) : UI.btn('Terminer l\'examen', { kind: 'primary', large: true, icon: 'check', onclick: () => confirmEnd() });
      const end = ex.i < n - 1 ? UI.btn('Terminer', { kind: 'ghost', onclick: () => confirmEnd() }) : null;
      ov.screen(h('div.q-card', qMeta(inst, 'Question ' + (ex.i + 1) + ' sur ' + n), Q.stem(inst, mdo), w.el), [prev, flag, h('span.spacer'), end, next]);
      palette();
      ov.setKeys((e) => {
        if (e.key === 'Enter' && typing(e) && w.enter) { if (w.enter(e)) e.preventDefault(); return; }
        if (e.key === 'Enter' && !typing(e)) { e.preventDefault(); next.click(); return; }
        if (!typing(e) && w.key && w.key(e)) e.preventDefault();
      });
      if (inst.type === 'numeric' || inst.type === 'text' || inst.type === 'multi') setTimeout(() => w.focus(), 60);
    }
    function confirmEnd() {
      save();
      const missing = ex.insts.filter((_, k) => !answered(k)).length;
      UI.modal({
        title: 'Terminer l\'examen ?',
        body: h('p', missing ? (missing === 1 ? 'Il reste 1 question sans réponse.' : 'Il reste ' + missing + ' questions sans réponse.') + ' Une fois l\'examen terminé, vous ne pourrez plus modifier vos réponses.' : 'Vous avez répondu à toutes les questions. Vos réponses ne seront plus modifiables.'),
        actions: [{ label: 'Revenir aux questions', kind: 'ghost' }, { label: 'Terminer et corriger', kind: 'primary', onclick: (m) => { m.close(); finish(); } }],
      });
    }

    function finish() {
      clearInterval(timer);
      current = null;
      ov.strip.hidden = true;
      ex.sec = Math.min(ex.cfg.duration * 60, Math.round((Date.now() - ex.startedAt) / 1000));
      ex.results = ex.insts.map((inst, k) => Q.grade(inst, ex.values[k]));
      const open = ex.insts.map((inst, k) => k).filter((k) => ex.results[k].manual);
      if (open.length) assess(open); else result();
    }
    /** Les questions ouvertes sont évaluées par l'élève, corrigé sous les yeux. */
    function assess(open) {
      ex.phase = 'assess';
      ov.right.textContent = '';
      ov.right.classList.remove('is-late');
      ov.setProgress(1);
      const ws = [];
      const rated = () => ws.every(([, w]) => w.get().self != null);
      const done = UI.btn('Valider ma correction', { kind: 'primary', large: true, onclick: () => {
        if (!rated()) return;
        ws.forEach(([k, w]) => { ex.values[k] = w.get(); ex.results[k] = Q.grade(ex.insts[k], ex.values[k]); });
        result();
      } });
      const blocks = open.map((k) => {
        const inst = ex.insts[k];
        const w = Q.widget(inst, { mdo, aiGrade: aiGrade(mod), onAssess: () => { ex.values[k] = w.get(); done.disabled = !rated(); } });
        w.set(ex.values[k]);
        w.lock();
        w.assess();
        ws.push([k, w]);
        return h('div.q-card', qMeta(inst, 'Question ' + (k + 1)), Q.stem(inst, mdo), w.el);
      });
      done.disabled = !rated();
      ov.screen([h('div.bilan', h('h2', open.length > 1 ? 'Corrigez vos réponses rédigées' : 'Corrigez votre réponse rédigée'), h('p.muted', 'Comparez chaque réponse au corrigé, puis évaluez-la honnêtement : la note finale en dépend.'))].concat(blocks), [h('span.spacer'), done]);
      ov.setKeys(null);
    }

    function result() {
      ex.phase = 'done';
      const prog = St.prog(mod.id);
      const max = U.sum(ex.insts, (q) => q.points || 1), earned = U.sum(ex.insts, (q, k) => (q.points || 1) * ex.results[k].score);
      const pct = max ? (earned / max) * 100 : 0;
      const g = A.stats.grade(pct, ex.cfg.scale, ex.cfg.passingScore);
      if (!ex.recorded) {
        ex.recorded = true;
        prog.exams.push(Object.assign({ at: Date.now(), sec: ex.sec, pct: Math.round(pct * 10) / 10, n, scale: ex.cfg.scale, passing: ex.cfg.passingScore }, ex.partial ? { partial: true } : null));
        A.online.award(mod.id, { k: 'exam', pct: Math.round(pct * 10) / 10, scale: ex.cfg.scale });
        if (prog.exams.length > 60) prog.exams.splice(0, prog.exams.length - 60);
        const per = ex.sec / Math.max(1, n);
        ex.insts.forEach((inst, k) => { if (!ex.results[k].empty) recordExercise(mod, ex.source[k], ex.results[k], per); });
        St.saveProg(mod.id);
      }
      ov.right.textContent = '';
      ov.setProgress(1);
      const APPRECIATION = { 'Très bien': 'Excellent travail : les notions sont maîtrisées.', 'Bien': 'Bon travail, il reste quelques points à consolider.', 'Assez bien': 'Des bases solides, à approfondir par l\'entraînement.', 'Passable': 'L\'essentiel est là, mais l\'ensemble reste fragile.', 'Insuffisant': 'Reprenez le cours et les exercices avant de retenter l\'examen.' };
      const topics = new Map();
      ex.insts.forEach((q, k) => { const t = q.topic || ''; const row = topics.get(t) || { got: 0, max: 0 }; row.got += (q.points || 1) * ex.results[k].score; row.max += q.points || 1; topics.set(t, row); });
      const topicRows = [...topics.entries()].filter(([t]) => t).sort((a, b) => a[1].got / a[1].max - b[1].got / b[1].max);
      const stamp = h('div.note' + (g.pass ? '' : '.note-fail'), { role: 'img', 'aria-label': 'Note : ' + g.text + ', ' + g.mention });
      stamp.innerHTML = '<svg viewBox="0 0 200 130" aria-hidden="true"><path class="note-ring" pathLength="1" d="M168 34c16 20 21 58-22 76-40 16-103 14-126-18C1 62 18 26 67 13c44-11 96-3 114 34"/></svg>';
      stamp.appendChild(h('span.note-val.num', U.fmtNum(g.value, 1), h('small', '/' + U.fmtNum(ex.cfg.scale, 1))));
      const list = h('div.rows', ex.insts.map((inst, k) => {
        const r = ex.results[k], pts = inst.points || 1;
        const det = h('div.copie-detail', { hidden: true });
        const btn = h('button.row-item', { type: 'button', 'aria-expanded': 'false' },
          h('span.exo-state.exo-' + (r.ok ? 'ok' : r.empty ? 'todo' : 'retry'), r.empty ? null : UI.icon(r.ok ? 'check' : r.score > 0 ? 'half' : 'x', 16)),
          h('div.row-main', h('div.row-title.clamp.md', { html: (k + 1) + '. ' + Q.preview(inst, mdo) }), h('div.row-sub', r.empty ? 'Sans réponse' : r.ok ? 'Juste' : r.score > 0 ? 'En partie juste' : 'Faux')),
          h('span.num.copie-pts', U.fmtNum(pts * r.score, 2) + ' / ' + U.fmtNum(pts, 2)), UI.icon('down', 18));
        btn.addEventListener('click', () => {
          const openNow = det.hidden;
          if (openNow && !det.firstChild) {
            const w = Q.widget(inst, { mdo });
            if (ex.values[k] !== undefined) w.set(ex.values[k]);
            w.lock();
            w.reveal(r);
            det.appendChild(h('div.q-card.q-card-flat', Q.stem(inst, mdo), w.el, r.empty && inst.type !== 'open' && inst.type !== 'multi' ? h('p.answer-expected', h('span', 'Réponse attendue : '), h('strong.md', { html: A.md.auto(Q.answerText(inst), mdo) })) : null,
              inst.explanation ? h('div.explain', h('h4', 'Explication'), h('div.md', { html: A.md.render(inst.explanation, mdo) })) : null, h('div.row', courseLink(mod, inst), r.ok ? null : aiExplain(mod, inst, ex.values[k]))));
          }
          det.hidden = !openNow;
          btn.setAttribute('aria-expanded', openNow ? 'true' : 'false');
        });
        return h('div', btn, det);
      }));
      const sheet = h('article.sheet.copie',
        h('header.copie-head',
          h('div', h('p.sheet-kicker', 'Examen du ' + U.fmtDate(Date.now())), h('h2.sheet-title', mod.title), h('p.muted', U.plural(n, 'question') + ' en ' + U.fmtDur(ex.sec) + '. Seuil de réussite : ' + U.fmtNum((ex.cfg.passingScore / 100) * ex.cfg.scale, 1) + '/' + U.fmtNum(ex.cfg.scale, 1) + '.' +
            (ex.partial ? ' Questions tirées parmi ' + ex.poolSize + ' des ' + ex.poolOf + ' exercices (types ou thèmes choisis).' : ''))),
          stamp),
        h('p.appreciation', h('strong', g.mention + '. '), APPRECIATION[g.mention]),
        topicRows.length > 1 ? h('section.stack', h('h3', 'Par thème'), h('div.topic-bars', topicRows.map(([t, v]) => h('div.topic-row', h('span.topic-name', t), UI.meter(v.max ? v.got / v.max : 0), h('span.num.topic-val', U.fmtNum(v.got, 1) + ' / ' + U.fmtNum(v.max, 1)))))) : null,
        h('section.stack', h('h3', 'Correction'), h('p.muted.small', 'Ouvrez une question pour voir votre réponse, la bonne réponse et l\'explication.'), list));
      ov.screen(sheet, [UI.btn('Retour au module', { large: true, onclick: () => ov.close() }), h('span.spacer'), UI.btn('Refaire un examen', { kind: 'primary', large: true, icon: 'refresh', onclick: () => { delete exams[mod.id]; Ses.exam(mod, { questions: ex.cfg.questions, duration: ex.cfg.duration, pool: ex.cfg.pool }); } })]);
      ov.setKeys(null);
    }

    ov.cleanup.push(() => clearInterval(timer));
    if (ex.phase === 'run') { timer = setInterval(tick, 500); tick(); if (Ses.active === ov && ex.phase === 'run') run(); }
    else if (ex.phase === 'assess') finish();
    else result();
  };
})((globalThis.A = globalThis.A || {}));
