/* Ardoise — outils de séance : un bandeau à droite des exercices et des examens,
   avec une calculatrice scientifique et un bloc-notes (au clavier ou manuscrit). On affiche l'un, l'autre ou les deux. */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store, K = A.calc;
  const state = A.state;
  const T = (A.tools = {});

  /* ====================================================================
     Calculatrice
     ==================================================================== */
  const CALC_DEFAULTS = { angle: 'deg', form: 'rect', notation: 'auto', digits: 10, unit: 'i' };
  const calcCfg = () => Object.assign({}, CALC_DEFAULTS, state.settings.calc);
  const memory = { ans: null, history: [] };   // gardés tant que l'appli reste ouverte
  const ANGLE_LABEL = { deg: 'DEG', rad: 'RAD', grad: 'GRA' };
  const OPERATORS = ['+', '−', '-', '×', '*', '÷', '/', '^', '²', '³', '⁻¹', '!', '%', '^('];
  /** Ferme les parenthèses laissées ouvertes, comme le fait une calculatrice. */
  const closed = (s) => { const open = (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length; return open > 0 ? s + ')'.repeat(open) : s; };

  function Calc(api) {
    let second = false, hyp = false, fresh = false, shown = null;   // shown : valeur affichée (aperçu ou résultat)
    const input = h('input.calc-input', { type: 'text', inputmode: 'none', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Calcul à effectuer', placeholder: '0' });
    const result = h('output.calc-result', { 'aria-live': 'polite' });
    const hist = h('div.calc-hist', { role: 'log', 'aria-label': 'Calculs précédents' });
    const copyBtn = UI.iconBtn('copy', 'Copier le résultat', async () => {
      if (!shown) return;
      const ok = await UI.copy(text(shown));
      UI.toast(ok ? 'Résultat copié : ' + text(shown) : 'Copie impossible ici : utilisez « Envoyer dans les notes ».', { kind: ok ? null : 'bad' });
    });
    const noteBtn = UI.iconBtn('tonote', 'Envoyer le résultat dans les notes', () => { if (shown) api.toNotes(text(shown)); });
    const modes = h('div.calc-modes');
    const keys = h('div.calc-keys');
    const el = h('div.calc', h('div.calc-screen', hist, input, h('div.calc-out', result, copyBtn, noteBtn)), modes, keys);

    const text = (z) => K.format(z, calcCfg());
    function setCfg(patch) {
      state.settings.calc = Object.assign(calcCfg(), patch);
      St.saveSettings();
      paintModes(); paintKeys(); paintHist();
      if (fresh && memory.ans) show(memory.ans, false); else preview();
    }
    function show(z, isPreview) {
      shown = z;
      result.className = 'calc-result' + (isPreview ? ' is-preview' : '');
      result.textContent = (isPreview ? '= ' : '') + text(z);
      copyBtn.disabled = noteBtn.disabled = false;
    }
    function showNothing(message) {
      shown = null;
      result.className = 'calc-result' + (message ? ' is-error' : '');
      result.textContent = message || '';
      copyBtn.disabled = noteBtn.disabled = true;
    }
    /** Aperçu du résultat pendant la saisie, sans message tant que l'expression est incomplète. */
    function preview() {
      const src = input.value.trim();
      if (!src) return showNothing('');
      try { show(K.evaluate(closed(src), { angle: calcCfg().angle, ans: memory.ans }), true); } catch (e) { showNothing(''); }
    }
    function equals() {
      const src = closed(input.value.trim());
      if (!src) return;
      let z;
      try { z = K.evaluate(src, { angle: calcCfg().angle, ans: memory.ans }); } catch (e) { showNothing(e instanceof K.CalcError ? e.message : 'Calcul impossible'); return; }
      input.value = src;
      memory.ans = z;
      memory.history.push({ src, z });
      if (memory.history.length > 40) memory.history.shift();
      fresh = true;
      show(z, false);
      paintHist();
    }
    /** Après un résultat : un opérateur poursuit le calcul à partir de « Rép », toute autre saisie en commence un nouveau. */
    function beforeTyping(first) {
      if (!fresh) return;
      fresh = false;
      input.value = OPERATORS.includes(first) ? 'Rép' : '';
      input.setSelectionRange(input.value.length, input.value.length);
    }
    function insert(s) {
      beforeTyping(s);
      const a = input.selectionStart == null ? input.value.length : input.selectionStart, b = input.selectionEnd == null ? a : input.selectionEnd;
      input.setRangeText(s, a, b, 'end');
      preview();
    }
    function backspace() {
      fresh = false;
      const a = input.selectionStart, b = input.selectionEnd;
      if (a !== b) { input.setRangeText('', a, b, 'end'); preview(); return; }
      const before = input.value.slice(0, a);
      // une fonction, « Rép » ou « ×10^ » s'effacent d'un seul coup
      const m = /(?:[A-Za-zé]+[0-9]?\(|Rép|×10\^|\^\(|√\(|⁻¹)$/.exec(before);
      const n = m ? m[0].length : 1;
      if (a > 0) input.setRangeText('', Math.max(0, a - n), a, 'end');
      preview();
    }
    function clear() { fresh = false; input.value = ''; showNothing(''); }

    function trig(base) {
      const name = (second ? 'a' : '') + base + (hyp ? 'h' : '');
      return { l: base + (hyp ? 'h' : '') + (second ? '⁻¹' : ''), ins: name + '(', aria: name };
    }
    function layout() {
      const s = second, u = calcCfg().unit;
      const fn = [
        { l: '2nde', act: 'second', on: second, aria: 'Secondes fonctions' }, { l: 'hyp', act: 'hyp', on: hyp, aria: 'Fonctions hyperboliques' }, trig('sin'), trig('cos'), trig('tan'),
        s ? { l: 'x³', ins: '³', aria: 'Cube' } : { l: 'x²', ins: '²', aria: 'Carré' },
        s ? { l: 'ʸ√x', ins: 'root(', aria: 'Racine n-ième : root(x ; n)' } : { l: 'xʸ', ins: '^(', aria: 'Puissance' },
        s ? { l: '∛', ins: 'cbrt(', aria: 'Racine cubique' } : { l: '√', ins: '√(', aria: 'Racine carrée' },
        s ? { l: 'eˣ', ins: 'e^(', aria: 'Exponentielle' } : { l: 'ln', ins: 'ln(', aria: 'Logarithme népérien' },
        s ? { l: '10ˣ', ins: '10^(', aria: 'Puissance de dix' } : { l: 'log', ins: 'log(', aria: 'Logarithme décimal' },
        s ? { l: 'nCr', ins: 'nCr(', aria: 'Combinaisons : nCr(n ; k)' } : { l: 'x!', ins: '!', aria: 'Factorielle' },
        s ? { l: 'nPr', ins: 'nPr(', aria: 'Arrangements : nPr(n ; k)' } : { l: '1/x', ins: '⁻¹', aria: 'Inverse' },
        s ? { l: 'arg', ins: 'arg(', aria: 'Argument d\'un complexe' } : { l: '|x|', ins: 'abs(', aria: 'Valeur absolue ou module' },
        s ? { l: 'e', ins: 'e', aria: 'Nombre e' } : { l: 'π', ins: 'π', aria: 'Pi' },
        s ? { l: '∠', ins: '∠', aria: 'Forme polaire : module ∠ angle' } : { l: u, ins: u, aria: 'Unité imaginaire' },
        s ? { l: 'Re', ins: 're(', aria: 'Partie réelle' } : { l: '(', ins: '(' },
        s ? { l: 'Im', ins: 'im(', aria: 'Partie imaginaire' } : { l: ')', ins: ')' },
        s ? { l: 'conj', ins: 'conj(', aria: 'Conjugué' } : { l: ';', ins: ';', aria: 'Séparateur d\'arguments' },
        s ? { l: 'mod', ins: 'mod(', aria: 'Reste de la division : mod(a ; b)' } : { l: '%', ins: '%', aria: 'Pourcentage' },
        s ? { l: 'log₂', ins: 'log2(', aria: 'Logarithme en base 2' } : { l: '×10ˣ', ins: '×10^', aria: 'Puissance de dix' },
      ].map((k) => Object.assign(k, { cls: 'k-fn' + (k.act ? ' k-mod' : '') }));
      const d = (n) => ({ l: String(n), ins: String(n), cls: 'k-num' });
      const op = (l, aria) => ({ l, ins: l, cls: 'k-op', aria });
      return fn.concat([
        d(7), d(8), d(9), { icon: 'backspace', act: 'back', cls: 'k-edit', aria: 'Effacer le dernier caractère' }, { l: 'C', act: 'clear', cls: 'k-edit', aria: 'Tout effacer' },
        d(4), d(5), d(6), op('×', 'Multiplier'), op('÷', 'Diviser'),
        d(1), d(2), d(3), op('+', 'Ajouter'), op('−', 'Soustraire'),
        d(0), { l: ',', ins: ',', cls: 'k-num', aria: 'Virgule' }, { l: 'Rép', ins: 'Rép', cls: 'k-fn', aria: 'Résultat précédent' }, { l: '=', act: 'eq', cls: 'k-eq', aria: 'Calculer' },
      ]);
    }
    function press(k, e) {
      if (k.act === 'second') { second = !second; paintKeys(); }
      else if (k.act === 'hyp') { hyp = !hyp; paintKeys(); }
      else if (k.act === 'back') backspace();
      else if (k.act === 'clear') clear();
      else if (k.act === 'eq') equals();
      else {
        insert(k.ins);
        if (second || hyp) { second = false; hyp = false; paintKeys(); }   // comme sur une calculatrice, la touche 2nde se relâche après usage
      }
      if (e && e.detail > 0) input.focus({ preventScroll: true });        // clic ou toucher : le curseur reste dans le calcul
    }
    function paintKeys() {
      keys.replaceChildren(...layout().map((k) => {
        const b = h('button.calc-key', { type: 'button', class: k.cls, 'aria-label': k.aria || null, title: k.aria || null, 'aria-pressed': k.act === 'second' || k.act === 'hyp' ? String(!!k.on) : null }, k.icon ? UI.icon(k.icon, 20) : k.l);
        b.addEventListener('mousedown', (e) => e.preventDefault());       // la souris ne retire pas le curseur du champ
        b.addEventListener('click', (e) => press(k, e));
        return b;
      }));
    }
    function paintModes() {
      const c = calcCfg();
      const angle = UI.seg(K.ANGLES.map((a) => [a, ANGLE_LABEL[a]]), c.angle, (v) => setCfg({ angle: v }), 'Unité d\'angle');
      const form = h('button.chip.calc-chip', { type: 'button', 'aria-pressed': String(c.form === 'polar'), title: 'Écriture des nombres complexes : algébrique ou polaire', onclick: () => setCfg({ form: c.form === 'polar' ? 'rect' : 'polar' }) }, c.form === 'polar' ? 'r∠θ' : 'a+b' + c.unit);
      const more = UI.iconBtn('settings', 'Affichage des résultats', (e) => {
        const cur = calcCfg();
        UI.menu(e.currentTarget, [
          { title: 'Notation' },
          { label: 'Normale', checked: cur.notation === 'auto', onclick: () => setCfg({ notation: 'auto' }) },
          { label: 'Scientifique (1,5 × 10³)', checked: cur.notation === 'sci', onclick: () => setCfg({ notation: 'sci' }) },
          { label: 'Ingénieur (puissances de 3)', checked: cur.notation === 'eng', onclick: () => setCfg({ notation: 'eng' }) },
          'sep', { title: 'Chiffres significatifs' },
        ].concat([4, 6, 8, 10, 12].map((n) => ({ label: String(n), checked: cur.digits === n, onclick: () => setCfg({ digits: n }) })), [
          'sep', { title: 'Unité imaginaire' },
          { label: 'i', checked: cur.unit === 'i', onclick: () => setCfg({ unit: 'i' }) },
          { label: 'j', checked: cur.unit === 'j', onclick: () => setCfg({ unit: 'j' }) },
          'sep', { label: 'Effacer l\'historique', icon: 'trash', onclick: () => { memory.history.length = 0; paintHist(); } },
        ]));
      });
      modes.replaceChildren(angle, form, h('span.spacer'), more);
    }
    function paintHist() {
      hist.replaceChildren(...memory.history.slice(-12).map((it) => h('button.calc-h', { type: 'button', title: 'Reprendre ce calcul', onclick: () => { fresh = false; input.value = it.src; input.focus({ preventScroll: true }); preview(); } },
        h('span.calc-h-expr', it.src.replace(/\*/g, '×').replace(/\//g, '÷')), h('span.calc-h-res', '= ' + text(it.z)))));
      hist.hidden = !memory.history.length;
      hist.scrollTop = hist.scrollHeight;
    }
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); equals(); return; }
      if (e.key === 'Escape') { e.preventDefault(); clear(); return; }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) beforeTyping(e.key);
      else if (e.key === 'Backspace' || e.key === 'Delete') fresh = false;
    });
    input.addEventListener('input', () => { fresh = false; preview(); });
    input.addEventListener('paste', () => { beforeTyping(''); });
    paintModes(); paintKeys(); paintHist(); showNothing('');
    if (memory.ans && memory.history.length) show(memory.ans, false);
    return { el, focus: () => input.focus({ preventScroll: true }), refresh: () => { paintModes(); paintKeys(); paintHist(); } };
  }
  T.Calc = Calc;

  /* ====================================================================
     Bloc-notes : texte au clavier, ou pages manuscrites (souris, doigt, stylet)
     ==================================================================== */
  const MAX_PAGES = 20;
  T.blankNotes = () => ({ v: 1, mode: 'text', text: '', pages: [[]], page: 0 });
  /** Remet d'aplomb des notes relues sur l'appareil. */
  function sane(d) {
    const n = T.blankNotes();
    if (!U.isObj(d)) return n;
    n.mode = d.mode === 'draw' ? 'draw' : 'text';
    n.text = typeof d.text === 'string' ? d.text.slice(0, 200000) : '';
    const pages = Array.isArray(d.pages) ? d.pages.slice(0, MAX_PAGES).map((p) => (Array.isArray(p) ? p.filter((s) => U.isObj(s) && Array.isArray(s.p) && s.p.length >= 3 && s.p.length % 3 === 0 && s.p.every((x) => typeof x === 'number' && isFinite(x))).map((s) => ({ c: String(s.c || 'ink'), w: +s.w || 2.2, p: s.p })) : [])) : [];
    n.pages = pages.length ? pages : [[]];
    n.page = U.clamp(Math.round(+d.page || 0), 0, n.pages.length - 1);
    return n;
  }
  const bare = (d) => ({ v: 1, mode: d.mode, text: d.text, pages: d.pages, page: d.page });
  const notesCache = {};
  A.on('wipe', () => { for (const k in notesCache) delete notesCache[k]; });
  /** Notes d'un module : disponibles tout de suite, complétées dès que celles gardées sur l'appareil sont relues. */
  T.moduleNotes = function (modId, onLoad) {
    if (notesCache[modId]) return notesCache[modId];
    const n = (notesCache[modId] = T.blankNotes());
    St.kept('notes:' + modId).then((saved) => {
      if (!saved || n.touched) return;
      Object.assign(n, sane(saved));
      onLoad && onLoad();
    });
    return n;
  };

  const INKS = [['ink', '--ink', 'Encre'], ['rouge', '--marge', 'Rouge'], ['bleu', '--series-1', 'Bleu']];
  const INK_VAR = Object.fromEntries(INKS.map(([k, v]) => [k, v]));
  /** Distance d'un point à un segment. */
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? U.clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  /** Page manuscrite : les traits sont gardés sous forme de points (x, y, pression), puis redessinés à la demande. */
  function Pad(data, onChange) {
    const canvas = h('canvas.pad-canvas', { role: 'img', 'aria-label': 'Page de notes manuscrites' });
    const el = h('div.pad', canvas);
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, tool = 'pen', color = 'ink', cur = null, penAt = 0;
    const undoStack = [];
    const strokes = () => data.pages[data.page];
    const inkOf = (c) => getComputedStyle(el).getPropertyValue(INK_VAR[c] || '--ink').trim() || '#222';

    function segment(s, i) {
      const p = s.p, n = p.length / 3, x0 = p[3 * i - 3], y0 = p[3 * i - 2], x1 = p[3 * i], y1 = p[3 * i + 1];
      ctx.lineWidth = s.w * (0.55 + 0.9 * (p[3 * i - 1] + p[3 * i + 2]) / 2);
      ctx.beginPath();
      // lissage : chaque point sert de point de contrôle entre les milieux des segments voisins
      if (i === 1) { ctx.moveTo(x0, y0); ctx.lineTo((x0 + x1) / 2, (y0 + y1) / 2); }
      else { ctx.moveTo((p[3 * i - 6] + x0) / 2, (p[3 * i - 5] + y0) / 2); ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2); }
      if (i === n - 1) ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    function drawStroke(s) {
      ctx.strokeStyle = ctx.fillStyle = inkOf(s.c);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const n = s.p.length / 3;
      if (n === 1) { ctx.beginPath(); ctx.arc(s.p[0], s.p[1], (s.w * (0.55 + 0.9 * s.p[2])) / 2, 0, Math.PI * 2); ctx.fill(); return; }
      for (let i = 1; i < n; i++) segment(s, i);
    }
    function redraw() {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      strokes().forEach(drawStroke);
      if (cur && cur.s) drawStroke(cur.s);
    }
    function resize() {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      W = Math.round(r.width); H = Math.round(r.height);
      redraw();
    }
    const point = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'pen' ? U.clamp(e.pressure || 0.5, 0.1, 1) : 0.5]; };
    function eraseAt(x, y) {
      const list = strokes();
      let hit = false;
      for (let k = list.length - 1; k >= 0; k--) {
        const p = list[k].p;
        let near = p.length === 3 && Math.hypot(p[0] - x, p[1] - y) < 10;
        for (let i = 3; !near && i < p.length; i += 3) near = distSeg(x, y, p[i - 3], p[i - 2], p[i], p[i + 1]) < 9;
        if (near) { cur.erased.push({ k, s: list[k] }); list.splice(k, 1); hit = true; }
      }
      if (hit) redraw();
    }
    canvas.addEventListener('pointerdown', (e) => {
      if (cur) return;
      if (e.pointerType === 'touch' && Date.now() - penAt < 1500) return;   // paume posée pendant qu'on écrit au stylet
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* sans capture, le trait s'arrête au bord */ }
      if (e.pointerType === 'pen') penAt = Date.now();
      const [x, y, pr] = point(e);
      // la gomme du stylet (bouton 5) ou son bouton latéral effacent, quel que soit l'outil choisi
      const erasing = tool === 'eraser' || (e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32) || (e.buttons & 2)));
      cur = { id: e.pointerId, erased: [], page: data.page, s: erasing ? null : { c: color, w: 2.2, p: [x, y, pr] } };
      if (erasing) eraseAt(x, y);
      else { ctx.strokeStyle = ctx.fillStyle = inkOf(color); drawStroke(cur.s); }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!cur || e.pointerId !== cur.id) return;
      e.preventDefault();
      if (e.pointerType === 'pen') penAt = Date.now();
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of list.length ? list : [e]) {
        const [x, y, pr] = point(ev);
        if (!cur.s) { eraseAt(x, y); continue; }
        const p = cur.s.p, n = p.length;
        if (Math.hypot(x - p[n - 3], y - p[n - 2]) < 0.8) continue;
        p.push(x, y, pr);
        ctx.strokeStyle = inkOf(cur.s.c); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        segment(cur.s, p.length / 3 - 1);
      }
    });
    const finish = (e) => {
      if (!cur || e.pointerId !== cur.id) return;
      const done = cur;
      cur = null;
      if (done.s) {
        done.s.p = done.s.p.map((v, i) => (i % 3 === 2 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10));
        strokes().push(done.s);
        undoStack.push({ t: 'add', page: done.page, s: done.s });
      } else if (done.erased.length) undoStack.push({ t: 'del', page: done.page, items: done.erased });
      else return;
      if (undoStack.length > 200) undoStack.shift();
      redraw();
      onChange();
    };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(el); else setTimeout(resize, 0);
    const dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
    const recolor = () => setTimeout(redraw, 0);
    if (dark && dark.addEventListener) dark.addEventListener('change', recolor);
    const offSettings = A.on('settings', recolor);
    return {
      el,
      redraw: resize,
      setTool: (t) => { tool = t; canvas.classList.toggle('erasing', t === 'eraser'); },
      setColor: (c) => { color = c; },
      get tool() { return tool; },
      get color() { return color; },
      canUndo: () => undoStack.length > 0,
      undo() {
        const op = undoStack.pop();
        if (!op) return;
        data.page = U.clamp(op.page, 0, data.pages.length - 1);
        const list = strokes();
        if (op.t === 'add') { const k = list.indexOf(op.s); if (k >= 0) list.splice(k, 1); }
        else if (op.t === 'del') op.items.slice().reverse().forEach((it) => list.splice(Math.min(it.k, list.length), 0, it.s));
        else if (op.t === 'clear') data.pages[data.page] = op.strokes;
        redraw();
        onChange();
      },
      clear() {
        if (!strokes().length) return;
        undoStack.push({ t: 'clear', page: data.page, strokes: strokes() });
        data.pages[data.page] = [];
        redraw();
        onChange();
      },
      destroy() { if (ro) ro.disconnect(); if (dark && dark.removeEventListener) dark.removeEventListener('change', recolor); offSettings(); },
    };
  }

  function Notes(data, o) {
    const ta = h('textarea.notes-text', { 'aria-label': 'Notes au clavier', placeholder: 'Vos notes, vos calculs intermédiaires…', spellcheck: 'false', value: data.text });
    const bar = h('div.notes-bar');
    const body = h('div.notes-body');
    const el = h('div.notes', bar, body, o.hint ? h('p.notes-foot', o.hint) : null);
    let pad = null, caret = null;
    const changed = () => { data.touched = true; o.onChange && o.onChange(); };
    ta.addEventListener('input', () => { data.text = ta.value; changed(); });
    ta.addEventListener('blur', () => { caret = [ta.selectionStart, ta.selectionEnd]; });

    function paint() {
      const draw = data.mode === 'draw';
      const mode = UI.seg([['text', 'Clavier'], ['draw', 'Manuscrit']], data.mode, (v) => { data.mode = v; changed(); paint(); if (v === 'text') ta.focus({ preventScroll: true }); }, 'Façon d\'écrire');
      const parts = [mode];
      if (draw) {
        if (!pad) pad = Pad(data, () => { changed(); paintBar(); });
        parts.push(tools());
      }
      bar.replaceChildren(...parts);
      if (ta.value !== data.text) ta.value = data.text;
      body.replaceChildren(draw ? pad.el : ta);
      if (draw) pad.redraw();
    }
    const paintBar = () => { if (data.mode === 'draw') bar.replaceChildren(bar.firstChild, tools()); };
    function tools() {
      const inks = INKS.map(([k, v, label]) => h('button.pad-ink', { type: 'button', 'aria-label': label, title: label, 'aria-pressed': String(pad.tool === 'pen' && pad.color === k), style: { '--c': 'var(' + v + ')' }, onclick: () => { pad.setColor(k); pad.setTool('pen'); paintBar(); } }));
      const eraser = UI.iconBtn('eraser', 'Gomme', () => { pad.setTool(pad.tool === 'eraser' ? 'pen' : 'eraser'); paintBar(); });
      eraser.setAttribute('aria-pressed', String(pad.tool === 'eraser'));
      const undo = UI.iconBtn('undo', 'Annuler le dernier trait', () => { pad.undo(); paintBar(); }, { disabled: !pad.canUndo() });
      const wipe = UI.iconBtn('trash', 'Effacer la page', () => { pad.clear(); paintBar(); }, { disabled: !data.pages[data.page].length });
      const go = (d) => { data.page = U.clamp(data.page + d, 0, data.pages.length - 1); changed(); pad.redraw(); paintBar(); };
      const prev = UI.iconBtn('left', 'Page précédente', () => go(-1), { disabled: data.page === 0 });
      const last = data.page === data.pages.length - 1;
      const next = last
        ? UI.iconBtn('plus', 'Ajouter une page', () => { data.pages.push([]); go(1); }, { disabled: data.pages.length >= MAX_PAGES || !data.pages[data.page].length })
        : UI.iconBtn('right', 'Page suivante', () => go(1));
      return h('div.pad-tools', h('div.pad-inks', { role: 'group', 'aria-label': 'Couleur du trait' }, inks), eraser, undo, wipe,
        h('div.pad-pages', prev, h('span.num', { 'aria-label': 'Page ' + (data.page + 1) + ' sur ' + data.pages.length }, data.page + 1 + ' / ' + data.pages.length), next));
    }
    paint();
    return {
      el, paint,
      /** Ajoute un texte (un résultat de la calculatrice) à l'endroit du curseur, en passant au clavier si besoin. */
      insert(s) {
        if (data.mode !== 'text') { data.mode = 'text'; paint(); }
        const at = caret && caret[0] <= ta.value.length ? caret : [ta.value.length, ta.value.length];
        const before = ta.value.slice(0, at[0]);
        const lead = before && !/[\s=:(]$/.test(before) ? ' ' : '';
        ta.setRangeText(lead + s, at[0], at[1], 'end');
        caret = [ta.selectionStart, ta.selectionEnd];
        data.text = ta.value;
        changed();
        ta.classList.remove('flash');
        void ta.offsetWidth;
        ta.classList.add('flash');
      },
      destroy() { if (pad) pad.destroy(); },
    };
  }
  T.Notes = Notes;

  /* ====================================================================
     Bandeau : rattaché à une séance (exercices ou examen)
     ==================================================================== */
  const section = (key, icon, title, body, actions) => h('section.outil.outil-' + key, { 'aria-label': title },
    h('header.outil-head', h('h3', UI.icon(icon, 18), title), actions), body);

  /**
   * Ajoute les deux boutons d'outils à la barre de la séance et le bandeau à sa droite.
   * o.module : identifiant du module (notes gardées sur l'appareil) ; o.exam : objet de l'examen en cours (brouillon jeté à la fin).
   */
  T.attach = function (ov, o = {}) {
    const narrow = () => !!window.matchMedia && matchMedia('(max-width: 999px)').matches;
    const open = Object.assign({ calc: false, notes: false, wide: false }, narrow() ? null : state.settings.tools);
    let calc = null, notes = null;
    const panel = h('aside.outils', { 'aria-label': 'Outils de travail', hidden: true });
    const repaintNotes = () => { if (notes) notes.paint(); };
    let data, hint, persist = null;
    if (o.exam) {
      data = o.exam.notes || (o.exam.notes = T.blankNotes());
      hint = 'Brouillon de cet examen : il n\'est pas conservé une fois l\'examen terminé.';
    } else {
      data = T.moduleNotes(o.module, repaintNotes);
      hint = 'Notes de ce module, gardées sur cet appareil.';
      const save = () => St.keep('notes:' + o.module, bare(data));
      persist = U.debounce(save, 900);
      persist.now = () => { persist.cancel(); if (data.touched) save(); };
    }
    const btn = (key, icon, label) => h('button.tool-toggle', { type: 'button', 'aria-pressed': 'false', 'aria-label': label, title: label, onclick: () => toggle(key) },
      UI.icon(icon, 20), h('span.tool-toggle-label', label));
    const bCalc = btn('calc', 'calc', 'Calculatrice'), bNotes = btn('notes', 'note', 'Bloc-notes');
    ov.toolbar.append(bCalc, bNotes);
    ov.body.appendChild(panel);

    function paint() {
      bCalc.setAttribute('aria-pressed', String(open.calc));
      bNotes.setAttribute('aria-pressed', String(open.notes));
      if (open.calc && !calc) {
        const c = Calc({ toNotes });
        calc = { api: c, el: section('calc', 'calc', 'Calculatrice', c.el, UI.iconBtn('x', 'Fermer la calculatrice', () => toggle('calc'))) };
      }
      if (open.notes && !notes) {
        const n = Notes(data, { hint, onChange: () => persist && persist() });
        const wide = UI.iconBtn('widen', 'Élargir ou réduire le bandeau', () => { open.wide = !open.wide; remember(); paint(); }, { class: 'outil-wide' });
        notes = { api: n, paint: n.paint, wide, el: section('notes', 'note', 'Bloc-notes', n.el, [wide, UI.iconBtn('x', 'Fermer le bloc-notes', () => toggle('notes'))]) };
      }
      panel.hidden = !(open.calc || open.notes);
      panel.classList.toggle('wide', !!open.wide && open.notes);
      panel.classList.toggle('both', open.calc && open.notes);
      if (notes) notes.wide.setAttribute('aria-pressed', String(!!open.wide));
      const want = [open.calc ? calc.el : null, open.notes ? notes.el : null].filter(Boolean);
      if (want.length !== panel.children.length || want.some((n, i) => panel.children[i] !== n)) panel.replaceChildren(...want);
    }
    function remember() {
      state.settings.tools = { calc: open.calc, notes: open.notes, wide: open.wide };
      St.saveSettings();
    }
    function toggle(key) {
      open[key] = !open[key];
      remember();
      paint();
      if (open[key] && key === 'calc') calc.api.focus();
    }
    /** Résultat de la calculatrice envoyé dans les notes (le bloc-notes s'ouvre s'il était fermé). */
    function toNotes(s) {
      if (!open.notes) { open.notes = true; remember(); paint(); }
      notes.api.insert(s);
    }
    paint();
    ov.cleanup.push(() => { if (persist) persist.now(); if (notes) notes.api.destroy(); });
    return { toggle, isOpen: (key) => !!open[key], panel };
  };
})((globalThis.A = globalThis.A || {}));
