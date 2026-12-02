/* Ardoise — moteur de questions : tirage, correction et affichage des 9 types d'exercices.
   Chaque type définit : widget(inst, ctx) -> { el, get, set, lock, reveal, focus }, grade(inst, valeur).
   Les mêmes composants servent à l'entraînement, à l'examen, à la correction et à l'aperçu de l'éditeur. */
(function (A) {
  'use strict';
  const U = A.util, S = A.schema, X = A.expr;
  const Q = (A.q = {});
  const T = (Q.types = {});

  Q.mdOpts = (mod) => ({ assets: (mod && mod.assets) || null, decimalComma: !mod || mod.lang !== 'en' });

  /* ---------- tirage d'une question ---------- */
  function decimalsOf(x) { const s = String(x); const i = s.indexOf('.'); return i < 0 ? 0 : Math.min(8, s.length - i - 1); }
  function draw(defs, rnd) {
    const out = {};
    for (const name in defs) {
      const d = defs[name];
      if (d.values) out[name] = d.values[Math.floor(rnd() * d.values.length)];
      else {
        const n = Math.floor((d.max - d.min) / d.step + 1e-9);
        const v = d.min + Math.floor(rnd() * (n + 1)) * d.step;
        const p = Math.pow(10, Math.max(decimalsOf(d.step), decimalsOf(d.min)));
        out[name] = Math.round(v * p) / p;
      }
    }
    return out;
  }
  function fmtVar(v, dec) {
    if (typeof v !== 'number' || !isFinite(v)) return '?';
    if (dec != null) return v.toFixed(dec).replace('.', ',');
    return U.fmtNum(v, 8);
  }
  /** Remplace [[nom]], [[=expression]] et [[=expression:décimales]] par leurs valeurs. */
  Q.substitute = function (text, vars) {
    if (!text || text.indexOf('[[') < 0) return text;
    return text.replace(/\[\[\s*(=?)\s*([^[\]]+?)\s*(?::\s*(\d))?\s*\]\]/g, (all, isExpr, body, dec) => {
      try {
        if (isExpr) {
          const v = X.evaluate(body, vars, { decimalComma: false });
          return dec != null ? fmtVar(v, +dec) : fmtVar(U.sig(v, 4));
        }
        if (!Object.prototype.hasOwnProperty.call(vars, body)) return all;
        return fmtVar(vars[body], dec != null ? +dec : null);
      } catch (e) {
        return all;
      }
    });
  };

  /** Prépare une question pour une tentative : valeurs tirées, ordres mélangés. */
  Q.instantiate = function (ex, rnd = Math.random) {
    const inst = U.clone(ex);
    const idx = (n) => Array.from({ length: n }, (_, i) => i);
    let vars = null, vals = null;
    if (ex.variables) {
      // toutes les valeurs attendues (une seule, ou une par réponse d'un exercice à réponses multiples) doivent être calculables
      const formulas = ex.type === 'multi' ? ex.parts.filter((p) => p.kind === 'numeric').map((p) => p.answer) : [ex.answer];
      const compute = (v) => formulas.map((f) => { try { return typeof f === 'string' ? X.evaluate(f, v, { decimalComma: false }) : Number(f); } catch (e) { return NaN; } });
      vars = draw(ex.variables, rnd);
      vals = compute(vars);
      for (let t = 0; t < 30 && !vals.every(isFinite); t++) { vars = draw(ex.variables, rnd); vals = compute(vars); }
      inst._vars = vars;
      if (ex.type !== 'multi') inst._answer = vals[0];
      for (const k of ['question', 'explanation', 'hint']) if (inst[k]) inst[k] = Q.substitute(inst[k], vars);
      if (inst.help) inst.help.forEach((x) => { if (x.title) x.title = Q.substitute(x.title, vars); x.content = Q.substitute(x.content, vars); });
    }
    switch (ex.type) {
      case 'mcq': inst._order = ex.shuffle === false ? idx(ex.choices.length) : U.shuffle(idx(ex.choices.length), rnd); break;
      case 'order': inst._order = U.shuffleDiff(idx(ex.items.length), rnd); break;
      case 'match': inst._right = U.shuffleDiff(idx(ex.pairs.length), rnd); break;
      case 'cloze': {
        const c = S.parseCloze(ex.text);
        inst._blanks = c.parts.filter((p) => p.t === 'blank').map((p) => p.answers);
        if (ex.mode === 'bank') inst._bank = U.shuffle(inst._blanks.map((a) => a[0]).concat(ex.distractors || []), rnd);
        break;
      }
      case 'numeric': if (inst._answer === undefined) inst._answer = Number(ex.answer); break;
      case 'multi': {
        let k = 0;
        inst.parts.forEach((p) => {
          if (p.kind === 'numeric') p._answer = vals ? vals[k++] : Number(p.answer);
          if (vars) for (const f of ['label', 'explanation']) if (p[f]) p[f] = Q.substitute(p[f], vars);
        });
        break;
      }
    }
    return inst;
  };

  /* ---------- correction ---------- */
  const res = (score, extra) => Object.assign({ score: U.clamp(score, 0, 1), ok: score >= 0.999, state: score >= 0.999 ? 'ok' : score > 0 ? 'partial' : 'ko' }, extra);
  function sameText(input, expected, o) {
    const a = U.norm(input, o);
    if (!a) return false;
    for (const e of expected) {
      if (U.norm(e, o) === a) return true;
      const ne = X.parseNumber(e);
      if (!isNaN(ne) && /^[-+\d.,\s/eE^*x×]+$/.test(String(input).trim()) && X.close(X.parseNumber(input), ne)) return true;
    }
    return false;
  }

  Q.isAnswered = function (inst, v) {
    switch (inst.type) {
      case 'mcq': return Array.isArray(v) && v.length > 0;
      case 'true_false': return typeof v === 'boolean';
      case 'numeric': case 'text': return String(v == null ? '' : v).trim() !== '';
      case 'multi': return Array.isArray(v) && v.some((x) => x != null && String(x).trim() !== '');
      case 'cloze': return Array.isArray(v) && v.some((x) => x && String(x).trim());
      case 'order': return Array.isArray(v) && v.length > 0;
      case 'match': return U.isObj(v) && Object.keys(v).length > 0;
      case 'open': return U.isObj(v) && String(v.text || '').trim() !== '';
    }
    return false;
  };

  Q.grade = function (inst, v) {
    if (!Q.isAnswered(inst, v)) return Object.assign(res(0), { state: 'empty', empty: true });
    switch (inst.type) {
      case 'mcq': {
        const good = inst.choices.map((c, i) => (c.correct ? i : -1)).filter((i) => i >= 0);
        const hit = v.filter((i) => good.includes(i)).length, miss = v.length - hit;
        if (!inst.multiple) return res(hit === 1 && miss === 0 ? 1 : 0);
        return res(Math.max(0, hit - miss) / good.length, { hit, miss, total: good.length });
      }
      case 'true_false': return res(v === inst.answer ? 1 : 0);
      case 'numeric': {
        const x = X.parseNumber(v, { unit: inst.unit });
        if (isNaN(x)) return Object.assign(res(0), { invalid: true });
        return res(X.close(x, inst._answer, inst.tolerance, inst.tolerancePercent) ? 1 : 0, { parsed: x });
      }
      case 'text': return res(sameText(v, inst.answers, { caseSensitive: inst.caseSensitive, accentSensitive: inst.accentSensitive }) ? 1 : 0);
      case 'multi': {
        // chaque réponse est corrigée à part ; la note est la part des réponses justes (pondérée par leurs points)
        const marks = [], invalidParts = [];
        let got = 0, total = 0;
        inst.parts.forEach((p, i) => {
          const w = p.points || 1, raw = String(v[i] == null ? '' : v[i]).trim();
          total += w;
          if (!raw) { marks.push('empty'); return; }
          let ok = false;
          if (p.kind === 'numeric') {
            const x = X.parseNumber(raw, { unit: p.unit });
            if (isNaN(x)) invalidParts.push(i); else ok = X.close(x, p._answer, p.tolerance, p.tolerancePercent);
          } else ok = sameText(raw, p.answers, { caseSensitive: p.caseSensitive, accentSensitive: p.accentSensitive });
          marks.push(ok ? 'ok' : 'ko');
          if (ok) got += w;
        });
        const r = res(total ? got / total : 0, { marks });
        if (invalidParts.length) { r.invalid = true; r.invalidParts = invalidParts; }
        return r;
      }
      case 'cloze': {
        const marks = inst._blanks.map((answers, i) => sameText(v[i], answers));
        return res(marks.filter(Boolean).length / marks.length, { marks });
      }
      case 'order': {
        const marks = v.map((k, i) => k === i);
        return res(marks.every(Boolean) ? 1 : marks.filter(Boolean).length / marks.length * 0.999, { marks });
      }
      case 'match': {
        const n = inst.pairs.length;
        const marks = inst.pairs.map((_, i) => v[i] === i);
        return res(marks.filter(Boolean).length / n, { marks });
      }
      case 'open': {
        if (v.self == null) return { score: 0, ok: false, state: 'manual', manual: true };
        return res(v.self);
      }
    }
    return res(0);
  };

  /** Valeur numérique attendue, avec son unité et sa tolérance (question de calcul, ou une réponse d'un exercice à réponses multiples). */
  function numText(p) {
    let s = U.fmtNum(U.sig(p._answer, 6), 8) + (p.unit ? ' ' + p.unit : '');
    if (p.tolerance) s += ' (± ' + U.fmtNum(p.tolerance, 8) + ')';
    else if (p.tolerancePercent) s += ' (± ' + U.fmtNum(p.tolerancePercent, 4) + ' %)';
    return s;
  }
  const textText = (p) => p.answers[0] + (p.answers.length > 1 ? ' (ou : ' + p.answers.slice(1).join(', ') + ')' : '');
  const partText = (p) => (p.kind === 'numeric' ? numText(p) : textText(p));
  /** Bonne réponse en texte (Markdown), pour les corrigés. */
  Q.answerText = function (inst) {
    switch (inst.type) {
      case 'mcq': return inst.choices.filter((c) => c.correct).map((c) => c.text || '(image)').join(' ; ');
      case 'true_false': return inst.answer ? 'Vrai' : 'Faux';
      case 'numeric': return numText(inst);
      case 'text': return textText(inst);
      case 'multi': return inst.parts.map((p) => p.label + ' : ' + partText(p)).join('\n');
      case 'cloze': return inst._blanks.map((a) => a[0]).join(' ; ');
      case 'order': return inst.items.map((t, i) => i + 1 + '. ' + t).join('\n');
      case 'match': return inst.pairs.map((p) => p.left + ' → ' + p.right).join('\n');
      case 'open': return inst.modelAnswer || '';
    }
    return '';
  };
  /** Réponse donnée, en texte court. */
  Q.valueText = function (inst, v) {
    if (!Q.isAnswered(inst, v)) return '';
    switch (inst.type) {
      case 'mcq': return v.map((i) => inst.choices[i].text || '(image)').join(' ; ');
      case 'true_false': return v ? 'Vrai' : 'Faux';
      case 'numeric': return String(v) + (inst.unit ? ' ' + inst.unit : '');
      case 'text': return String(v);
      case 'multi': return inst.parts.map((p, i) => p.label + ' : ' + (String(v[i] == null ? '' : v[i]).trim() ? String(v[i]).trim() + (p.kind === 'numeric' && p.unit ? ' ' + p.unit : '') : '…')).join('\n');
      case 'cloze': return v.map((x) => x || '…').join(' ; ');
      case 'order': return v.map((k, i) => i + 1 + '. ' + inst.items[k]).join('\n');
      case 'match': return inst.pairs.map((p, i) => p.left + ' → ' + (v[i] != null ? inst.pairs[v[i]].right : '…')).join('\n');
      case 'open': return v.text;
    }
    return '';
  };

  /* ====================================================================
     Affichage
     ==================================================================== */
  const h = (...a) => U.h(...a);
  const icon = (n) => A.ui.icon(n);
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function mdEl(tag, text, o, block) {
    return h(tag, { html: block ? A.md.render(text, o) : A.md.auto(text, o) });
  }

  /** Énoncé commun : texte, image, indice. */
  Q.stem = function (inst, mdo) {
    const el = h('div.q-stem');
    if (inst.question) el.appendChild(h('div.q-text.md', { html: A.md.render(inst.question, mdo) }));
    if (inst.image) el.appendChild(h('div.q-figure', { html: A.md.figure(inst.image, mdo.assets) }));
    return el;
  };

  /* ---------- QCM ---------- */
  T.mcq = {
    widget(inst, ctx) {
      let sel = [];
      const withImg = inst.choices.some((c) => c.image);
      const el = h('div.choices' + (withImg ? '.choices-grid' : ''), { role: inst.multiple ? 'group' : 'radiogroup', 'aria-label': 'Réponses proposées' });
      const btns = inst._order.map((k, pos) => {
        const c = inst.choices[k];
        const b = h('button.choice', { type: 'button', role: inst.multiple ? 'checkbox' : 'radio', 'aria-checked': 'false', dataset: { k } },
          h('span.choice-key', LETTERS[pos]),
          h('span.choice-body', c.image ? h('span.choice-img', { html: A.md.figure(c.image, ctx.mdo.assets) }) : null, c.text ? h('span.choice-text.md', { html: A.md.auto(c.text, ctx.mdo) }) : null),
          h('span.choice-mark', { 'aria-hidden': 'true' }));
        b.addEventListener('click', () => {
          if (el.classList.contains('locked')) return;
          if (inst.multiple) sel = sel.includes(k) ? sel.filter((x) => x !== k) : sel.concat(k);
          else sel = [k];
          paint();
          ctx.onChange && ctx.onChange();
          if (!inst.multiple && ctx.onCommit) ctx.onCommit();
        });
        return b;
      });
      U.append(el, btns);
      if (inst.multiple) el.insertBefore(h('p.q-note', 'Plusieurs réponses possibles.'), el.firstChild);
      function paint() { btns.forEach((b) => { const on = sel.includes(+b.dataset.k); b.classList.toggle('selected', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }); }
      return {
        el,
        get: () => sel.slice(),
        set: (v) => { sel = Array.isArray(v) ? v.slice() : []; paint(); },
        focus: () => btns[0] && btns[0].focus({ preventScroll: true }),
        key(e) {
          const i = LETTERS.indexOf(e.key.toUpperCase());
          const n = /^[1-9]$/.test(e.key) ? +e.key - 1 : i;
          if (n >= 0 && n < btns.length) { btns[n].click(); return true; }
          return false;
        },
        lock: () => { el.classList.add('locked'); btns.forEach((b) => (b.tabIndex = -1)); },
        reveal() {
          btns.forEach((b) => {
            const k = +b.dataset.k, c = inst.choices[k], on = sel.includes(k);
            b.classList.add(c.correct ? 'is-correct' : on ? 'is-wrong' : 'is-neutral');
            if (c.correct && !on && inst.multiple) b.classList.add('is-missed');
            b.querySelector('.choice-mark').appendChild(c.correct ? icon('check') : on ? icon('x') : document.createTextNode(''));
            if (c.feedback && (on || c.correct)) b.querySelector('.choice-body').appendChild(h('span.choice-fb.md', { html: A.md.inline(c.feedback, ctx.mdo) }));
          });
        },
      };
    },
  };

  /* ---------- Vrai / Faux ---------- */
  T.true_false = {
    widget(inst, ctx) {
      let val = null;
      const mk = (v, label) => {
        const b = h('button.choice.choice-tf', { type: 'button', role: 'radio', 'aria-checked': 'false' }, h('span.choice-key', v ? 'V' : 'F'), h('span.choice-body', label), h('span.choice-mark', { 'aria-hidden': 'true' }));
        b.addEventListener('click', () => { if (el.classList.contains('locked')) return; val = v; paint(); ctx.onChange && ctx.onChange(); ctx.onCommit && ctx.onCommit(); });
        return b;
      };
      const bt = mk(true, 'Vrai'), bf = mk(false, 'Faux');
      const el = h('div.choices.choices-tf', { role: 'radiogroup', 'aria-label': 'Vrai ou faux' }, bt, bf);
      function paint() { [[bt, true], [bf, false]].forEach(([b, v]) => { b.classList.toggle('selected', val === v); b.setAttribute('aria-checked', val === v ? 'true' : 'false'); }); }
      return {
        el,
        get: () => val,
        set: (v) => { val = typeof v === 'boolean' ? v : null; paint(); },
        focus: () => bt.focus({ preventScroll: true }),
        key(e) { const k = e.key.toLowerCase(); if (k === 'v' || k === '1') { bt.click(); return true; } if (k === 'f' || k === '2') { bf.click(); return true; } return false; },
        lock: () => el.classList.add('locked'),
        reveal() {
          [[bt, true], [bf, false]].forEach(([b, v]) => {
            b.classList.add(v === inst.answer ? 'is-correct' : val === v ? 'is-wrong' : 'is-neutral');
            b.querySelector('.choice-mark').appendChild(v === inst.answer ? icon('check') : val === v ? icon('x') : document.createTextNode(''));
          });
        },
      };
    },
  };

  /* ---------- champs de saisie (calcul, réponse courte) ---------- */
  function inputWidget(inst, ctx, numeric) {
    const id = 'ans-' + U.uid();
    const input = h('input.field.answer-input', { id, type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: numeric ? 'Votre résultat' : 'Votre réponse', 'aria-label': 'Votre réponse' });
    input.addEventListener('input', () => { el.classList.remove('is-invalid'); ctx.onChange && ctx.onChange(); });
    const row = h('div.answer-row', input, numeric && inst.unit ? h('span.answer-unit.md', { html: A.md.inline(inst.unit, ctx.mdo) }) : null);
    const note = numeric ? h('p.q-note', 'Virgule ou point acceptés, ainsi que les fractions et puissances : 3/4, 2^3, 1,5e-3.') : null;
    const out = h('div.answer-out');
    const el = h('div.answer' + (numeric ? '.answer-num' : ''), row, note, out);
    return {
      el,
      get: () => input.value,
      set: (v) => { input.value = v == null ? '' : v; },
      focus: () => input.focus({ preventScroll: true }),
      lock: () => { input.readOnly = true; el.classList.add('locked'); },
      invalid: () => { el.classList.add('is-invalid'); U.clear(out).appendChild(h('p.q-note.q-note-bad', 'Cette saisie n\'est pas un nombre lisible.')); },
      reveal(r) {
        el.classList.add(r.ok ? 'is-correct' : 'is-wrong');
        U.clear(out);
        if (!r.ok) out.appendChild(h('p.answer-expected', h('span', 'Réponse attendue : '), h('strong.md', { html: A.md.inline(Q.answerText(inst), ctx.mdo) })));
      },
    };
  }
  T.numeric = { widget: (inst, ctx) => inputWidget(inst, ctx, true) };
  T.text = { widget: (inst, ctx) => inputWidget(inst, ctx, false) };

  /* ---------- Réponses multiples : plusieurs valeurs à saisir pour un même énoncé ---------- */
  T.multi = {
    widget(inst, ctx) {
      const rows = inst.parts.map((p, i) => {
        const id = 'part-' + U.uid();
        const input = h('input.field.answer-input', { id, type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: p.kind === 'numeric' ? 'Valeur' : 'Réponse' });
        const out = h('div.multi-out');
        const row = h('div.multi-row',
          h('label.multi-label', { for: id }, h('span.multi-key', LETTERS[i % 26].toLowerCase() + ')'), h('span.md', { html: A.md.inline(p.label, ctx.mdo) })),
          h('div.multi-field', input, h('span.answer-unit.md', { html: p.kind === 'numeric' && p.unit ? A.md.inline(p.unit, ctx.mdo) : '' }), h('span.multi-mark', { 'aria-hidden': 'true' })),
          out);
        input.addEventListener('input', () => { if (row.classList.contains('is-invalid')) { row.classList.remove('is-invalid'); U.clear(out); } ctx.onChange && ctx.onChange(); });
        return { row, input, out };
      });
      const el = h('div.multi', rows.map((r) => r.row),
        inst.parts.some((p) => p.kind === 'numeric') ? h('p.q-note', 'Virgule ou point acceptés, ainsi que les fractions et puissances : 3/4, 2^3, 1,5e-3.') : null);
      return {
        el,
        get: () => rows.map((r) => r.input.value),
        set: (v) => rows.forEach((r, i) => { r.input.value = Array.isArray(v) && v[i] != null ? v[i] : ''; }),
        focus: () => rows[0].input.focus({ preventScroll: true }),
        /** Touche Entrée dans un champ : passe au champ vide suivant. Renvoie false quand tout est rempli (la séance peut alors valider). */
        enter(e) {
          const i = rows.findIndex((r) => r.input === e.target);
          if (i < 0) return false;
          const next = rows.slice(i + 1).concat(rows.slice(0, i)).find((r) => !r.input.value.trim());
          if (!next) return false;
          next.input.focus();
          return true;
        },
        lock: () => { rows.forEach((r) => { r.input.readOnly = true; }); el.classList.add('locked'); },
        invalid(r) {
          const bad = (r && r.invalidParts) || [];
          rows.forEach((row, i) => {
            row.row.classList.toggle('is-invalid', bad.includes(i));
            U.clear(row.out);
            if (bad.includes(i)) row.out.appendChild(h('p.q-note.q-note-bad', 'Cette saisie n\'est pas un nombre lisible.'));
          });
          if (bad.length) rows[bad[0]].input.focus({ preventScroll: true });
        },
        reveal(r) {
          rows.forEach((row, i) => {
            const p = inst.parts[i], mark = (r && r.marks && r.marks[i]) || 'empty', ok = mark === 'ok';
            row.row.classList.remove('is-invalid');
            row.row.classList.add(ok ? 'is-correct' : 'is-wrong');
            row.row.querySelector('.multi-mark').appendChild(icon(ok ? 'check' : 'x'));
            U.clear(row.out);
            if (!ok) row.out.appendChild(h('p.answer-expected', h('span', mark === 'empty' ? 'Sans réponse. Attendu :' : 'Réponse attendue :'), h('strong.md', { html: A.md.inline(partText(p), ctx.mdo) })));
            if (p.explanation) row.out.appendChild(h('p.multi-why.md', { html: A.md.inline(p.explanation, ctx.mdo) }));
          });
        },
      };
    },
  };

  /* ---------- Texte à trous ---------- */
  T.cloze = {
    widget(inst, ctx) {
      const parsed = S.parseCloze(inst.text);
      const n = parsed.blanks;
      const vals = new Array(n).fill('');
      const src = parsed.parts.map((p) => (p.t === 'text' ? p.v : '%%TROU' + p.i + '%%')).join('');
      const html = A.md.render(src, ctx.mdo).replace(/%%TROU(\d+)%%/g, '<span class="blank-slot" data-i="$1"></span>');
      const text = h('div.cloze-text.md', { html });
      const slots = [];
      const bank = inst._bank ? inst._bank.map((w, i) => ({ w, i, used: -1 })) : null;
      let active = 0;
      const el = h('div.cloze' + (bank ? '.cloze-bank' : ''), text);
      text.querySelectorAll('.blank-slot').forEach((span) => {
        const i = +span.dataset.i;
        const width = U.clamp(Math.max(...inst._blanks[i].map((a) => a.length)) + 2, 5, 26);
        let node;
        if (bank) {
          node = h('button.blank.blank-btn', { type: 'button', style: { minWidth: width + 'ch' }, 'aria-label': 'Trou ' + (i + 1) });
          node.addEventListener('click', () => {
            if (el.classList.contains('locked')) return;
            if (vals[i]) { const b = bank.find((x) => x.used === i); if (b) b.used = -1; vals[i] = ''; }
            active = i; paint(); ctx.onChange && ctx.onChange();
          });
        } else {
          node = h('input.blank.blank-input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', style: { width: width + 'ch' }, 'aria-label': 'Trou ' + (i + 1) });
          node.addEventListener('input', () => { vals[i] = node.value; ctx.onChange && ctx.onChange(); });
        }
        slots[i] = node;
        span.replaceWith(node);
      });
      let bankEl = null;
      if (bank) {
        bankEl = h('div.bank', { 'aria-label': 'Mots à placer' });
        bank.forEach((b) => {
          b.el = h('button.chip.bank-chip', { type: 'button', html: A.md.inline(b.w, ctx.mdo) });
          b.el.addEventListener('click', () => {
            if (el.classList.contains('locked') || b.used >= 0) return;
            let t = vals[active] ? vals.findIndex((x) => !x) : active;
            if (t < 0) return;
            vals[t] = b.w; b.used = t;
            const next = vals.findIndex((x) => !x); if (next >= 0) active = next;
            paint(); ctx.onChange && ctx.onChange();
          });
          bankEl.appendChild(b.el);
        });
        el.appendChild(bankEl);
      }
      function paint() {
        if (!bank) { slots.forEach((s, i) => { if (s.value !== vals[i]) s.value = vals[i]; }); return; }
        slots.forEach((s, i) => { s.innerHTML = vals[i] ? A.md.inline(vals[i], ctx.mdo) : ''; s.classList.toggle('filled', !!vals[i]); s.classList.toggle('active', i === active && !vals[i]); });
        bank.forEach((b) => { b.el.disabled = b.used >= 0; b.el.classList.toggle('used', b.used >= 0); });
      }
      paint();
      return {
        el,
        get: () => vals.slice(),
        set(v) {
          for (let i = 0; i < n; i++) vals[i] = (v && v[i]) || '';
          if (bank) { bank.forEach((b) => (b.used = -1)); vals.forEach((w, i) => { if (!w) return; const b = bank.find((x) => x.used < 0 && x.w === w); if (b) b.used = i; }); }
          paint();
        },
        focus: () => slots[0] && slots[0].focus({ preventScroll: true }),
        lock: () => { el.classList.add('locked'); slots.forEach((s) => { if (s.tagName === 'INPUT') s.readOnly = true; }); },
        reveal(r) {
          slots.forEach((s, i) => {
            const ok = r.marks && r.marks[i];
            s.classList.add(ok ? 'is-correct' : 'is-wrong');
            if (!ok) s.after(h('span.blank-fix.md', { html: A.md.inline(inst._blanks[i][0], ctx.mdo) }));
          });
          if (bankEl) bankEl.hidden = true;
        },
      };
    },
  };

  /* ---------- Remise en ordre ---------- */
  T.order = {
    widget(inst, ctx) {
      let order = inst._order.slice(), touched = false;
      const list = h('ol.order-list');
      const el = h('div.order', h('p.q-note', 'Faites glisser les éléments, ou utilisez les flèches.'), list);
      const rows = {};
      inst.items.forEach((t, k) => {
        const up = h('button.icon-btn', { type: 'button', 'aria-label': 'Monter' }, icon('up'));
        const down = h('button.icon-btn', { type: 'button', 'aria-label': 'Descendre' }, icon('down'));
        const grip = h('span.order-grip', { 'aria-hidden': 'true' }, icon('grip'));
        const row = h('li.order-item', { dataset: { k } }, grip, h('span.order-text.md', { html: A.md.auto(t, ctx.mdo) }), h('span.order-btns', up, down), h('span.order-mark', { 'aria-hidden': 'true' }));
        up.addEventListener('click', () => move(k, -1));
        down.addEventListener('click', () => move(k, 1));
        dragify(row, grip);
        rows[k] = row;
      });
      function move(k, d) {
        if (el.classList.contains('locked')) return;
        const i = order.indexOf(k), j = i + d;
        if (j < 0 || j >= order.length) return;
        [order[i], order[j]] = [order[j], order[i]];
        changed();
        const btns = rows[k].querySelectorAll('.icon-btn');
        const btn = btns[d < 0 ? 0 : 1];
        (btn.disabled ? btns[d < 0 ? 1 : 0] : btn).focus({ preventScroll: true });
      }
      function changed() { touched = true; paint(); ctx.onChange && ctx.onChange(); }
      function paint() {
        order.forEach((k, i) => {
          list.appendChild(rows[k]);
          const [up, down] = rows[k].querySelectorAll('.icon-btn');
          up.disabled = i === 0;
          down.disabled = i === order.length - 1;
        });
      }
      function dragify(row, grip) {
        let startY = 0, dragging = false;
        grip.addEventListener('pointerdown', (e) => {
          if (el.classList.contains('locked')) return;
          e.preventDefault();
          dragging = true;
          startY = e.clientY;
          try { grip.setPointerCapture(e.pointerId); } catch (err) { /* sans capture, le glisser reste limité à la poignée */ }
          row.classList.add('dragging');
        });
        grip.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          row.style.transform = 'translateY(' + (e.clientY - startY) + 'px)';
          const r = row.getBoundingClientRect(), c = r.top + r.height / 2;
          let before = null;
          for (const sib of list.children) {
            if (sib === row) continue;
            const s = sib.getBoundingClientRect();
            if (c < s.top + s.height / 2) { before = sib; break; }
          }
          if (before !== row.nextElementSibling) {
            list.insertBefore(row, before);
            startY += row.getBoundingClientRect().top - r.top; // la ligne garde sa position à l'écran
            row.style.transform = 'translateY(' + (e.clientY - startY) + 'px)';
          }
        });
        const end = () => {
          if (!dragging) return;
          dragging = false;
          row.classList.remove('dragging');
          row.style.transform = '';
          const next = [...list.children].map((x) => +x.dataset.k);
          if (next.join() !== order.join()) { order = next; changed(); }
        };
        grip.addEventListener('pointerup', end);
        grip.addEventListener('pointercancel', end);
      }
      paint();
      return {
        el,
        get: () => (touched ? order.slice() : null),
        set: (v) => { if (Array.isArray(v) && v.length === order.length) { order = v.slice(); touched = true; paint(); } },
        focus: () => { const b = list.querySelector('.icon-btn'); b && b.focus({ preventScroll: true }); },
        lock: () => el.classList.add('locked'),
        reveal(r) {
          order.forEach((k, i) => { rows[k].classList.add(k === i ? 'is-correct' : 'is-wrong'); rows[k].querySelector('.order-mark').appendChild(k === i ? icon('check') : icon('x')); });
          if (!r.ok) el.appendChild(h('div.answer-expected', h('span', 'Bon ordre :'), h('ol.order-solution', inst.items.map((t) => h('li.md', { html: A.md.auto(t, ctx.mdo) })))));
        },
      };
    },
  };

  /* ---------- Association ---------- */
  T.match = {
    widget(inst, ctx) {
      const pairs = {}; // gauche -> droite
      let active = null;
      const leftEls = inst.pairs.map((p, i) => mk('L', i, p.left));
      const rightEls = {};
      inst._right.forEach((k) => (rightEls[k] = mk('R', k, inst.pairs[k].right)));
      const el = h('div.match', h('p.q-note', 'Touchez un élément de gauche, puis sa correspondance à droite.'),
        h('div.match-cols', h('div.match-col', leftEls), h('div.match-col', inst._right.map((k) => rightEls[k]))));
      function mk(side, k, text) {
        const b = h('button.match-item', { type: 'button', dataset: { side, k } }, h('span.match-badge', { 'aria-hidden': 'true' }), h('span.match-text.md', { html: A.md.auto(text, ctx.mdo) }));
        b.addEventListener('click', () => click(side, k));
        return b;
      }
      const leftOf = (r) => { for (const l in pairs) if (pairs[l] === r) return +l; return null; };
      function click(side, k) {
        if (el.classList.contains('locked')) return;
        if (side === 'L') {
          if (pairs[k] != null) { delete pairs[k]; active = k; }
          else active = active === k ? null : k;
        } else {
          const l = leftOf(k);
          if (l != null) { delete pairs[l]; if (active == null) active = l; }
          else if (active != null) { pairs[active] = k; const next = inst.pairs.findIndex((_, i) => pairs[i] == null); active = next >= 0 ? next : null; }
        }
        paint();
        ctx.onChange && ctx.onChange();
      }
      function paint() {
        leftEls.forEach((b, i) => {
          const done = pairs[i] != null;
          b.classList.toggle('paired', done); b.classList.toggle('active', active === i);
          b.dataset.n = done ? (i % 6) + 1 : '';
          b.querySelector('.match-badge').textContent = done ? i + 1 : '';
        });
        for (const k in rightEls) {
          const l = leftOf(+k), b = rightEls[k];
          b.classList.toggle('paired', l != null);
          b.dataset.n = l != null ? (l % 6) + 1 : '';
          b.querySelector('.match-badge').textContent = l != null ? l + 1 : '';
        }
      }
      paint();
      return {
        el,
        get: () => Object.assign({}, pairs),
        set: (v) => { for (const k in pairs) delete pairs[k]; if (U.isObj(v)) for (const k in v) pairs[+k] = v[k]; active = null; paint(); },
        focus: () => leftEls[0] && leftEls[0].focus({ preventScroll: true }),
        lock: () => { el.classList.add('locked'); active = null; paint(); },
        reveal(r) {
          leftEls.forEach((b, i) => {
            const ok = pairs[i] === i;
            b.classList.add(ok ? 'is-correct' : 'is-wrong');
            if (!ok) b.appendChild(h('span.match-fix.md', { html: '→ ' + A.md.inline(inst.pairs[i].right, ctx.mdo) }));
          });
          for (const k in rightEls) { const l = leftOf(+k); rightEls[k].classList.add(l === +k ? 'is-correct' : l != null ? 'is-wrong' : 'is-neutral'); }
        },
      };
    },
  };

  /* ---------- Question ouverte ---------- */
  T.open = {
    widget(inst, ctx) {
      let self = null, checks = [], boxes = [];
      const ta = h('textarea.field.open-input', { rows: 5, placeholder: 'Rédigez votre réponse…', 'aria-label': 'Votre réponse' });
      const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(520, ta.scrollHeight + 2) + 'px'; };
      ta.addEventListener('input', () => { grow(); ctx.onChange && ctx.onChange(); });
      const out = h('div.open-out');
      const el = h('div.open', ta, out);
      const crit = inst.criteria || [];
      function assess() {
        // auto-évaluation : critères cochés, ou appréciation globale
        const box = h('div.assess');
        if (inst.modelAnswer) box.appendChild(h('div.model', h('h4', 'Corrigé'), h('div.md', { html: A.md.render(inst.modelAnswer, ctx.mdo) })));
        if (inst.keywords && inst.keywords.length) {
          const txt = U.norm(ta.value);
          box.appendChild(h('div.keywords', h('span.kw-label', 'Mots-clés attendus :'), inst.keywords.map((k) => h('span.chip.kw' + (txt.includes(U.norm(k)) ? '.kw-ok' : ''), k))));
        }
        if (crit.length) {
          checks = checks.length === crit.length ? checks : crit.map(() => false);
          boxes = [];
          const list = h('div.criteria', h('h4', 'Cochez ce que contient votre réponse'));
          crit.forEach((c, i) => {
            const id = 'crit-' + U.uid();
            const cb = h('input', { type: 'checkbox', id, checked: checks[i] });
            boxes.push(cb);
            cb.addEventListener('change', () => { checks[i] = cb.checked; self = checks.filter(Boolean).length / crit.length; ctx.onAssess && ctx.onAssess(); });
            list.appendChild(h('label.check', { for: id }, cb, h('span.md', { html: A.md.inline(c, ctx.mdo) })));
          });
          box.appendChild(list);
          if (self == null) self = checks.filter(Boolean).length / crit.length;
        } else {
          const opts = [[0, 'À revoir'], [0.5, 'Partiellement'], [1, 'Réussi']];
          const row = h('div.self-rate', { role: 'radiogroup', 'aria-label': 'Votre évaluation' });
          opts.forEach(([v, label]) => {
            const b = h('button.btn.rate' + (self === v ? '.selected' : ''), { type: 'button', role: 'radio', 'aria-checked': self === v ? 'true' : 'false' }, label);
            b.addEventListener('click', () => { self = v; [...row.children].forEach((x) => { x.classList.toggle('selected', x === b); x.setAttribute('aria-checked', x === b ? 'true' : 'false'); }); ctx.onAssess && ctx.onAssess(); });
            row.appendChild(b);
          });
          box.appendChild(h('div.criteria', h('h4', 'Comparez avec le corrigé, puis évaluez votre réponse'), row));
        }
        // une évaluation proposée par Claude : note globale, ou critères cochés un à un quand ils sont fournis
        const ai = ctx.aiGrade && ctx.aiGrade(inst, () => ta.value, (v, met) => {
          if (crit.length && Array.isArray(met) && met.length === crit.length) {
            checks = met.map(Boolean);
            boxes.forEach((cb, i) => { cb.checked = checks[i]; });
            self = checks.filter(Boolean).length / crit.length;
          } else if (crit.length) {
            const n = Math.round(U.clamp(v, 0, 1) * crit.length);
            checks = crit.map((_, i) => i < n);
            boxes.forEach((cb, i) => { cb.checked = checks[i]; });
            self = n / crit.length;
          } else {
            self = v >= 0.75 ? 1 : v >= 0.25 ? 0.5 : 0;
            box.querySelectorAll('.rate').forEach((b, i) => { const on = [0, 0.5, 1][i] === self; b.classList.toggle('selected', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
          }
          ctx.onAssess && ctx.onAssess();
        });
        if (ai) box.appendChild(ai);
        U.clear(out).appendChild(box);
      }
      return {
        el,
        get: () => ({ text: ta.value, self, checks: checks.slice() }),
        set: (v) => { ta.value = (v && v.text) || ''; self = v && v.self != null ? v.self : null; checks = (v && v.checks) || []; setTimeout(grow, 0); },
        focus: () => ta.focus({ preventScroll: true }),
        lock: () => { ta.readOnly = true; el.classList.add('locked'); },
        assess,
        reveal(r) { if (!out.firstChild) assess(); if (r && !r.manual) el.classList.add(r.ok ? 'is-correct' : r.score > 0 ? 'is-partial' : 'is-wrong'); },
      };
    },
  };

  /** Aperçu d'un énoncé sur une ligne (listes, bilans) : première ligne, formules rendues, variables nommées. */
  Q.preview = function (q, mdo) {
    let t = String(q.question || q.text || '').split('\n').map((s) => s.trim()).filter(Boolean)[0] || '';
    t = t.replace(/\[\[\s*=[^\]]*\]\]/g, '…').replace(/\[\[\s*([A-Za-z_]\w*)\s*(?::\s*\d)?\s*\]\]/g, '$1').replace(/\{\{[^{}]*\}\}/g, '＿＿');
    if (/^(>|#{1,6}\s|```|~~~|\||[-*+]\s|!\[)/.test(t)) t = A.md.plain(t);
    return A.md.inline(t, mdo) || 'Sans énoncé';
  };

  /* ---------- aide pendant l'entraînement ---------- */
  /** Éléments d'aide d'un exercice, dans l'ordre où ils sont proposés : l'indice, puis l'aide de l'auteur. */
  Q.helpEntries = function (inst) {
    const out = [];
    if (inst.hint) out.push({ type: 'hint', label: 'Indice', callout: 'note', content: inst.hint });
    for (const x of inst.help || []) {
      const g = A.HELP[x.type] || A.HELP.tip;
      out.push({ type: x.type, label: g.label, callout: g.callout, title: x.title, content: x.content });
    }
    return out;
  };
  const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  /** Bouton « Aide » et ses éléments, que l'élève déplie un par un.
      o : { mdo, course (bouton « Revoir le cours », facultatif), onUse(type) quand un élément est ouvert }. */
  Q.help = function (inst, o = {}) {
    const entries = Q.helpEntries(inst);
    if (!entries.length && !o.course) return null;
    const used = (type) => { if (o.onUse) o.onUse(type); };
    // ce qui vient de s'ouvrir reste visible, sans perdre l'énoncé de vue plus que nécessaire
    const reveal = (el) => setTimeout(() => { if (el.isConnected && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 30);
    const items = entries.map((e) => {
      const d = h('details.help-item.callout.callout-' + e.callout, { dataset: { help: e.type } },
        h('summary.help-sum', h('span.callout-k', e.label), e.title ? h('span.callout-t.md', { html: A.md.inline(e.title, o.mdo) }) : null, h('span.help-chev', icon('down'))),
        h('div.callout-b.md', { html: A.md.render(e.content, o.mdo) }));
      d.addEventListener('toggle', () => { if (!d.open) return; used(e.type); reveal(d); });
      return d;
    });
    if (o.course) o.course.addEventListener('click', () => used('course'));
    const kinds = [...new Set(entries.map((e) => e.label))].concat(o.course ? ['Partie du cours'] : []);
    const listId = 'aide-' + U.uid();
    const panel = h('div.help-list', { id: listId, hidden: true }, items, o.course ? h('div.help-course', o.course) : null);
    const note = h('span.help-kinds', kinds.map((k, i) => (i ? lowerFirst(k) : k)).join(', '));
    const toggle = h('button.btn.btn-soft.btn-sm.help-toggle', { type: 'button', 'aria-expanded': 'false', 'aria-controls': listId }, icon('help'), h('span', 'Aide'), h('span.help-chev', icon('down')));
    toggle.addEventListener('click', () => {
      const open = panel.hidden;
      panel.hidden = !open; note.hidden = open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.classList.toggle('is-open', open);
      if (open && items.length === 1 && !items[0].open) items[0].open = true; // une seule aide : elle s'affiche tout de suite
      else if (open) reveal(panel);
    });
    return h('div.help', h('div.help-bar', toggle, note), panel);
  };

  /** Crée le composant de réponse d'une question. ctx : { mdo, onChange, onCommit, onAssess, aiGrade } */
  Q.widget = function (inst, ctx) {
    const t = T[inst.type];
    const w = t.widget(inst, ctx);
    w.el.classList.add('q-widget', 'q-' + inst.type);
    return w;
  };

  /** Bandeau de résultat après validation. */
  Q.verdict = function (inst, r) {
    const kind = r.manual ? 'manual' : r.ok ? 'ok' : r.score > 0 ? 'partial' : 'ko';
    const label = { ok: 'Bonne réponse', partial: 'Réponse en partie correcte', ko: 'Mauvaise réponse', manual: 'À vous de juger' }[kind];
    return h('div.verdict.verdict-' + kind, { role: 'status' }, h('span.verdict-icon', icon(kind === 'ok' ? 'check' : kind === 'ko' ? 'x' : kind === 'partial' ? 'half' : 'eye')), h('strong', label),
      kind === 'partial' ? h('span.verdict-score', U.fmtNum(r.score * (inst.points || 1), 2) + ' / ' + U.fmtNum(inst.points || 1, 2) + ' pt') : null);
  };
})((globalThis.A = globalThis.A || {}));
