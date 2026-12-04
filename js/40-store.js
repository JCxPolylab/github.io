/* Ardoise — état de l'appli et enregistrement.
   Trois modes, choisis au démarrage :
   - « local »  : fichier autonome ou page sans compte → IndexedDB du navigateur (repli : localStorage, puis mémoire) ;
   - « cloud »  : page publiée dans Claude avec la capacité « db » → modules partagés dans la collection `modules`,
                   progression privée de chaque personne sous `data/users/<id>/`, synchronisées entre appareils ;
   - « online » : site en ligne avec config.js (Supabase, voir 41-online.js) → comptes par pseudo, modules partagés
                   (chacun modifie les siens), progression synchronisée, copie de travail sur l'appareil. */
(function (A) {
  'use strict';
  const U = A.util, S = A.schema;
  const St = (A.store = {});

  // typing : pendant la mémorisation, faire écrire la réponse des cartes qui s'y prêtent (false : elles se retournent)
  const DEFAULTS = { theme: 'auto', goal: 20, newCards: 5, reviewMax: 25, practiceSize: 10, typing: true, name: '', seeded: false, textSize: 'm' };
  const state = (A.state = {
    ready: false,
    mode: 'local',          // 'local' | 'cloud' | 'online'
    needLogin: false,       // en ligne : aucun joueur connecté
    needSetup: false,       // en ligne : config.js à compléter
    authors: {},            // en ligne : id de module -> { id, pseudo } de son auteur
    storage: 'memory',      // détail du stockage local : 'idb' | 'ls' | 'memory'
    userCloud: false,       // la progression est-elle synchronisée ?
    readOnlyModules: false, // page partagée : seuls le propriétaire et les éditeurs modifient les modules
    modules: {},
    progress: {},
    activity: { days: {} },
    settings: Object.assign({}, DEFAULTS),
    sync: { slow: false, confirmed: true, error: null },
    issues: {},             // id de module -> éléments ignorés ou corrigés à la lecture (modules écrits directement dans la base)
    unreadable: {},         // id de document -> raisons pour lesquelles il n'a pas pu être lu comme un module
  });
  A.caps = { host: false, db: null, user: null, downloads: null, sample: null, desktop: null };

  /* ---------- stockage local clé → valeur ---------- */
  const LS_PREFIX = 'ardoise:';
  const local = {
    kind: 'memory', db: null, mem: new Map(),
    async init() {
      try {
        if (typeof indexedDB === 'undefined' || !indexedDB) throw new Error('indisponible');
        this.db = await new Promise((resolve, reject) => {
          const req = indexedDB.open('ardoise', 1);
          const timer = setTimeout(() => reject(new Error('délai dépassé')), 4000);
          req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
          req.onsuccess = () => { clearTimeout(timer); resolve(req.result); };
          req.onerror = () => { clearTimeout(timer); reject(req.error || new Error('erreur')); };
          req.onblocked = () => { clearTimeout(timer); reject(new Error('bloqué')); };
        });
        this.kind = 'idb';
        return;
      } catch (e) { this.db = null; }
      try {
        localStorage.setItem(LS_PREFIX + 'test', '1');
        localStorage.removeItem(LS_PREFIX + 'test');
        this.kind = 'ls';
      } catch (e) { this.kind = 'memory'; }
    },
    tx(mode, fn) {
      return new Promise((resolve, reject) => {
        const t = this.db.transaction('kv', mode);
        const out = fn(t.objectStore('kv'));
        t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('transaction annulée'));
      });
    },
    async all() {
      const out = new Map();
      if (this.kind === 'idb') {
        await new Promise((resolve, reject) => {
          const t = this.db.transaction('kv', 'readonly');
          const req = t.objectStore('kv').openCursor();
          req.onsuccess = () => { const c = req.result; if (c) { out.set(String(c.key), c.value); c.continue(); } };
          t.oncomplete = resolve;
          t.onerror = () => reject(t.error);
        });
      } else if (this.kind === 'ls') {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(LS_PREFIX)) { try { out.set(k.slice(LS_PREFIX.length), JSON.parse(localStorage.getItem(k))); } catch (e) { /* entrée illisible ignorée */ } }
        }
      } else for (const [k, v] of this.mem) out.set(k, v);
      return out;
    },
    async set(key, value) {
      if (this.kind === 'idb') return this.tx('readwrite', (s) => s.put(value, key));
      if (this.kind === 'ls') return localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
      this.mem.set(key, value);
    },
    async del(key) {
      if (this.kind === 'idb') return this.tx('readwrite', (s) => s.delete(key));
      if (this.kind === 'ls') return localStorage.removeItem(LS_PREFIX + key);
      this.mem.delete(key);
    },
    async get(key) {
      if (this.kind === 'idb') return new Promise((resolve, reject) => { const r = this.db.transaction('kv', 'readonly').objectStore('kv').get(key); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
      if (this.kind === 'ls') { try { const v = localStorage.getItem(LS_PREFIX + key); return v == null ? undefined : JSON.parse(v); } catch (e) { return undefined; } }
      return this.mem.get(key);
    },
  };

  /* Plusieurs onglets ouverts sur la même appli locale : chacun prévient les autres de ce qu'il enregistre. */
  let channel = null;
  try { if (typeof BroadcastChannel === 'function') channel = new BroadcastChannel('ardoise'); } catch (e) { channel = null; }
  if (channel) {
    channel.onmessage = async (ev) => {
      const key = ev.data && ev.data.key;
      if (!key || !state.ready || St.pending(key) || state.mode === 'online') return; // en ligne, chaque onglet se synchronise avec le serveur
      const isMod = key.startsWith('mod:');
      if ((isMod && state.mode === 'cloud') || (!isMod && state.userCloud)) return;
      let value;
      try { value = await local.get(key); } catch (e) { return; }
      if (isMod) {
        const id = key.slice(4);
        if (value === undefined) delete state.modules[id];
        else { const rep = S.normalizeModule(value); if (rep.module) { rep.module.id = id; state.modules[id] = rep.module; } }
        A.emit('modules');
      } else if (value === undefined) {
        if (key.startsWith('u:p-')) { delete state.progress[key.slice(4)]; A.emit('user', ['progress']); }
      } else { const kind = applyUserDoc(key.slice(2), value); if (kind) A.emit('user', [kind]); }
    };
  }

  /* ---------- nuage (capacité db de la page publiée) ---------- */
  let cdb = null, uid = null, userCloudBroken = false;
  // un document de la base ne dépasse pas 256 Kio : au-delà de MAX_DOC octets, le module est découpé en morceaux de CHUNK caractères
  // (60 000 caractères restent sous la limite même avec des caractères de trois octets)
  const CHUNK = 60000, MAX_DOC = 220000;
  const chunkInfo = {}; // id -> { n, rev }

  async function cloudPutModule(mod) {
    const ref = cdb.doc('modules/' + mod.id);
    const json = JSON.stringify(mod);
    const prev = (chunkInfo[mod.id] || {}).n || 0;
    let n = 0, rev = null;
    if (U.byteLen(json) <= MAX_DOC) await ref.set(U.clone(mod));
    else {
      n = Math.ceil(json.length / CHUNK);
      rev = U.uid('r');
      for (let i = 0; i < n; i++) await ref.collection('chunks').doc('c' + i).set({ i, rev, s: json.slice(i * CHUNK, (i + 1) * CHUNK) });
      const head = { format: S.FORMAT, version: S.VERSION, id: mod.id, title: mod.title, _chunks: n, _rev: rev, updatedAt: mod.updatedAt || Date.now() };
      for (const k of ['subject', 'level', 'description', 'icon', 'color']) if (mod[k]) head[k] = mod[k];
      await ref.set(head);
    }
    for (let i = n; i < prev; i++) await ref.collection('chunks').doc('c' + i).delete();
    chunkInfo[mod.id] = { n, rev };
  }
  async function cloudDelModule(id) {
    const ref = cdb.doc('modules/' + id);
    const n = (chunkInfo[id] || {}).n || 0;
    await ref.delete();
    for (let i = 0; i < n; i++) await ref.collection('chunks').doc('c' + i).delete();
    delete chunkInfo[id];
  }
  async function cloudReadChunks(id, head) {
    const ref = cdb.doc('modules/' + id);
    const parts = await Promise.all(Array.from({ length: head._chunks }, (_, i) => ref.collection('chunks').doc('c' + i).get()));
    let json = '';
    for (const p of parts) {
      const d = p.exists ? p.data() : null;
      if (!d || d.rev !== head._rev) throw new Error('morceaux incomplets');
      json += d.s;
    }
    return JSON.parse(json);
  }

  const VALID_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
  /* Un module écrit directement dans la base (par Claude, par exemple) n'est pas passé par l'écran d'import :
     on garde ce que sa lecture a ignoré ou corrigé pour le signaler dans l'appli. */
  function noteIssues(id, list) {
    const before = JSON.stringify(state.issues[id] || []);
    if (list.length) state.issues[id] = list.slice(0, 40); else delete state.issues[id];
    return before !== JSON.stringify(state.issues[id] || []);
  }
  function noteUnreadable(id, reasons) {
    const list = (reasons && reasons.length ? reasons : ['contenu illisible']).slice(0, 3);
    const same = JSON.stringify(state.unreadable[id] || null) === JSON.stringify(list);
    state.unreadable[id] = list;
    if (state.modules[id]) { delete state.modules[id]; return true; }
    return !same;
  }
  async function onModulesSnap(snap) {
    let changed = false;
    for (const ch of snap.docChanges()) {
      const id = ch.doc.id;
      if (ch.type === 'removed') {
        if (state.unreadable[id] || state.issues[id]) { delete state.unreadable[id]; delete state.issues[id]; changed = true; }
        if (!VALID_ID.test(id) || St.pending('mod:' + id)) continue;
        if (state.modules[id]) { delete state.modules[id]; delete chunkInfo[id]; changed = true; }
        continue;
      }
      if (!VALID_ID.test(id)) {
        console.warn('Module ignoré : identifiant de document non conforme', id);
        if (!state.unreadable[id]) { state.unreadable[id] = ['identifiant de document non conforme (minuscules, chiffres et tirets attendus)']; changed = true; }
        continue;
      }
      if (St.pending('mod:' + id)) continue; // une écriture locale plus récente est en attente
      let raw = U.clone(ch.doc.data()); // les instantanés de la base sont figés : on travaille sur une copie
      try {
        if (raw && raw._chunks) {
          const known = chunkInfo[id];
          if (known && known.rev === raw._rev && state.modules[id]) continue;
          const head = raw;
          raw = await cloudReadChunks(id, head);
          chunkInfo[id] = { n: head._chunks, rev: head._rev };
        } else chunkInfo[id] = { n: 0, rev: null };
        const rep = S.normalizeModule(raw);
        if (!rep.module) {
          console.warn('Module illisible dans la base :', id, rep.errors);
          if (noteUnreadable(id, rep.errors)) changed = true;
          continue;
        }
        rep.module.id = id;
        if (state.unreadable[id]) { delete state.unreadable[id]; changed = true; }
        if (noteIssues(id, S.alterations(rep))) changed = true;
        if (JSON.stringify(state.modules[id]) !== JSON.stringify(rep.module)) { state.modules[id] = rep.module; changed = true; }
      } catch (e) {
        console.warn('Module non chargé :', id, e);
        if (noteUnreadable(id, ['contenu incomplet ou illisible'])) changed = true;
      }
    }
    state.sync.confirmed = !snap.metadata || !snap.metadata.fromCache;
    if (changed) A.emit('modules');
  }
  function replaceIn(target, src) {
    for (const k in target) delete target[k];
    Object.assign(target, src);
  }
  function applyUserDoc(docId, data) {
    if (docId === 'settings') { replaceIn(state.settings, Object.assign({}, DEFAULTS, data)); return 'settings'; }
    if (docId === 'activity') { replaceIn(state.activity, Object.assign({ days: {} }, data)); return 'activity'; }
    if (docId.startsWith('p-')) {
      const id = docId.slice(2);
      const p = normalizeProgress(data);
      if (state.progress[id]) replaceIn(state.progress[id], p); else state.progress[id] = p;
      return 'progress';
    }
    return null;
  }
  function onUserSnap(snap) {
    const kinds = new Set();
    for (const ch of snap.docChanges()) {
      const docId = ch.doc.id;
      if (St.pending('u:' + docId)) continue;
      if (ch.type === 'removed') {
        if (docId.startsWith('p-') && state.progress[docId.slice(2)]) { delete state.progress[docId.slice(2)]; kinds.add('progress'); }
        continue;
      }
      const k = applyUserDoc(docId, U.clone(ch.doc.data()));
      if (k) kinds.add(k);
    }
    if (kinds.size) A.emit('user', [...kinds]);
  }

  function subscribeCloud() {
    return new Promise((resolve) => {
      const personal = !!uid && !userCloudBroken; // un simple lecteur garde sa progression sur l'appareil
      let gotMods = false, gotUser = !personal;
      const slow = setTimeout(() => { state.sync.slow = true; A.emit('sync'); }, 10000);
      // les modules sont là mais pas encore la progression : on ouvre l'appli, la progression s'affichera à son arrivée
      setTimeout(() => { if (gotMods && !gotUser) { gotUser = true; done(); } }, 12000);
      const done = () => { if (gotMods && gotUser) { clearTimeout(slow); if (state.sync.slow) { state.sync.slow = false; A.emit('sync'); } resolve(); } };
      const fail = (what) => (e) => {
        console.warn('Abonnement interrompu (' + what + ')', e);
        state.sync.error = (e && e.code) || 'unavailable';
        A.emit('sync');
        if (what === 'modules') gotMods = true; else gotUser = true;
        done();
      };
      cdb.collection('modules').onSnapshot((snap) => { onModulesSnap(snap).then(() => { gotMods = true; done(); }); }, fail('modules'));
      if (personal) cdb.collection('data/users/' + uid).onSnapshot((snap) => { onUserSnap(snap); gotUser = true; done(); }, fail('user'));
    });
  }

  /* ---------- en ligne (Supabase) ---------- */
  // Les modules et les données personnelles sont gardés sur l'appareil (clés « o:… ») : l'appli s'ouvre aussitôt,
  // même sans réseau, puis se met à jour depuis le serveur. Les modules par révision, les données personnelles par date.
  const revs = {};          // id de module -> révision confirmée par le serveur
  let ouid = null;          // joueur connecté
  let docSince = null;      // date (serveur) de la dernière lecture des données personnelles
  const okey = (key) => 'o:' + ouid + ':' + key;
  const OMOD = 'o:mod:';

  /** Fusion de deux états de progression du même module (appareil et serveur) : on garde le plus récent de chaque élément.
      « reset » marque une réinitialisation : ce qui est plus ancien est oublié des deux côtés. */
  function mergeProgress(a, b) {
    a = normalizeProgress(a); b = normalizeProgress(b);
    const reset = Math.max(+a.reset || 0, +b.reset || 0);
    const keep = (t) => (+t || 0) > reset || !reset;
    const out = normalizeProgress({});
    if (reset) out.reset = reset;
    for (const src of [a, b]) for (const k in src.course) if (keep(src.course[k]) && (!out.course[k] || src.course[k] < out.course[k])) out.course[k] = src.course[k];
    for (const src of [a, b]) for (const k in src.ex) {
      const v = src.ex[k], cur = out.ex[k];
      if (!U.isObj(v) || !keep(v.last)) continue;
      if (!cur || (+v.last || 0) > (+cur.last || 0)) out.ex[k] = v;
    }
    // Cartes : deux choses indépendantes. Les réponses (niveau, échéance, compteurs) viennent du côté qui a répondu
    // en dernier (« last ») ; la marque « déjà connue » ou « ignorée » vient du côté qui l'a choisie en dernier (« mAt »),
    // même si l'on a répondu depuis sur un autre appareil qui ne la connaissait pas encore.
    for (const k of new Set(Object.keys(a.cards).concat(Object.keys(b.cards)))) {
      const sides = [a.cards[k], b.cards[k]].filter(U.isObj);
      let base = null, marked = null;
      for (const v of sides) {
        if (keep(v.last) && (!base || (+v.last || 0) > (+base.last || 0))) base = v;
        if (+v.mAt && keep(v.mAt) && (!marked || +v.mAt > +marked.mAt)) marked = v;
      }
      if (!base && !marked) continue;
      const e = Object.assign({}, base || { lvl: 0, due: 0, ok: 0, ko: 0 });
      delete e.mark; delete e.mAt;
      if (marked) { e.mAt = +marked.mAt; if (marked.mark === 'known' || marked.mark === 'ignored') e.mark = marked.mark; }
      out.cards[k] = e;
    }
    const seen = new Set();
    out.exams = a.exams.concat(b.exams).filter((e) => U.isObj(e) && keep(e.at) && !seen.has(e.at) && seen.add(e.at)).sort((x, y) => x.at - y.at).slice(-60);
    const sides = [a, b].filter((p) => (+p.reset || 0) === reset);
    out.time = Math.max(0, ...sides.map((p) => p.time || 0));
    out.last = Math.max(a.last || 0, b.last || 0);
    out.pos = (a.last || 0) >= (b.last || 0) ? a.pos || b.pos : b.pos || a.pos;
    if (!out.pos) delete out.pos;
    // cases décochées dans les filtres (types, thèmes, états) : le dernier choix l'emporte, en bloc
    const sel = [a.sel, b.sel].filter((x) => U.isObj(x) && keep(x.at)).sort((x, y) => (+y.at || 0) - (+x.at || 0))[0];
    if (sel) out.sel = sel; else delete out.sel;
    return out;
  }
  St.mergeProgress = mergeProgress; // fonction pure, vérifiée par les tests
  function mergeActivity(a, b) {
    const days = Object.assign({}, (b && b.days) || {});
    for (const k in (a && a.days) || {}) { const d = a.days[k]; if (!days[k] || (d.n || 0) + (d.s || 0) > (days[k].n || 0) + (days[k].s || 0)) days[k] = d; }
    return { days };
  }
  const stable = (v) => (Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : U.isObj(v) ? '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}' : JSON.stringify(v));
  const sameJSON = (x, y) => stable(x) === stable(y);

  /** Modules nouveaux ou modifiés sur le serveur ; ceux qui ont disparu ; l'auteur de chacun. */
  async function syncModules() {
    const O = A.online;
    let changed = false;
    for (let round = 0; round < 40; round++) {
      const known = {};
      for (const id in revs) known[id] = revs[id];
      const res = await O.rpc('ard_modules_sync', { p_known: known });
      state.authors = U.isObj(res.authors) ? res.authors : {};
      for (const row of res.changed || []) {
        const id = row.id;
        if (St.pending('mod:' + id)) { revs[id] = row.rev; continue; }
        const rep = S.normalizeModule(row.data);
        revs[id] = row.rev;
        if (!rep.module) { console.warn('Module illisible sur le serveur :', id, rep.errors); noteUnreadable(id, rep.errors); changed = true; continue; }
        rep.module.id = id;
        delete state.unreadable[id];
        if (!sameJSON(state.modules[id], rep.module)) { state.modules[id] = rep.module; changed = true; }
        local.set(OMOD + id, { rev: row.rev, data: rep.module }).catch(() => {});
      }
      for (const id of res.gone || []) {
        delete revs[id];
        local.del(OMOD + id).catch(() => {});
        if (St.pending('mod:' + id)) continue;
        if (state.modules[id]) { delete state.modules[id]; changed = true; }
      }
      if (!res.more) break;
    }
    if (changed) A.emit('modules');
  }
  /** Données personnelles (réglages, activité, progression) modifiées depuis la dernière lecture ; fusion avec l'appareil. */
  async function syncDocs(first) {
    const O = A.online;
    const since = docSince ? new Date(new Date(docSince).getTime() - 5000).toISOString() : null; // léger recouvrement
    const res = await O.rpc('ard_docs_get', { p_since: since });
    const kinds = new Set();
    for (const d of res.docs || []) {
      const key = 'u:' + d.key;
      if (St.pending(key)) continue;
      let value = d.doc, push = false;
      if (d.key === 'activity') { value = mergeActivity(state.activity, d.doc); push = !sameJSON(value, d.doc); }
      else if (d.key.startsWith('p-')) { const id = d.key.slice(2); value = mergeProgress(state.progress[id], d.doc); push = !sameJSON(value, normalizeProgress(d.doc)); }
      const k = applyUserDoc(d.key, U.clone(value));
      if (k) kinds.add(k);
      local.set(okey(key), value).catch(() => {});
      if (push) schedule(key, () => (d.key === 'activity' ? state.activity : state.progress[d.key.slice(2)]), 1500);
    }
    if (first) {
      // ce qui n'existe que sur l'appareil (enregistré hors ligne) part vers le serveur
      const onServer = new Set(res.keys || []);
      for (const id in state.progress) if (!onServer.has('p-' + id)) St.saveProg(id);
      if (!onServer.has('activity') && Object.keys(state.activity.days).length) schedule('u:activity', () => state.activity, 1500);
      if (!onServer.has('settings') && state.settings.seeded) schedule('u:settings', () => state.settings, 1500);
    }
    docSince = res.now;
    local.set(okey('sync'), { docSince }).catch(() => {});
    if (kinds.size) A.emit('user', [...kinds]);
  }
  let syncing = null;
  /** Mise à jour depuis le serveur (retour sur l'onglet, intervalle régulier). */
  St.syncNow = function () {
    if (state.mode !== 'online' || !ouid || syncing) return syncing || Promise.resolve();
    syncing = Promise.all([syncModules(), syncDocs(false)])
      .then(() => { if (state.sync.error === 'unavailable') { state.sync.error = null; A.emit('sync'); } })
      .catch((e) => { if (e && e.code === 'unavailable') { state.sync.error = 'unavailable'; A.emit('sync'); } else console.warn('Synchronisation interrompue', e); })
      .finally(() => { syncing = null; });
    return syncing;
  };
  /** Le joueur peut-il modifier (ou supprimer) ce module ? */
  St.canEdit = (id) => !state.readOnlyModules && (state.mode !== 'online' || A.online.canEdit(id));

  async function writeOnline(key, isMod, id, value) {
    const O = A.online;
    if (isMod) {
      // copie de travail marquée « à envoyer » : si la page se ferme avant la réponse du serveur, l'envoi reprendra
      await local.set(OMOD + id, value === undefined ? { rev: revs[id] || 0, deleted: true, dirty: true } : { rev: revs[id] || 0, data: U.clone(value), dirty: true }).catch(() => {});
      try {
        if (value === undefined) {
          await O.rpc('ard_module_delete', { p_id: id });
          delete revs[id]; delete state.authors[id];
          await local.del(OMOD + id).catch(() => {});
        } else {
          const r = await O.rpc('ard_module_put', { p_module: U.clone(value) });
          revs[id] = r.rev;
          if (!state.authors[id] || r.created) state.authors[id] = { id: r.author, pseudo: r.author === (O.me && O.me.id) ? O.me.pseudo : (state.authors[id] || {}).pseudo || '' };
          await local.set(OMOD + id, { rev: r.rev, data: U.clone(value) }).catch(() => {});
        }
      } catch (e) {
        if (e && e.code !== 'unavailable') {
          // refus définitif (droits, taille) : on oublie la copie locale, le serveur fait foi
          delete revs[id];
          await local.del(OMOD + id).catch(() => {});
          setTimeout(() => St.syncNow(), 300);
        }
        throw e;
      }
      return;
    }
    await (value === undefined ? local.del(okey(key)) : local.set(okey(key), U.clone(value))).catch(() => {});
    if (value === undefined) await O.rpc('ard_doc_delete', { p_key: id });
    else await O.rpc('ard_doc_put', { p_key: id, p_doc: U.clone(value) });
  }

  async function initOnline() {
    const O = A.online;
    state.mode = 'online';
    state.userCloud = true;
    await local.init();
    state.storage = local.kind;
    if (O.configError) { state.needSetup = true; return; }
    if (!(await O.restore())) { state.needLogin = true; return; }
    ouid = O.session.user.id;
    // copie de travail de l'appareil : modules partagés et données de ce joueur
    const all = await local.all().catch(() => new Map());
    const dirty = [];
    for (const [key, value] of all) {
      if (key.startsWith(OMOD) && U.isObj(value)) {
        const id = key.slice(OMOD.length);
        if (value.dirty) dirty.push([id, value]);
        if (value.deleted) continue;
        const rep = S.normalizeModule(value.data);
        if (!rep.module) continue;
        rep.module.id = id;
        state.modules[id] = rep.module;
        if (value.rev) revs[id] = value.rev;
      } else if (key.startsWith('o:' + ouid + ':u:')) applyUserDoc(key.slice(('o:' + ouid + ':u:').length), value);
      else if (key === okey('sync') && U.isObj(value)) docSince = value.docSince || null;
      else if (/^o:[0-9a-f-]{36}:/.test(key) && !key.startsWith('o:' + ouid + ':')) local.del(key).catch(() => {}); // données d'un autre joueur sur cet appareil
    }
    for (const [id, v] of dirty) schedule('mod:' + id, () => state.modules[id], 800);
    try {
      O.me = await O.rpc('ard_me', { p_pseudo: O.session.pseudo || null });
    } catch (e) {
      if (e.code !== 'unavailable') { state.needLogin = true; return; }
      O.offline = true;
      const cached = await local.get(okey('me')).catch(() => null);
      if (!cached) { state.needLogin = true; state.loginError = e; return; }
      O.me = cached;
    }
    local.set(okey('me'), O.me).catch(() => {});
    if (!O.offline) {
      try {
        await Promise.race([Promise.all([syncModules(), syncDocs(true)]), new Promise((_, ko) => setTimeout(() => ko(Object.assign(new Error('lent'), { code: 'unavailable' })), 20000))]);
      } catch (e) {
        console.warn('Première synchronisation incomplète', e);
        if (e.code === 'unavailable') { O.offline = true; state.sync.error = 'unavailable'; }
      }
    } else state.sync.error = 'unavailable';
    O.start();
    setInterval(() => { if (document.visibilityState !== 'hidden') St.syncNow(); }, 90000);
  }
  /** Déconnexion : la session et les données personnelles gardées sur l'appareil sont effacées. */
  St.signOut = async function () {
    await St.flush().catch(() => {});
    await A.online.signOut();
    try { for (const key of (await local.all()).keys()) if (ouid && key.startsWith('o:' + ouid + ':')) await local.del(key); } catch (e) { /* rien à effacer */ }
  };

  /* ---------- file d'écriture : une écriture à la fois par document, rafales regroupées ---------- */
  const queue = new Map();
  const RETRY = { unavailable: [1500, 8000], resource_exhausted: [6000, 20000] }; // délais des nouveaux essais (ms)
  const NO_RETRY = ['invalid_argument', 'transform_error', 'quota_exceeded', 'QuotaExceededError', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed'];
  St.pending = (key) => { const q = queue.get(key); return !!q && (q.dirty || q.running); };
  function schedule(key, getter, delay = 700) {
    let q = queue.get(key);
    if (!q) queue.set(key, (q = { dirty: false, running: false, timer: 0, tries: 0, wait: 0 }));
    q.get = getter;
    q.dirty = true;
    if (q.running) return;
    clearTimeout(q.timer);
    q.timer = setTimeout(() => flushKey(key), delay);
  }
  async function flushKey(key) {
    const q = queue.get(key);
    if (!q || q.running || !q.dirty) return;
    clearTimeout(q.timer);
    q.running = true;
    q.dirty = false;
    try {
      await write(key, q.get());
      q.tries = 0;
      failing.delete(key);
      syncState();
    } catch (e) {
      const code = (e && e.code) || (e && e.name) || 'erreur';
      // base momentanément indisponible ou trop sollicitée : on réessaie plus tard, sans alerter ; les autres refus sont définitifs
      const plan = state.mode === 'online' ? (code === 'unavailable' ? [2000, 8000, 20000, 45000] : null)
        : state.mode !== 'cloud' || NO_RETRY.includes(code) ? null : RETRY[code] || RETRY.unavailable;
      if (plan && q.tries < plan.length) {
        q.wait = Math.round(plan[q.tries++] * (1 + Math.random() * 0.4));
        q.dirty = true;
      } else { q.tries = 0; onWriteError(key, code, e); }
      failing.set(key, code);
      syncState();
    }
    q.running = false;
    if (q.dirty) { q.timer = setTimeout(() => flushKey(key), q.wait || 250); q.wait = 0; }
    else queue.delete(key);
  }
  St.flush = () => Promise.all([...queue.keys()].map((k) => flushKey(k)));
  /* documents dont le dernier enregistrement a échoué (nouvel essai en attente ou refus définitif) : c'est ce que montre le témoin de synchronisation */
  const failing = new Map();
  function syncState() {
    const err = failing.size ? failing.values().next().value : null;
    if (state.sync.error !== err) { state.sync.error = err; A.emit('sync'); }
  }

  async function write(key, value) {
    const isMod = key.startsWith('mod:');
    const id = key.slice(key.indexOf(':') + 1);
    if (state.mode === 'online') return writeOnline(key, isMod, id, value);
    if (isMod && state.mode === 'cloud') return value === undefined ? cloudDelModule(id) : cloudPutModule(value);
    if (!isMod && state.userCloud && !userCloudBroken) {
      const ref = cdb.doc('data/users/' + uid + '/' + id);
      try {
        return await (value === undefined ? ref.delete() : ref.set(U.clone(value)));
      } catch (e) {
        if (e && (e.code === 'invalid_argument' || e.code === 'not_granted' || e.code === 'revoked')) {
          // accès en lecture seule : la progression reste sur cet appareil
          userCloudBroken = true;
          state.userCloud = false;
          A.emit('store-error', { kind: 'user-local', message: 'Votre progression est enregistrée sur cet appareil uniquement (accès en lecture seule à la page partagée).' });
        } else throw e;
      }
    }
    await (value === undefined ? local.del(key) : local.set(key, U.clone(value)));
    if (channel) { try { channel.postMessage({ key }); } catch (e) { /* onglet seul */ } }
  }
  const warned = {};
  function onWriteError(key, code, e) {
    console.warn('Enregistrement impossible', key, code, e);
    let message;
    if (state.mode === 'online') {
      if (code === 'unavailable') message = key.startsWith('mod:') ? 'Le module n\'a pas pu être publié : le serveur ne répond pas. Il le sera dès son retour, si la page reste ouverte.' : 'Le serveur ne répond pas : votre progression est gardée sur cet appareil et sera envoyée plus tard.';
      else message = (key.startsWith('mod:') ? 'Module non publié. ' : 'Enregistrement refusé. ') + A.online.errorText(e);
    } else if (code === 'quota_exceeded' || code === 'QuotaExceededError') message = 'Espace de stockage plein : supprimez des modules ou allégez leurs images, puis réessayez.';
    else if (key.startsWith('mod:')) message = state.mode === 'cloud' ? 'Ce module n\'a pas pu être enregistré. Vérifiez votre connexion ou vos droits sur la page.' : 'Ce module n\'a pas pu être enregistré dans le navigateur.';
    else message = 'Votre progression n\'a pas pu être enregistrée. Exportez une sauvegarde depuis les réglages pour ne rien perdre.';
    if (warned[message]) return;
    warned[message] = true;
    setTimeout(() => delete warned[message], 30000);
    A.emit('store-error', { kind: code, message });
  }

  /* ---------- progression ---------- */
  function normalizeProgress(p) {
    p = U.isObj(p) ? p : {};
    // sel : ce qui est décoché dans les filtres des onglets Exercices, Examen et Mémoriser ({ at, ex, exam, memo })
    return { v: 1, course: U.isObj(p.course) ? p.course : {}, cards: U.isObj(p.cards) ? p.cards : {}, ex: U.isObj(p.ex) ? p.ex : {}, exams: Array.isArray(p.exams) ? p.exams : [], time: +p.time || 0, last: +p.last || 0, pos: U.isObj(p.pos) ? p.pos : undefined, sel: U.isObj(p.sel) ? p.sel : undefined, reset: +p.reset || undefined };
  }
  St.prog = (id) => state.progress[id] || (state.progress[id] = normalizeProgress());
  St.saveProg = (id) => {
    schedule('u:p-' + id, () => state.progress[id], state.mode === 'online' ? 2500 : 700);
    if (state.mode === 'online') A.online.touch(id);
  };
  St.resetProgress = function (id) {
    if (state.mode === 'online') {
      state.progress[id] = normalizeProgress({ reset: Date.now() });
      schedule('u:p-' + id, () => state.progress[id], 50);
      A.online.touch(id);
      A.emit('user', ['progress']);
      return;
    }
    delete state.progress[id];
    schedule('u:p-' + id, () => state.progress[id], 50);
    A.emit('user', ['progress']);
  };
  St.saveSettings = () => { schedule('u:settings', () => state.settings, 300); A.emit('settings'); };

  /** Journal d'activité : une réponse donnée (bonne ou non) et le temps passé. */
  St.record = function (moduleId, ok, sec) {
    const now = Date.now(), key = U.dayKey(now);
    const d = state.activity.days[key] || (state.activity.days[key] = { n: 0, ok: 0, s: 0 });
    const t = U.clamp(Math.round(sec || 0), 0, 180);
    d.n++;
    if (ok) d.ok++;
    d.s += t;
    const keys = Object.keys(state.activity.days);
    if (keys.length > 420) for (const k of keys.sort().slice(0, keys.length - 400)) delete state.activity.days[k];
    schedule('u:activity', () => state.activity);
    if (moduleId) { const p = St.prog(moduleId); p.time += t; p.last = now; St.saveProg(moduleId); }
  };
  St.addTime = function (moduleId, sec) {
    const key = U.dayKey();
    const d = state.activity.days[key] || (state.activity.days[key] = { n: 0, ok: 0, s: 0 });
    const t = U.clamp(Math.round(sec || 0), 0, 3600);
    d.s += t;
    schedule('u:activity', () => state.activity);
    if (moduleId) { const p = St.prog(moduleId); p.time += t; p.last = Date.now(); St.saveProg(moduleId); }
  };
  St.today = () => state.activity.days[U.dayKey()] || { n: 0, ok: 0, s: 0 };
  /** Nombre de jours consécutifs d'activité (aujourd'hui ou jusqu'à hier). */
  St.streak = function () {
    const days = state.activity.days;
    let t = U.dayStart(), n = 0;
    if (!(days[U.dayKey(t)] || {}).n) t = U.addDays(t, -1);
    while ((days[U.dayKey(t)] || {}).n) { n++; t = U.addDays(t, -1); }
    return n;
  };

  /* ---------- modules ---------- */
  St.list = () => Object.values(state.modules).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || a.title.localeCompare(b.title, 'fr'));
  St.get = (id) => state.modules[id] || null;
  St.uniqueId = function (id) {
    id = U.slug(id) || 'module';
    if (!state.modules[id]) return id;
    let k = 2;
    while (state.modules[id + '-' + k]) k++;
    return id + '-' + k;
  };
  /** Enregistre un module déjà normalisé. */
  St.saveModule = function (mod, o = {}) {
    const now = Date.now();
    if (!mod.createdAt) mod.createdAt = now;
    if (!o.keepDate) mod.updatedAt = now;
    state.modules[mod.id] = mod;
    delete state.issues[mod.id]; // enregistré depuis l'appli : le module est désormais dans sa forme vérifiée
    delete state.unreadable[mod.id];
    schedule('mod:' + mod.id, () => state.modules[mod.id], 60);
    if (!o.silent) A.emit('modules');
    return mod;
  };
  St.deleteModule = function (id, o = {}) {
    delete state.modules[id];
    delete state.issues[id];
    schedule('mod:' + id, () => state.modules[id], 60);
    if (!o.keepProgress && state.progress[id]) St.resetProgress(id);
    A.emit('modules');
  };
  /* Exercices ajoutés aux modules de démonstration après leur première version. Ils sont ajoutés une seule fois
     aux modules de démonstration déjà installés sur l'appareil (encore marqués comme tels), sans rien modifier d'autre :
     un exercice que la personne supprime ensuite ne revient pas. */
  const DEMO_UPDATES = [
    { rev: 2, add: { 'maths-derivation': ['q20'], 'physique-electricite': ['q21'] } },
    // aide pendant l'exercice : ajoutée aux exercices de démonstration restés tels quels, jamais à la place d'une aide existante
    { rev: 3, help: { 'maths-derivation': ['q1', 'q2', 'q3', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'q11', 'q17', 'q18', 'q19', 'q20'], 'physique-electricite': ['q6', 'q7', 'q8', 'q9', 'q10', 'q11', 'q12', 'q13', 'q19', 'q20', 'q21'] } },
  ];
  const DEMO_REV = Math.max(1, ...DEMO_UPDATES.map((u) => u.rev));
  function updateDemos() {
    const done = state.settings.demoRev || 1;
    const todo = DEMO_UPDATES.filter((u) => u.rev > done);
    if (!todo.length) return;
    let changed = false;
    const same = (a, b) => a.type === b.type && U.norm(a.question || a.text || '') === U.norm(b.question || b.text || '');
    for (const u of todo) {
      for (const id of new Set(Object.keys(u.add || {}).concat(Object.keys(u.help || {})))) {
        const mod = state.modules[id], raw = (A.DEMO || []).find((d) => d.id === id);
        if (!mod || !mod.demo || !raw) continue;
        const src = S.normalizeModule(raw).module;
        if (!src) continue;
        let touched = false;
        if (u.add && u.add[id]) {
          const have = new Set(mod.exercises.map((e) => e.id));
          const extra = src.exercises.filter((e) => u.add[id].includes(e.id) && !have.has(e.id));
          if (extra.length) { mod.exercises.push(...U.clone(extra)); touched = true; }
        }
        if (u.help && u.help[id]) {
          for (const qid of u.help[id]) {
            const cur = mod.exercises.find((e) => e.id === qid), ref = src.exercises.find((e) => e.id === qid);
            // un exercice modifié depuis l'installation garde son contenu : l'aide pourrait ne plus lui correspondre
            if (!cur || !ref || !ref.help || cur.help || !same(cur, ref)) continue;
            cur.help = U.clone(ref.help);
            touched = true;
          }
        }
        if (!touched) continue;
        St.saveModule(mod, { keepDate: true, silent: true });
        changed = true;
      }
    }
    state.settings.demoRev = DEMO_REV;
    St.saveSettings();
    if (changed) A.emit('modules');
  }

  St.installDemos = function () {
    let n = 0;
    for (const raw of A.DEMO || []) {
      const rep = S.normalizeModule(raw);
      if (!rep.module || state.modules[rep.module.id]) continue;
      rep.module.demo = true;
      St.saveModule(rep.module, { silent: true });
      n++;
    }
    if (n) A.emit('modules');
    return n;
  };

  /* ---------- sauvegarde complète ---------- */
  St.exportBackup = function () {
    return { format: 'ardoise-backup', version: 1, exportedAt: new Date().toISOString(), modules: St.list().map((m) => S.clean(m)), progress: U.clone(state.progress), activity: U.clone(state.activity), settings: U.clone(state.settings) };
  };
  /** Restaure une sauvegarde. o.progress : reprendre aussi progression, activité et réglages. */
  St.importBackup = function (b, o = {}) {
    const out = { modules: 0, progress: 0 };
    if (!state.readOnlyModules) {
      for (const raw of U.arr(b.modules)) {
        const rep = S.normalizeModule(raw);
        if (!rep.module) continue;
        if (state.modules[rep.module.id] && !St.canEdit(rep.module.id)) continue;
        St.saveModule(rep.module, { silent: true, keepDate: !!rep.module.updatedAt });
        out.modules++;
      }
    }
    if (o.progress !== false) {
      if (U.isObj(b.progress)) for (const id in b.progress) {
        if (!VALID_ID.test(id)) continue;
        state.progress[id] = normalizeProgress(b.progress[id]);
        St.saveProg(id);
        out.progress++;
      }
      if (U.isObj(b.activity) && U.isObj(b.activity.days)) {
        for (const k in b.activity.days) {
          const d = b.activity.days[k], cur = state.activity.days[k];
          if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !U.isObj(d)) continue;
          if (!cur || (d.n || 0) > (cur.n || 0)) state.activity.days[k] = { n: +d.n || 0, ok: +d.ok || 0, s: +d.s || 0 };
        }
        schedule('u:activity', () => state.activity);
      }
      if (U.isObj(b.settings)) { Object.assign(state.settings, b.settings, { seeded: true }); St.saveSettings(); }
    }
    A.emit('modules');
    A.emit('user', ['progress', 'activity']);
    return out;
  };
  /** Efface tout (modules, progression, réglages). */
  St.wipe = function () {
    if (state.mode === 'online') {
      for (const id of Object.keys(state.progress)) St.resetProgress(id);
      state.activity = { days: {} };
      schedule('u:activity', () => state.activity, 30);
      const theme = state.settings.theme;
      replaceIn(state.settings, Object.assign({}, DEFAULTS, { seeded: true, theme }));
      St.saveSettings();
      forgetKept();
      A.emit('wipe');
      A.emit('user', ['progress', 'activity']);
      return;
    }
    for (const id of Object.keys(state.modules)) { delete state.modules[id]; schedule('mod:' + id, () => state.modules[id], 30); }
    for (const id of Object.keys(state.progress)) { delete state.progress[id]; schedule('u:p-' + id, () => state.progress[id], 30); }
    state.activity = { days: {} };
    schedule('u:activity', () => state.activity, 30);
    const theme = state.settings.theme;
    replaceIn(state.settings, Object.assign({}, DEFAULTS, { seeded: true, theme }));
    St.saveSettings();
    forgetKept();
    A.emit('wipe');
    A.emit('modules');
    A.emit('user', ['progress', 'activity']);
  };

  /* ---------- données gardées sur l'appareil seulement (notes prises pendant les exercices) ---------- */
  St.keep = (key, value) => Promise.resolve().then(() => (value === undefined ? local.del('k:' + key) : local.set('k:' + key, U.clone(value)))).catch((e) => { console.warn('Non enregistré sur l\'appareil :', key, e); });
  St.kept = (key) => Promise.resolve().then(() => local.get('k:' + key)).catch(() => undefined);
  async function forgetKept() {
    try { for (const key of (await local.all()).keys()) if (key.startsWith('k:')) await local.del(key); } catch (e) { /* rien à effacer */ }
  }

  /* ---------- démarrage ---------- */
  function use(name) {
    const c = globalThis.claude;
    return Promise.race([
      Promise.resolve().then(() => c.use(name)).catch(() => null),
      new Promise((r) => setTimeout(() => r(null), 11500)),
    ]);
  }
  /** Page ouverte dans Claude ? Dans un cadre intégré, l'environnement peut se déclarer un instant après nos scripts : on lui laisse un court délai. */
  async function hostRuntime() {
    const has = () => { const c = globalThis.claude; return !!(c && typeof c.use === 'function'); };
    if (has()) return true;
    let framed = false;
    try { framed = window.self !== window.top; } catch (e) { framed = true; }
    if (!framed || location.protocol === 'file:') return false;
    for (let i = 0; i < 15 && !has(); i++) await new Promise((r) => setTimeout(r, 100));
    return has();
  }
  St.init = async function () {
    if (A.online && A.online.enabled) {
      await initOnline();
      state.ready = true;
      A.emit('ready');
      return;
    }
    const host = await hostRuntime();
    A.caps.host = host;
    let user = null;
    if (host) {
      [cdb, user] = await Promise.all([use('db'), use('user')]);
      A.caps.db = cdb;
      A.caps.user = user;
      for (const name of ['downloads', 'sample', 'desktop']) use(name).then((x) => { A.caps[name] = x || null; if (x) A.emit('caps', name); });
    }
    await local.init();
    state.storage = local.kind;
    if (cdb) {
      state.mode = 'cloud';
      if (user) {
        try { uid = await user.id(); } catch (e) { uid = null; }
        // simple lecteur de la page partagée : il ne peut rien écrire dans la base, sa progression reste sur l'appareil
        try { const can = await user.can('data.write'); if (can === false) { state.readOnlyModules = true; userCloudBroken = true; } } catch (e) { /* inconnu : on laisse les commandes */ }
        try { const ed = await user.canEdit(); if (ed === false) state.readOnlyModules = true; } catch (e) { /* idem */ }
      }
      state.userCloud = !!uid && !userCloudBroken;
      await loadLocal(true); // progression éventuellement gardée sur l'appareil ; les documents de la base la remplacent s'ils existent
      await subscribeCloud();
    } else {
      await loadLocal(false);
      if (!state.settings.seeded && !Object.keys(state.modules).length) {
        St.installDemos();
        state.settings.seeded = true;
        state.settings.demoRev = DEMO_REV;
        St.saveSettings();
      } else updateDemos();
    }
    state.ready = true;
    A.emit('ready');
  };
  async function loadLocal(userOnly) {
    const all = await local.all();
    for (const [key, value] of all) {
      if (key.startsWith('mod:')) {
        if (userOnly) continue;
        const rep = S.normalizeModule(value);
        if (rep.module) { rep.module.id = key.slice(4); state.modules[rep.module.id] = rep.module; }
      } else if (key.startsWith('u:')) applyUserDoc(key.slice(2), value);
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => { St.flush(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') St.flush(); });
  }
})((globalThis.A = globalThis.A || {}));
