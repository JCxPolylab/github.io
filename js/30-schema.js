/* Ardoise — format des modules : lecture tolérante, normalisation, validation.
   C'est le contrat « générique » de l'appli : tout module (écrit à la main, par l'éditeur ou par une IA)
   passe par normalizeModule() avant d'être utilisé. */
(function (A) {
  'use strict';
  const U = A.util;
  const S = (A.schema = {});
  S.FORMAT = 'ardoise-module';
  S.VERSION = 1;

  /* ---------- types de questions ---------- */
  A.QT = {
    mcq: { label: 'QCM', long: 'Question à choix multiples (une ou plusieurs bonnes réponses, images possibles)' },
    true_false: { label: 'Vrai / Faux', long: 'Affirmation à juger' },
    numeric: { label: 'Calcul', long: 'Réponse numérique, avec tolérance, unité et valeurs variables' },
    text: { label: 'Réponse courte', long: 'Un mot ou une expression à saisir' },
    multi: { label: 'Réponses multiples', long: 'Plusieurs valeurs à saisir pour un même énoncé, corrigées une à une' },
    cloze: { label: 'Texte à trous', long: 'Texte à compléter, au clavier ou avec une banque de mots' },
    order: { label: 'Remise en ordre', long: 'Étapes ou éléments à classer' },
    match: { label: 'Association', long: 'Paires à relier' },
    open: { label: 'Question ouverte', long: 'Réponse rédigée, corrigée avec un modèle et des critères' },
  };
  A.QT_ORDER = ['mcq', 'true_false', 'numeric', 'text', 'multi', 'cloze', 'order', 'match', 'open'];

  const TYPE_ALIASES = {
    mcq: ['mcq', 'qcm', 'qcu', 'choice', 'choix', 'multiplechoice', 'singlechoice', 'qcmimage', 'choixmultiple', 'choixunique', 'multiple', 'single'],
    true_false: ['truefalse', 'vraifaux', 'vf', 'tf', 'boolean', 'bool', 'vraioufaux', 'trueorfalse'],
    numeric: ['numeric', 'numerique', 'number', 'nombre', 'calcul', 'calculation', 'num', 'numerical'],
    text: ['text', 'texte', 'short', 'shortanswer', 'reponsecourte', 'input', 'saisie', 'mot', 'word'],
    multi: ['multi', 'multipart', 'multiparts', 'parts', 'parties', 'champs', 'fields', 'multireponse', 'multireponses', 'reponsesmultiples', 'plusieursreponses', 'plusieursvaleurs', 'multivaleurs', 'multinumeric', 'multinumerique', 'valeurs'],
    cloze: ['cloze', 'trous', 'texteatrous', 'fill', 'fillin', 'fillblank', 'fillintheblank', 'fillintheblanks', 'gaps', 'lacunaire', 'blanks'],
    order: ['order', 'ordre', 'ordering', 'sort', 'sequence', 'classement', 'remiseenordre', 'ordonner'],
    match: ['match', 'matching', 'association', 'associer', 'pairs', 'paires', 'relier', 'appariement'],
    open: ['open', 'ouverte', 'questionouverte', 'libre', 'essay', 'redaction', 'free', 'openended', 'redige'],
  };
  const TYPE_MAP = {};
  for (const t in TYPE_ALIASES) for (const a of TYPE_ALIASES[t]) TYPE_MAP[a] = t;

  /* ---------- couleurs de module ---------- */
  A.HUES = ['bleu', 'orange', 'turquoise', 'jaune', 'rose', 'vert', 'violet', 'rouge'];
  const HUE_ALIASES = {
    bleu: ['blue', 'bleu', 'azur'], orange: ['orange'], turquoise: ['turquoise', 'teal', 'aqua', 'cyan', 'sarcelle'],
    jaune: ['jaune', 'yellow', 'ambre', 'amber', 'or', 'gold'], rose: ['rose', 'pink', 'magenta', 'fuchsia'],
    vert: ['vert', 'green', 'emeraude'], violet: ['violet', 'purple', 'mauve', 'indigo'], rouge: ['rouge', 'red', 'cramoisi'],
  };
  const HUE_ANGLE = { rouge: 0, orange: 25, jaune: 45, vert: 125, turquoise: 168, bleu: 212, violet: 255, rose: 335 };
  function hueOf(v, seed) {
    const s = U.stripAccents(String(v == null ? '' : v)).toLowerCase().trim();
    for (const h in HUE_ALIASES) if (HUE_ALIASES[h].includes(s)) return h;
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
    if (m) {
      let x = m[1];
      if (x.length === 3) x = x.replace(/./g, '$&$&');
      const r = parseInt(x.slice(0, 2), 16) / 255, g = parseInt(x.slice(2, 4), 16) / 255, b = parseInt(x.slice(4, 6), 16) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      if (d > 0.08) {
        let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
        hh = (hh * 60 + 360) % 360;
        let best = 'bleu', bd = 999;
        for (const k in HUE_ANGLE) { const dd = Math.min(Math.abs(hh - HUE_ANGLE[k]), 360 - Math.abs(hh - HUE_ANGLE[k])); if (dd < bd) { bd = dd; best = k; } }
        return best;
      }
    }
    let hsh = 0;
    for (const c of String(seed || '')) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0;
    return A.HUES[hsh % A.HUES.length];
  }
  S.hueOf = hueOf;

  /* ---------- lecture tolérante des clés ---------- */
  const nk = (k) => U.stripAccents(String(k)).toLowerCase().replace(/[^a-z0-9]/g, '');
  function km(o) { const m = {}; if (U.isObj(o)) for (const k in o) m[nk(k)] = o[k]; return m; }
  function get(m, ...names) { for (const n of names) { const v = m[n]; if (v !== undefined && v !== null) return v; } return undefined; }
  function str(v) {
    if (v == null) return '';
    if (Array.isArray(v)) return v.map(str).filter(Boolean).join('\n\n');
    if (typeof v === 'object') return str(v.text != null ? v.text : v.content != null ? v.content : v.texte != null ? v.texte : '');
    return String(v).replace(/\u0000/g, '').trim();
  }
  function bool(v, dflt) {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (typeof v === 'string') {
      const s = nk(v);
      if (['true', 'vrai', 'v', 'oui', 'yes', 'y', 'o', '1', 'correct', 'juste', 'exact'].includes(s)) return true;
      if (['false', 'faux', 'f', 'non', 'no', 'n', '0', 'incorrect'].includes(s)) return false;
    }
    return dflt;
  }
  function numOf(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (typeof v === 'string') { const s = v.trim().replace(/\s/g, '').replace(',', '.'); return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? parseFloat(s) : NaN; }
    return NaN;
  }
  function strList(v) {
    if (v == null) return [];
    if (typeof v === 'string') return v.trim() ? [v.trim()] : [];
    if (Array.isArray(v)) return v.map(str).filter((x) => x !== '');
    return [str(v)].filter(Boolean);
  }

  function image(v) {
    if (v == null || v === '' || v === false) return undefined;
    if (typeof v === 'string') return { src: v.trim() };
    if (!U.isObj(v)) return undefined;
    const m = km(v);
    let src = str(get(m, 'src', 'url', 'data', 'svg', 'source', 'href'));
    const asset = get(m, 'asset', 'ref');
    if (!src && asset) src = 'asset:' + str(asset);
    if (!src) return undefined;
    const out = { src };
    const alt = str(get(m, 'alt', 'description', 'texte')); if (alt) out.alt = alt;
    const cap = str(get(m, 'caption', 'legende', 'title', 'titre')); if (cap) out.caption = cap;
    const w = get(m, 'width', 'largeur', 'maxwidth'); if (typeof w === 'number' && w > 0) out.width = Math.round(w);
    return out;
  }
  S.image = image;

  /* ---------- aide pendant l'exercice ---------- */
  // genres d'aide : libellé affiché et couleur d'encadré du cours (callout-…) employée pour l'élément
  A.HELP = {
    formula: { label: 'Formule', callout: 'key' },
    reminder: { label: 'Rappel de cours', callout: 'def' },
    method: { label: 'Méthode', callout: 'meth' },
    example: { label: 'Exemple', callout: 'ex' },
    tip: { label: 'Astuce', callout: 'tip' },
    warning: { label: 'Piège à éviter', callout: 'warn' },
  };
  A.HELP_ORDER = ['formula', 'reminder', 'method', 'example', 'tip', 'warning'];
  const HELP_ALIASES = {
    formula: ['formula', 'formulas', 'formule', 'formules', 'rappeldeformule', 'formulaire', 'equation', 'relation'],
    reminder: ['reminder', 'rappel', 'rappels', 'rappeldecours', 'cours', 'course', 'definition', 'propriete', 'theoreme', 'theorem', 'property', 'notion', 'theorie', 'theory', 'aretenir'],
    method: ['method', 'methode', 'methodes', 'demarche', 'etapes', 'steps', 'procedure'],
    example: ['example', 'examples', 'exemple', 'exemples', 'exempletraite', 'workedexample', 'cassimilaire'],
    tip: ['tip', 'tips', 'astuce', 'astuces', 'conseil', 'conseils', 'hint', 'indice', 'aide', 'help', 'note', 'remarque', 'piste'],
    warning: ['warning', 'attention', 'piege', 'pieges', 'pitfall', 'erreur', 'erreurs', 'erreurfrequente', 'erreurclassique', 'mistake'],
  };
  const HELP_MAP = {};
  for (const t in HELP_ALIASES) for (const a of HELP_ALIASES[t]) HELP_MAP[a] = t;
  /** Aide d'un exercice : liste d'éléments { type, title?, content }. Accepte aussi un texte seul ou un objet seul. */
  function helpItems(v, rep, where) {
    if (v == null || v === '' || v === false) return undefined;
    const out = [];
    (Array.isArray(v) ? v : [v]).forEach((raw, k) => {
      const w = where + ', aide ' + (k + 1);
      if (typeof raw === 'string' || typeof raw === 'number') { const c = String(raw).trim(); if (c) out.push({ type: 'tip', content: c }); return; }
      if (!U.isObj(raw)) { rep.warnings.push(w + ' : élément illisible, ignoré.'); return; }
      const m = km(raw);
      const content = str(get(m, 'content', 'contenu', 'text', 'texte', 'body', 'corps', 'markdown', 'value', 'valeur', 'formula', 'formule'));
      if (!content) { rep.warnings.push(w + ' : contenu manquant ("content"), élément ignoré.'); return; }
      const tRaw = get(m, 'type', 'kind', 'genre', 'categorie', 'category');
      let type = tRaw == null || str(tRaw) === '' ? (get(m, 'formula', 'formule') != null ? 'formula' : 'tip') : HELP_MAP[nk(tRaw)];
      if (!type) { type = 'tip'; rep.warnings.push(w + ' : genre « ' + str(tRaw) + ' » inconnu, traité comme une astuce.'); }
      const item = { type };
      const title = str(get(m, 'title', 'titre', 'label', 'libelle', 'name', 'nom')); if (title) item.title = title;
      item.content = content;
      out.push(item);
    });
    return out.length ? out : undefined;
  }
  S.helpItems = (v) => helpItems(v, { warnings: [] }, 'Aide');
  // Un objet { id, help } sans réponse n'apporte que de l'aide à un exercice existant (complément d'aide).
  // Il devient un exercice complet dès qu'il porte une réponse, ou à la fois un type et un énoncé (une question ouverte peut n'avoir ni corrigé ni critère).
  const ANSWER_KEYS = ['choices', 'options', 'choix', 'propositions', 'answer', 'reponse', 'answers', 'reponses', 'accept', 'correct', 'text', 'texte',
    'items', 'elements', 'etapes', 'steps', 'pairs', 'paires', 'parts', 'parties', 'champs', 'fields', 'sousquestions', 'subquestions',
    'modelanswer', 'corrige', 'criteria', 'criteres', 'keywords', 'motscles', 'variables'];
  const TYPE_KEYS = ['type', 'kind', 'genre', 'format'], STEM_KEYS = ['question', 'enonce', 'prompt', 'statement', 'consigne', 'intitule', 'q'];
  const HELP_KEYS = ['help', 'aide', 'aides', 'helps', 'astuces', 'tips', 'rappels', 'aidememoire', 'supports'];
  function helpOf(m) {
    const v = get(m, 'help', 'aides', 'helps', 'astuces', 'tips', 'rappels', 'aidememoire', 'supports');
    if (v !== undefined) return v;
    const aide = m.aide; // « aide » en texte seul reste l'indice, comme avant ; en liste, c'est l'aide
    return aide != null && typeof aide !== 'string' ? aide : undefined;
  }
  function isHelpPatch(raw) {
    if (!U.isObj(raw)) return false;
    const m = km(raw);
    if (get(m, 'id') == null || helpOf(m) === undefined || ANSWER_KEYS.some((k) => m[k] != null)) return false;
    return !(TYPE_KEYS.some((k) => m[k] != null) && STEM_KEYS.some((k) => m[k] != null));
  }

  /** Remarque d'auteur : elle figure parmi les avertissements, mais rien n'a été ignoré ni corrigé. */
  function remark(rep, msg) { rep.warnings.push(msg); (rep.remarks = rep.remarks || []).push(msg); }
  /** Avertissements qui signalent une perte ou une correction (élément ignoré, renommé, réinterprété). */
  S.alterations = (rep) => rep.warnings.filter((w) => !(rep.remarks || []).includes(w));

  function uniqueIds(list, prefix, rep, where) {
    const seen = new Set();
    let auto = 0;
    for (const it of list) {
      let id = U.safeId(it.id);
      if (id && seen.has(id)) { rep.warnings.push(where + ' : identifiant « ' + id + ' » en double, renommé.'); id = ''; }
      if (!id) { do { auto++; id = prefix + auto; } while (seen.has(id) || list.some((o) => U.safeId(o.id) === id)); }
      it.id = id;
      seen.add(id);
    }
  }

  function difficulty(v) {
    if (v == null || v === '') return undefined;
    if (typeof v === 'number') return U.clamp(Math.round(v), 1, 3);
    const s = nk(v);
    if (/^[123]$/.test(s)) return +s;
    if (['facile', 'easy', 'debutant', 'simple', 'basique'].includes(s)) return 1;
    if (['moyen', 'medium', 'intermediaire', 'normal', 'moyenne'].includes(s)) return 2;
    if (['difficile', 'hard', 'avance', 'expert', 'dur'].includes(s)) return 3;
    return undefined;
  }

  /* ---------- texte à trous ---------- */
  /** Découpe « La dérivée de sin est {{cos|cosinus}}. » en morceaux ; les {{…}} situés dans une formule sont ignorés. */
  S.parseCloze = function (text) {
    const parts = [];
    let blanks = 0;
    const src = String(text == null ? '' : text);
    const segs = src.split(/(\$\$[\s\S]+?\$\$|\$(?!\s)(?:\\.|[^$\\\n])+?\$)/g);
    let buf = '';
    segs.forEach((seg, k) => {
      if (k % 2) { buf += seg; return; }
      const re = /\{\{([^{}]*)\}\}/g;
      let last = 0, m;
      while ((m = re.exec(seg))) {
        buf += seg.slice(last, m.index);
        const answers = m[1].split('|').map((x) => x.trim()).filter(Boolean);
        if (answers.length) {
          if (buf) parts.push({ t: 'text', v: buf });
          buf = '';
          parts.push({ t: 'blank', answers, i: blanks++ });
        }
        last = m.index + m[0].length;
      }
      buf += seg.slice(last);
    });
    if (buf) parts.push({ t: 'text', v: buf });
    return { parts, blanks };
  };

  /* ---------- variables (exercices de calcul paramétrés) ---------- */
  function variables(v, rep, where) {
    if (!U.isObj(v)) return undefined;
    const out = {};
    for (const name in v) {
      if (!/^[A-Za-z_][A-Za-z0-9_]{0,15}$/.test(name)) { rep.warnings.push(where + ' : nom de variable « ' + name + ' » invalide, ignoré.'); continue; }
      const d = v[name];
      if (typeof d === 'number') out[name] = { values: [d] };
      else if (Array.isArray(d)) { const vals = d.map(numOf).filter((x) => !isNaN(x)); if (vals.length) out[name] = { values: vals }; }
      else if (U.isObj(d)) {
        const m = km(d);
        const vals = get(m, 'values', 'valeurs', 'in', 'choices');
        if (Array.isArray(vals)) { const vv = vals.map(numOf).filter((x) => !isNaN(x)); if (vv.length) out[name] = { values: vv }; continue; }
        const min = numOf(get(m, 'min', 'de', 'from')), max = numOf(get(m, 'max', 'a', 'to'));
        let step = numOf(get(m, 'step', 'pas'));
        if (isNaN(min) || isNaN(max) || max < min) { rep.warnings.push(where + ' : variable « ' + name + ' » mal définie (min/max), ignorée.'); continue; }
        if (isNaN(step) || step <= 0) step = Number.isInteger(min) && Number.isInteger(max) ? 1 : (max - min) / 10 || 1;
        out[name] = { min, max, step };
      }
    }
    return Object.keys(out).length ? out : undefined;
  }

  /* ---------- exercices ---------- */
  /** Réponse numérique attendue : un nombre, ou une formule sur les variables. Renvoie { value } ou { error }. */
  function numericAnswer(a, vars) {
    const n = numOf(a);
    if (!isNaN(n) && !(vars && typeof a === 'string' && /[a-z]/i.test(a))) return { value: n };
    const f = str(a);
    if (!f) return { error: 'réponse manquante' };
    try {
      const used = A.expr.variables(f, { decimalComma: false });
      const missing = used.filter((v) => !vars || !vars[v]);
      if (missing.length) return { error: 'la formule utilise ' + missing.map((v) => '« ' + v + ' »').join(', ') + ' sans le définir dans "variables"' };
      return { value: vars ? f : A.expr.evaluate(f, null, { decimalComma: false }) };
    } catch (e) {
      return { error: 'réponse « ' + U.cut(f, 40) + ' » illisible (' + e.message + ')' };
    }
  }
  /** Une réponse écrite en texte est-elle un nombre ou une formule ? Oui si elle contient un chiffre ou une variable déclarée ;
      « passe-bas » ou « ohm » restent des réponses en toutes lettres. */
  function looksNumeric(a, vars) {
    if (!isNaN(numOf(a))) return true;
    let used;
    try { used = A.expr.variables(a, { decimalComma: false }); } catch (e) { return false; }
    return /\d/.test(a) || used.some((v) => vars && vars[v]);
  }
  function numericOptions(m, q) {
    const tol = numOf(get(m, 'tolerance', 'tol', 'precision', 'marge', 'delta')); if (!isNaN(tol) && tol > 0) q.tolerance = tol;
    const tp = numOf(get(m, 'tolerancepercent', 'tolerancepct', 'tolerancerelative', 'tolpercent', 'pourcentage')); if (!isNaN(tp) && tp > 0) q.tolerancePercent = tp;
    const unit = str(get(m, 'unit', 'unite', 'units')); if (unit) q.unit = unit;
  }
  function exercise(raw, rep, where) {
    if (!U.isObj(raw)) { rep.warnings.push(where + " : n'est pas un objet, ignoré."); return null; }
    const m = km(raw);
    const tRaw = get(m, 'type', 'kind', 'genre', 'format');
    let type = TYPE_MAP[nk(tRaw == null ? '' : tRaw)];
    if (!type) {
      // type absent : on le déduit de la forme
      if (Array.isArray(get(m, 'parts', 'parties', 'champs', 'fields', 'sousquestions', 'subquestions'))) type = 'multi';
      else if (get(m, 'choices', 'options', 'choix', 'propositions')) type = 'mcq';
      else if (get(m, 'pairs', 'paires')) type = 'match';
      else if (get(m, 'items', 'elements', 'etapes', 'steps')) type = 'order';
      else if (typeof get(m, 'answer', 'reponse', 'correct') === 'boolean') type = 'true_false';
      else if (typeof get(m, 'answer', 'reponse') === 'number') type = 'numeric';
      else if (/\{\{[^{}]+\}\}/.test(str(get(m, 'text', 'texte')))) type = 'cloze';
      else if (get(m, 'modelanswer', 'corrige', 'criteria', 'criteres')) type = 'open';
      else if (get(m, 'answers', 'reponses', 'accept')) type = 'text';
      if (!type) { rep.warnings.push(where + ' : type ' + (tRaw ? '« ' + tRaw + ' » inconnu' : 'manquant') + ', exercice ignoré.'); return null; }
      if (tRaw) rep.warnings.push(where + ' : type « ' + tRaw + ' » inconnu, traité comme « ' + type + ' ».');
    }
    const q = { id: get(m, 'id'), type };
    q.question = str(get(m, 'question', 'enonce', 'prompt', 'statement', 'consigne', 'intitule', 'q', 'title', 'titre'));
    const img = image(get(m, 'image', 'img', 'figure', 'illustration', 'schema')); if (img) q.image = img;
    const expl = str(get(m, 'explanation', 'explication', 'correction', 'solution', 'feedback', 'rationale', 'justification')); if (expl) q.explanation = expl;
    const hint = str(get(m, 'hint', 'indice') != null ? get(m, 'hint', 'indice') : typeof m.aide === 'string' ? m.aide : undefined); if (hint) q.hint = hint;
    const help = helpItems(helpOf(m), rep, where); if (help) q.help = help;
    const topic = str(get(m, 'topic', 'theme', 'chapter', 'chapitre', 'notion', 'category', 'categorie')); if (topic) q.topic = topic;
    const diff = difficulty(get(m, 'difficulty', 'difficulte', 'level', 'niveau')); if (diff) q.difficulty = diff;
    const pts = numOf(get(m, 'points', 'bareme', 'score', 'pts')); q.points = !isNaN(pts) && pts > 0 ? Math.round(pts * 100) / 100 : 1;
    const sec = get(m, 'section', 'cours', 'lesson', 'sectionid'); if (sec != null && str(sec)) q.section = U.safeId(str(sec));
    const fail = (msg) => { rep.warnings.push(where + ' (' + A.QT[type].label + ') : ' + msg + ', exercice ignoré.'); return null; };

    if (type === 'mcq') {
      const rawChoices = get(m, 'choices', 'options', 'choix', 'propositions', 'answers', 'reponses');
      if (!Array.isArray(rawChoices) || rawChoices.length < 2) return fail('il faut au moins 2 choix');
      let flagged = false;
      const choices = rawChoices.map((c) => {
        if (U.isObj(c)) {
          const cm = km(c);
          const o = { text: str(get(cm, 'text', 'texte', 'label', 'value', 'choice', 'choix', 'content', 'answer', 'reponse')) };
          const ok = bool(get(cm, 'correct', 'iscorrect', 'ok', 'juste', 'right', 'vrai', 'bonne', 'answer' in cm && typeof cm.answer === 'boolean' ? 'answer' : '_'), undefined);
          if (ok !== undefined) { o.correct = ok; flagged = true; } else o.correct = false;
          const ci = image(get(cm, 'image', 'img')); if (ci) o.image = ci;
          const fb = str(get(cm, 'feedback', 'explication', 'explanation', 'why')); if (fb) o.feedback = fb;
          return o;
        }
        return { text: str(c), correct: false };
      });
      if (choices.some((c) => !c.text && !c.image)) return fail('un choix est vide');
      if (!flagged) {
        let ans = get(m, 'answer', 'correct', 'reponse', 'bonnereponse', 'correctanswer', 'correctindex', 'answerindex', 'solutionindex', 'correctanswers', 'bonnesreponses');
        if (ans === undefined && Array.isArray(m.answers) && rawChoices !== m.answers) ans = m.answers;
        const list = U.arr(ans);
        const idx = [];
        for (const a of list) {
          if (typeof a === 'number' && Number.isInteger(a)) idx.push(a);
          else if (typeof a === 'string') {
            const t = a.trim();
            const byText = choices.findIndex((c) => U.norm(c.text) === U.norm(t));
            if (byText >= 0) idx.push(byText);
            else if (/^[A-Za-z]$/.test(t) && t.toUpperCase().charCodeAt(0) - 65 < choices.length) idx.push(t.toUpperCase().charCodeAt(0) - 65);
            else if (/^\d+$/.test(t)) idx.push(parseInt(t, 10));
          }
        }
        if (!idx.length) return fail('aucune bonne réponse indiquée (ajoutez "correct": true sur le bon choix)');
        let base = 0;
        if (idx.some((k) => k >= choices.length) && idx.every((k) => k >= 1 && k <= choices.length)) {
          base = 1;
          rep.warnings.push(where + ' : indices de réponse hors limites, interprétés à partir de 1.');
        }
        for (const k of idx) { const c = choices[k - base]; if (!c) return fail('indice de bonne réponse hors limites'); c.correct = true; }
      }
      const nOk = choices.filter((c) => c.correct).length;
      if (!nOk) return fail('aucun choix marqué comme correct');
      q.choices = choices;
      q.multiple = bool(get(m, 'multiple', 'multi', 'plusieurs', 'multiselect'), nOk > 1) || nOk > 1;
      if (bool(get(m, 'shuffle', 'melanger', 'random'), true) === false) q.shuffle = false;
    } else if (type === 'true_false') {
      const a = bool(get(m, 'answer', 'correct', 'reponse', 'solution', 'value', 'vrai'), undefined);
      if (a === undefined) return fail('réponse attendue : true ou false');
      q.answer = a;
    } else if (type === 'numeric') {
      const vars = variables(get(m, 'variables', 'vars', 'parametres', 'params'), rep, where);
      const a = get(m, 'answer', 'reponse', 'correct', 'solution', 'value', 'resultat', 'result', 'formula', 'formule');
      if (a === undefined) return fail('réponse manquante');
      const r = numericAnswer(a, vars);
      if (r.error) return fail(r.error);
      q.answer = r.value;
      if (vars) q.variables = vars;
      numericOptions(m, q);
    } else if (type === 'multi') {
      const vars = variables(get(m, 'variables', 'vars', 'parametres', 'params'), rep, where);
      const rawParts = get(m, 'parts', 'parties', 'champs', 'fields', 'sousquestions', 'subquestions', 'items', 'elements', 'answers', 'reponses');
      if (!Array.isArray(rawParts) || !rawParts.length) return fail('il faut au moins une réponse à saisir dans "parts"');
      const parts = [];
      rawParts.forEach((rp, k) => {
        const drop = (msg) => { rep.warnings.push(where + ', réponse ' + (k + 1) + ' : ' + msg + ', réponse ignorée.'); };
        if (!U.isObj(rp)) return drop('ce n\'est pas un objet');
        const pm = km(rp);
        const p = { label: str(get(pm, 'label', 'libelle', 'question', 'enonce', 'prompt', 'name', 'nom', 'title', 'titre', 'text', 'texte')) };
        const a = get(pm, 'answer', 'reponse', 'value', 'valeur', 'correct', 'solution', 'resultat', 'result', 'formula', 'formule');
        const list = get(pm, 'answers', 'reponses', 'accept', 'accepted', 'acceptees');
        let kind = TYPE_MAP[nk(get(pm, 'kind', 'type', 'genre') || '')];
        if (kind !== 'numeric' && kind !== 'text') kind = list != null || (typeof a === 'string' && !looksNumeric(a, vars)) ? 'text' : 'numeric';
        if (kind === 'numeric') {
          if (a === undefined) return drop('valeur attendue manquante ("answer")');
          const r = numericAnswer(a, vars);
          if (r.error) return drop(r.error);
          p.kind = 'numeric';
          p.answer = r.value;
          numericOptions(pm, p);
        } else {
          const answers = strList(list != null ? list : a);
          if (!answers.length) return drop('aucune réponse acceptée ("answers")');
          p.kind = 'text';
          p.answers = answers;
          if (bool(get(pm, 'casesensitive', 'casse'), false)) p.caseSensitive = true;
          if (bool(get(pm, 'accentsensitive', 'accents'), false)) p.accentSensitive = true;
        }
        if (!p.label) p.label = 'Réponse ' + (parts.length + 1);
        const pe = str(get(pm, 'explanation', 'explication', 'correction', 'feedback')); if (pe) p.explanation = pe;
        const pp = numOf(get(pm, 'points', 'bareme', 'poids', 'weight')); if (!isNaN(pp) && pp > 0 && pp !== 1) p.points = Math.round(pp * 100) / 100;
        parts.push(p);
      });
      if (!parts.length) return fail('aucune réponse valide dans "parts"');
      q.parts = parts;
      if (vars) q.variables = vars;
    } else if (type === 'text') {
      const answers = strList(get(m, 'answers', 'reponses', 'accept', 'accepted', 'answer', 'reponse', 'correct', 'solution'));
      if (!answers.length) return fail('aucune réponse acceptée');
      q.answers = answers;
      if (bool(get(m, 'casesensitive', 'casse'), false)) q.caseSensitive = true;
      if (bool(get(m, 'accentsensitive', 'accents'), false)) q.accentSensitive = true;
    } else if (type === 'cloze') {
      let text = str(get(m, 'text', 'texte', 'content', 'contenu', 'sentence', 'phrase'));
      if (!text && /\{\{[^{}]+\}\}/.test(q.question)) { text = q.question; q.question = ''; }
      if (S.parseCloze(text).blanks < 1) return fail('le texte doit contenir au moins un trou {{réponse}}');
      q.text = text;
      const distractors = strList(get(m, 'distractors', 'distracteurs', 'intrus', 'extra'));
      if (distractors.length) q.distractors = distractors;
      const mode = nk(get(m, 'mode') || '');
      q.mode = mode === 'bank' || mode === 'banque' || bool(get(m, 'bank', 'banque', 'wordbank'), false) || (!mode && distractors.length) ? 'bank' : 'type';
    } else if (type === 'order') {
      const items = strList(get(m, 'items', 'elements', 'etapes', 'steps', 'sequence', 'order', 'ordre', 'answer', 'reponse'));
      if (items.length < 2) return fail('il faut au moins 2 éléments');
      q.items = items;
    } else if (type === 'match') {
      let raw2 = get(m, 'pairs', 'paires', 'associations', 'matches', 'items', 'couples');
      const pairs = [];
      if (U.isObj(raw2)) raw2 = Object.keys(raw2).map((k) => [k, raw2[k]]);
      for (const p of U.arr(raw2)) {
        if (Array.isArray(p) && p.length >= 2) pairs.push({ left: str(p[0]), right: str(p[1]) });
        else if (U.isObj(p)) {
          const pm = km(p);
          pairs.push({ left: str(get(pm, 'left', 'gauche', 'a', 'term', 'terme', 'key', 'question', 'from')), right: str(get(pm, 'right', 'droite', 'b', 'definition', 'value', 'answer', 'reponse', 'to')) });
        }
      }
      const ok = pairs.filter((p) => p.left && p.right);
      if (ok.length < 2) return fail('il faut au moins 2 paires');
      q.pairs = ok;
    } else if (type === 'open') {
      const model = str(get(m, 'modelanswer', 'model', 'corrige', 'reponsemodele', 'reponsetype', 'answer', 'reponse', 'solution', 'sampleanswer', 'expected'));
      if (model) q.modelAnswer = model;
      const crit = strList(get(m, 'criteria', 'criteres', 'rubric', 'grille', 'attendus', 'points_cles', 'pointscles', 'keypoints'));
      if (crit.length) q.criteria = crit;
      const kw = strList(get(m, 'keywords', 'motscles', 'mots')); if (kw.length) q.keywords = kw;
      if (!model && !crit.length) remark(rep, where + ' : question ouverte sans corrigé ni critères.');
    }
    if (!q.question) {
      if (type === 'cloze') q.question = 'Complétez le texte.';
      else if (type === 'order') q.question = 'Remettez les éléments dans le bon ordre.';
      else if (type === 'match') q.question = 'Associez chaque élément à sa correspondance.';
      else return fail('énoncé manquant');
    }
    return q;
  }
  S.normalizeExercise = function (raw) {
    const rep = { errors: [], warnings: [] };
    const q = exercise(raw, rep, 'Exercice');
    return { exercise: q, warnings: rep.warnings };
  };

  function card(raw, rep, where) {
    let c;
    if (Array.isArray(raw) && raw.length >= 2) c = { id: undefined, front: str(raw[0]), back: str(raw[1]) };
    else if (U.isObj(raw)) {
      const m = km(raw);
      c = { id: get(m, 'id') };
      c.front = str(get(m, 'front', 'recto', 'question', 'term', 'terme', 'q', 'prompt', 'face', 'avant'));
      c.back = str(get(m, 'back', 'verso', 'answer', 'reponse', 'definition', 'a', 'response', 'arriere'));
      const hint = str(get(m, 'hint', 'indice')); if (hint) c.hint = hint;
      const note = str(get(m, 'note', 'mnemonic', 'mnemo', 'explanation', 'explication', 'more', 'detail', 'astuce')); if (note) c.note = note;
      const accept = strList(get(m, 'accept', 'accepted', 'alt', 'alternatives', 'synonymes', 'variantes')); if (accept.length) c.accept = accept;
      const dis = strList(get(m, 'distractors', 'distracteurs', 'leurres')); if (dis.length) c.distractors = dis;
      const img = image(get(m, 'image', 'img')); if (img) c.image = img;
      const topic = str(get(m, 'topic', 'theme', 'tag', 'chapitre')); if (topic) c.topic = topic;
      if (bool(get(m, 'reversible', 'reverse', 'inversable'), true) === false) c.reversible = false;
    } else { rep.warnings.push(where + ' : carte illisible, ignorée.'); return null; }
    if (!c.front || !c.back) { rep.warnings.push(where + ' : il faut un recto ("front") et un verso ("back"), carte ignorée.'); return null; }
    return c;
  }

  function section(raw, rep, where, idx) {
    if (typeof raw === 'string') return raw.trim() ? { id: undefined, title: 'Partie ' + (idx + 1), content: raw.trim() } : null;
    if (!U.isObj(raw)) { rep.warnings.push(where + ' : section illisible, ignorée.'); return null; }
    const m = km(raw);
    const s = { id: get(m, 'id') };
    s.title = str(get(m, 'title', 'titre', 'name', 'nom', 'heading')) || 'Partie ' + (idx + 1);
    s.content = str(get(m, 'content', 'contenu', 'body', 'text', 'texte', 'markdown', 'md'));
    if (!s.content) remark(rep, where + ' (« ' + s.title + ' ») : contenu vide.');
    return s;
  }

  /** Un même thème écrit de plusieurs façons (majuscules, accents, espaces) prend sa première écriture : il ne donne
      ainsi qu'une case à cocher dans les filtres (Mémoriser, Exercices, Examen) et qu'une ligne dans le bilan par thème. */
  S.unifyTopics = function (mod) {
    const first = new Map();
    for (const x of (mod.cards || []).concat(mod.exercises || [])) {
      if (!x.topic) continue;
      const k = U.norm(x.topic);
      if (!k) { delete x.topic; continue; }
      if (first.has(k)) x.topic = first.get(k); else first.set(k, x.topic);
    }
    return mod;
  };

  /** Paramètres d'examen complétés par les valeurs par défaut. */
  S.examConfig = function (mod) {
    const e = mod.exam || {};
    const n = (mod.exercises || []).length;
    const questions = U.clamp(e.questions || Math.min(20, n), 1, Math.max(1, n));
    return {
      questions,
      duration: e.duration || Math.max(5, Math.round(questions * 1.5)),
      passingScore: e.passingScore == null ? 50 : e.passingScore,
      scale: e.scale || 20,
      shuffle: e.shuffle !== false,
    };
  };

  function firstGraphemes(s, n) {
    s = String(s || '').trim();
    if (!s) return '';
    try {
      if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        const out = [];
        for (const g of new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(s)) { out.push(g.segment); if (out.length >= n) break; }
        return out.join('');
      }
    } catch (e) { /* repli ci-dessous */ }
    return Array.from(s).slice(0, n).join('');
  }

  /**
   * Normalise un module brut. Renvoie { module, errors, warnings }.
   * errors non vide => module inutilisable ; warnings => éléments corrigés ou ignorés.
   */
  S.normalizeModule = function (raw) {
    const rep = { module: null, errors: [], warnings: [] };
    if (U.isObj(raw) && U.isObj(raw.module) && !raw.title && !raw.titre) raw = raw.module;
    if (!U.isObj(raw)) { rep.errors.push("Le contenu n'est pas un objet JSON de module."); return rep; }
    const m = km(raw);
    const title = str(get(m, 'title', 'titre', 'name', 'nom'));
    if (!title) { rep.errors.push('Le module doit avoir un titre ("title").'); return rep; }
    const fmt = get(m, 'format');
    if (fmt && fmt !== S.FORMAT && !/module/i.test(String(fmt))) rep.warnings.push('Format « ' + fmt + ' » inattendu : lecture tentée comme un module Ardoise.');
    const ver = numOf(get(m, 'version', 'formatversion'));
    if (!isNaN(ver) && ver > S.VERSION) rep.warnings.push('Ce module vient d\'une version plus récente du format (' + ver + ') : certains éléments peuvent être ignorés.');

    const mod = { format: S.FORMAT, version: S.VERSION };
    mod.id = U.slug(get(m, 'id', 'slug', 'identifiant') || title) || 'module-' + U.uid();
    mod.title = title;
    const put = (k, v) => { if (v) mod[k] = v; };
    put('subject', str(get(m, 'subject', 'matiere', 'discipline', 'domaine')));
    put('level', str(get(m, 'level', 'niveau', 'classe', 'grade')));
    put('description', str(get(m, 'description', 'resume', 'summary', 'desc')));
    mod.icon = firstGraphemes(get(m, 'icon', 'icone', 'emoji', 'symbole'), 2) || firstGraphemes(mod.subject || title, 1).toUpperCase();
    mod.color = hueOf(get(m, 'color', 'couleur', 'colour', 'teinte'), mod.id);
    const lang = str(get(m, 'lang', 'language', 'langue')).toLowerCase().slice(0, 5); mod.lang = lang || 'fr';
    put('author', str(get(m, 'author', 'auteur')));
    const tags = strList(get(m, 'tags', 'motscles', 'keywords')); if (tags.length) mod.tags = tags.slice(0, 12);

    // ressources (images nommées)
    const assetsRaw = get(m, 'assets', 'ressources', 'images', 'media');
    if (U.isObj(assetsRaw)) {
      const assets = {};
      for (const k in assetsRaw) {
        const id = U.safeId(k);
        const v = assetsRaw[k];
        const src = typeof v === 'string' ? v.trim() : U.isObj(v) ? str(v.src || v.svg || v.data || v.url) : '';
        if (!id || !src) continue;
        if (!A.md.imgSrc(src)) { rep.warnings.push('Ressource « ' + k + ' » : format d\'image non reconnu (attendu : code SVG, data:image/… ou https://…).'); continue; }
        if (id !== k) rep.warnings.push('Ressource « ' + k + ' » renommée « ' + id + ' ».');
        assets[id] = src;
      }
      if (Object.keys(assets).length) mod.assets = assets;
    }

    // cours
    const courseRaw = get(m, 'course', 'cours', 'lessons', 'lecons', 'sections', 'chapters', 'chapitres');
    mod.course = [];
    if (typeof courseRaw === 'string' && courseRaw.trim()) mod.course.push({ id: undefined, title: 'Cours', content: courseRaw.trim() });
    else U.arr(courseRaw).forEach((s, i) => { const x = section(s, rep, 'Cours, partie ' + (i + 1), i); if (x) mod.course.push(x); });
    uniqueIds(mod.course, 's', rep, 'Cours');

    // cartes
    mod.cards = [];
    U.arr(get(m, 'cards', 'cartes', 'flashcards', 'memorize', 'memoriser', 'memo', 'fiches')).forEach((c, i) => { const x = card(c, rep, 'Carte ' + (i + 1)); if (x) mod.cards.push(x); });
    uniqueIds(mod.cards, 'c', rep, 'Cartes');

    // exercices
    mod.exercises = [];
    const patches = [];
    U.arr(get(m, 'exercises', 'exercices', 'questions', 'quiz', 'exos', 'items')).forEach((q, i) => {
      const where = 'Exercice ' + (i + 1);
      if (isHelpPatch(q)) {
        // { id, help } seul : aide destinée à un exercice existant, appliquée par « Fusionner »
        const qm = km(q), help = helpItems(helpOf(qm), rep, where), id = U.safeId(str(get(qm, 'id')));
        if (id && help) patches.push({ id, help }); else rep.warnings.push(where + ' : aide vide, ignorée.');
        return;
      }
      const x = exercise(q, rep, where); if (x) mod.exercises.push(x);
    });
    if (patches.length) rep.helpPatches = patches;
    uniqueIds(mod.exercises, 'q', rep, 'Exercices');
    const secIds = new Set(mod.course.map((s) => s.id));
    for (const q of mod.exercises) if (q.section && !secIds.has(q.section)) delete q.section;
    S.unifyTopics(mod);

    // examen
    const er = get(m, 'exam', 'examen', 'test');
    if (U.isObj(er)) {
      const em = km(er);
      const e = {};
      const nq = numOf(get(em, 'questions', 'count', 'nombre', 'nbquestions', 'size')); if (!isNaN(nq) && nq >= 1) e.questions = Math.round(nq);
      const du = numOf(get(em, 'duration', 'duree', 'minutes', 'time', 'temps')); if (!isNaN(du) && du > 0) e.duration = Math.round(du * 10) / 10;
      const ps = numOf(get(em, 'passingscore', 'passing', 'seuil', 'pass', 'reussite', 'seuilreussite')); if (!isNaN(ps)) e.passingScore = U.clamp(ps <= 1 && ps > 0 ? ps * 100 : ps, 0, 100);
      const sc = numOf(get(em, 'scale', 'bareme', 'sur', 'notesur', 'outof')); if (!isNaN(sc) && sc > 0) e.scale = sc;
      if (bool(get(em, 'shuffle', 'melanger'), true) === false) e.shuffle = false;
      if (Object.keys(e).length) mod.exam = e;
    }

    const created = numOf(get(m, 'createdat')), updated = numOf(get(m, 'updatedat'));
    if (!isNaN(created)) mod.createdAt = created;
    if (!isNaN(updated)) mod.updatedAt = updated;
    if (raw.demo === true) mod.demo = true;

    if (!mod.course.length && !mod.cards.length && !mod.exercises.length && !rep.helpPatches) remark(rep, 'Le module est vide : ni cours, ni cartes, ni exercices.');
    rep.module = mod;
    return rep;
  };

  /** Version propre d'un module pour l'export (clés ordonnées, sans champs internes). */
  S.clean = function (mod) {
    const o = U.clone(mod);
    delete o.demo;
    delete o._chunks;
    const order = ['format', 'version', 'id', 'title', 'subject', 'level', 'description', 'icon', 'color', 'lang', 'author', 'tags', 'course', 'cards', 'exercises', 'exam', 'assets', 'createdAt', 'updatedAt'];
    const out = {};
    for (const k of order) if (o[k] !== undefined) out[k] = o[k];
    for (const k in o) if (!(k in out)) out[k] = o[k];
    return out;
  };
  S.stringify = (mod) => JSON.stringify(S.clean(mod), null, 2);

  /* ---------- lecture tolérante du JSON (réponses d'IA) ---------- */
  const TEX_AFTER_N = /^(eq|e|u|abla|ot|eg|i|otin|mid|ewline|leq|geq|exists|subseteq|earrow|warrow|atural|cong|less|parallel|olimits)(?![a-zA-Z])/;
  /** Répare les commandes LaTeX abîmées par un antislash non doublé (\frac lu comme saut de page + « rac »…). */
  function rescueTex(s) {
    if (typeof s !== 'string' || !/[\f\t\b\r\v]|\n/.test(s)) return s;
    let out = s.replace(/\f(?=[a-zA-Z])/g, '\\f').replace(/\x08(?=[a-zA-Z])/g, '\\b').replace(/\v(?=[a-zA-Z])/g, '\\v')
      .replace(/\t(?=(imes|heta|ext|extbf|extit|an|anh|au|o|riangle|frac|op|ilde|herefore|binom)(?![a-zA-Z]))/g, '\\t')
      .replace(/\r(?!\n)(?=[a-zA-Z])/g, '\\r');
    if (out.includes('\n') && out.includes('$')) {
      let res = '', dollars = 0;
      for (let i = 0; i < out.length; i++) {
        const c = out[i];
        if (c === '$' && out[i - 1] !== '\\') dollars++;
        if (c === '\n' && dollars % 2 === 1 && TEX_AFTER_N.test(out.slice(i + 1))) { res += '\\n'; continue; }
        res += c;
      }
      out = res;
    }
    return out;
  }
  function walk(v, fn) {
    if (typeof v === 'string') return fn(v);
    if (Array.isArray(v)) return v.map((x) => walk(x, fn));
    if (U.isObj(v)) { const o = {}; for (const k in v) o[k] = walk(v[k], fn); return o; }
    return v;
  }

  /** Extrait le JSON d'un texte (bloc ```json, texte autour…). */
  function extractJson(text) {
    let t = String(text == null ? '' : text).replace(/^\uFEFF/, '').trim();
    const fenced = /```(?:json|JSON|js|javascript)?[ \t]*\n([\s\S]*?)(?:\n```|(?![\s\S]))/.exec(t);
    if (fenced && /^[\s]*[{[]/.test(fenced[1])) t = fenced[1].trim();
    const a = t.search(/[{[]/);
    if (a > 0) t = t.slice(a);
    return t;
  }

  const TEX_AFTER_T = /^(imes|heta|ext|extbf|extit|extrm|an|anh|au|o|op|riangle|frac|ilde|herefore|binom)(?![a-zA-Z])/;
  /** Dans un JSON invalide, « \n », « \t »… suivis de lettres sont-ils en réalité une commande LaTeX (\neq, \times, \frac) ? */
  function looksLikeTex(esc, after) {
    if (!/^[a-zA-Z]/.test(after)) return false;
    if (esc === 'n') return TEX_AFTER_N.test(after);
    if (esc === 't') return TEX_AFTER_T.test(after);
    return true; // \b, \f, \r suivis d'une lettre : \beta, \frac, \rho…
  }

  /** Réécrit un JSON approximatif en JSON strict : échappements invalides, virgules finales, commentaires, fin tronquée. */
  function repairJson(t) {
    let out = '';
    const stack = [];
    let inStr = false, i = 0, snap = null, changed = false;
    const mark = () => { snap = { len: out.length, stack: stack.slice() }; };
    while (i < t.length) {
      const c = t[i];
      if (inStr) {
        if (c === '\\') {
          const n = t[i + 1];
          if (n === 'u' && /^[0-9a-fA-F]{4}$/.test(t.slice(i + 2, i + 6))) { out += t.slice(i, i + 6); i += 6; continue; }
          if (n !== undefined && '"\\/'.includes(n)) { out += c + n; i += 2; continue; }
          if (n !== undefined && 'bfnrt'.includes(n) && !looksLikeTex(n, t.slice(i + 2, i + 14))) { out += c + n; i += 2; continue; }
          out += '\\\\'; changed = true; i++; continue; // antislash LaTeX non doublé
        }
        if (c === '"') { inStr = false; out += c; i++; continue; }
        if (c === '\n') { out += '\\n'; changed = true; i++; continue; }
        if (c === '\r') { changed = true; i++; continue; }
        if (c === '\t') { out += '\\t'; changed = true; i++; continue; }
        out += c; i++; continue;
      }
      if (c === '"') { inStr = true; out += c; i++; continue; }
      if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') i++; changed = true; continue; }
      if (c === '/' && t[i + 1] === '*') { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 2; changed = true; continue; }
      if (c === '{' || c === '[') { stack.push(c); out += c; i++; continue; }
      if (c === '}' || c === ']') {
        const trimmed = out.replace(/\s+$/, '');
        if (trimmed.endsWith(',')) { out = trimmed.slice(0, -1); changed = true; }
        stack.pop(); out += c; i++;
        if (!stack.length) break; // fin de la valeur racine : on ignore le texte qui suit
        if (stack[stack.length - 1] === '[') mark();
        continue;
      }
      if (c === ',' && stack[stack.length - 1] === '[') { mark(); out += c; i++; continue; }
      out += c; i++;
    }
    if (stack.length) {
      // texte tronqué : on revient au dernier élément complet d'un tableau et on referme
      changed = true;
      if (snap) { out = out.slice(0, snap.len).replace(/,\s*$/, ''); stack.length = 0; stack.push(...snap.stack); }
      else if (inStr) out += '"';
      while (stack.length) out += stack.pop() === '{' ? '}' : ']';
      return { text: out, changed, truncated: true };
    }
    return { text: out, changed, truncated: false };
  }

  /**
   * Lit du JSON « à peu près valide » (copié depuis une IA, tronqué, LaTeX mal échappé…).
   * Renvoie { value, notes } ou lève une erreur lisible.
   */
  S.parseLoose = function (text) {
    const src = extractJson(text);
    if (!src || !/^[{[]/.test(src)) throw new Error('Aucun objet JSON trouvé dans ce texte.');
    const notes = [];
    let value;
    try {
      value = JSON.parse(src);
    } catch (e1) {
      const r = repairJson(src);
      try {
        value = JSON.parse(r.text);
        notes.push(r.truncated ? 'Le JSON était incomplète\u00ADment transmis (texte coupé) : les derniers éléments ont été écartés.' : 'Le JSON contenait des erreurs de syntaxe qui ont été corrigées automatiquement.');
      } catch (e2) {
        const pos = /position (\d+)/.exec(e2.message);
        let where = '';
        if (pos) { const p = +pos[1]; where = ' Près de : « ' + r.text.slice(Math.max(0, p - 30), p + 30).replace(/\s+/g, ' ') + ' ».'; }
        throw new Error('JSON illisible : ' + e2.message + '.' + where);
      }
    }
    let rescued = false;
    value = walk(value, (s) => { const r = rescueTex(s); if (r !== s) rescued = true; return r; });
    if (rescued) notes.push('Des formules LaTeX mal échappées ont été rétablies.');
    return { value, notes };
  };

  /**
   * Interprète un contenu importé : module seul, liste de modules ou sauvegarde complète.
   * Renvoie { kind: 'modules'|'backup', items: [{module, errors, warnings}], backup? }
   */
  S.readImport = function (value) {
    if (U.isObj(value) && value.format === 'ardoise-backup') {
      const items = U.arr(value.modules).map((m) => S.normalizeModule(m));
      return { kind: 'backup', items, backup: value };
    }
    let list;
    if (Array.isArray(value)) list = value;
    else if (U.isObj(value) && Array.isArray(value.modules) && !value.title && !value.titre) list = value.modules;
    else list = [value];
    return { kind: 'modules', items: list.map((m) => S.normalizeModule(m)) };
  };

  /** Fusionne un module importé dans un module existant (ajoute ou met à jour par identifiant).
      o.helpPatches : [{ id, help }] — aide ajoutée aux exercices existants de même id, sans rien changer d'autre. */
  S.merge = function (base, extra, o = {}) {
    const out = U.clone(base);
    const stats = { added: 0, updated: 0, helped: 0, missing: [] };
    for (const p of o.helpPatches || []) {
      const ex = (out.exercises || []).find((q) => q.id === p.id);
      if (!ex) { stats.missing.push(p.id); continue; }
      const have = new Set((ex.help || []).map((x) => x.type + '|' + U.norm(x.content)));
      const add = p.help.filter((x) => !have.has(x.type + '|' + U.norm(x.content)));
      if (add.length) { ex.help = (ex.help || []).concat(U.clone(add)); stats.helped++; }
    }
    for (const key of ['course', 'cards', 'exercises']) {
      const list = (out[key] = out[key] || []);
      const sig = (it) => (key === 'course' ? U.norm(it.title) + '|' + U.norm(it.content).slice(0, 80) : key === 'cards' ? U.norm(it.front) : it.type + '|' + U.norm(it.question) + '|' + U.norm(it.text || ''));
      const sigs = new Map(list.map((it, i) => [sig(it), i]));
      const ids = new Set(list.map((it) => it.id));
      for (const it of extra[key] || []) {
        const dup = sigs.get(sig(it));
        if (dup !== undefined) {
          const prev = list[dup], next = Object.assign({}, it, { id: prev.id });
          if (key === 'exercises' && !next.help && prev.help) next.help = prev.help; // un doublon sans aide ne fait pas perdre l'aide déjà là
          list[dup] = next; stats.updated++; continue;
        }
        const n = U.clone(it);
        if (ids.has(n.id)) { let k = list.length + 1; const p = key === 'course' ? 's' : key === 'cards' ? 'c' : 'q'; while (ids.has(p + k)) k++; n.id = p + k; }
        ids.add(n.id);
        list.push(n);
        stats.added++;
      }
    }
    if (extra.assets) out.assets = Object.assign({}, out.assets, extra.assets);
    if (extra.exam && !out.exam) out.exam = U.clone(extra.exam);
    S.unifyTopics(out); // les éléments ajoutés reprennent l'écriture des thèmes déjà présents
    return { module: out, stats };
  };

  /** Nouveau module vide. */
  S.blank = function (title) {
    const t = title || 'Nouveau module';
    return { format: S.FORMAT, version: S.VERSION, id: U.slug(t) + '-' + U.uid().slice(0, 4), title: t, subject: '', level: '', description: '', icon: '', color: A.HUES[Math.floor(Math.random() * A.HUES.length)], lang: 'fr', course: [], cards: [], exercises: [] };
  };
  /** Gabarit d'exercice par type (éditeur). */
  S.blankExercise = function (type) {
    const base = { id: '', type, question: '', points: 1 };
    switch (type) {
      case 'mcq': return Object.assign(base, { choices: [{ text: '', correct: true }, { text: '', correct: false }, { text: '', correct: false }, { text: '', correct: false }], multiple: false });
      case 'true_false': return Object.assign(base, { answer: true });
      case 'numeric': return Object.assign(base, { answer: 0 });
      case 'text': return Object.assign(base, { answers: [''] });
      case 'multi': return Object.assign(base, { parts: [{ label: '', kind: 'numeric', answer: 0 }, { label: '', kind: 'numeric', answer: 0 }] });
      case 'cloze': return Object.assign(base, { question: 'Complétez le texte.', text: '', mode: 'type' });
      case 'order': return Object.assign(base, { question: 'Remettez les éléments dans le bon ordre.', items: ['', ''] });
      case 'match': return Object.assign(base, { question: 'Associez chaque élément à sa correspondance.', pairs: [{ left: '', right: '' }, { left: '', right: '' }] });
      default: return Object.assign(base, { modelAnswer: '', criteria: [] });
    }
  };
})((globalThis.A = globalThis.A || {}));
