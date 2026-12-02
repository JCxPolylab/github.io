/* Ardoise — évaluateur d'expressions mathématiques (sans eval) :
   sert aux réponses numériques saisies, aux exercices à variables et aux graphiques. */
(function (A) {
  'use strict';
  const X = (A.expr = {});

  class ExprError extends Error {}
  X.ExprError = ExprError;

  const toRad = (d) => (d * Math.PI) / 180;
  function gcd(a, b) { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) [a, b] = [b, a % b]; return a; }
  function fact(n) { if (n < 0 || n > 170 || n !== Math.floor(n)) throw new ExprError('factorielle impossible'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
  const roundN = (x, n = 0) => { const p = Math.pow(10, n); return Math.round((x + Number.EPSILON) * p) / p; };

  const FN = {
    sqrt: Math.sqrt, racine: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs,
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sind: (d) => Math.sin(toRad(d)), cosd: (d) => Math.cos(toRad(d)), tand: (d) => Math.tan(toRad(d)),
    exp: Math.exp, ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2,
    floor: Math.floor, ceil: Math.ceil, ent: Math.floor, round: roundN, arrondi: roundN,
    min: Math.min, max: Math.max, pow: Math.pow, sign: Math.sign,
    rad: toRad, deg: (r) => (r * 180) / Math.PI,
    mod: (a, b) => ((a % b) + b) % b, pgcd: gcd, gcd, ppcm: (a, b) => Math.abs(a * b) / (gcd(a, b) || 1), fact,
  };
  const CONST = { pi: Math.PI, 'π': Math.PI, e: Math.E };
  X.functions = Object.keys(FN);

  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };

  /** Calculatrice : « iπ », « ei » ou « 2πj » s'écrivent sans signe de multiplication ; un nom inconnu est découpé en symboles connus. */
  function splitId(s, isSym, fns) {
    for (let len = s.length; len >= 1; len--) {
      const head = s.slice(0, len), rest = s.slice(len);
      if (!rest) { if (isSym(head) || fns[head] || fns[head.toLowerCase()]) return [head]; continue; }
      if (isSym(head)) { const r = splitId(rest, isSym, fns); if (r) return [head].concat(r); }
    }
    return null;
  }
  function tokenize(src, decimalComma, calc, fns, isSym) {
    const s = String(src).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => '^(' + m.replace(/./g, (c) => SUP[c]) + ')');
    const out = [];
    let i = 0;
    const numRe = decimalComma ? /^(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?/ : /^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/;
    while (i < s.length) {
      const c = s[i];
      if (/[\s\u00A0\u202F\u2009]/.test(c)) { i++; continue; }
      const rest = s.slice(i);
      let m = numRe.exec(rest);
      if (m) { out.push({ t: 'num', v: parseFloat(m[0].replace(',', '.')) }); i += m[0].length; continue; }
      if (rest.startsWith('**')) { out.push({ t: 'op', v: '^' }); i += 2; continue; }
      if ('+-*/^();,!'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
      if (calc && (c === '%' || c === '∠')) { out.push({ t: 'op', v: c }); i++; continue; }
      if (c === '×' || c === '·' || c === '⋅' || c === '∙') { out.push({ t: 'op', v: '*' }); i++; continue; }
      if (c === '÷' || c === ':') { out.push({ t: 'op', v: '/' }); i++; continue; }
      if (c === '−' || c === '–') { out.push({ t: 'op', v: '-' }); i++; continue; }
      if (c === '√') { out.push({ t: 'id', v: 'sqrt' }); i++; continue; }
      m = /^[A-Za-z_\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0370-\u03FF][A-Za-z0-9_\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0370-\u03FF]*/.exec(rest);
      if (m) {
        const parts = calc && isSym && !isSym(m[0]) && !(fns[m[0]] || fns[m[0].toLowerCase()]) ? splitId(m[0], isSym, fns) : null;
        (parts || [m[0]]).forEach((v) => out.push({ t: 'id', v }));
        i += m[0].length;
        continue;
      }
      throw new ExprError('caractère inattendu « ' + c + ' »');
    }
    return out;
  }

  /** Analyse une expression et renvoie un arbre.
      opts.functions : table des fonctions reconnues (par défaut celles des réponses numériques) ;
      opts.calc : syntaxe de la calculatrice en plus (pourcentage « 5% », forme polaire « 10∠30 ») ;
      opts.symbols : avec opts.calc, fonction qui reconnaît les symboles (π, e, i…) pour séparer ceux qui sont accolés. */
  X.parse = function (src, opts = {}) {
    const calc = !!opts.calc, fns = opts.functions || FN;
    const tk = tokenize(src, !!opts.decimalComma, calc, fns, opts.symbols);
    let p = 0;
    const peek = () => tk[p];
    const isOp = (v) => tk[p] && tk[p].t === 'op' && tk[p].v === v;
    const eat = (v) => { if (isOp(v)) { p++; return true; } return false; };

    function expr() {
      let l = term();
      while (isOp('+') || isOp('-')) { const o = tk[p++].v; l = { o, l, r: term() }; }
      return l;
    }
    function startsFactor() {
      const t = peek();
      return t && (t.t === 'num' || t.t === 'id' || (t.t === 'op' && t.v === '('));
    }
    function polar() {
      const l = unary();
      return calc && eat('∠') ? { o: 'pol', l, r: unary() } : l;
    }
    function term() {
      let l = polar();
      for (;;) {
        if (isOp('*') || isOp('/')) { const o = tk[p++].v; l = { o, l, r: polar() }; }
        else if (startsFactor()) l = { o: '*', l, r: power() }; // multiplication implicite : 2pi, 3(x+1)
        else break;
      }
      return l;
    }
    function unary() {
      if (eat('-')) return { o: 'neg', l: unary() };
      if (eat('+')) return unary();
      return power();
    }
    function power() {
      let base = postfix();
      if (eat('^')) base = { o: '^', l: base, r: unary() };
      return base;
    }
    function postfix() {
      let n = primary();
      for (;;) {
        if (eat('!')) n = { o: 'call', f: 'fact', a: [n] };
        else if (calc && eat('%')) n = { o: 'pct', l: n };
        else break;
      }
      return n;
    }
    function primary() {
      const t = tk[p];
      if (!t) throw new ExprError('expression incomplète');
      if (t.t === 'num') { p++; return { o: 'num', v: t.v }; }
      if (t.t === 'id') {
        p++;
        if (isOp('(') && (fns[t.v] || fns[t.v.toLowerCase()])) {
          p++;
          const a = [];
          if (!isOp(')')) { do { a.push(expr()); } while (eat(';') || eat(',')); }
          if (!eat(')')) throw new ExprError('parenthèse fermante manquante');
          return { o: 'call', f: fns[t.v] ? t.v : t.v.toLowerCase(), a };
        }
        if (t.v === 'sqrt' && startsFactor()) return { o: 'call', f: 'sqrt', a: [power()] }; // √2
        return { o: 'var', v: t.v };
      }
      if (eat('(')) {
        const e = expr();
        if (!eat(')')) throw new ExprError('parenthèse fermante manquante');
        return e;
      }
      throw new ExprError('symbole inattendu « ' + t.v + ' »');
    }
    if (!tk.length) throw new ExprError('expression vide');
    const tree = expr();
    if (p < tk.length) throw new ExprError('symbole inattendu « ' + tk[p].v + ' »');
    return tree;
  };

  function ev(n, sc) {
    switch (n.o) {
      case 'num': return n.v;
      case 'var': {
        if (sc && Object.prototype.hasOwnProperty.call(sc, n.v)) return Number(sc[n.v]);
        if (Object.prototype.hasOwnProperty.call(CONST, n.v)) return CONST[n.v];
        const lower = n.v.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(CONST, lower)) return CONST[lower];
        throw new ExprError('variable inconnue « ' + n.v + ' »');
      }
      case 'neg': return -ev(n.l, sc);
      case '+': return ev(n.l, sc) + ev(n.r, sc);
      case '-': return ev(n.l, sc) - ev(n.r, sc);
      case '*': return ev(n.l, sc) * ev(n.r, sc);
      case '/': return ev(n.l, sc) / ev(n.r, sc);
      case '^': return Math.pow(ev(n.l, sc), ev(n.r, sc));
      case 'call': return FN[n.f].apply(null, n.a.map((a) => ev(a, sc)));
    }
    throw new ExprError('expression invalide');
  }

  /** Compile en fonction (scope) -> nombre ; lève ExprError si la syntaxe est invalide. */
  X.compile = function (src, opts) {
    const tree = X.parse(src, opts);
    return (scope) => ev(tree, scope);
  };
  X.evaluate = function (src, scope, opts) {
    const v = X.compile(src, opts)(scope);
    if (typeof v !== 'number' || !isFinite(v)) throw new ExprError('résultat non défini');
    return v;
  };
  /** Variables utilisées par une expression. */
  X.variables = function (src, opts) {
    const out = new Set();
    (function walk(n) {
      if (!n) return;
      if (n.o === 'var' && !Object.prototype.hasOwnProperty.call(CONST, n.v)) out.add(n.v);
      walk(n.l); walk(n.r); (n.a || []).forEach(walk);
    })(X.parse(src, opts));
    return [...out];
  };

  /**
   * Lit un nombre saisi par un élève : « 3,5 », « 1 250 », « 3/4 », « 1,2e-3 », « 1,2 x 10^3 », « 2pi », « 12 V ».
   * Renvoie NaN si la saisie n'est pas un nombre.
   */
  X.parseNumber = function (input, o = {}) {
    let s = String(input == null ? '' : input).trim();
    if (!s) return NaN;
    if (o.unit) {
      const u = String(o.unit).trim();
      if (u && s.toLowerCase().endsWith(u.toLowerCase())) s = s.slice(0, s.length - u.length).trim();
    }
    s = s.replace(/^\s*[a-zA-Z]\w{0,3}\s*=\s*/, ''); // « x = 3 »
    s = s.replace(/(\d)[\s\u00A0\u202F\u2009'](?=\d{3}(?!\d))/g, '$1'); // séparateurs de milliers
    s = s.replace(/(\d)\s*[xX]\s*(?=10\s*(\^|\*\*|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]))/g, '$1*');
    let percent = false;
    if (/%\s*$/.test(s)) { s = s.replace(/%\s*$/, ''); percent = !(o.unit && String(o.unit).includes('%')); }
    try {
      const v = X.evaluate(s, null, { decimalComma: true });
      return percent ? v / 100 : v;
    } catch (e) {
      return NaN;
    }
  };

  /** Égalité numérique avec tolérance absolue et/ou relative (en %). */
  X.close = function (x, target, tol = 0, tolPct = 0) {
    if (!isFinite(x) || !isFinite(target)) return false;
    const eps = 1e-9 * Math.max(1, Math.abs(target));
    return Math.abs(x - target) <= Math.max(Math.abs(tol) || 0, (Math.abs(target) * (Math.abs(tolPct) || 0)) / 100, eps);
  };
})((globalThis.A = globalThis.A || {}));
