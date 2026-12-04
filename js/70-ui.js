/* Ardoise — boîte à outils d'interface : icônes, boutons, fenêtres, messages, graphiques de suivi. */
(function (A) {
  'use strict';
  const U = A.util, h = U.h, esc = U.esc;
  const UI = (A.ui = {});

  /* ---------- icônes (tracés 24×24) ---------- */
  const ICONS = {
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.8V20h4.8v-5.5h3.4V20h4.8V9.8"/>',
    modules: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    chart: '<path d="M3 20h18"/><path d="M6.5 20v-7M12 20V5M17.5 20v-10"/>',
    atelier: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8.5v7M8.5 12h7"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    book: '<path d="M12 6.2C10 4.8 7 4.2 4 4.2v14c3 0 6 .6 8 2 2-1.4 5-2 8-2v-14c-3 0-6 .6-8 2z"/><path d="M12 6.2v14"/>',
    cards: '<rect x="7" y="7.5" width="13" height="11" rx="2"/><path d="M4 15V6.5a2 2 0 0 1 2-2h10"/>',
    pencil: '<path d="m4 20 1.2-4.4L16.4 4.4a1.6 1.6 0 0 1 2.2 0l1 1a1.6 1.6 0 0 1 0 2.2L8.4 18.8z"/><path d="m14.5 6.3 3.2 3.2"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    half: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>',
    up: '<path d="m6 14.5 6-6 6 6"/>',
    down: '<path d="m6 9.5 6 6 6-6"/>',
    left: '<path d="m14.5 6-6 6 6 6"/>',
    right: '<path d="m9.5 6 6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    grip: '<circle cx="9" cy="6.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="6.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="17.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="17.5" r="1.3" fill="currentColor" stroke="none"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10 11v5.5M14 11v5.5"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11.5" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
    download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
    upload: '<path d="M12 16V5M7.5 9 12 4.5 16.5 9M5 20h14"/>',
    more: '<circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4.5 4.5"/>',
    filter: '<path d="M4 5.5h16l-6.2 7.2v6l-3.6-1.8v-4.2z"/>',
    flame: '<path d="M12 3.5c.6 3 3.8 4.6 3.8 8.6a3.8 3.8 0 0 1-7.6 0c0-1.700 .8-2.800 1.800-3.700 0 1.700 .9 2.600 1.700 2.600 0-2.800-.8-4.800 .3-7.500z"/><path d="M6.5 14.500a5.500 5.500 0 0 0 11 0"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.700"/>',
    flag: '<path d="M6 21V4M6 5h11.500l-2.200 3.800 2.200 3.800H6"/>',
    play: '<path d="M8 5.500v13l10.500-6.500z"/>',
    refresh: '<path d="M4.500 12a7.500 7.500 0 0 1 13-5.100L19.500 9M19.500 4.500V9H15M19.500 12a7.500 7.500 0 0 1-13 5.100L4.500 15M4.500 19.500V15H9"/>',
    info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500M12 7.700v.1"/>',
    warn: '<path d="M12 4 21 19.500H3z"/><path d="M12 10v4.500M12 17v.1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M5.300 18.700 7 17M17 7l1.700-1.700"/>',
    moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"/>',
    image: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="m3.500 16 5-5 4 4 3-3 5 5"/><circle cx="9" cy="9.500" r="1.400"/>',
    sparkle: '<path d="m11 4 1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800z"/><path d="m18.500 15.500.800 2.200 2.200.800-2.200.800-.800 2.200-.800-2.200-2.200-.800 2.200-.800z"/>',
    file: '<path d="M6.500 3.500h7.500l4 4V20.500h-11.500z"/><path d="M14 3.500v4h4"/>',
    list: '<path d="M8.500 6.500H20M8.500 12H20M8.500 17.500H20M4.500 6.500v.1M4.500 12v.1M4.500 17.500v.1"/>',
    bulb: '<path d="M9.500 18h5M10.500 21h3M12 3a6 6 0 0 0-4 10.500c.800.800 1.200 1.600 1.200 2.500h5.600c0-.900.400-1.700 1.200-2.500A6 6 0 0 0 12 3z"/>',
    cloud: '<path d="M7.500 18.500a4.300 4.300 0 0 1-.600-8.500 5.800 5.800 0 0 1 11.200 1.200 3.700 3.700 0 0 1-.600 7.300z"/>',
    device: '<rect x="4.500" y="5" width="15" height="10.500" rx="1.500"/><path d="M2.500 19h19"/>',
    code: '<path d="m8 7.500-4.500 4.500L8 16.500M16 7.500l4.500 4.500-4.500 4.500M13.500 5l-3 14"/>',
    lock: '<rect x="5.500" y="10.500" width="13" height="9.500" rx="2"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>',
    stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="2"/>',
    calc: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 7.5h7"/><path d="M8.7 11.8v.1M12 11.8v.1M15.3 11.8v.1M8.7 16v.1M12 16v.1M15.3 16v.1" stroke-width="2.2"/>',
    note: '<path d="M6.5 4.5h11A1.5 1.5 0 0 1 19 6v9l-5 4.5H6.5A1.5 1.5 0 0 1 5 18V6a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M19 15h-3.5a1.5 1.5 0 0 0-1.5 1.5v3"/><path d="M8.5 9h7M8.5 12.5h4"/>',
    eraser: '<path d="M20 19.5H9.4l-4.2-4.2a1.6 1.6 0 0 1 0-2.3l8.2-8.2a1.6 1.6 0 0 1 2.3 0l4 4a1.6 1.6 0 0 1 0 2.3l-8.3 8.4"/><path d="m9.3 9 5.9 5.9"/>',
    undo: '<path d="M8.5 5.5 4.5 9.5l4 4"/><path d="M4.5 9.5h9.5a5 5 0 0 1 0 10h-3"/>',
    keyboard: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><path d="M7 10.3v.1M10.3 10.3v.1M13.7 10.3v.1M17 10.3v.1" stroke-width="2.2"/><path d="M8 14h8"/>',
    widen: '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
    backspace: '<path d="M9 5.5h10A1.5 1.5 0 0 1 20.5 7v10a1.5 1.5 0 0 1-1.5 1.5H9L3.5 12z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/>',
    tonote: '<path d="M3.5 12h9M9 8.5l3.5 3.5L9 15.5"/><path d="M12.5 5H18a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 18 19h-5.5"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M6 6l3.5 3.5M14.5 14.5 18 18M18 6l-3.5 3.5M9.5 14.5 6 18"/>',
    star: '<path d="m12 4 2.400 5.100 5.600.700-4.100 3.900 1 5.500-4.900-2.700-4.900 2.700 1-5.500L4 9.800l5.600-.700z"/>',
    // version en ligne : défis, classements, comptes
    trophy: '<path d="M7.500 4.500h9v4a4.500 4.500 0 0 1-9 0z"/><path d="M7.500 6H5a2.500 2.500 0 0 0 2.700 3.400M16.500 6H19a2.500 2.500 0 0 1-2.700 3.400M12 13v3.200M8.500 20h7M9.700 20l.5-3.800h3.600l.5 3.800"/>',
    bolt: '<path d="M13.500 3 5.500 13.500h5.700L10 21l8.500-10.500h-5.700z"/>',
    podium: '<path d="M9 20V8.500h6V20M3.500 20v-7H9M15 14h5.500v6M2.500 20h19"/><path d="M12 4.500v1.500" stroke-width="2.200"/>',
    user: '<circle cx="12" cy="8.500" r="3.700"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    users: '<circle cx="9" cy="8.500" r="3.200"/><path d="M3.500 19a5.500 5.500 0 0 1 11 0"/><circle cx="16.500" cy="9.500" r="2.600"/><path d="M15.700 14.300a4.800 4.800 0 0 1 4.800 4.700"/>',
    medal: '<circle cx="12" cy="15" r="5"/><path d="M9 3.500h6l-1.900 6.700M10.900 10.200 9 3.500"/><path d="m12 12.800.700 1.400 1.500.2-1.100 1 .3 1.500-1.400-.700-1.400.700.3-1.500-1.100-1 1.500-.2z" fill="currentColor" stroke="none"/>',
    crown: '<path d="M4 8.500 8 12l4-6 4 6 4-3.500-1.500 9.500h-13z"/><path d="M5.500 20.500h13"/>',
    shield: '<path d="M12 3.500 5 6.200v5.300c0 4.300 3 7.500 7 9 4-1.500 7-4.700 7-9V6.200z"/><path d="m9 12 2.200 2.200L15.500 10"/>',
    key: '<circle cx="8" cy="15.500" r="3.700"/><path d="m10.700 12.800 8.300-8.300M15.500 8l2.500 2.500M17.700 5.800l2 2"/>',
    logout: '<path d="M14 4.500H7a1.500 1.500 0 0 0-1.500 1.500v12A1.500 1.500 0 0 0 7 19.500h7"/><path d="M11 12h9.500M17 8.500l3.500 3.500-3.500 3.500"/>',
    calendar: '<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/><path d="M8 14h.1M12 14h.1M16 14h.1M8 17h.1M12 17h.1" stroke-width="2.200"/>',
  };
  UI.icon = function (name, size) {
    const t = document.createElement('template');
    t.innerHTML = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"' +
      (size ? ' style="width:' + size + 'px;height:' + size + 'px"' : '') + '>' + (ICONS[name] || '') + '</svg>';
    return t.content.firstChild;
  };
  UI.logo = (cls) => {
    const t = document.createElement('template');
    t.innerHTML = '<svg class="' + (cls || 'brand-mark') + '" viewBox="0 0 40 40" aria-hidden="true"><rect x="1.500" y="1.500" width="37" height="37" rx="8" fill="#1f3b3a"/><rect x="5" y="5" width="30" height="30" rx="5" fill="#27494a"/><path d="M12.500 28 19.300 11.500h1.700L27.500 28M15 22.500h10" fill="none" stroke="#f1f2ea" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 31.500h18" stroke="#d8463f" stroke-width="2" stroke-linecap="round"/></svg>';
    return t.content.firstChild;
  };

  /* ---------- boutons ---------- */
  UI.btn = function (label, o = {}) {
    const cls = 'btn' + (o.kind ? ' btn-' + o.kind.split(' ').join(' btn-') : '') + (o.small ? ' btn-sm' : '') + (o.large ? ' btn-lg' : '') + (o.block ? ' btn-block' : '') + (o.class ? ' ' + o.class : '');
    const b = h(o.href ? 'a' : 'button', { class: cls, type: o.href ? null : 'button', href: o.href, title: o.title, disabled: o.disabled, 'aria-label': o.aria }, o.icon ? UI.icon(o.icon) : null, label != null && label !== '' ? h('span', label) : null);
    if (o.onclick) b.addEventListener('click', o.onclick);
    return b;
  };
  UI.iconBtn = function (icon, label, onclick, o = {}) {
    const b = h('button.icon-btn' + (o.class ? '.' + o.class : ''), { type: 'button', 'aria-label': label, title: label, disabled: o.disabled }, UI.icon(icon));
    if (onclick) b.addEventListener('click', onclick);
    return b;
  };
  UI.field = function (label, control, o = {}) {
    const id = control.id || (control.id = 'f-' + U.uid());
    return h('div.form-field' + (o.class ? '.' + o.class : ''), h('label', { for: id }, label), control, o.hint ? h('span.form-hint', o.hint) : null);
  };
  UI.seg = function (options, value, onchange, label) {
    const el = h('div.seg', { role: 'group', 'aria-label': label });
    options.forEach(([v, text]) => {
      const b = h('button', { type: 'button', 'aria-pressed': v === value ? 'true' : 'false' }, text);
      b.addEventListener('click', () => { [...el.children].forEach((c) => c.setAttribute('aria-pressed', c === b ? 'true' : 'false')); onchange(v); });
      el.appendChild(b);
    });
    return el;
  };

  /**
   * Cases à cocher présentées en pastilles : tout est coché au départ, on décoche ce dont on ne veut pas.
   * options : [valeur, libellé, nombre ?] ; off : Set des valeurs décochées, modifié sur place ; onchange() après chaque geste.
   * L'élément renvoyé a une méthode sync(), à appeler quand « off » a été modifié de l'extérieur.
   */
  UI.checks = function (label, options, off, onchange) {
    const id = 'ck-' + U.uid();
    const boxes = [];
    // deux raccourcis ; « Tout décocher » puis une case : la façon rapide de ne garder qu'un thème parmi beaucoup
    const set = (on) => () => { options.forEach(([v]) => (on ? off.delete(v) : off.add(v))); sync(); onchange(); };
    const all = h('button.link-btn', { type: 'button', 'aria-label': 'Tout cocher : ' + label, onclick: set(true) }, 'Tout cocher');
    const none = h('button.link-btn', { type: 'button', 'aria-label': 'Tout décocher : ' + label, onclick: set(false) }, 'Tout décocher');
    const sync = () => {
      // la classe « is-on » colore la pastille cochée, y compris dans les navigateurs qui ignorent le sélecteur :has()
      boxes.forEach((b, i) => { b.checked = !off.has(options[i][0]); b.parentNode.classList.toggle('is-on', b.checked); });
      all.hidden = options.every(([v]) => !off.has(v));
      none.hidden = options.every(([v]) => off.has(v));
    };
    const list = h('div.checks', options.map(([v, text, n]) => {
      const box = h('input', { type: 'checkbox' });
      box.addEventListener('change', () => { if (box.checked) off.delete(v); else off.add(v); sync(); onchange(); });
      boxes.push(box);
      return h('label.check-chip', box, h('span.check-chip-text', text), n != null ? h('span.check-chip-n.num', String(n)) : null);
    }));
    sync();
    const el = h('div.checks-group', { role: 'group', 'aria-labelledby': id }, h('div.checks-head', h('span.form-label', { id }, label), all, none), list);
    el.sync = sync;
    return el;
  };

  /** Une case à cocher seule, en pastille comme celles de UI.checks. onchange(cochée) ; l'élément renvoyé a set(cochée). */
  UI.check = function (label, checked, onchange) {
    const box = h('input', { type: 'checkbox' });
    const el = h('label.check-chip', box, h('span.check-chip-text', label));
    el.set = (on) => { box.checked = !!on; el.classList.toggle('is-on', box.checked); };
    box.addEventListener('change', () => { el.set(box.checked); onchange(box.checked); });
    el.set(checked);
    return el;
  };

  /* ---------- fenêtres ---------- */
  const root = () => document.getElementById('layers');
  let openModals = 0;
  UI.modal = function (o) {
    const prev = document.activeElement;
    const body = h('div.modal-body');
    U.append(body, o.body);
    const foot = h('div.modal-foot');
    const box = h('div.modal' + (o.wide ? '.modal-wide' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title },
      h('div.modal-head', h('h2', o.title), o.dismissable === false ? null : UI.iconBtn('x', 'Fermer', () => close())),
      body, foot);
    const layer = h('div.layer', box);
    let closed = false;
    function close(result) {
      if (closed) return;
      closed = true;
      openModals--;
      layer.remove();
      document.removeEventListener('keydown', onKey, true);
      if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
      o.onClose && o.onClose(result);
    }
    function onKey(e) {
      if (e.key === 'Escape' && o.dismissable !== false && layer === root().lastElementChild) { e.stopPropagation(); close(); }
      if (e.key === 'Tab') {
        const f = box.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    layer.addEventListener('mousedown', (e) => { if (e.target === layer && o.dismissable !== false) close(); });
    const api = { el: box, body, foot, close, setActions };
    function setActions(actions) {
      U.clear(foot);
      foot.hidden = !actions || !actions.length;
      (actions || []).forEach((a) => foot.appendChild(a.nodeType ? a : UI.btn(a.label, { kind: a.kind, icon: a.icon, disabled: a.disabled, onclick: () => a.onclick ? a.onclick(api) : close() })));
    }
    setActions(o.actions);
    root().appendChild(layer);
    openModals++;
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => { const t = box.querySelector('[autofocus], .modal-body input, .modal-body textarea, .modal-body select') || foot.querySelector('.btn-primary') || box.querySelector('button'); t && t.focus({ preventScroll: true }); }, 30);
    return api;
  };
  UI.modalOpen = () => openModals > 0;
  UI.confirm = function (o) {
    return new Promise((resolve) => {
      let answered = false;
      UI.modal({
        title: o.title,
        body: [o.text ? h('p', o.text) : null, o.body || null],
        onClose: () => { if (!answered) resolve(false); },
        actions: [
          { label: o.cancel || 'Annuler', kind: 'ghost' },
          { label: o.ok || 'Confirmer', kind: o.danger ? 'danger primary' : 'primary', onclick: (m) => { answered = true; resolve(true); m.close(); } },
        ],
      });
    });
  };
  UI.prompt = function (o) {
    return new Promise((resolve) => {
      let done = false;
      const input = h('input.field', { type: 'text', value: o.value || '', placeholder: o.placeholder || '' });
      const submit = (m) => { const v = input.value.trim(); if (!v && !o.allowEmpty) { input.focus(); return; } done = true; resolve(v); m.close(); };
      const m = UI.modal({
        title: o.title,
        body: [o.text ? h('p.muted', o.text) : null, UI.field(o.label || 'Nom', input)],
        onClose: () => { if (!done) resolve(null); },
        actions: [{ label: 'Annuler', kind: 'ghost' }, { label: o.ok || 'Valider', kind: 'primary', onclick: submit }],
      });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(m); } });
      setTimeout(() => input.select(), 40);
    });
  };

  /* ---------- messages ---------- */
  UI.toast = function (message, o = {}) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const t = h('div.toast' + (o.kind === 'bad' ? '.toast-bad' : ''), { role: 'status' }, h('span', message));
    if (o.action) t.appendChild(h('button', { type: 'button', onclick: () => { t.remove(); o.action.fn(); } }, o.action.label));
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), o.ms || (o.action ? 7000 : 3800));
  };

  /* ---------- menus ---------- */
  let closeMenu = null;
  UI.menuOpen = () => !!closeMenu;
  UI.menu = function (anchor, items) {
    if (closeMenu) closeMenu();
    const m = h('div.menu', { role: 'menu' });
    items.filter(Boolean).forEach((it) => {
      if (it === 'sep') { m.appendChild(h('hr')); return; }
      if (it.title) { m.appendChild(h('div.menu-title', it.title)); return; }
      // it.checked (vrai ou faux) : choix parmi plusieurs, la coche occupe la place de l'icône
      const lead = it.checked != null ? h('span.menu-check', it.checked ? UI.icon('check', 18) : null) : it.icon ? UI.icon(it.icon, 18) : null;
      m.appendChild(h('button' + (it.danger ? '.danger' : ''), { type: 'button', role: it.checked != null ? 'menuitemradio' : 'menuitem', 'aria-checked': it.checked != null ? String(!!it.checked) : null, onclick: () => { close(); it.onclick(); } }, lead, h('span', it.label)));
    });
    document.getElementById('layers').appendChild(m);
    const r = anchor.getBoundingClientRect(), w = m.offsetWidth, hh = m.offsetHeight;
    let x = Math.min(window.innerWidth - w - 8, Math.max(8, r.right - w)), y = r.bottom + 6;
    if (y + hh > window.innerHeight - 8) y = Math.max(8, r.top - hh - 6);
    m.style.left = x + 'px';
    m.style.top = y + 'px';
    const onDoc = (e) => { if (!m.contains(e.target)) close(); };
    const onKey = (e) => {
      if (e.key === 'Escape') { close(); anchor.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const b = [...m.querySelectorAll('button')], i = b.indexOf(document.activeElement);
        b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus();
      }
    };
    function close() { m.remove(); document.removeEventListener('mousedown', onDoc, true); document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', close); closeMenu = null; }
    closeMenu = close;
    setTimeout(() => { document.addEventListener('mousedown', onDoc, true); document.addEventListener('keydown', onKey, true); window.addEventListener('resize', close); const b = m.querySelector('button'); b && b.focus(); }, 0);
  };

  /* ---------- jauges ---------- */
  UI.meter = (pct, cls) => h('div.meter' + (cls ? '.' + cls : ''), { role: 'img', 'aria-label': Math.round(pct * 100) + ' %' }, h('i', { style: { width: Math.round(U.clamp(pct, 0, 1) * 100) + '%' } }));
  UI.ring = function (pct, o = {}) {
    const size = o.size || 44, sw = o.stroke || 5, r = (size - sw) / 2, c = 2 * Math.PI * r;
    const p = U.clamp(pct || 0, 0, 1);
    const el = h('div.ring', { style: { width: size + 'px', height: size + 'px' }, role: 'img', 'aria-label': o.label || Math.round(p * 100) + ' %' });
    el.innerHTML = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"><circle class="ring-track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + sw + '"/>' +
      '<circle class="ring-fill" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + sw + '" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + (c * (1 - p)).toFixed(2) + '"/></svg>';
    if (o.text !== false) el.appendChild(h('span.ring-text', { style: o.fontSize ? { fontSize: o.fontSize } : null }, o.text != null ? o.text : Math.round(p * 100) + ''));
    return el;
  };
  UI.lvl = function (stage) {
    // « déjà connue » : barres pleines mais en contour (déclaré, pas vérifié) ; « ignorée » : barres éteintes
    const n = { new: 0, learning: 1, known: 3, mastered: 4, marked: 4 }[stage] || 0;
    return h('span.lvl' + (stage === 'marked' || stage === 'ignored' ? '.lvl-' + stage : ''), { 'aria-hidden': 'true' }, [1, 2, 3, 4].map((i) => h('i' + (i <= (stage === 'learning' ? 2 : n) ? '.on' : ''))));
  };
  UI.dots = (n, max = 3) => h('span.dots', { title: 'Difficulté ' + n + ' sur ' + max, role: 'img', 'aria-label': 'Difficulté ' + n + ' sur ' + max }, Array.from({ length: max }, (_, i) => h('i' + (i < n ? '.on' : ''))));
  UI.empty = function (o) {
    return h('div.empty', o.title ? h('h3', o.title) : null, o.text ? h('p', o.text) : null, o.actions ? h('div.row', o.actions) : null);
  };
  UI.notice = (text, kind, iconName) => h('div.notice' + (kind ? '.notice-' + kind : ''), UI.icon(iconName || (kind === 'warn' || kind === 'bad' ? 'warn' : 'info')), h('div', text));

  /* ---------- presse-papiers, fichiers ---------- */
  UI.copy = async function (text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* repli ci-dessous */ }
    try {
      const ta = h('textarea', { style: { position: 'fixed', opacity: '0', top: '0' }, value: text });
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  };
  /** Bouton « Copier » qui confirme sur place. */
  UI.copyBtn = function (label, getText, o = {}) {
    const b = UI.btn(label, Object.assign({ icon: 'copy' }, o));
    b.addEventListener('click', async () => {
      const text = getText();
      if (text == null || text === '') return; // rien à copier : l'appelant a déjà dit pourquoi
      const ok = await UI.copy(text);
      UI.toast(ok ? 'Copié dans le presse-papiers.' : 'Copie impossible : sélectionnez le texte et copiez-le à la main.', { kind: ok ? null : 'bad' });
    });
    return b;
  };
  /** Propose un fichier à l'enregistrement. Dans une page Claude sans téléchargement possible, affiche le contenu à copier. */
  UI.download = async function (filename, text) {
    const dl = A.caps.downloads;
    if (dl) {
      try { await dl.save({ filename, data: text }); UI.toast('Fichier enregistré : ' + filename); return 'saved'; }
      catch (e) {
        if (e && e.code === 'declined') return 'declined';
        if (e && e.code === 'rate_limited') { UI.toast('Un enregistrement est déjà en cours. Réessayez dans un instant.', { kind: 'bad' }); return 'failed'; }
      }
    } else if (!A.caps.host) {
      try {
        const url = URL.createObjectURL(new Blob([text], { type: /\.json$/.test(filename) ? 'application/json' : 'text/plain' }));
        const a = h('a', { href: url, download: filename, style: { display: 'none' } });
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1500);
        UI.toast('Fichier téléchargé : ' + filename);
        return 'saved';
      } catch (e) { /* repli ci-dessous */ }
    }
    const ta = h('textarea.field.code', { rows: 12, readonly: true, value: text });
    UI.modal({
      title: filename, wide: true,
      body: [h('p.muted', 'Le téléchargement direct n\'est pas disponible ici. Copiez ce contenu et enregistrez-le dans un fichier nommé « ' + filename + ' ».'), ta],
      actions: [{ label: 'Fermer', kind: 'ghost' }, UI.copyBtn('Copier tout', () => text, { kind: 'primary' })],
    });
    return 'shown';
  };
  UI.pickFiles = function (o = {}) {
    return new Promise((resolve) => {
      const input = h('input', { type: 'file', accept: o.accept || '', multiple: !!o.multiple, style: { display: 'none' } });
      input.addEventListener('change', () => { resolve([...input.files]); input.remove(); });
      document.body.appendChild(input);
      input.click();
    });
  };
  UI.readText = (file) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(r.error); r.readAsText(file); });
  /** Réduit une image choisie et la renvoie en data: URI (JPEG/PNG/WebP), pour l'embarquer dans un module. */
  UI.readImage = function (file, max = 1100) {
    return new Promise((resolve, reject) => {
      if (/svg/.test(file.type)) { UI.readText(file).then(resolve, reject); return; }
      const r = new FileReader();
      r.onerror = () => reject(r.error);
      r.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Image illisible'));
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k));
          c.height = Math.max(1, Math.round(img.height * k));
          const g = c.getContext('2d');
          if (file.type !== 'image/png') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
          g.drawImage(img, 0, 0, c.width, c.height);
          let out = file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82);
          if (file.type === 'image/png' && out.length > 400000) out = c.toDataURL('image/jpeg', 0.85);
          resolve(out);
        };
        img.src = String(r.result);
      };
      r.readAsDataURL(file);
    });
  };

  /* ---------- infobulle des graphiques ---------- */
  let tipEl = null;
  function tipShow(target, html) {
    if (!tipEl) { tipEl = h('div.tip', { role: 'tooltip' }); document.body.appendChild(tipEl); }
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    const r = target.getBoundingClientRect(), w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    tipEl.style.left = U.clamp(r.left + r.width / 2 - w / 2, 6, window.innerWidth - w - 6) + 'px';
    tipEl.style.top = (r.top - hh - 8 < 6 ? r.bottom + 8 : r.top - hh - 8) + 'px';
  }
  const tipHide = () => { if (tipEl) tipEl.hidden = true; };
  function tipBind(el) {
    el.addEventListener('pointerover', (e) => { const t = e.target.closest('[data-tip]'); if (t) tipShow(t, t.dataset.tip); });
    el.addEventListener('pointerout', tipHide);
    el.addEventListener('focusin', (e) => { const t = e.target.closest('[data-tip]'); if (t) tipShow(t, t.dataset.tip); });
    el.addEventListener('focusout', tipHide);
    return el;
  }
  UI.tipBind = tipBind;
  UI.tipHide = tipHide;

  /* ---------- graphiques de suivi (SVG) ---------- */
  const C = (A.chart = {});
  function niceMax(v) {
    if (v <= 5) return 5;
    const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  /** Colonnes : data = [{ label, value, tip }] */
  C.bars = function (data, o = {}) {
    const W = o.width || 520, H = o.height || 170, L = 30, R = 6, T = 12, B = 22;
    const pw = W - L - R, ph = H - T - B, n = data.length;
    const max = o.max || niceMax(Math.max(1, ...data.map((d) => d.value)));
    const band = pw / n, bw = Math.min(24, band - 2);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '"><g class="c-grid">';
    for (const t of [0, 0.5, 1]) { const y = T + ph - ph * t; s += '<line x1="' + L + '" y1="' + y + '" x2="' + (W - R) + '" y2="' + y + '"/>'; }
    s += '</g><g class="c-axis">';
    for (const t of [0, 0.5, 1]) s += '<text x="' + (L - 6) + '" y="' + (T + ph - ph * t + 4) + '" text-anchor="end">' + U.fmtNum(max * t, 1) + '</text>';
    data.forEach((d, i) => { if (d.label) s += '<text x="' + (L + band * i + band / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(d.label) + '</text>'; });
    s += '</g>';
    data.forEach((d, i) => {
      const x = L + band * i + (band - bw) / 2, bh = d.value > 0 ? Math.max(3, (ph * d.value) / max) : 2, y = T + ph - bh, r = Math.min(4, bw / 2, bh);
      s += '<rect class="c-hit" x="' + (L + band * i) + '" y="' + T + '" width="' + band + '" height="' + (ph + 4) + '" tabindex="0" data-tip="' + esc(d.tip || '') + '"/>';
      s += '<path class="c-bar' + (d.value > 0 ? '' : ' c-bar-0') + '" d="M' + x + ' ' + (T + ph) + 'V' + (y + r) + 'q0-' + r + ' ' + r + '-' + r + 'h' + (bw - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (T + ph) + 'z" pointer-events="none"/>';
    });
    s += '</svg>';
    return tipBind(h('div.chart', { html: s }));
  };
  /** Courbe : points = [{ label, value, tip }] ; o.threshold = { value, label } ; o.max */
  C.line = function (points, o = {}) {
    const W = o.width || 520, H = o.height || 190, L = 32, R = 16, T = 14, B = 24;
    const pw = W - L - R, ph = H - T - B, n = points.length;
    const max = o.max || niceMax(Math.max(1, ...points.map((d) => d.value)));
    const X = (i) => (n === 1 ? L + pw / 2 : L + (pw * i) / (n - 1)), Y = (v) => T + ph - (ph * v) / max;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '"><g class="c-grid">';
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    for (const t of ticks) s += '<line x1="' + L + '" y1="' + Y(max * t) + '" x2="' + (W - R) + '" y2="' + Y(max * t) + '"/>';
    s += '</g><g class="c-axis">';
    for (const t of [0, 0.5, 1]) s += '<text x="' + (L - 6) + '" y="' + (Y(max * t) + 4) + '" text-anchor="end">' + U.fmtNum(max * t, 1) + '</text>';
    const every = Math.ceil(n / 8);
    points.forEach((d, i) => { if (d.label && (i % every === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < every / 2)) s += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle') + '">' + esc(d.label) + '</text>'; });
    s += '</g>';
    if (o.threshold) {
      const y = Y(o.threshold.value);
      s += '<line class="c-thr" x1="' + L + '" y1="' + y + '" x2="' + (W - R) + '" y2="' + y + '"/><text class="c-lab" x="' + (W - R) + '" y="' + (y - 5) + '" text-anchor="end">' + esc(o.threshold.label) + '</text>';
    }
    if (n > 1) {
      const d = points.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.value).toFixed(1)).join('');
      s += '<path class="c-area" d="' + d + 'L' + X(n - 1).toFixed(1) + ' ' + (T + ph) + 'L' + X(0).toFixed(1) + ' ' + (T + ph) + 'z"/><path class="c-line" d="' + d + '"/>';
    }
    points.forEach((p, i) => {
      const last = i === n - 1;
      s += '<circle class="c-dot" cx="' + X(i).toFixed(1) + '" cy="' + Y(p.value).toFixed(1) + '" r="' + (last ? 5 : 4) + '"/>';
      s += '<circle class="c-hit" cx="' + X(i).toFixed(1) + '" cy="' + Y(p.value).toFixed(1) + '" r="13" tabindex="0" data-tip="' + esc(p.tip || '') + '"/>';
      if (last) s += '<text class="c-val" x="' + X(i).toFixed(1) + '" y="' + (Y(p.value) - 10).toFixed(1) + '" text-anchor="' + (n === 1 ? 'middle' : 'end') + '">' + esc(p.text || U.fmtNum(p.value, 1)) + '</text>';
    });
    s += '</svg>';
    return tipBind(h('div.chart', { html: s }));
  };
  /** Barre segmentée : parts = [{ key, label, value }] */
  C.segments = function (parts, o = {}) {
    const total = U.sum(parts, (p) => p.value) || 1;
    const bar = h('div.segbar', { role: 'img', 'aria-label': parts.map((p) => p.label + ' : ' + p.value).join(', ') });
    parts.forEach((p) => {
      if (!p.value) return;
      const share = p.value / total;
      bar.appendChild(h('span.seg-' + p.key, { style: { flex: p.value + ' 1 0', minWidth: '6px' }, tabindex: '0', dataset: { tip: '<b>' + esc(p.label) + '</b> : ' + p.value + ' (' + Math.round(share * 100) + ' %)' } }, share >= 0.12 ? String(p.value) : ''));
    });
    const legend = h('div.legend', parts.map((p) => h('span', h('i.seg-' + p.key), p.label + (o.counts === false ? '' : ' : ' + p.value))));
    return tipBind(h('div.stack', { style: { gap: '8px' } }, bar, legend));
  };
  /** Calendrier d'activité : days = { 'AAAA-MM-JJ': { n } } */
  C.heat = function (days, weeks = 16) {
    const today = U.dayStart();
    const dow = (new Date(today).getDay() + 6) % 7; // lundi = 0
    const first = U.addDays(today, -dow - (weeks - 1) * 7);
    const el = h('div.heat', { role: 'img', 'aria-label': 'Activité des ' + weeks + ' dernières semaines' });
    for (let i = 0; i < weeks * 7; i++) {
      const t = U.addDays(first, i), k = U.dayKey(t), n = (days[k] || {}).n || 0;
      const lvl = n === 0 ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4;
      el.appendChild(h('i' + (t > today ? '.future' : ''), { dataset: { l: lvl, tip: '<b>' + esc(U.fmtDate(t, { weekday: true })) + '</b><br>' + (n ? U.plural(n, 'réponse') : 'aucune activité') }, tabindex: t > today ? null : '-1' }));
    }
    return tipBind(el);
  };
})((globalThis.A = globalThis.A || {}));
