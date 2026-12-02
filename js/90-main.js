/* Ardoise — démarrage. */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, UI = A.ui, St = A.store;
  const state = A.state;

  function bootScreen(text, sub) {
    const app = document.getElementById('app');
    U.clear(app);
    app.appendChild(h('div.boot', { style: { gridColumn: '1 / -1' } }, UI.logo('boot-mark'), h('h1', 'Ardoise'), h('p', text), sub ? h('p.small', sub) : null));
  }

  /** Icône de l'application installée sur l'ordinateur (dessinée sur un canevas). */
  function drawAppIcon() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const rr = (x, y, w, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.fillStyle = '#1f3b3a'; rr(10, 10, 236, 236, 52); g.fill();
    g.fillStyle = '#27494a'; rr(32, 32, 192, 192, 32); g.fill();
    g.strokeStyle = '#f1f2ea'; g.lineWidth = 17; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(80, 178); g.lineTo(123, 74); g.lineTo(133, 74); g.lineTo(176, 178); g.moveTo(96, 144); g.lineTo(160, 144); g.stroke();
    g.strokeStyle = '#d8463f'; g.lineWidth = 12; g.beginPath(); g.moveTo(72, 204); g.lineTo(184, 204); g.stroke();
    return c.toDataURL('image/png');
  }
  function setupDesktop(desktop) {
    try { if (desktop && desktop.app && desktop.app.dock) desktop.app.dock.setIcon(drawAppIcon()).catch(() => {}); } catch (e) { /* hors application de bureau */ }
  }

  async function start() {
    A.applyTheme();
    bootScreen('Ouverture de vos cahiers…');
    A.on('sync', () => { if (!state.ready && state.sync.slow) bootScreen('Vos données tardent à répondre.', 'La connexion semble lente ou coupée. L\'appli s\'ouvrira dès qu\'elles seront joignables.'); });
    A.on('store-error', (e) => UI.toast(e.message, { kind: 'bad', ms: 7000 }));
    A.on('caps', (name) => { if (name === 'desktop') setupDesktop(A.caps.desktop); A.nav.refresh(); });
    const patience = setTimeout(() => { if (!state.ready && !state.sync.slow) bootScreen('Ouverture de vos cahiers…', 'Connexion à vos données en cours.'); }, 5000);
    try {
      await St.init();
    } catch (e) {
      console.error(e);
      bootScreen('Ardoise n\'a pas pu démarrer.', String((e && e.message) || e));
      return;
    } finally {
      clearTimeout(patience);
    }
    A.applyTheme();
    // version en ligne : configuration à terminer, ou joueur à connecter, avant d'ouvrir l'appli
    if (state.mode === 'online' && (state.needLogin || state.needSetup)) { A.social.gate(); return; }
    A.shell();
    window.addEventListener('hashchange', () => A.nav.render());
    A.on('modules', () => A.nav.refresh());
    A.on('user', () => A.nav.refresh());
    A.on('sync', () => A.nav.refresh());
    A.on('settings', () => A.applyTheme());
    A.io.bindDrop();
    window.addEventListener('beforeunload', () => { St.flush(); });
    A.nav.render();
    if (A.online.active) A.social.start();
    if (state.mode === 'local' && state.storage === 'memory') UI.toast('Ce navigateur n\'autorise pas l\'enregistrement local : exportez une sauvegarde avant de fermer.', { kind: 'bad', ms: 9000 });
  }
  if (typeof document !== 'undefined') {
    // version publiée : KaTeX arrive après le démarrage ; les formules déjà à l'écran sont alors mises en forme sur place
    window.addEventListener('katex-ready', () => A.md.upgrade());
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})((globalThis.A = globalThis.A || {}));
