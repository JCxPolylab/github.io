/* Ardoise — rendu du contenu : Markdown (sous-ensemble sûr), formules LaTeX (KaTeX), images, graphiques.
   Tout le texte des modules passe par ici : rien n'est interprété comme HTML. */
(function (A) {
  'use strict';
  const U = A.util, esc = U.esc;
  const M = (A.md = {});
  const NUL = '\u0000';

  /* ---------- formules ---------- */
  const MACROS = {
    '\\Q': '\\mathbb{Q}', '\\C': '\\mathbb{C}', '\\D': '\\mathbb{D}', '\\K': '\\mathbb{K}',
    '\\vect': '\\overrightarrow{#1}', '\\abs': '\\left\\lvert #1 \\right\\rvert', '\\norm': '\\left\\lVert #1 \\right\\rVert',
    '\\dd': '\\mathrm{d}', '\\ohm': '\\Omega', '\\degre': '^{\\circ}', '\\celsius': '^{\\circ}\\mathrm{C}',
    '\\e': '\\mathrm{e}', '\\i': '\\mathrm{i}',
  };
  const mathCache = new Map();
  M.math = function (tex, display, o) {
    const comma = !o || o.decimalComma !== false;
    const key = (display ? 'D' : 'I') + (comma ? 'c' : '.') + tex;
    let out = mathCache.get(key);
    if (out !== undefined) return out;
    let src = String(tex).trim();
    if (comma) src = src.replace(/(\d),(?=\d)/g, '$1{,}');
    // version publiée : KaTeX et son extension de chimie se chargent après la page ; tant qu'ils ne sont pas tous deux là, on attend
    const K = globalThis.ardoiseMathPending ? null : globalThis.katex;
    if (K) {
      try {
        out = K.renderToString(src, { displayMode: !!display, throwOnError: false, strict: 'ignore', trust: false, errorColor: '#d23b34', macros: Object.assign({}, MACROS) });
      } catch (e) {
        out = '<code class="tex-err">' + esc(tex) + '</code>';
      }
    } else {
      // KaTeX pas (encore) chargé : formule en texte, sans mise en cache pour la redessiner dès qu'il arrive
      out = '<code class="tex"' + (comma ? '' : ' data-c="0"') + '>' + esc(tex) + '</code>';
      return display ? '<span class="math-block">' + out + '</span>' : out;
    }
    if (display) out = '<span class="math-block">' + out + '</span>';
    if (mathCache.size > 4000) mathCache.clear();
    mathCache.set(key, out);
    return out;
  };

  /** KaTeX vient d'arriver : met en forme, sur place, les formules déjà affichées en texte (rien d'autre n'est redessiné). */
  M.upgrade = function (root) {
    if (typeof document === 'undefined' || globalThis.ardoiseMathPending || !globalThis.katex) return 0;
    const list = (root || document).querySelectorAll('code.tex');
    list.forEach((el) => {
      const p = el.parentElement;
      const block = p && p.classList.contains('math-block') && p.childNodes.length === 1 ? p : null;
      const tpl = document.createElement('template');
      tpl.innerHTML = M.math(el.textContent, !!block, { decimalComma: el.dataset.c !== '0' });
      (block || el).replaceWith(tpl.content);
    });
    return list.length;
  };

  /* ---------- images ---------- */
  M.svgUri = function (svg) {
    let s = String(svg).trim().replace(/^<\?xml[^>]*>\s*/i, '').replace(/^<!DOCTYPE[^>]*>\s*/i, '');
    if (!/^<svg[^>]*\sxmlns\s*=/i.test(s)) s = s.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s).replace(/\(/g, '%28').replace(/\)/g, '%29');
  };
  /** Résout une source d'image de module : « asset:nom », data:image, http(s), ou code SVG. Renvoie null si refusée. */
  M.imgSrc = function (src, assets, depth = 0) {
    src = String(src == null ? '' : src).trim();
    if (!src) return null;
    if (/^asset:/i.test(src)) {
      if (depth > 2 || !assets) return null;
      const a = assets[src.slice(6).trim()];
      if (a == null) return null;
      return M.imgSrc(typeof a === 'string' ? a : a.src || a.svg || a.data || '', assets, depth + 1);
    }
    if (/^(<\?xml|<svg[\s>])/i.test(src)) return M.svgUri(src);
    if (/^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i.test(src)) return src;
    if (/^https?:\/\//i.test(src)) return src;
    return null;
  };
  /** HTML d'une figure à partir d'une image normalisée {src, alt, caption, width}. */
  M.figure = function (img, assets, cls) {
    if (!img) return '';
    if (typeof img === 'string') img = { src: img };
    const src = M.imgSrc(img.src, assets);
    if (!src) return '<span class="img-missing">Image introuvable' + (img.alt ? ' : ' + esc(img.alt) : '') + '</span>';
    const w = img.width ? ' style="max-width:' + (typeof img.width === 'number' ? img.width + 'px' : esc(String(img.width))) + '"' : '';
    return '<figure class="fig' + (cls ? ' ' + cls : '') + '"><img src="' + esc(src) + '" alt="' + esc(img.alt || '') + '" loading="lazy"' + w + '>' +
      (img.caption ? '<figcaption>' + M.inline(img.caption) + '</figcaption>' : '') + '</figure>';
  };
  function safeUrl(u) {
    u = String(u || '').trim().replace(/^<|>$/g, '');
    return /^(https?:\/\/|mailto:)/i.test(u) ? u : null;
  }

  /* ---------- contexte de rendu : jetons protégés ---------- */
  function Ctx(o) {
    this.tokens = [];
    this.block = {};
    this.assets = (o && o.assets) || null;
    this.decimalComma = !o || o.decimalComma !== false;
  }
  Ctx.prototype.put = function (html, isBlock) {
    const i = this.tokens.length;
    this.tokens.push(html);
    if (isBlock) this.block[i] = true;
    return NUL + i + NUL;
  };
  Ctx.prototype.restore = function (s) {
    for (let guard = 0; guard < 8 && s.indexOf(NUL) >= 0; guard++) {
      s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => this.tokens[+i]);
    }
    return s;
  };

  function fence(lang, body, ctx) {
    if (lang === 'svg') {
      const src = M.imgSrc(body.trim());
      return src ? '<figure class="fig"><img src="' + esc(src) + '" alt="" loading="lazy"></figure>' : '<pre><code>' + esc(body) + '</code></pre>';
    }
    if (lang === 'graph' || lang === 'graphe' || lang === 'graphique' || lang === 'plot' || lang === 'courbe') return M.graph(body);
    if (lang === 'math' || lang === 'latex' || lang === 'tex') return '<p>' + M.math(body, true, ctx) + '</p>';
    return '<pre><code>' + esc(body) + '</code></pre>';
  }
  const unquote = (tex) => tex.replace(/^[ \t]*(?:>[ \t]?)+/gm, '');

  function protect(s, ctx, inlineOnly) {
    if (!inlineOnly) {
      s = s.replace(/^[ \t]*(```+|~~~+)[ \t]*([\w+-]*)[^\n]*\n([\s\S]*?)(?:\n[ \t]*\1[ \t]*(?=\n|(?![\s\S]))|(?![\s\S]))/gm,
        (_, f, lang, body) => '\n' + ctx.put(fence(lang.toLowerCase(), body, ctx), true) + '\n');
    }
    s = s.replace(/\\\$/g, () => ctx.put('$'));
    s = s.replace(/(`{1,2})(?!`)([^\n]*?[^`\n])\1(?!`)/g, (_, t, body) => ctx.put('<code>' + esc(body.trim()) + '</code>'));
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => ctx.put(M.math(unquote(tex), true, ctx)));
    s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => ctx.put(M.math(unquote(tex), true, ctx)));
    s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => ctx.put(M.math(tex, false, ctx)));
    s = s.replace(/\$(?!\s)((?:\\.|[^$\\\n])*?(?:\\.|[^$\\\n\s]))\$(?!\d)/g, (_, tex) => ctx.put(M.math(tex, false, ctx)));
    return s;
  }

  /* ---------- en ligne ---------- */
  function inline(s, ctx) {
    if (!s) return '';
    s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|>~=])/g, (_, c) => ctx.put(esc(c)));
    s = s.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)(?:\{\s*(?:width\s*=\s*)?(\d+)(%|px)?\s*\})?/g, (_, alt, src, title, w, unit) => {
      const u = M.imgSrc(src, ctx.assets);
      if (!u) return ctx.put('<span class="img-missing">Image introuvable' + (alt ? ' : ' + esc(alt) : '') + '</span>');
      const style = w ? ' style="max-width:' + w + (unit === '%' ? '%' : 'px') + '"' : '';
      return ctx.put('<img class="md-img" src="' + esc(u) + '" alt="' + esc(alt) + '"' + (title ? ' title="' + esc(title) + '"' : '') + style + ' loading="lazy">');
    });
    s = s.replace(/\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (_, text, href) => {
      const u = safeUrl(href), inner = inline(text, ctx);
      return ctx.put(u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>' : inner);
    });
    s = esc(s);
    return s
      .replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^\w_])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<strong>$2</strong>')
      .replace(/\*(?=[^\s*])([^*\n]*?[^\s*])\*/g, '<em>$1</em>')
      .replace(/(^|[^\w_])_(?=[^\s_])([^_\n]*?[^\s_])_(?!\w)/g, '$1<em>$2</em>')
      .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>')
      .replace(/==(?=\S)([\s\S]*?\S)==/g, '<mark>$1</mark>')
      .replace(/ {2,}\n|\\\n|\n/g, '<br>');
  }

  /* ---------- blocs ---------- */
  const LIST_RE = /^( {0,12})([-*+•]|\d{1,3}[.)])[ \t]+(.*)$/;
  const HR_RE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
  const H_RE = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/;
  const TABLE_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$|^\s*\|\s*:?-+:?\s*\|\s*$/;
  const BLOCK_TOKEN = /^\s*\u0000(\d+)\u0000\s*$/;

  const CALLOUTS = {
    definition: ['def', 'Définition'], def: ['def', 'Définition'], vocabulaire: ['def', 'Vocabulaire'],
    theoreme: ['thm', 'Théorème'], theorem: ['thm', 'Théorème'], propriete: ['thm', 'Propriété'], property: ['thm', 'Propriété'],
    proposition: ['thm', 'Proposition'], loi: ['thm', 'Loi'], regle: ['thm', 'Règle'], rule: ['thm', 'Règle'],
    formule: ['key', 'Formule'], formula: ['key', 'Formule'], 'a-retenir': ['key', 'À retenir'], retenir: ['key', 'À retenir'],
    important: ['key', 'À retenir'], essentiel: ['key', "L'essentiel"], resume: ['key', 'Résumé'], summary: ['key', 'Résumé'], bilan: ['key', 'Bilan'],
    exemple: ['ex', 'Exemple'], example: ['ex', 'Exemple'], application: ['ex', 'Application'], exercice: ['ex', 'Exercice'],
    methode: ['meth', 'Méthode'], method: ['meth', 'Méthode'], 'savoir-faire': ['meth', 'Savoir-faire'],
    remarque: ['note', 'Remarque'], note: ['note', 'Remarque'], info: ['note', 'Info'], rappel: ['note', 'Rappel'],
    demonstration: ['note', 'Démonstration'], preuve: ['note', 'Démonstration'], proof: ['note', 'Démonstration'], histoire: ['note', 'Histoire'],
    attention: ['warn', 'Attention'], warning: ['warn', 'Attention'], caution: ['warn', 'Attention'], piege: ['warn', 'Piège'], erreur: ['warn', 'Erreur fréquente'],
    astuce: ['tip', 'Astuce'], tip: ['tip', 'Astuce'], conseil: ['tip', 'Conseil'], mnemo: ['tip', 'Moyen mnémotechnique'],
  };
  M.calloutTypes = ['definition', 'theoreme', 'propriete', 'formule', 'a-retenir', 'exemple', 'methode', 'remarque', 'attention', 'astuce'];

  function startsBlock(lines, i, ctx) {
    const l = lines[i];
    const t = BLOCK_TOKEN.exec(l);
    if (t && ctx.block[t[1]]) return true;
    return H_RE.test(l) || HR_RE.test(l) || /^ {0,3}>/.test(l) || LIST_RE.test(l) || (l.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]));
  }

  function quote(buf, ctx) {
    const m = /^\s*\[!([^\]]+)\][ \t]*(.*)$/.exec(buf[0] || '');
    if (!m) return '<blockquote>' + blocks(buf, ctx) + '</blockquote>';
    const raw = m[1].trim();
    const c = CALLOUTS[U.slug(raw)] || ['note', raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()];
    const title = m[2].trim();
    return '<div class="callout callout-' + c[0] + '"><div class="callout-h"><span class="callout-k">' + esc(c[1]) + '</span>' +
      (title ? '<span class="callout-t">' + inline(title, ctx) + '</span>' : '') + '</div><div class="callout-b">' + blocks(buf.slice(1), ctx) + '</div></div>';
  }

  function list(lines, start, ctx) {
    const m0 = LIST_RE.exec(lines[start]);
    const base = m0[1].length, ordered = /\d/.test(m0[2]);
    const items = [];
    let cur = null, i = start;
    while (i < lines.length) {
      const line = lines[i];
      const m = LIST_RE.exec(line);
      if (m && m[1].length <= base + 1) {
        if (m[1].length < base || /\d/.test(m[2]) !== ordered) break;
        cur = [m[3]];
        items.push(cur);
        i++;
        continue;
      }
      if (!line.trim()) {
        const nx = lines[i + 1];
        const mn = nx != null && LIST_RE.exec(nx);
        if (nx != null && nx.trim() && ((mn && mn[1].length >= base && (mn[1].length > base + 1 || /\d/.test(mn[2]) === ordered)) || /^\s{2,}\S/.test(nx))) {
          cur.push('');
          i++;
          continue;
        }
        break;
      }
      const indent = /^\s*/.exec(line)[0].length;
      if (indent <= base && startsBlock(lines, i, ctx)) break;
      cur.push(line.slice(Math.min(indent, base + 2)));
      i++;
    }
    const html = items.map((it) => {
      while (it.length && !it[it.length - 1].trim()) it.pop();
      return '<li>' + inline(it[0] || '', ctx) + (it.length > 1 ? blocks(it.slice(1), ctx) : '') + '</li>';
    }).join('');
    const startNum = ordered ? parseInt(m0[2], 10) : 1;
    return [ordered ? '<ol' + (startNum !== 1 ? ' start="' + startNum + '"' : '') + '>' + html + '</ol>' : '<ul>' + html + '</ul>', i];
  }

  const splitRow = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  function table(lines, start, ctx) {
    const head = splitRow(lines[start]);
    const align = splitRow(lines[start + 1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : /^:-+/.test(c) ? 'left' : ''));
    let i = start + 2;
    const rows = [];
    while (i < lines.length && lines[i].trim() && lines[i].includes('|')) { rows.push(splitRow(lines[i])); i++; }
    const cell = (tag, c, k) => '<' + tag + (align[k] ? ' style="text-align:' + align[k] + '"' : '') + '>' + inline(c || '', ctx) + '</' + tag + '>';
    return ['<div class="md-table"><table><thead><tr>' + head.map((c, k) => cell('th', c, k)).join('') + '</tr></thead><tbody>' +
      rows.map((r) => '<tr>' + head.map((_, k) => cell('td', r[k], k)).join('') + '</tr>').join('') + '</tbody></table></div>', i];
  }

  function blocks(lines, ctx) {
    const out = [];
    let i = 0;
    const n = lines.length;
    while (i < n) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      let m = BLOCK_TOKEN.exec(line);
      if (m && ctx.block[m[1]]) { out.push(line.trim()); i++; continue; }
      m = H_RE.exec(line);
      if (m) { const lv = Math.min(6, m[1].length + 1); out.push('<h' + lv + '>' + inline(m[2], ctx) + '</h' + lv + '>'); i++; continue; }
      if (HR_RE.test(line)) { out.push('<hr>'); i++; continue; }
      if (/^ {0,3}>/.test(line)) {
        const buf = [];
        while (i < n && /^ {0,3}>/.test(lines[i])) { buf.push(lines[i].replace(/^ {0,3}>[ \t]?/, '')); i++; }
        out.push(quote(buf, ctx));
        continue;
      }
      if (LIST_RE.test(line)) { const r = list(lines, i, ctx); out.push(r[0]); i = r[1]; continue; }
      if (line.includes('|') && i + 1 < n && TABLE_SEP.test(lines[i + 1])) { const r = table(lines, i, ctx); out.push(r[0]); i = r[1]; continue; }
      const buf = [line.trim()];
      i++;
      while (i < n && lines[i].trim() && !startsBlock(lines, i, ctx)) { buf.push(lines[i].trim()); i++; }
      out.push('<p>' + inline(buf.join('\n'), ctx) + '</p>');
    }
    return out.join('\n');
  }

  const prep = (src) => String(src).replace(/\u0000/g, '').replace(/\r\n?/g, '\n');

  /** Rendu complet (blocs). opts : { assets, decimalComma } */
  M.render = function (src, opts) {
    if (src == null || src === '') return '';
    const ctx = new Ctx(opts);
    return ctx.restore(blocks(protect(prep(src), ctx).split('\n'), ctx));
  };
  /** Rendu en ligne (sans paragraphes) : choix de QCM, étiquettes… */
  M.inline = function (src, opts) {
    if (src == null || src === '') return '';
    const ctx = new Ctx(opts);
    return ctx.restore(inline(protect(prep(src), ctx, true).trim(), ctx));
  };
  /** Rendu adapté : en ligne si le texte tient sur une ligne simple, sinon en blocs. */
  M.auto = function (src, opts) {
    const s = String(src == null ? '' : src);
    return /\n|^\s*(```|#{1,6}\s|>|[-*+]\s|\d+[.)]\s)|\$\$|\|/.test(s) ? M.render(s, opts) : M.inline(s, opts);
  };
  /** Texte brut approximatif (extraits, comparaison). */
  M.plain = function (src) {
    return String(src == null ? '' : src)
      .replace(/^[ \t]*(```+|~~~+)[\s\S]*?(?:\n[ \t]*\1[ \t]*(?=\n|(?![\s\S]))|(?![\s\S]))/gm, ' ')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\$\$([\s\S]+?)\$\$/g, '$1')
      .replace(/\$([^$\n]+)\$/g, '$1')
      .replace(/^\s*>\s*\[![^\]]+\]\s*/gm, '')
      .replace(/^\s*(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
      .replace(/\*\*|__|~~|==|`|\*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };
  M.hasMath = (s) => /\$|\\\(|\\\[/.test(String(s == null ? '' : s));

  /* ---------- graphiques de fonctions (bloc ```graph) ---------- */
  let graphId = 0;
  function niceStep(span, target) {
    const raw = span / target, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  const num = (s) => parseFloat(String(s).replace(',', '.').replace('−', '-'));
  const NUM = '(-?\\s*[\\d.,]+(?:e-?\\d+)?)';

  M.parseGraph = function (body) {
    const g = { fns: [], points: [], x: null, y: null, title: '', xlabel: '', ylabel: '', errors: [] };
    for (const raw of String(body).split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('//') || line.startsWith('#')) continue;
      let m;
      if ((m = new RegExp('^(x|y)\\s*[:=∈]\\s*\\[?\\s*' + NUM + '\\s*(?:\\.\\.+|à|;|,|to)\\s*' + NUM + '\\s*\\]?$', 'i').exec(line))) {
        const a = num(m[2].replace(/\s/g, '')), b = num(m[3].replace(/\s/g, ''));
        if (isFinite(a) && isFinite(b) && b > a) g[m[1].toLowerCase()] = [a, b];
        continue;
      }
      if ((m = /^(titre|title)\s*[:=]\s*(.+)$/i.exec(line))) { g.title = m[2]; continue; }
      if ((m = /^(xlabel|axe\s*x|abscisses?)\s*[:=]\s*(.+)$/i.exec(line))) { g.xlabel = m[2]; continue; }
      if ((m = /^(ylabel|axe\s*y|ordonnées?|ordonnees?)\s*[:=]\s*(.+)$/i.exec(line))) { g.ylabel = m[2]; continue; }
      if ((m = new RegExp('^(?:point\\s*[:=]?\\s*)?([A-Za-z]\\w{0,3})?\\s*=?\\s*\\(\\s*' + NUM + '\\s*[;,]\\s*' + NUM + '\\s*\\)\\s*(.*)$', 'i').exec(line)) && (/^point/i.test(line) || m[1])) {
        const px = num(m[2].replace(/\s/g, '')), py = num(m[3].replace(/\s/g, ''));
        if (isFinite(px) && isFinite(py)) g.points.push({ x: px, y: py, label: (m[4] || m[1] || '').trim() });
        continue;
      }
      if ((m = /^(?:([A-Za-z]\w*)\s*\(\s*x\s*\)|y)\s*=\s*(.+)$/.exec(line))) {
        try {
          g.fns.push({ name: m[1] || 'y', src: m[2].trim(), f: A.expr.compile(m[2], { decimalComma: false }) });
        } catch (e) {
          g.errors.push(line + ' (' + e.message + ')');
        }
        continue;
      }
      g.errors.push(line);
    }
    g.fns = g.fns.slice(0, 4);
    return g;
  };

  M.graph = function (body) {
    const g = M.parseGraph(body);
    if (!g.fns.length && !g.points.length) return '<pre><code>' + esc(body) + '</code></pre>';
    const W = 560, H = 340, L = 46, R = 14, T = 14, B = g.xlabel ? 44 : 30;
    const pw = W - L - R, ph = H - T - B;
    let [x0, x1] = g.x || [-5, 5];
    if (!g.x && g.points.length && !g.fns.length) {
      const xs = g.points.map((p) => p.x);
      x0 = Math.min(0, ...xs) - 1; x1 = Math.max(0, ...xs) + 1;
    }
    const N = 280, series = [];
    let lo = Infinity, hi = -Infinity;
    for (const fn of g.fns) {
      const pts = [];
      for (let k = 0; k <= N; k++) {
        const x = x0 + ((x1 - x0) * k) / N;
        let y = NaN;
        try { y = fn.f({ x }); } catch (e) { y = NaN; }
        pts.push([x, typeof y === 'number' && isFinite(y) ? y : NaN]);
      }
      series.push(pts);
    }
    let y0, y1;
    if (g.y) [y0, y1] = g.y;
    else {
      const ys = [];
      series.forEach((s) => s.forEach((p) => { if (!isNaN(p[1])) ys.push(p[1]); }));
      g.points.forEach((p) => ys.push(p.y));
      ys.sort((a, b) => a - b);
      if (ys.length) {
        // on écarte les valeurs extrêmes (asymptotes) pour garder une fenêtre lisible
        lo = ys[Math.floor(ys.length * 0.02)]; hi = ys[Math.ceil(ys.length * 0.98) - 1];
        const med = ys[Math.floor(ys.length / 2)], spread = Math.max(1e-9, ys[Math.floor(ys.length * 0.9)] - ys[Math.floor(ys.length * 0.1)]);
        lo = Math.max(lo, med - 6 * spread); hi = Math.min(hi, med + 6 * spread);
      } else { lo = -1; hi = 1; }
      if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
      const pad = (hi - lo) * 0.08;
      y0 = lo - pad; y1 = hi + pad;
      if (y0 > 0 && y0 < (y1 - y0) * 0.35) y0 = 0;
      if (y1 < 0 && -y1 < (y1 - y0) * 0.35) y1 = 0;
    }
    const sx = (x) => L + ((x - x0) / (x1 - x0)) * pw, sy = (y) => T + ph - ((y - y0) / (y1 - y0)) * ph;
    const f1 = (v) => (Math.round(v * 10) / 10).toString();
    const lab = (v, step) => { const d = Math.max(0, Math.min(6, -Math.floor(Math.log10(step) + 1e-9))); return U.fmtNum(v, d); };
    const id = 'gclip' + ++graphId;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(g.title || 'Graphique') + '" class="graph-svg"><defs><clipPath id="' + id + '"><rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '"/></clipPath></defs>';
    const stx = niceStep(x1 - x0, 9), sty = niceStep(y1 - y0, 6);
    let grid = '', labels = '';
    for (let v = Math.ceil(x0 / stx - 1e-9) * stx; v <= x1 + 1e-9; v += stx) {
      const X = f1(sx(v));
      grid += '<line x1="' + X + '" y1="' + T + '" x2="' + X + '" y2="' + (T + ph) + '"/>';
      labels += '<text x="' + X + '" y="' + (T + ph + 16) + '" text-anchor="middle">' + lab(Math.abs(v) < stx / 1e6 ? 0 : v, stx) + '</text>';
    }
    for (let v = Math.ceil(y0 / sty - 1e-9) * sty; v <= y1 + 1e-9; v += sty) {
      const Y = f1(sy(v));
      grid += '<line x1="' + L + '" y1="' + Y + '" x2="' + (L + pw) + '" y2="' + Y + '"/>';
      labels += '<text x="' + (L - 7) + '" y="' + (parseFloat(Y) + 4) + '" text-anchor="end">' + lab(Math.abs(v) < sty / 1e6 ? 0 : v, sty) + '</text>';
    }
    s += '<g class="g-grid">' + grid + '</g>';
    let axes = '';
    if (y0 <= 0 && y1 >= 0) axes += '<line x1="' + L + '" y1="' + f1(sy(0)) + '" x2="' + (L + pw) + '" y2="' + f1(sy(0)) + '"/>';
    if (x0 <= 0 && x1 >= 0) axes += '<line x1="' + f1(sx(0)) + '" y1="' + T + '" x2="' + f1(sx(0)) + '" y2="' + (T + ph) + '"/>';
    s += '<g class="g-axes">' + axes + '</g><g class="g-labels">' + labels;
    if (g.xlabel) s += '<text x="' + (L + pw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(g.xlabel) + '</text>';
    if (g.ylabel) s += '<text x="' + (L + 6) + '" y="' + (T + 12) + '" text-anchor="start">' + esc(g.ylabel) + '</text>';
    s += '</g><g clip-path="url(#' + id + ')">';
    const jump = (y1 - y0) * 3;
    series.forEach((pts, k) => {
      let d = '', pen = false, prev = NaN;
      for (const [x, y] of pts) {
        if (isNaN(y) || (pen && Math.abs(y - prev) > jump)) { pen = false; prev = y; if (isNaN(y)) continue; }
        const yy = Math.max(y0 - (y1 - y0), Math.min(y1 + (y1 - y0), y));
        d += (pen ? 'L' : 'M') + f1(sx(x)) + ' ' + f1(sy(yy));
        pen = true; prev = y;
      }
      s += '<path class="g-line g-s' + (k + 1) + '" d="' + d + '"/>';
    });
    g.points.forEach((p) => {
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) return;
      const X = sx(p.x), Y = sy(p.y);
      s += '<circle class="g-pt" cx="' + f1(X) + '" cy="' + f1(Y) + '" r="4.5"/>';
      if (p.label) s += '<text class="g-ptl" x="' + f1(X + 8) + '" y="' + f1(Y - 8) + '">' + esc(p.label) + '</text>';
    });
    s += '</g></svg>';
    let legend = '';
    if (g.fns.length) {
      legend = '<div class="graph-legend">' + g.fns.map((fn, k) => '<span><i class="g-key g-s' + (k + 1) + '"></i>' + M.math((fn.name === 'y' ? 'y' : fn.name + '(x)') + ' = ' + texOf(fn.src), false) + '</span>').join('') + '</div>';
    }
    return '<figure class="graph">' + (g.title ? '<figcaption class="graph-title">' + esc(g.title) + '</figcaption>' : '') + s + legend + '</figure>';
  };
  /** Conversion sommaire d'une expression en LaTeX pour la légende. */
  function texOf(src) {
    return String(src)
      .replace(/\*\*/g, '^')
      .replace(/\b(sqrt|racine)\(([^()]*)\)/g, '\\sqrt{$2}')
      .replace(/\bexp\(([^()]*)\)/g, 'e^{$1}')
      .replace(/\b(sin|cos|tan|ln|log)\b/g, '\\$1')
      .replace(/\bpi\b|π/g, '\\pi ')
      .replace(/\^\(([^()]*)\)/g, '^{$1}')
      .replace(/\^(-?\d+(?:\.\d+)?)/g, '^{$1}')
      .replace(/(\d)\.(\d)/g, '$1{,}$2')
      .replace(/(\d)\s*\*\s*(?=[a-zA-Z\\(])/g, '$1')
      .replace(/\s*\*\s*/g, ' \\times ');
  }
})((globalThis.A = globalThis.A || {}));
