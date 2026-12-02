/* Ardoise — version en ligne : comptes sans e-mail et base partagée (Supabase).
   Ne s'active que si la page définit ARDOISE_CONFIG (fichier config.js du site en ligne) ; ailleurs
   (page publiée dans Claude, fichier autonome) ce fichier ne fait rien.

   Les comptes sont ceux de Supabase Auth : le pseudo sert d'identifiant, l'adresse est fictive
   (pseudo@ardoise.invalid) et ne reçoit jamais de message. Toutes les données passent par les fonctions
   « ard_… » de la base (voir src/online/supabase.sql), qui vérifient les droits de chacun. */
(function (A) {
  'use strict';
  const U = A.util;
  const CFG = globalThis.ARDOISE_CONFIG && typeof globalThis.ARDOISE_CONFIG === 'object' ? globalThis.ARDOISE_CONFIG : null;
  const O = (A.online = { enabled: !!CFG, active: false, configError: null, session: null, me: null, offline: false, lastPing: null });
  const URL_ = CFG ? String(CFG.supabaseUrl || '').trim().replace(/\/+$/, '') : '';
  const KEY = CFG ? String(CFG.supabaseKey || '').trim() : '';
  O.domain = CFG && CFG.domain ? String(CFG.domain) : 'ardoise.invalid';
  O.name = CFG && CFG.name ? String(CFG.name) : '';
  /** Clé secrète collée par erreur (sb_secret_… ou ancienne clé « service_role ») : elle donnerait tous les droits. */
  function secretKey(k) {
    if (/^sb_secret_/i.test(k)) return true;
    const p = k.split('.');
    if (p.length !== 3) return false;
    try { return JSON.parse(atob(p[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (e) { return false; }
  }
  if (CFG && (!/^https?:\/\/[^\s/]+/.test(URL_) || !KEY || /VOTRE|COLLEZ|XXXX/i.test(URL_ + KEY))) O.configError = 'incomplete';
  else if (CFG && secretKey(KEY)) O.configError = 'secret';

  /* ---------- pseudos ---------- */
  const FROM = 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ', TO = 'aaaaaaceeeeiiiinooooouuuuyy';
  /** Identifiant de connexion : le pseudo en minuscules, sans accents (même règle que la base). */
  O.canon = (p) => String(p || '').toLowerCase().replace(/[àâäáãåçéèêëíìîïñóòôöõúùûüýÿ]/g, (c) => TO[FROM.indexOf(c)]);
  O.validPseudo = (p) => /^[A-Za-z0-9_àâäáãåçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝŸ-]{3,20}$/.test(p || '') && /^[a-z0-9_-]{3,20}$/.test(O.canon(p));
  O.email = (p) => O.canon(p) + '@' + O.domain;
  /** Niveau atteint à 50·n·(n − 1) points (même formule que la base). */
  O.level = (xp) => Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp || 0)) / 50)) / 2 + 1e-9));
  O.levelFloor = (n) => 50 * n * (n - 1);
  O.title = (n) => (n >= 30 ? 'Maître' : n >= 20 ? 'Expert' : n >= 15 ? 'Confirmé' : n >= 10 ? 'Initié' : n >= 5 ? 'Apprenti' : 'Débutant');

  /* ---------- messages d'erreur ---------- */
  const MESSAGES = {
    unavailable: 'Le serveur ne répond pas. Vérifiez votre connexion ; si le problème dure, le projet Supabase est peut-être en pause (voir le guide).',
    bad_key: 'La clé Supabase indiquée dans config.js est refusée.',
    not_authenticated: 'Votre session a expiré : reconnectez-vous.',
    no_profile: 'Votre session a expiré : reconnectez-vous.',
    auth: 'Votre session a expiré : reconnectez-vous.',
    invalid_credentials: 'Pseudo ou mot de passe incorrect.',
    user_already_exists: 'Ce pseudo est déjà pris.',
    email_exists: 'Ce pseudo est déjà pris.',
    weak_password: 'Le mot de passe doit faire au moins 8 caractères.',
    long_password: 'Le mot de passe ne doit pas dépasser 72 caractères.',
    over_request_rate_limit: 'Trop de connexions depuis ce réseau : patientez quelques minutes. Si toute une classe s\'inscrit en même temps, l\'administrateur peut relever la limite dans Supabase (voir le guide).',
    over_email_send_rate_limit: 'Trop de tentatives : patientez quelques minutes.',
    signup_disabled: 'Les inscriptions sont fermées sur ce serveur.',
    email_provider_disabled: 'Les comptes par mot de passe sont désactivés dans Supabase (voir le guide).',
    confirm_email: 'La confirmation des e-mails est activée dans Supabase : désactivez « Confirm email » (voir le guide), puis connectez-vous.',
    email_not_confirmed: 'La confirmation des e-mails est activée dans Supabase : désactivez « Confirm email » (voir le guide).',
    email_address_not_authorized: 'La confirmation des e-mails est activée dans Supabase : désactivez « Confirm email » (voir le guide).',
    email_address_invalid: 'Supabase refuse l\'adresse fictive des comptes (voir le guide, « domaine des comptes »).',
    validation_failed: 'Supabase refuse l\'adresse fictive des comptes (voir le guide, « domaine des comptes »).',
    PGRST202: 'La base n\'est pas installée ou pas à jour : lancez le script SQL d\'installation (voir le guide).',
    '42501': 'Accès refusé par la base : reconnectez-vous.',
    not_author: 'Seul l\'auteur de ce module ou un administrateur peut le modifier.',
    bad_module: 'Ce module n\'a pas un format valide.',
    bad_module_id: 'L\'identifiant de ce module n\'est pas valide.',
    module_too_big: 'Ce module dépasse 4 Mo : allégez ses images.',
    unknown_module: 'Ce module n\'existe plus sur le serveur.',
    unknown_user: 'Ce joueur n\'existe plus.',
    bad_opponent: 'Choisissez un autre joueur.',
    bad_questions: 'Ce module n\'a pas assez de questions pour un défi.',
    too_many_challenges: 'Vous avez déjà 20 défis en attente : attendez leurs réponses.',
    expired: 'Trop tard : ce défi a expiré.',
    already_played: 'Vous avez déjà joué ce défi.',
    challenge_closed: 'Ce défi est terminé.',
    unknown_challenge: 'Ce défi n\'existe plus.',
    week_over: 'La semaine est terminée : un nouveau défi vous attend.',
    no_weekly: 'Le défi de la semaine n\'est pas encore prêt.',
    not_started: 'Ce défi n\'a pas été commencé.',
    too_late: 'Le délai pour terminer ce défi est dépassé.',
    duel_busy: 'Vous avez déjà un duel en cours.',
    opponent_busy: 'Ce joueur est déjà en duel.',
    duel_closed: 'Ce duel est terminé.',
    unknown_duel: 'Ce duel n\'existe plus.',
    wrong_password: 'Le mot de passe actuel est incorrect.',
    last_admin: 'Nommez d\'abord un autre administrateur.',
    confirm_mismatch: 'Le pseudo saisi ne correspond pas.',
    not_admin: 'Réservé aux administrateurs.',
    use_delete_me: 'Supprimez votre propre compte depuis les réglages.',
    target_is_admin: 'Retirez d\'abord ses droits d\'administrateur.',
    doc_too_big: 'Ces données sont trop volumineuses pour être enregistrées.',
  };
  O.errorText = (e) => {
    const code = e && e.code;
    if (code === 'not_author' && e.detail) return 'Seul l\'auteur de ce module (' + e.detail + ') ou un administrateur peut le modifier.';
    return MESSAGES[code] || (e && e.message ? 'Erreur du serveur : ' + e.message : 'Erreur inattendue.');
  };
  function fail(code, status, message, detail) {
    const e = new Error(message || code);
    e.code = code; e.status = status || 0; e.detail = detail || '';
    return e;
  }

  /* ---------- requêtes ---------- */
  async function http(path, o = {}) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), o.timeout || 20000) : 0;
    const headers = { apikey: KEY, 'Content-Type': 'application/json' };
    if (o.token) headers.Authorization = 'Bearer ' + o.token;
    let res;
    try {
      res = await fetch(URL_ + path, { method: o.method || 'POST', headers, body: o.body === undefined ? undefined : JSON.stringify(o.body), signal: ctrl ? ctrl.signal : undefined, keepalive: !!o.keepalive, cache: 'no-store', credentials: 'omit' });
    } catch (e) {
      throw fail('unavailable', 0, 'réseau');
    } finally {
      clearTimeout(timer);
    }
    const text = await res.text().catch(() => '');
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    if (res.ok) return data;
    const d = U.isObj(data) ? data : {};
    // Supabase Auth : { error_code, msg } (ou { error, error_description }) ; base : { code, message, details }
    let code = d.error_code || (d.error === 'invalid_grant' ? 'invalid_credentials' : d.error) || null;
    if (!code && typeof d.code === 'string') code = d.code === 'P0001' ? d.message : d.code;
    if (!code && res.status === 401 && /api key/i.test(d.message || '')) code = 'bad_key';
    if ([502, 503, 504, 520, 522, 523, 524, 540, 544].includes(res.status)) code = 'unavailable';
    if (!code) code = res.status === 401 ? 'auth' : 'http_' + res.status;
    throw fail(code, res.status, d.message || d.msg || d.error_description || code, d.details || d.detail || '');
  }

  /* ---------- session ---------- */
  const SKEY = 'ardoise:session:' + (URL_.replace(/^https?:\/\//, '') || 'local');
  const stores = () => { const out = []; try { out.push(localStorage); } catch (e) { /* stockage refusé */ } try { out.push(sessionStorage); } catch (e) { /* idem */ } return out; };
  function readSession() {
    for (const s of stores()) {
      try { const v = JSON.parse(s.getItem(SKEY) || 'null'); if (v && v.access_token && v.refresh_token) return v; } catch (e) { /* entrée illisible */ }
    }
    return null;
  }
  function setSession(r, remember, pseudo) {
    const prev = O.session || {};
    const s = {
      access_token: r.access_token, refresh_token: r.refresh_token,
      expires_at: r.expires_at || Math.floor(Date.now() / 1000) + (r.expires_in || 3600),
      user: { id: (r.user && r.user.id) || (prev.user && prev.user.id), email: (r.user && r.user.email) || (prev.user && prev.user.email) },
      pseudo: pseudo || prev.pseudo || (r.user && r.user.user_metadata && r.user.user_metadata.pseudo) || '',
      remember: remember != null ? !!remember : prev.remember !== false,
    };
    O.session = s;
    for (const st of stores()) { try { st.removeItem(SKEY); } catch (e) { /* idem */ } }
    try { (s.remember ? localStorage : sessionStorage).setItem(SKEY, JSON.stringify(s)); } catch (e) { /* la session reste en mémoire */ }
  }
  function dropSession() {
    O.session = null;
    for (const st of stores()) { try { st.removeItem(SKEY); } catch (e) { /* idem */ } }
  }
  // Un autre onglet a renouvelé ou fermé la session : on reprend la sienne.
  if (CFG && typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === SKEY) { const s = readSession(); if (s) O.session = s; } });

  let refreshing = null;
  async function fresh(force) {
    let s = O.session;
    if (!s) throw fail('not_authenticated', 401);
    const other = readSession();
    if (other && other.expires_at > s.expires_at) s = O.session = other; // renouvelée entre-temps par un autre onglet
    if (!force && s.expires_at * 1000 - Date.now() > 60000) return s;
    if (!refreshing) {
      refreshing = (async () => {
        try {
          const r = await http('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refresh_token } });
          setSession(r, s.remember, s.pseudo);
        } catch (e) {
          const other2 = readSession();
          if (other2 && other2.refresh_token !== s.refresh_token) { O.session = other2; return; }
          if (e.code !== 'unavailable') { dropSession(); A.emit('online-auth'); }
          throw e;
        } finally {
          refreshing = null;
        }
      })();
    }
    await refreshing;
    return O.session;
  }

  /** Appel d'une fonction de la base. o.anon : sans compte ; o.keepalive : envoi possible pendant la fermeture de la page. */
  O.rpc = async function (fn, args, o = {}) {
    if (o.anon) return http('/rest/v1/rpc/' + fn, { body: args || {}, timeout: o.timeout });
    let s = await fresh(false);
    try {
      return await http('/rest/v1/rpc/' + fn, { body: args || {}, token: s.access_token, keepalive: o.keepalive, timeout: o.timeout });
    } catch (e) {
      if (e.status !== 401) throw e;
      s = await fresh(true);
      return http('/rest/v1/rpc/' + fn, { body: args || {}, token: s.access_token, keepalive: o.keepalive, timeout: o.timeout });
    }
  };

  O.signUp = async function (pseudo, password, remember) {
    const r = await http('/auth/v1/signup', { body: { email: O.email(pseudo), password, data: { pseudo } } });
    if (!r || !r.access_token) throw fail('confirm_email', 200);
    setSession(r, remember, pseudo);
  };
  O.signIn = async function (pseudo, password, remember) {
    const r = await http('/auth/v1/token?grant_type=password', { body: { email: O.email(pseudo), password } });
    setSession(r, remember, pseudo);
  };
  /** Déconnexion de cet appareil : la session est oubliée, les données personnelles en cache sont effacées par le stockage. */
  O.signOut = async function () {
    const s = O.session;
    try { await O.flush(true); } catch (e) { /* tant pis */ }
    dropSession();
    if (s) http('/auth/v1/logout?scope=local', { token: s.access_token, timeout: 4000 }).catch(() => {});
  };
  /** Session gardée d'une visite précédente. Renvoie faux s'il faut se connecter. */
  O.restore = async function () {
    const s = readSession();
    if (!s) return false;
    O.session = s;
    try { await fresh(false); } catch (e) { if (e.code !== 'unavailable') return false; O.offline = true; }
    return !!O.session;
  };
  O.info = () => http('/rest/v1/rpc/ard_info', { body: {}, timeout: 12000 });
  O.pseudoFree = (p) => http('/rest/v1/rpc/ard_pseudo_free', { body: { p_pseudo: p }, timeout: 8000 });

  /* ---------- droits sur les modules ---------- */
  /** Le joueur peut-il modifier ce module ? Auteur ou administrateur ; un module pas encore publié est à lui. */
  O.canEdit = function (id) {
    if (!O.active) return true;
    const me = O.me, a = (A.state.authors || {})[id];
    if (!me) return false;
    if (me.is_admin || !a) return true;
    return !!a.id && a.id === me.id;
  };
  O.author = (id) => (A.state.authors || {})[id] || null;

  /* ---------- points ---------- */
  // Les événements (réponse, carte, partie lue, examen) sont regroupés puis envoyés à la base, qui calcule les points.
  // Ils sont gardés sur l'appareil tant qu'ils ne sont pas envoyés (coupure de réseau, fermeture de la page).
  const pendingKey = () => 'ardoise:points:' + SKEY.slice(16) + ':' + ((O.me && O.me.id) || '');
  let pending = {};
  function savePending() { try { localStorage.setItem(pendingKey(), JSON.stringify(pending)); } catch (e) { /* mémoire seulement */ } }
  function loadPending() { try { pending = JSON.parse(localStorage.getItem(pendingKey()) || '{}') || {}; } catch (e) { pending = {}; } }
  let flushTimer = 0;
  function later(ms) { clearTimeout(flushTimer); flushTimer = setTimeout(() => O.flush(), ms); }
  O.award = function (moduleId, ev) {
    if (!O.active || !moduleId) return;
    const p = pending[moduleId] || (pending[moduleId] = { ev: [], st: false });
    if (ev) p.ev.push(ev);
    p.st = true;
    savePending();
    later(p.ev.length >= 40 ? 50 : 5000);
  };
  /** La progression d'un module a changé : sa maîtrise sera envoyée avec les prochains points. */
  O.touch = function (moduleId) {
    if (!O.active || !moduleId || !A.state.modules[moduleId]) return;
    const p = pending[moduleId] || (pending[moduleId] = { ev: [], st: false });
    if (p.st && !p.ev.length) return;
    p.st = true;
    savePending();
    later(12000);
  };
  /** Maîtrise envoyée au classement. Les cartes « déjà connues » ou « ignorées » n'y changent rien : seules comptent
      les cartes réellement apprises (niveau 6 et plus), sur toutes les cartes du module. */
  O.mastery = function (mod) {
    const s = A.stats.module(mod);
    const total = s.cards.all + s.ex.total;
    const value = total ? (s.cards.proven + s.ex.ok) / total : s.course.total ? s.course.read / s.course.total : 0;
    return { mastery: Math.round(value * 1000) / 1000, detail: { cards: [s.cards.proven, s.cards.all], ex: [s.ex.ok, s.ex.total], course: [s.course.read, s.course.total] } };
  };
  let flushing = null;
  O.flush = function (keepalive) {
    if (!O.active || !O.session) return Promise.resolve();
    if (flushing) return flushing;
    clearTimeout(flushTimer);
    flushing = (async () => {
      for (const id of Object.keys(pending)) {
        const p = pending[id];
        if (!p.ev.length && !p.st) { delete pending[id]; continue; }
        const mod = A.state.modules[id];
        const batch = p.ev.slice(0, 80);
        try {
          const r = await O.rpc('ard_award', { p_module: id, p_events: batch, p_stats: mod ? O.mastery(mod) : null }, { keepalive });
          p.ev.splice(0, batch.length);
          p.st = false;
          if (!p.ev.length) delete pending[id];
          if (O.me && r) {
            const before = O.me.level;
            O.me.xp = r.xp; O.me.level = r.level;
            A.emit('online-xp', { added: r.added, module: id, xp: r.xp, level: r.level, levelUp: r.level > before });
          }
        } catch (e) {
          if (e.code === 'unknown_module') { delete pending[id]; continue; }
          if (e.code === 'unavailable' || e.status === 401) break;
          console.warn('Points non enregistrés', id, e);
          delete pending[id];
        }
      }
      savePending();
      if (Object.values(pending).some((p) => p.ev.length)) later(30000);
    })().finally(() => { flushing = null; });
    return flushing;
  };

  /* ---------- présence, invitations, notifications ---------- */
  let pingTimer = 0;
  O.ping = async function () {
    if (!O.active || !O.session) return null;
    try {
      const p = await O.rpc('ard_ping', {}, { timeout: 12000 });
      O.lastPing = p;
      if (O.offline) { O.offline = false; A.emit('sync'); }
      // points gagnés sans passer par ce navigateur (défi relevé par l'adversaire, duel, défi de la semaine)
      if (O.me && p && typeof p.xp === 'number' && p.xp !== O.me.xp) {
        const before = O.me.level || O.level(O.me.xp);
        O.me.xp = p.xp; O.me.level = O.level(p.xp);
        A.emit('online-xp', { added: 0, module: null, xp: O.me.xp, level: O.me.level, levelUp: O.me.level > before });
      }
      A.emit('online-ping', p);
      return p;
    } catch (e) {
      if (e.code === 'unavailable' && !O.offline) { O.offline = true; A.emit('sync'); }
      return null;
    }
  };
  O.start = function () {
    O.active = true;
    loadPending();
    clearInterval(pingTimer);
    pingTimer = setInterval(() => { if (document.visibilityState !== 'hidden') O.ping(); }, 20000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') O.flush(true);
      else { O.ping(); if (A.store.syncNow) A.store.syncNow(); }
    });
    window.addEventListener('pagehide', () => O.flush(true));
    setTimeout(() => O.ping(), 400);
    if (Object.keys(pending).length) later(3000);
  };

  /** Graine aléatoire pour tirer les questions d'un défi. */
  O.seed = () => {
    try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % 2000000000; } catch (e) { return Math.floor(Math.random() * 2000000000); }
  };
  /** Questions utilisables en défi : celles que l'appli corrige seule (pas les questions ouvertes). */
  O.contestable = (mod) => mod.exercises.filter((q) => q.type !== 'open');
})((globalThis.A = globalThis.A || {}));
