/* Ardoise — moteur de la calculatrice scientifique : réels et complexes, sans eval.
   Il s'appuie sur l'analyseur d'expressions (A.expr.parse) et calcule tout en complexes [partie réelle, partie imaginaire].
   Écriture : virgule ou point pour les décimales, point-virgule entre les arguments d'une fonction. */
(function (A) {
  'use strict';
  const X = A.expr, U = A.util;
  const K = (A.calc = {});

  class CalcError extends Error {}
  K.CalcError = CalcError;
  const fail = (msg) => { throw new CalcError(msg); };
  const isInt = Number.isInteger;

  /* ---------- angles ---------- */
  const UNIT = { deg: Math.PI / 180, rad: 1, grad: Math.PI / 200 };   // un angle de 1 dans chaque unité, en radians
  const QUARTER = { deg: 90, rad: Math.PI / 2, grad: 100 };
  K.ANGLES = ['deg', 'rad', 'grad'];
  /** Sinus et cosinus d'un angle réel, exacts aux multiples d'un quart de tour (sin 180° = 0, cos π/2 = 0). */
  function sincos(x, mode) {
    const q = x / QUARTER[mode], k = Math.round(q);
    if (k !== 0 && Math.abs(k) < 1e9 && Math.abs(q - k) < 1e-12 * Math.abs(k)) {
      const m = ((k % 4) + 4) % 4;
      return [[0, 1, 0, -1][m], [1, 0, -1, 0][m]];
    }
    const r = x * UNIT[mode];
    return [Math.sin(r), Math.cos(r)];
  }

  /* ---------- arithmétique complexe ---------- */
  const ONE = [1, 0], I = [0, 1];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, b) => (a[1] === 0 && b[1] === 0 ? [a[0] * b[0], 0] : [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]);
  function div(a, b) {
    if (b[0] === 0 && b[1] === 0) fail('Division par zéro');
    if (b[1] === 0) return [a[0] / b[0], a[1] / b[0]];
    if (Math.abs(b[0]) >= Math.abs(b[1])) { const r = b[1] / b[0], d = b[0] + b[1] * r; return [(a[0] + a[1] * r) / d, (a[1] - a[0] * r) / d]; }
    const r = b[0] / b[1], d = b[0] * r + b[1];
    return [(a[0] * r + a[1]) / d, (a[1] * r - a[0]) / d];
  }
  const modulus = (z) => (z[1] === 0 ? Math.abs(z[0]) : Math.hypot(z[0], z[1]));
  const argument = (z) => Math.atan2(z[1], z[0]);
  function cexp(z) {
    const m = Math.exp(z[0]);
    if (z[1] === 0) return [m, 0];
    const [s, c] = sincos(z[1], 'rad');
    return [m * c, m * s];
  }
  function cln(z) {
    if (z[0] === 0 && z[1] === 0) fail('Logarithme de zéro');
    return z[1] === 0 && z[0] > 0 ? [Math.log(z[0]), 0] : [Math.log(modulus(z)), argument(z)];
  }
  function csqrt(z) {
    if (z[1] === 0) return z[0] >= 0 ? [Math.sqrt(z[0]), 0] : [0, Math.sqrt(-z[0])];
    const r = modulus(z);
    return [Math.sqrt((r + z[0]) / 2), (z[1] < 0 ? -1 : 1) * Math.sqrt((r - z[0]) / 2)];
  }
  function powInt(a, n) {
    let r = ONE, b = a, k = Math.abs(n);
    while (k > 0) { if (k % 2) r = mul(r, b); b = mul(b, b); k = Math.floor(k / 2); }
    return n < 0 ? div(ONE, r) : r;
  }
  function cpow(a, b) {
    if (b[1] === 0) {
      const n = b[0];
      if (a[1] === 0) {
        const x = a[0];
        if (x === 0) { if (n > 0) return [0, 0]; if (n === 0) return [1, 0]; fail('Division par zéro'); }
        if (x > 0 || isInt(n)) return [Math.pow(x, n), 0];
      } else if (isInt(n) && Math.abs(n) <= 1024) return powInt(a, n);   // puissances entières exactes : i² = −1
    }
    if (a[0] === 0 && a[1] === 0) { if (b[0] > 0) return [0, 0]; fail('Puissance de zéro non définie'); }
    return cexp(mul(b, cln(a)));
  }

  /* ---------- trigonométrie ---------- */
  function csin(z, mode) {
    if (z[1] === 0) return [sincos(z[0], mode)[0], 0];
    const [s, c] = sincos(z[0], 'rad');
    return [s * Math.cosh(z[1]), c * Math.sinh(z[1])];
  }
  function ccos(z, mode) {
    if (z[1] === 0) return [sincos(z[0], mode)[1], 0];
    const [s, c] = sincos(z[0], 'rad');
    return [c * Math.cosh(z[1]), -s * Math.sinh(z[1])];
  }
  function ctan(z, mode) {
    if (z[1] === 0) {
      const [s, c] = sincos(z[0], mode);
      if (c === 0) fail('Tangente non définie pour cet angle');
      return [s / c, 0];
    }
    return div(csin(z, mode), ccos(z, mode));
  }
  // fonctions réciproques : résultat dans l'unité d'angle quand il est réel, en radians sinon
  function casin(z, mode) {
    if (z[1] === 0 && Math.abs(z[0]) <= 1) return [Math.asin(z[0]) / UNIT[mode], 0];
    const w = cln(add(mul(I, z), csqrt(sub(ONE, mul(z, z)))));   // −i ln(iz + √(1 − z²))
    return [w[1], -w[0]];
  }
  function cacos(z, mode) {
    if (z[1] === 0 && Math.abs(z[0]) <= 1) return [Math.acos(z[0]) / UNIT[mode], 0];
    const s = casin(z, 'rad');
    return [Math.PI / 2 - s[0], -s[1]];
  }
  function catan(z, mode) {
    if (z[1] === 0) return [Math.atan(z[0]) / UNIT[mode], 0];
    const iz = mul(I, z);
    if (iz[1] === 0 && Math.abs(iz[0]) === 1) fail('Arc tangente non définie en ±i');
    const d = sub(cln(sub(ONE, iz)), cln(add(ONE, iz)));          // (i/2) [ln(1 − iz) − ln(1 + iz)]
    return [-d[1] / 2, d[0] / 2];
  }
  function csinh(z) {
    if (z[1] === 0) return [Math.sinh(z[0]), 0];
    const [s, c] = sincos(z[1], 'rad');
    return [Math.sinh(z[0]) * c, Math.cosh(z[0]) * s];
  }
  function ccosh(z) {
    if (z[1] === 0) return [Math.cosh(z[0]), 0];
    const [s, c] = sincos(z[1], 'rad');
    return [Math.cosh(z[0]) * c, Math.sinh(z[0]) * s];
  }
  const ctanh = (z) => (z[1] === 0 ? [Math.tanh(z[0]), 0] : div(csinh(z), ccosh(z)));
  const casinh = (z) => (z[1] === 0 ? [Math.asinh(z[0]), 0] : cln(add(z, csqrt(add(mul(z, z), ONE)))));
  const cacosh = (z) => (z[1] === 0 && z[0] >= 1 ? [Math.acosh(z[0]), 0] : cln(add(z, mul(csqrt(add(z, ONE)), csqrt(sub(z, ONE))))));
  function catanh(z) {
    if (z[1] === 0 && Math.abs(z[0]) < 1) return [Math.atanh(z[0]), 0];
    if (z[1] === 0 && Math.abs(z[0]) === 1) fail('Argument tangente hyperbolique non défini en ±1');
    const d = sub(cln(add(ONE, z)), cln(sub(ONE, z)));
    return [d[0] / 2, d[1] / 2];
  }

  /* ---------- factorielle, dénombrement ---------- */
  const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function gamma(x) {
    if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
    x -= 1;
    let a = LANCZOS[0];
    const t = x + 7.5;
    for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
    return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a;
  }
  const real = (z, name) => { if (z[1] !== 0) fail('« ' + name + ' » attend un nombre réel'); return z[0]; };
  const whole = (z, name) => { if (z[1] !== 0 || !isInt(z[0]) || z[0] < 0) fail('« ' + name + ' » attend des entiers positifs'); return z[0]; };
  function factorial(z) {
    const x = real(z, 'factorielle');
    if (x > 170) fail('Résultat trop grand');
    if (isInt(x)) {
      if (x < 0) fail('Factorielle d\'un entier négatif');
      let r = 1;
      for (let i = 2; i <= x; i++) r *= i;
      return [r, 0];
    }
    return [gamma(x + 1), 0];
  }
  function ncr(n, k) {
    if (k > n) return 0;
    k = Math.min(k, n - k);
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return Math.round(r);
  }
  function npr(n, k) {
    if (k > n) return 0;
    let r = 1;
    for (let i = 0; i < k; i++) r *= n - i;
    return r;
  }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; }

  /* ---------- fonctions reconnues : nombre d'arguments et calcul ---------- */
  const F = {};
  const def = (names, min, max, f) => names.split(' ').forEach((n) => { F[n] = { min, max, f }; });
  def('sin', 1, 1, (a, c) => csin(a[0], c.angle));
  def('cos', 1, 1, (a, c) => ccos(a[0], c.angle));
  def('tan', 1, 1, (a, c) => ctan(a[0], c.angle));
  def('asin arcsin', 1, 1, (a, c) => casin(a[0], c.angle));
  def('acos arccos', 1, 1, (a, c) => cacos(a[0], c.angle));
  def('atan arctan', 1, 1, (a, c) => catan(a[0], c.angle));
  def('sinh sh', 1, 1, (a) => csinh(a[0]));
  def('cosh ch', 1, 1, (a) => ccosh(a[0]));
  def('tanh th', 1, 1, (a) => ctanh(a[0]));
  def('asinh argsh', 1, 1, (a) => casinh(a[0]));
  def('acosh argch', 1, 1, (a) => cacosh(a[0]));
  def('atanh argth', 1, 1, (a) => catanh(a[0]));
  def('exp', 1, 1, (a) => cexp(a[0]));
  def('ln', 1, 1, (a) => cln(a[0]));
  def('log', 1, 2, (a) => div(cln(a[0]), a[1] ? cln(a[1]) : [Math.LN10, 0]));
  def('log10', 1, 1, (a) => div(cln(a[0]), [Math.LN10, 0]));
  def('log2', 1, 1, (a) => div(cln(a[0]), [Math.LN2, 0]));
  def('sqrt racine', 1, 1, (a) => csqrt(a[0]));
  def('cbrt', 1, 1, (a) => (a[0][1] === 0 ? [Math.cbrt(a[0][0]), 0] : cpow(a[0], [1 / 3, 0])));
  def('root', 2, 2, (a) => {   // racine n-ième ; pour un réel négatif et n impair, la racine réelle
    const n = real(a[1], 'root');
    if (n === 0) fail('Racine d\'indice zéro');
    if (a[0][1] === 0 && a[0][0] < 0 && isInt(n) && Math.abs(n) % 2 === 1) return [-Math.pow(-a[0][0], 1 / n), 0];
    return cpow(a[0], [1 / n, 0]);
  });
  def('abs', 1, 1, (a) => [modulus(a[0]), 0]);
  def('arg', 1, 1, (a, c) => { if (a[0][0] === 0 && a[0][1] === 0) fail('Argument de zéro non défini'); return [argument(a[0]) / UNIT[c.angle], 0]; });
  def('conj', 1, 1, (a) => [a[0][0], -a[0][1]]);
  def('re', 1, 1, (a) => [a[0][0], 0]);
  def('im', 1, 1, (a) => [a[0][1], 0]);
  def('pol polaire', 2, 2, (a, c) => polar(a[0], a[1], c));
  def('fact', 1, 1, (a) => factorial(a[0]));
  def('gamma', 1, 1, (a) => { const x = real(a[0], 'gamma'); if (isInt(x) && x <= 0) fail('Gamma non définie pour cet entier'); if (x > 171) fail('Résultat trop grand'); return [isInt(x) ? factorial([x - 1, 0])[0] : gamma(x), 0]; });
  def('ncr comb', 2, 2, (a) => [ncr(whole(a[0], 'nCr'), whole(a[1], 'nCr')), 0]);
  def('npr arr', 2, 2, (a) => [npr(whole(a[0], 'nPr'), whole(a[1], 'nPr')), 0]);
  def('floor ent', 1, 1, (a) => [Math.floor(real(a[0], 'ent')), 0]);
  def('ceil', 1, 1, (a) => [Math.ceil(real(a[0], 'ceil')), 0]);
  def('round arrondi', 1, 2, (a) => { const p = Math.pow(10, a[1] ? real(a[1], 'arrondi') : 0); return [Math.round((real(a[0], 'arrondi') + Number.EPSILON) * p) / p, 0]; });
  def('sign signe', 1, 1, (a) => [Math.sign(real(a[0], 'signe')), 0]);
  def('min', 1, 99, (a) => [Math.min(...a.map((z) => real(z, 'min'))), 0]);
  def('max', 1, 99, (a) => [Math.max(...a.map((z) => real(z, 'max'))), 0]);
  def('mod', 2, 2, (a) => { const x = real(a[0], 'mod'), m = real(a[1], 'mod'); if (m === 0) fail('Division par zéro'); return [((x % m) + m) % m, 0]; });
  def('pgcd gcd', 2, 2, (a) => [gcd(Math.round(real(a[0], 'pgcd')), Math.round(real(a[1], 'pgcd'))), 0]);
  def('ppcm lcm', 2, 2, (a) => { const x = Math.round(real(a[0], 'ppcm')), y = Math.round(real(a[1], 'ppcm')); return [Math.abs(x * y) / (gcd(x, y) || 1), 0]; });
  K.functions = Object.keys(F);

  function polar(r, t, c) {
    if (r[1] !== 0 || t[1] !== 0) fail('La forme polaire attend un module et un angle réels');
    const [s, co] = sincos(t[0], c.angle);
    return [r[0] * co, r[0] * s];
  }

  /* ---------- évaluation ---------- */
  /** Symboles de la calculatrice : π, e, i ou j, résultat précédent. */
  const isSymbol = (s) => { const k = s.toLowerCase(); return k === 'pi' || s === 'π' || s === 'e' || k === 'i' || k === 'j' || k === 'ans' || k === 'rep' || k === 'rép'; };
  function variable(name, c) {
    const k = name.toLowerCase();
    if (k === 'pi' || name === 'π') return [Math.PI, 0];
    if (name === 'e') return [Math.E, 0];
    if (k === 'i' || k === 'j') return [0, 1];
    if (k === 'ans' || k === 'rep' || k === 'rép') { if (!c.ans) fail('Pas encore de résultat précédent'); return [c.ans[0], c.ans[1]]; }
    fail('Symbole inconnu « ' + name + ' »');
  }
  /** Valeur d'un nœud, sans zéro négatif : −0 changerait le côté des coupures (ln(−1) doit valoir +iπ). */
  function ev(n, c) {
    const z = node(n, c);
    return [z[0] === 0 ? 0 : z[0], z[1] === 0 ? 0 : z[1]];
  }
  function node(n, c) {
    switch (n.o) {
      case 'num': return [n.v, 0];
      case 'var': return variable(n.v, c);
      case 'neg': { const a = ev(n.l, c); return [-a[0], -a[1]]; }
      case '+': return add(ev(n.l, c), ev(n.r, c));
      case '-': return sub(ev(n.l, c), ev(n.r, c));
      case '*': return mul(ev(n.l, c), ev(n.r, c));
      case '/': return div(ev(n.l, c), ev(n.r, c));
      case '^': return cpow(ev(n.l, c), ev(n.r, c));
      case 'pct': return div(ev(n.l, c), [100, 0]);
      case 'pol': return polar(ev(n.l, c), ev(n.r, c), c);
      case 'call': {
        const d = F[n.f];
        if (n.a.length < d.min || n.a.length > d.max) fail('« ' + n.f + ' » attend ' + (d.min === d.max ? U.plural(d.min, 'argument') : 'de ' + d.min + ' à ' + d.max + ' arguments') + (d.max > 1 ? ', séparés par un point-virgule' : ''));
        return d.f(n.a.map((a) => ev(a, c)), c);
      }
    }
    fail('Expression invalide');
  }
  /** Calcule une expression. o.angle : 'deg' | 'rad' | 'grad' ; o.ans : résultat précédent. Renvoie [réel, imaginaire] ou lève CalcError. */
  K.evaluate = function (src, o = {}) {
    const c = { angle: UNIT[o.angle] ? o.angle : 'rad', ans: o.ans || null };
    let tree;
    try {
      tree = X.parse(String(src), { decimalComma: true, calc: true, functions: F, symbols: isSymbol });
    } catch (e) {
      const m = String(e.message || 'expression illisible');
      throw new CalcError(m.charAt(0).toUpperCase() + m.slice(1));
    }
    let [a, b] = ev(tree, c);
    if (Number.isNaN(a) || Number.isNaN(b)) fail('Résultat non défini');
    if (!isFinite(a) || !isFinite(b)) fail('Résultat trop grand');
    // les résidus d'arrondi d'une partie devant l'autre sont ramenés à zéro
    const m = Math.max(Math.abs(a), Math.abs(b));
    if (Math.abs(b) < 1e-14 * m) b = 0;
    if (Math.abs(a) < 1e-14 * m) a = 0;
    return [a === 0 ? 0 : a, b === 0 ? 0 : b];
  };

  /* ---------- écriture des résultats ---------- */
  const SUPS = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = (n) => String(n).replace(/[-\d]/g, (ch) => SUPS[ch]);
  const plain = (x, digits) => String(Number(x.toPrecision(digits))).replace('.', ',');
  /** Un réel en texte. o.notation : 'auto' | 'sci' | 'eng' (ingénieur : puissances de 10 multiples de 3) ; o.digits : chiffres significatifs. */
  K.formatReal = function (x, o = {}) {
    const digits = U.clamp(Math.round(o.digits || 10), 2, 15), nota = o.notation || 'auto';
    if (x === 0) return '0';
    if (!isFinite(x)) return x > 0 ? '∞' : '-∞';
    let exp = Math.floor(Math.log10(Math.abs(x)));
    let m = Number((x / Math.pow(10, exp)).toPrecision(digits));
    if (Math.abs(m) >= 10) { m /= 10; exp++; }                    // 9,99999999999 arrondi à 10
    if (nota === 'auto' && exp >= -4 && exp < digits) return plain(x, digits);
    if (nota === 'eng') {
      let e3 = Math.floor(exp / 3) * 3;
      let m3 = Number((x / Math.pow(10, e3)).toPrecision(digits));
      if (Math.abs(m3) >= 1000) { m3 /= 1000; e3 += 3; }
      return e3 === 0 ? plain(m3, digits) : plain(m3, digits) + ' × 10' + sup(e3);
    }
    return exp === 0 ? plain(m, digits) : plain(m, digits) + ' × 10' + sup(exp);
  };
  const ANGLE_SUFFIX = { deg: '°', rad: ' rad', grad: ' gon' };
  /** Un résultat en texte. o.form : 'rect' (a + bi) | 'polar' (r ∠ θ) ; o.unit : 'i' | 'j' ; o.angle : unité de l'angle en forme polaire. */
  K.format = function (z, o = {}) {
    const a = z[0], b = z[1], u = o.unit === 'j' ? 'j' : 'i';
    if (b === 0) return K.formatReal(a, o);
    if (o.form === 'polar') {
      const mode = UNIT[o.angle] ? o.angle : 'rad';
      return K.formatReal(Math.hypot(a, b), o) + ' ∠ ' + K.formatReal(Math.atan2(b, a) / UNIT[mode], o) + ANGLE_SUFFIX[mode];
    }
    const s = K.formatReal(Math.abs(b), o);
    const imag = s === '1' ? u : s.indexOf('×') >= 0 ? s + '·' + u : s + u;
    if (a === 0) return (b < 0 ? '-' : '') + imag;
    return K.formatReal(a, o) + (b < 0 ? ' - ' : ' + ') + imag;
  };
})((globalThis.A = globalThis.A || {}));
