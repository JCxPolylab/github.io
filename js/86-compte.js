/* Ardoise — version en ligne, côté joueur : connexion, compte, profil et badges, administration, notifications.
   Rien ne s'affiche hors du site en ligne (A.online.enabled faux). */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store, O = A.online;
  const state = A.state, nav = A.nav;
  const SO = (A.social = A.social || {});
  const V = A.views;

  /* ---------- petits éléments ---------- */
  const HUES = A.HUES;
  const hash = (s) => { let x = 7; for (const c of String(s || '')) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
  SO.hueOf = (p) => (p && p.hue) || HUES[hash(p && p.id) % HUES.length];
  SO.avatar = function (p, size) {
    const text = (p && p.avatar) || String((p && p.pseudo) || '?').charAt(0).toUpperCase();
    return h('span.avatar' + (size ? '.avatar-' + size : ''), { dataset: { hue: SO.hueOf(p) }, 'aria-hidden': 'true' }, text);
  };
  SO.isMe = (p) => !!(p && O.me && p.id === O.me.id);
  /** Nom d'un joueur, avec son avatar, menant à son profil. */
  SO.player = function (p, o = {}) {
    return h(o.link === false ? 'span.player' : 'a.player', { href: o.link === false ? null : SO.isMe(p) ? '#profil' : '#joueur-' + p.id },
      SO.avatar(p, o.size), h('span.player-text', h('span.player-name', p.pseudo, SO.isMe(p) ? h('span.player-you', ' (vous)') : null),
        o.level !== false ? h('span.player-lvl', 'Niveau ' + (p.level || O.level(p.xp))) : null),
      p.online && !SO.isMe(p) ? h('span.online-dot', { title: 'En ligne' }) : null);
  };
  SO.fmt = (n) => Math.round(n || 0).toLocaleString('fr-FR');
  /** Barre d'expérience : points vers le niveau suivant. */
  SO.xpBar = function (xp, o = {}) {
    const lvl = O.level(xp), lo = O.levelFloor(lvl), hi = O.levelFloor(lvl + 1);
    return h('div.xp' + (o.compact ? '.xp-compact' : ''),
      h('div.xp-top', h('strong', 'Niveau ' + lvl), h('span', O.title(lvl)), o.compact ? null : h('span.xp-next.num', SO.fmt(hi - xp) + ' points avant le niveau ' + (lvl + 1))),
      UI.meter((xp - lo) / (hi - lo), 'meter-thin'));
  };
  /** Contenu chargé depuis le serveur : affiche le cache aussitôt, puis la version fraîche. */
  const cache = (SO.cache = {});
  SO.remote = function (key, fetch, render, o = {}) {
    const box = h('div.remote');
    const hit = cache[key];
    const paint = (data) => { try { box.replaceChildren(render(data)); } catch (e) { console.error(e); box.replaceChildren(UI.notice('Affichage impossible : ' + e.message, 'bad')); } };
    if (hit) paint(hit.data); else box.appendChild(h('div.loading', h('span.spinner', { 'aria-hidden': 'true' }), o.loading || 'Chargement…'));
    if (!hit || o.force || Date.now() - hit.at > (o.ttl || 8000)) {
      fetch().then((data) => { cache[key] = { data, at: Date.now() }; paint(data); })
        .catch((e) => { if (!hit) box.replaceChildren(UI.notice(O.errorText(e), e.code === 'unavailable' ? 'warn' : 'bad')); });
    }
    return box;
  };
  SO.forget = (prefix) => { for (const k of Object.keys(cache)) if (k.startsWith(prefix)) delete cache[k]; };

  /* ---------- connexion ---------- */
  function shellLess(node) {
    const app = document.getElementById('app');
    U.clear(app);
    app.appendChild(h('div.gate', node));
  }
  /** Avant toute chose : configuration à compléter, ou connexion. */
  SO.gate = function () {
    if (state.needSetup) { shellLess(setupCard()); return; }
    shellLess(loginCard());
  };
  function brand() {
    return h('div.gate-brand', UI.logo('gate-mark'), h('div', h('h1', 'Ardoise'), h('p', O.name || 'Révisions partagées, classements et défis')));
  }
  function setupCard() {
    if (O.configError === 'secret') {
      return h('section.gate-card.stack', brand(),
        h('h2', 'Clé secrète à remplacer'),
        h('p', 'Le fichier config.js contient la clé secrète de Supabase (sb_secret_… ou service_role). Elle donne tous les droits sur la base et ne doit jamais figurer dans un site public : remplacez-la par la clé « publishable » (sb_publishable_…).'),
        UI.notice('Si ce fichier a déjà été publié, supprimez cette clé secrète dans Supabase (Project Settings → API Keys) et créez-en une nouvelle.', 'warn'));
    }
    return h('section.gate-card.stack', brand(),
      h('h2', 'Configuration à terminer'),
      h('p', 'Ce site n\'est pas encore relié à sa base de données. Ouvrez le fichier config.js à la racine du site et collez-y l\'adresse et la clé publique de votre projet Supabase.'),
      h('pre.gate-code', 'window.ARDOISE_CONFIG = {\n  supabaseUrl: "https://xxxxxxxx.supabase.co",\n  supabaseKey: "sb_publishable_…",\n};'),
      h('p.muted.small', 'Le guide d\'installation (LISEZMOI.md, livré avec le site) détaille chaque étape : créer le projet Supabase, lancer le script SQL, publier le site sur GitHub Pages.'));
  }
  function loginCard() {
    let mode = 'login', busy = false, checkTimer = 0;
    const pseudo = h('input.field', { type: 'text', autocomplete: 'username', autocapitalize: 'off', spellcheck: 'false', maxlength: 20, id: 'gate-pseudo' });
    const pw = h('input.field', { type: 'password', autocomplete: 'current-password', maxlength: 72, id: 'gate-pw' });
    const pw2 = h('input.field', { type: 'password', autocomplete: 'new-password', maxlength: 72, id: 'gate-pw2' });
    const remember = h('input', { type: 'checkbox', checked: true, id: 'gate-remember' });
    const pseudoHint = h('span.form-hint');
    const msg = h('div.gate-msg', { role: 'alert' });
    const server = h('div.gate-server');
    const submit = UI.btn('Se connecter', { kind: 'primary', large: true, block: true });
    submit.type = 'submit';
    const pw2Field = UI.field('Confirmer le mot de passe', pw2);
    const tabs = UI.seg([['login', 'Se connecter'], ['signup', 'Créer un compte']], mode, (v) => { mode = v; layout(); }, 'Connexion ou création de compte');
    const note = h('p.small.muted.gate-note');
    function layout() {
      const up = mode === 'signup';
      pw2Field.hidden = !up;
      pw.autocomplete = up ? 'new-password' : 'current-password';
      submit.querySelector('span').textContent = up ? 'Créer mon compte' : 'Se connecter';
      pseudoHint.textContent = up ? '3 à 20 caractères : lettres, chiffres, tiret ou souligné. Il vous servira à vous connecter.' : '';
      note.textContent = up ? 'Aucune adresse e-mail n\'est demandée. Retenez bien votre mot de passe (8 caractères au moins) : en cas d\'oubli, l\'administrateur pourra le réinitialiser.'
        : 'Mot de passe oublié ? Demandez à l\'administrateur de ce site de le réinitialiser.';
      msg.replaceChildren();
    }
    function say(text, kind) { msg.replaceChildren(text ? UI.notice(text, kind || 'bad') : ''); }
    pseudo.addEventListener('input', () => {
      if (mode !== 'signup') return;
      clearTimeout(checkTimer);
      const p = pseudo.value.trim();
      if (!p) { pseudoHint.textContent = '3 à 20 caractères : lettres, chiffres, tiret ou souligné.'; return; }
      if (!O.validPseudo(p)) { pseudoHint.textContent = 'Lettres (accents compris), chiffres, tiret ou souligné : de 3 à 20 caractères, sans espace.'; return; }
      checkTimer = setTimeout(() => O.pseudoFree(p).then((r) => { if (pseudo.value.trim() === p) pseudoHint.textContent = r && r.free ? '« ' + p + ' » est disponible.' : 'Ce pseudo est déjà pris.'; }).catch(() => {}), 350);
    });
    async function go(e) {
      e.preventDefault();
      if (busy) return;
      const p = pseudo.value.trim(), a = pw.value;
      if (!O.validPseudo(p)) { say('Pseudo invalide : de 3 à 20 lettres, chiffres, tirets ou soulignés, sans espace.'); pseudo.focus(); return; }
      if (mode === 'signup') {
        if (a.length < 8) { say('Le mot de passe doit faire au moins 8 caractères.'); pw.focus(); return; }
        if (a !== pw2.value) { say('Les deux mots de passe ne sont pas identiques.'); pw2.focus(); return; }
      } else if (!a) { pw.focus(); return; }
      busy = true;
      submit.disabled = true;
      say('');
      try {
        if (mode === 'signup') await O.signUp(p, a, remember.checked); else await O.signIn(p, a, remember.checked);
        submit.querySelector('span').textContent = 'Ouverture…';
        location.reload();
      } catch (err) {
        say(O.errorText(err), err.code === 'unavailable' ? 'warn' : 'bad');
        busy = false;
        submit.disabled = false;
      }
    }
    const form = h('form.stack', { novalidate: true }, UI.field('Pseudo', pseudo, {}), pseudoHint, UI.field('Mot de passe', pw), pw2Field,
      h('label.check', { for: 'gate-remember' }, remember, h('span', 'Rester connecté sur cet appareil')), msg, submit, note);
    pseudoHint.className = 'form-hint gate-hint';
    form.addEventListener('submit', go);
    layout();
    O.info().then((info) => {
      if (info && !info.admin) server.replaceChildren(UI.notice('Premier compte de ce site : il en deviendra l\'administrateur.', 'good', 'shield'));
    }).catch((e) => server.replaceChildren(UI.notice(O.errorText(e), e.code === 'unavailable' ? 'warn' : 'bad')));
    if (state.loginError) say(O.errorText(state.loginError), 'warn');
    setTimeout(() => pseudo.focus(), 50);
    return h('section.gate-card.stack', brand(), server, tabs, form);
  }

  /* ---------- session expirée, déconnexion ---------- */
  let expiredShown = false;
  function sessionExpired() {
    if (expiredShown) return;
    expiredShown = true;
    UI.modal({ title: 'Session expirée', dismissable: false, body: h('p', 'Reconnectez-vous pour continuer. Ce que vous avez fait est gardé sur cet appareil et sera envoyé ensuite.'),
      actions: [{ label: 'Se reconnecter', kind: 'primary', onclick: () => location.reload() }] });
  }
  SO.signOut = async function () {
    await St.signOut();
    location.hash = '';
    location.reload();
  };

  /* ---------- pied de la barre latérale ---------- */
  SO.railFoot = function (foot, o) {
    const me = O.me;
    if (!me) return;
    foot.appendChild(h('a.rail-me', { href: '#profil', title: 'Mon profil' }, SO.avatar(me),
      h('span.rail-me-text', h('strong', me.pseudo), h('span', 'Niveau ' + O.level(me.xp) + ' · ' + SO.fmt(me.xp) + ' pts'))));
    foot.appendChild(h('div.rail-stat', UI.icon('flame', 18), h('span', o.streak ? ['Série de ', h('strong', U.plural(o.streak, 'jour'))] : 'Pas encore de série')));
  };

  /* ---------- accueil sans module ---------- */
  SO.welcome = function (notice) {
    const admin = O.me && O.me.is_admin;
    return h('div.page.page-narrow',
      h('header.page-head', h('div', h('h1', 'Bienvenue' + (O.me ? ', ' + O.me.pseudo : '')), h('p', 'Les modules de ce site sont partagés entre tous les joueurs : chacun peut en publier, les travailler, se mesurer aux autres dans les classements et se lancer des défis.'))),
      notice,
      h('div.empty',
        h('h3', 'Aucun module partagé pour l\'instant'),
        h('p', admin ? 'Publiez les deux modules de démonstration pour essayer toutes les fonctions, ou créez le premier module de ce site.' : 'Créez le premier module, importez-en un, ou revenez quand l\'administrateur en aura publié.'),
        h('div.row',
          admin ? UI.btn('Publier les modules de démonstration', { kind: 'primary', icon: 'upload', onclick: () => { const n = St.installDemos(); UI.toast(n ? U.plural(n, 'module publié', 'modules publiés') + '.' : 'Ils sont déjà publiés.'); nav.render(); } }) : null,
          UI.btn('Créer un module', { icon: 'plus', href: '#edition-nouveau', kind: admin ? null : 'primary' }),
          UI.btn('Importer', { icon: 'upload', href: '#importer' }))));
  };

  /* ---------- compte (réglages) ---------- */
  SO.accountCard = function () {
    const me = O.me;
    if (!me) return null;
    return h('section.card.stack.account',
      h('h2', 'Compte'),
      h('div.account-head', SO.avatar(me, 'lg'), h('div', h('div.account-name', me.pseudo, me.is_admin ? h('span.chip.chip-acc', UI.icon('shield'), 'Administrateur') : null), SO.xpBar(me.xp || 0, { compact: true }))),
      h('div.row',
        UI.btn('Mon profil', { icon: 'user', href: '#profil' }),
        UI.btn('Changer le mot de passe', { icon: 'key', onclick: changePassword }),
        me.is_admin ? UI.btn('Administration', { icon: 'shield', href: '#admin' }) : null,
        h('span.spacer'),
        UI.btn('Se déconnecter', { icon: 'logout', kind: 'ghost', onclick: () => SO.signOut() })),
      h('div.switch-row', h('div', h('div.form-label', 'Supprimer mon compte'), h('div.form-hint', 'Efface votre compte, vos points et votre progression. Les modules que vous avez publiés restent partagés.')),
        UI.btn('Supprimer', { kind: 'danger', icon: 'trash', onclick: deleteAccount })));
  };
  function changePassword() {
    const cur = h('input.field', { type: 'password', autocomplete: 'current-password', maxlength: 72 });
    const n1 = h('input.field', { type: 'password', autocomplete: 'new-password', maxlength: 72 });
    const n2 = h('input.field', { type: 'password', autocomplete: 'new-password', maxlength: 72 });
    const msg = h('div');
    UI.modal({
      title: 'Changer le mot de passe',
      body: [UI.field('Mot de passe actuel', cur), UI.field('Nouveau mot de passe', n1, { hint: '8 caractères au moins.' }), UI.field('Confirmer le nouveau mot de passe', n2), msg],
      actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Changer', kind: 'primary', onclick: async (m) => {
        if (n1.value.length < 8) { msg.replaceChildren(UI.notice('Le nouveau mot de passe doit faire au moins 8 caractères.', 'bad')); return; }
        if (n1.value !== n2.value) { msg.replaceChildren(UI.notice('Les deux saisies ne sont pas identiques.', 'bad')); return; }
        try { await O.rpc('ard_change_password', { p_current: cur.value, p_new: n1.value }); m.close(); UI.toast('Mot de passe changé.'); }
        catch (e) { msg.replaceChildren(UI.notice(O.errorText(e), 'bad')); }
      } }],
    });
    setTimeout(() => cur.focus(), 40);
  }
  function deleteAccount() {
    const input = h('input.field', { type: 'text', autocomplete: 'off', placeholder: O.me.pseudo });
    const msg = h('div');
    UI.modal({
      title: 'Supprimer mon compte ?',
      body: [h('p', 'Votre compte, vos points, vos badges, votre progression et vos défis seront définitivement effacés. Cette action ne peut pas être annulée.'), UI.field('Tapez votre pseudo pour confirmer', input), msg],
      actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Supprimer définitivement', kind: 'danger primary', onclick: async () => {
        try { await O.rpc('ard_delete_me', { p_confirm: input.value.trim() }); await SO.signOut(); }
        catch (e) { msg.replaceChildren(UI.notice(O.errorText(e), 'bad')); }
      } }],
    });
  }

  /* ---------- profil et badges ---------- */
  const BADGES = {
    'premiers-pas': ['Premiers pas', 'Répondre à sa première question.', 'play'],
    assidu: ['Assidu', '3 jours de travail d\'affilée.', 'flame'],
    regulier: ['Régulier', '7 jours de travail d\'affilée.', 'flame'],
    infatigable: ['Infatigable', '30 jours de travail d\'affilée.', 'flame'],
    lecteur: ['Lecteur', 'Lire 10 parties de cours.', 'book'],
    cent: ['Cent réussites', 'Réussir 100 exercices.', 'check'],
    mille: ['Mille réussites', 'Réussir 1 000 exercices.', 'target'],
    memoire: ['Mémoire d\'éléphant', 'Retrouver 500 cartes.', 'cards'],
    'sans-faute': ['Sans faute', 'Obtenir 100 % à un examen.', 'star'],
    duelliste: ['Duelliste', 'Gagner un duel en direct.', 'bolt'],
    gladiateur: ['Gladiateur', 'Gagner 10 duels en direct.', 'bolt'],
    'defi-releve': ['Défi relevé', 'Gagner un défi contre un ami.', 'flag'],
    champion: ['Champion de la semaine', 'Finir premier d\'un défi de la semaine, à deux joueurs au moins.', 'crown'],
    auteur: ['Auteur', 'Publier un module.', 'pencil'],
    'touche-a-tout': ['Touche-à-tout', 'Gagner des points sur 5 modules.', 'modules'],
    'niveau-10': ['Niveau 10', 'Atteindre le niveau 10.', 'medal'],
  };
  SO.BADGES = BADGES;
  function badgeGrid(list) {
    return h('div.badges', list.map((b) => {
      const def = BADGES[b.id] || [b.id, '', 'star'];
      return h('div.badge' + (b.got ? '.got' : ''), { title: def[1] },
        h('span.badge-medal', UI.icon(def[2], 24)),
        h('div.badge-text', h('strong', def[0]), h('span', def[1]),
          b.got ? null : h('span.badge-progress', UI.meter(Math.min(1, b.n / b.goal), 'meter-thin'), h('small.num', SO.fmt(Math.min(b.n, b.goal)) + ' / ' + SO.fmt(b.goal)))));
    }));
  }
  function profilePage(id) {
    const page = h('div.page.profile');
    page.appendChild(SO.subnav(id === (O.me && O.me.id) ? 'profil' : null));
    page.appendChild(SO.remote('profil:' + id, () => O.rpc('ard_profile', { p_user: id }), (p) => {
      const lvl = O.level(p.xp);
      const since = U.fmtDate(Date.parse(p.created_at), { year: true });
      const got = p.badges.filter((b) => b.got).length;
      const head = h('section.card.profile-head', { dataset: { hue: SO.hueOf(p) } },
        SO.avatar(p, 'xl'),
        h('div.profile-id',
          h('h1', p.pseudo, p.is_admin ? h('span.chip.chip-acc', UI.icon('shield'), 'Administrateur') : null, p.online && !p.me ? h('span.chip.chip-good', 'En ligne') : null),
          h('p.muted', 'Membre depuis le ' + since + '.'),
          SO.xpBar(p.xp)),
        h('div.profile-actions', p.me
          ? [UI.btn('Changer d\'avatar', { icon: 'user', onclick: () => editAvatar(p) }), UI.btn('Réglages du compte', { icon: 'settings', kind: 'ghost', href: '#reglages' })]
          : [UI.btn('Lancer un défi', { icon: 'flag', kind: 'primary', onclick: () => SO.newChallenge({ user: p }) }), UI.btn('Duel en direct', { icon: 'bolt', onclick: () => SO.newDuel({ user: p }) })]));
      const st = p.streak || { current: 0, best: 0 };
      const tiles = h('div.tiles',
        tile('Points', SO.fmt(p.xp), SO.fmt(p.week_xp) + ' cette semaine'),
        tile('Série', U.plural(st.current, 'jour'), 'Record : ' + U.plural(st.best, 'jour')),
        tile('Duels gagnés', String(p.duels.won), 'sur ' + p.duels.played + ' joué' + (p.duels.played > 1 ? 's' : '')),
        tile('Défis gagnés', String(p.challenges.won), 'sur ' + p.challenges.played + ' terminé' + (p.challenges.played > 1 ? 's' : '')));
      const top = p.top.length ? h('section.card.stack', h('h2', 'Modules les plus travaillés'),
        h('div.rows', p.top.map((t) => { const m = state.modules[t.id]; return h(m ? 'a.row-item' : 'div.row-item', { href: m ? nav.hrefModule(t.id, 'classement') : null, dataset: { hue: m ? m.color : '' } },
          h('span.mod-dot', { 'aria-hidden': 'true' }, m ? m.icon : '·'), h('div.row-main', h('div.row-title', t.title || t.id)), h('span.num.strong', SO.fmt(t.xp) + ' pts')); }))) : null;
      const authored = p.modules.length ? h('section.card.stack', h('h2', U.plural(p.modules.length, 'module publié', 'modules publiés')),
        h('div.rows', p.modules.map((t) => { const m = state.modules[t.id]; return h(m ? 'a.row-item' : 'div.row-item', { href: m ? nav.hrefModule(t.id) : null, dataset: { hue: m ? m.color : '' } }, h('span.mod-dot', { 'aria-hidden': 'true' }, m ? m.icon : '·'), h('div.row-main', h('div.row-title', t.title || t.id))); }))) : null;
      return h('div.stack-lg', head, tiles,
        h('section.section', h('div.section-head', h('h2', 'Badges'), h('span.muted', got + ' sur ' + p.badges.length)), badgeGrid(p.badges)),
        top || authored ? h('div.grid-2', top || h('span'), authored || h('span')) : null);
    }, { loading: 'Chargement du profil…' }));
    return page;
  }
  const tile = (label, value, note) => h('div.card.tile', h('div.tile-label', label), h('div.tile-value.num', value), note ? h('div.tile-note', note) : null);
  V.profil = () => profilePage(O.me.id);
  V.joueur = (route) => profilePage(route.id);

  const EMOJIS = ['🦊', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🦉', '🐙', '🦄', '🐝', '🐢', '🐬', '🦖', '🐧', '🦋', '🚀', '⭐', '🔥', '⚡', '🎯', '🎨', '🎸', '📚', '🧠', '🌍', '🌙', '🍀', '♟️', '🔬', '🧪', '📐'];
  function editAvatar(p) {
    let avatar = p.avatar || '', hue = p.hue || '';
    const preview = h('div.avatar-preview');
    const paint = () => preview.replaceChildren(SO.avatar({ id: p.id, pseudo: p.pseudo, avatar, hue: hue || SO.hueOf({ id: p.id }) }, 'xl'));
    const grid = h('div.emoji-grid', { role: 'group', 'aria-label': 'Avatar' },
      h('button.emoji', { type: 'button', 'aria-pressed': String(!avatar), title: 'Initiale', onclick: (e) => pick('', e.currentTarget) }, p.pseudo.charAt(0).toUpperCase()),
      EMOJIS.map((em) => h('button.emoji', { type: 'button', 'aria-pressed': String(avatar === em), onclick: (e) => pick(em, e.currentTarget) }, em)));
    function pick(v, btn) { avatar = v; grid.querySelectorAll('.emoji').forEach((b) => b.setAttribute('aria-pressed', String(b === btn))); paint(); }
    const swatches = h('div.swatches', { role: 'radiogroup', 'aria-label': 'Couleur' }, HUES.map((x) => h('button.swatch', { type: 'button', role: 'radio', 'aria-checked': String((hue || SO.hueOf({ id: p.id })) === x), 'aria-label': x, dataset: { hue: x },
      onclick: (e) => { hue = x; swatches.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); paint(); } })));
    paint();
    UI.modal({ title: 'Avatar', body: [preview, h('div.form-label', 'Image'), grid, h('div.form-label', 'Couleur'), swatches],
      actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Enregistrer', kind: 'primary', onclick: async (m) => {
        try {
          const r = await O.rpc('ard_profile_update', { p_avatar: avatar, p_hue: hue });
          Object.assign(O.me, { avatar: r.avatar, hue: r.hue });
          SO.forget('profil:'); m.close(); nav.render({ keepScroll: true });
        } catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); }
      } }] });
  }

  /* ---------- administration ---------- */
  V.admin = function () {
    if (!O.me || !O.me.is_admin) return h('div.page.page-narrow', UI.empty({ title: 'Réservé aux administrateurs', actions: [UI.btn('Retour aux réglages', { href: '#reglages' })] }));
    const page = h('div.page');
    page.appendChild(h('header.page-head', h('div', h('h1', 'Administration'), h('p', 'Les joueurs de ce site et les modules partagés. Sans adresse e-mail, c\'est ici qu\'on débloque un joueur qui a oublié son mot de passe.'))));
    page.appendChild(h('section.section', h('h2', 'Joueurs'), SO.remote('admin:users', () => O.rpc('ard_admin_users'), (users) => h('div.table-wrap', h('table.data',
      h('thead', h('tr', h('th', 'Joueur'), h('th', 'Inscrit le'), h('th', 'Vu'), h('th.n', 'Points'), h('th.n', 'Modules'), h('th', ''))),
      h('tbody', users.map((u) => h('tr',
        h('td', h('a.player', { href: SO.isMe(u) ? '#profil' : '#joueur-' + u.id }, SO.avatar(u), h('span.player-name', u.pseudo)), u.is_admin ? h('span.chip.chip-acc', 'Admin') : null),
        h('td', U.fmtDate(Date.parse(u.created_at), { year: true })),
        h('td', u.last_seen ? U.fmtAgo(Date.parse(u.last_seen)) : '–'),
        h('td.n', SO.fmt(u.xp)), h('td.n', String(u.modules)),
        h('td', SO.isMe(u) ? null : UI.iconBtn('more', 'Actions pour ' + u.pseudo, (e) => userMenu(u, e.currentTarget)))))))), { force: true })));
    page.appendChild(h('section.section', h('div.section-head', h('h2', 'Modules partagés'), UI.btn('Publier les modules de démonstration', { small: true, icon: 'upload', onclick: () => { const n = St.installDemos(); UI.toast(n ? U.plural(n, 'module publié', 'modules publiés') + '.' : 'Ils sont déjà publiés.'); } })),
      St.list().length ? h('div.rows', St.list().map((m) => {
        const a = O.author(m.id);
        return h('div.row-item', { dataset: { hue: m.color } }, h('span.mod-dot', { 'aria-hidden': 'true' }, m.icon),
          h('div.row-main', h('div.row-title', m.title), h('div.row-sub', m.id + (a && a.pseudo ? ', par ' + a.pseudo : ', sans auteur'))),
          UI.btn('Ouvrir', { small: true, kind: 'ghost', href: nav.hrefModule(m.id) }),
          UI.btn('Retirer', { small: true, kind: 'danger', icon: 'trash', onclick: () => A.actions.remove(m) }));
      })) : h('p.muted', 'Aucun module.')));
    return page;
  };
  function userMenu(u, anchor) {
    UI.menu(anchor, [
      { label: 'Réinitialiser le mot de passe', icon: 'key', onclick: () => resetPassword(u) },
      u.is_admin ? { label: 'Retirer les droits d\'administrateur', icon: 'shield', onclick: () => setAdmin(u, false) } : { label: 'Nommer administrateur', icon: 'shield', onclick: () => setAdmin(u, true) },
      'sep',
      { label: 'Supprimer le compte', icon: 'trash', danger: true, onclick: () => removeUser(u) },
    ]);
  }
  function newPassword() {
    const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    const a = new Uint32Array(10);
    try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < 10; i++) a[i] = Math.floor(Math.random() * 1e9); }
    return Array.from(a, (x) => abc[x % abc.length]).join('').replace(/^(.{5})/, '$1-');
  }
  async function resetPassword(u) {
    if (!(await UI.confirm({ title: 'Réinitialiser le mot de passe de ' + u.pseudo + ' ?', text: 'Un nouveau mot de passe provisoire va être créé ; ' + u.pseudo + ' sera déconnecté de ses appareils.', ok: 'Réinitialiser' }))) return;
    const pw = newPassword();
    try {
      await O.rpc('ard_admin_reset_password', { p_user: u.id, p_password: pw });
      UI.modal({ title: 'Nouveau mot de passe', body: [h('p', 'Communiquez-le à ' + u.pseudo + ' : il pourra le changer ensuite dans Réglages, Compte.'), h('p.password-out.num', pw), UI.copyBtn('Copier', () => pw)], actions: [{ label: 'Fermer', kind: 'primary' }] });
    } catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); }
  }
  async function setAdmin(u, on) {
    try { await O.rpc('ard_admin_set_admin', { p_user: u.id, p_admin: on }); UI.toast(on ? u.pseudo + ' est administrateur.' : u.pseudo + ' n\'est plus administrateur.'); SO.forget('admin:'); nav.render({ keepScroll: true }); }
    catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); }
  }
  async function removeUser(u) {
    if (!(await UI.confirm({ title: 'Supprimer le compte de ' + u.pseudo + ' ?', text: 'Son compte, ses points et sa progression seront effacés. Ses modules restent partagés.', ok: 'Supprimer', danger: true }))) return;
    try { await O.rpc('ard_admin_delete_user', { p_user: u.id }); UI.toast('Compte supprimé.'); SO.forget('admin:'); nav.render({ keepScroll: true }); }
    catch (e) { UI.toast(O.errorText(e), { kind: 'bad' }); }
  }

  /* ---------- notifications ---------- */
  let lastInbox = null;   // numéro du dernier message reçu, au dernier passage
  const seenInbox = new Set();
  function badge(p) {
    const el = document.getElementById('nav-badge');
    if (!el) return;
    const n = p ? (p.to_play || 0) + (p.invites || []).length + (p.unread || 0) : 0;
    el.hidden = !n;
    el.textContent = n > 9 ? '9+' : String(n);
  }
  const INBOX_TEXT = {
    challenge_new: (x) => x.from + ' vous lance un défi sur « ' + (x.title || x.module) + ' ».',
    challenge_played: (x) => x.other + ' a relevé votre défi sur « ' + (x.title || x.module) + ' » : à vous de jouer.',
    challenge_declined: (x) => x.other + ' a décliné votre défi sur « ' + (x.title || x.module) + ' ».',
    challenge_done: (x) => 'Défi contre ' + x.other + ' : ' + ({ win: 'gagné', loss: 'perdu', tie: 'égalité' }[x.outcome] || 'terminé') + ' (' + SO.fmtScore(x.mine) + ' contre ' + SO.fmtScore(x.theirs) + ').',
    duel_done: (x) => 'Duel contre ' + x.other + ' : ' + ({ win: 'victoire', loss: 'défaite', tie: 'égalité' }[x.outcome] || 'terminé') + (x.forfeit ? ' par forfait' : '') + ' (' + SO.fmtScore(x.mine) + ' à ' + SO.fmtScore(x.theirs) + ').',
  };
  SO.inboxText = (it) => (INBOX_TEXT[it.kind] ? INBOX_TEXT[it.kind](it.payload || {}) : it.kind);
  SO.fmtScore = (x) => U.fmtNum(Math.round((+x || 0) * 10) / 10, 1);
  /** Durée d'un défi : au dixième de seconde sous la minute (elle départage les égalités). */
  SO.fmtTime = (ms) => { const s = (+ms || 0) / 1000; return s < 60 ? U.fmtNum(Math.round(s * 10) / 10, 1) + ' s' : Math.floor(s / 60) + ' min ' + String(Math.round(s % 60)).padStart(2, '0') + ' s'; };
  async function newInbox() {
    try {
      const items = await O.rpc('ard_inbox', { p_limit: 10 });
      for (const it of items.slice().reverse()) {
        if (it.read || seenInbox.has(it.id)) continue;
        seenInbox.add(it.id);
        if (it.kind === 'duel_done') continue; // vu en direct
        UI.toast(SO.inboxText(it), { action: { label: 'Voir', fn: () => nav.go('#defis') }, ms: 8000 });
      }
    } catch (e) { /* plus tard */ }
  }
  SO.start = function () {
    A.on('online-auth', sessionExpired);
    A.on('online-ping', (p) => {
      badge(p);
      if (!p) return;
      // nouveaux messages (défi reçu, résultat…) : affichés une fois chacun ; ceux déjà là à l'ouverture ne le sont pas
      const mark = p.inbox_last !== undefined ? p.inbox_last : p.unread || 0;   // base pas encore mise à jour : ancien repère
      if (lastInbox !== null && mark > lastInbox) newInbox();
      lastInbox = mark;
      for (const inv of p.invites || []) if (SO.duelInvite) SO.duelInvite(inv);
      if (p.duel && SO.resumeDuel) SO.resumeDuel(p.duel);
    });
    A.on('online-xp', (r) => {
      if (r.levelUp) UI.toast('Niveau ' + r.level + ' atteint : ' + O.title(r.level) + '.', { ms: 6000 });
      if (A.renderRailFoot) A.renderRailFoot();
    });
    // les éléments déjà là à l'ouverture ne s'affichent pas en messages
    O.rpc('ard_inbox', { p_limit: 30 }).then((items) => items.forEach((it) => seenInbox.add(it.id))).catch(() => {});
  };
})((globalThis.A = globalThis.A || {}));
