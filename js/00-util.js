/* Ardoise — utilitaires généraux (sans dépendance, utilisables hors navigateur) */
(function (A) {
  'use strict';
  const U = (A.util = {});

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);

  /* ---------- DOM ---------- */
  const PROPS = { value: 1, checked: 1, disabled: 1, selected: 1, indeterminate: 1, readOnly: 1, hidden: 1, open: 1 };

  function append(el, kids) {
    for (const k of kids) {
      if (k == null || k === false || k === true) continue;
      if (Array.isArray(k)) append(el, k);
      else if (typeof k === 'object' && k.nodeType) el.appendChild(k);
      else el.appendChild(document.createTextNode(String(k)));
    }
    return el;
  }

  /** h('div.card#x', {onclick, class, style, html, text, …}, ...enfants) */
  U.h = function (tag, attrs, ...kids) {
    const parts = tag.split(/(?=[.#])/);
    const el = document.createElement(parts[0] && !/^[.#]/.test(parts[0]) ? parts[0] : 'div');
    for (const p of parts) {
      if (p[0] === '#') el.id = p.slice(1);
      else if (p[0] === '.') el.classList.add(p.slice(1));
    }
    if (attrs != null && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) {
      kids.unshift(attrs);
      attrs = null;
    }
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') { if (v) el.className += (el.className ? ' ' : '') + v; }
        else if (k === 'style' && typeof v === 'object') {
          for (const s in v) { if (v[s] != null) s.startsWith('--') ? el.style.setProperty(s, v[s]) : (el.style[s] = v[s]); }
        }
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (PROPS[k]) el[k] = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    return append(el, kids);
  };
  U.append = (el, ...kids) => append(el, kids);
  U.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  U.frag = (...kids) => append(document.createDocumentFragment(), kids);

  /* ---------- données ---------- */
  U.clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
  U.isObj = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  U.arr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  U.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  U.sum = (a, f) => a.reduce((s, x, i) => s + (f ? f(x, i) : x), 0);
  U.uid = (p = '') => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  U.byteLen = (s) => {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).length;
    return unescape(encodeURIComponent(s)).length;
  };

  /** Générateur pseudo-aléatoire reproductible (tests). */
  U.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.shuffle = function (arr, rnd = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  /** Mélange en garantissant, si possible, un ordre différent de l'original. */
  U.shuffleDiff = function (arr, rnd = Math.random) {
    if (arr.length < 2) return arr.slice();
    for (let t = 0; t < 8; t++) {
      const s = U.shuffle(arr, rnd);
      if (s.some((x, i) => x !== arr[i])) return s;
    }
    return arr.slice(1).concat(arr[0]);
  };
  U.pick = (arr, n, rnd = Math.random) => U.shuffle(arr, rnd).slice(0, n);

  U.debounce = function (fn, ms) {
    let t;
    const d = function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
    d.cancel = () => clearTimeout(t);
    return d;
  };

  /* ---------- texte ---------- */
  U.stripAccents = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/æ/g, 'ae').replace(/Æ/g, 'AE');

  U.slug = function (s, max = 48) {
    const t = U.stripAccents(String(s == null ? '' : s)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return t.slice(0, max).replace(/-+$/, '');
  };
  /** Identifiant d'élément sûr (clé d'objet, segment de chemin). */
  U.safeId = (s) => String(s == null ? '' : s).trim().replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

  /** Normalise une réponse saisie pour la comparer : casse, accents, espaces, ponctuation de bord. */
  U.norm = function (s, o = {}) {
    let t = String(s == null ? '' : s).normalize('NFKC')
      .replace(/[‘’ʼ`´]/g, "'").replace(/[“”«»]/g, '"')
      .replace(/[‐-―−]/g, '-').replace(/[\s\u00A0\u202F\u2009]+/g, ' ').trim();
    if (!o.caseSensitive) t = t.toLowerCase();
    if (!o.accentSensitive) t = U.stripAccents(t);
    t = t.replace(/^[\s"'.,;:!?]+|[\s"'.,;:!?]+$/g, '');
    return t;
  };

  /** Distance d'édition (une inversion de deux lettres voisines compte pour 1), bornée : renvoie max+1 au-delà. */
  U.lev = function (a, b, max = 3) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        if (v < best) best = v;
      }
      if (best > max) return max + 1;
      prev2 = prev;
      prev = cur;
    }
    return prev[b.length];
  };

  U.plural = (n, one, many) => n + '\u00A0' + (Math.abs(n) > 1 ? many || one + 's' : one);
  U.cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

  /* ---------- nombres (notation française) ---------- */
  U.fmtNum = function (x, d = 2) {
    if (typeof x !== 'number' || !isFinite(x)) return '–';
    const p = Math.pow(10, d);
    const r = Math.round(x * p) / p;
    return String(Object.is(r, -0) ? 0 : r).replace('.', ',');
  };
  U.sig = (x, n = 4) => (x === 0 || !isFinite(x) ? x : Number(x.toPrecision(n)));
  U.pct = (x) => Math.round(x * 100) + '\u00A0%';

  /* ---------- dates et durées ---------- */
  const DAY = 86400000;
  U.DAY = DAY;
  U.HOUR = 3600000;
  U.dayKey = function (ts = Date.now()) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  U.dayStart = (ts = Date.now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
  U.addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); };
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const MONTHS_S = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  U.DAYS_MIN = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  U.fmtDate = function (ts, o = {}) {
    const d = new Date(ts);
    const m = (o.short ? MONTHS_S : MONTHS)[d.getMonth()];
    const day = d.getDate() === 1 ? '1er' : d.getDate();
    let s = day + ' ' + m;
    if (o.year || d.getFullYear() !== new Date().getFullYear()) s += ' ' + d.getFullYear();
    if (o.weekday) s = DAYS[d.getDay()] + ' ' + s;
    if (o.time) s += ' à ' + d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0');
    return s;
  };
  U.fmtDur = function (sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec < 60) return sec + ' s';
    const m = Math.floor(sec / 60);
    if (m < 60) { const s = sec % 60; return m + ' min' + (m < 10 && s ? ' ' + String(s).padStart(2, '0') + ' s' : ''); }
    const hh = Math.floor(m / 60);
    return hh + ' h ' + String(m % 60).padStart(2, '0');
  };
  U.clock = function (sec) {
    sec = Math.max(0, Math.ceil(sec));
    const hh = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (hh ? hh + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  };
  /** « dans 4 h », « demain », « dans 3 j » */
  U.fmtIn = function (ms) {
    if (ms <= 0) return 'maintenant';
    const min = ms / 60000;
    if (min < 60) return 'dans ' + Math.max(1, Math.round(min)) + ' min';
    const hrs = min / 60;
    if (hrs < 20) return 'dans ' + Math.round(hrs) + ' h';
    const days = hrs / 24;
    if (days < 1.5) return 'demain';
    if (days < 14) return 'dans ' + Math.round(days) + ' j';
    if (days < 60) return 'dans ' + Math.round(days / 7) + ' sem.';
    return 'dans ' + Math.round(days / 30) + ' mois';
  };
  U.fmtAgo = function (ts, now = Date.now()) {
    const ms = now - ts;
    if (ms < 60000) return "à l'instant";
    const min = ms / 60000;
    if (min < 60) return 'il y a ' + Math.round(min) + ' min';
    const d0 = U.dayStart(now), d1 = U.dayStart(ts);
    const days = Math.round((d0 - d1) / DAY);
    if (days === 0) return 'il y a ' + Math.round(min / 60) + ' h';
    if (days === 1) return 'hier';
    if (days < 30) return 'il y a ' + days + ' j';
    return 'le ' + U.fmtDate(ts, { short: true });
  };

  /* ---------- petit bus d'événements ---------- */
  const listeners = {};
  A.on = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); return () => A.off(ev, fn); };
  A.off = (ev, fn) => { const l = listeners[ev]; if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } };
  A.emit = (ev, data) => { for (const fn of (listeners[ev] || []).slice()) { try { fn(data); } catch (e) { console.error(e); } } };
})((globalThis.A = globalThis.A || {}));
