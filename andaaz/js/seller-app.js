/* ============================================================
   Andaaz Collection — seller console UI
   Views: dashboard, products, stock, settings + product editor.
   Depends on window.AZSeller (seller-store.js).
   ============================================================ */
(function () {
  'use strict';
  const S = window.AZSeller;
  if (!S) return;
  const { esc, fmt, clampInt, typeLabel } = S;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const ic = (name, cls) => `<svg class="sl-ic${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#s-${name}"/></svg>`;

  const PAGE = 20;
  const LOW = 3;                      // low-stock threshold (units per size)
  const VIEWS = ['home', 'inventory', 'stock', 'settings'];
  const VIEW_TITLE = { home: 'Dashboard', inventory: 'Products', stock: 'Stock', settings: 'Settings' };
  const UI = {
    view: 'home',
    inv: { q: '', status: 'all', coll: 'all', sort: 'updated', page: 1, sel: new Set() },
    stock: { q: '', filter: 'all', only: '' },
    editor: null,
  };

  /* ---------- tiny helpers ---------- */
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || 'S')[0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }
  function ago(iso) {
    const t = Date.parse(iso || ''); if (!t) return '—';
    const diff = Date.now() - t;
    if (diff < 60e3) return 'just now';
    if (diff < 3600e3) return Math.round(diff / 60e3) + 'm ago';
    if (diff < 864e5) return Math.round(diff / 3600e3) + 'h ago';
    if (diff < 7 * 864e5) return Math.round(diff / 864e5) + 'd ago';
    return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  function dateLabel(iso) {
    const t = Date.parse(iso || '');
    return t ? new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
  }
  const debounce = (fn, ms) => { let t; return function () { clearTimeout(t); const a = arguments, self = this; t = setTimeout(() => fn.apply(self, a), ms || 180); }; };
  function download(name, text, mime) {
    const blob = new Blob([text], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      try {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
      } catch (e2) { return false; }
    }
  }
  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------- toast ---------- */
  function toast(msg, kind) {
    const wrap = $('#slToasts'); if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'sl-toast' + (kind === 'warn' ? ' warn' : '');
    el.innerHTML = ic(kind === 'warn' ? 'alert' : 'check') + `<span>${esc(msg)}</span>`;
    wrap.appendChild(el);
    while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 2600);
  }

  /* ---------- modal ---------- */
  let modalToken = 0;
  let modalOnClose = null;
  function openModal(inner, opts) {
    opts = opts || {};
    const m = $('#slModal'); modalToken += 1;
    m.innerHTML = inner; m.hidden = false;
    document.documentElement.classList.add('sl-lock');
    requestAnimationFrame(() => m.classList.add('on'));
    modalOnClose = opts.onClose || null;
    const focusSel = opts.focus || '[data-autofocus]';
    setTimeout(() => {
      const target = focusSel ? $(focusSel, m) : null;
      if (target && !target.disabled) target.focus({ preventScroll: true });
    }, 60);
  }
  function closeModal() {
    const m = $('#slModal'); if (m.hidden) return;
    const token = ++modalToken;
    m.classList.remove('on');
    document.documentElement.classList.remove('sl-lock');
    const cb = modalOnClose; modalOnClose = null;
    setTimeout(() => { if (token === modalToken) { m.hidden = true; m.innerHTML = ''; } }, 210);
    if (cb) cb();
  }
  const modalOpen = () => !$('#slModal').hidden;

  /* ---------- confirm (sits above the editor modal) ---------- */
  function ensureConfirmNode() {
    let m = $('#slConfirm');
    if (!m) { m = document.createElement('div'); m.id = 'slConfirm'; m.className = 'sl-modal'; m.hidden = true; m.style.zIndex = '140'; document.body.appendChild(m); }
    return m;
  }
  let confirmToken = 0;
  function askConfirm(o) {
    const m = ensureConfirmNode(); confirmToken += 1; const token = confirmToken;
    m.innerHTML = `<div class="sl-sheet sl-sheet-sm${o.wide ? ' sl-sheet-md' : ''}" role="alertdialog" aria-modal="true" aria-label="${esc(o.title)}">
      <div class="sl-confirm">
        <div class="sl-confirm-ic">${ic(o.icon || 'alert')}</div>
        <h2>${esc(o.title)}</h2>
        <p>${o.body || ''}</p>
        <div class="sl-confirm-actions">
          <button class="sl-btn sl-btn-out" type="button" data-cf="no">${esc(o.cancel || 'Cancel')}</button>
          <button class="sl-btn ${o.danger ? 'sl-btn-signal' : 'sl-btn-ink'}" type="button" data-cf="yes">${esc(o.confirm || 'Confirm')}</button>
        </div>
      </div>
    </div>`;
    m.hidden = false;
    requestAnimationFrame(() => m.classList.add('on'));
    const finish = (yes) => {
      m.classList.remove('on'); m.onclick = null;
      setTimeout(() => { if (token === confirmToken && !m.classList.contains('on')) { m.hidden = true; m.innerHTML = ''; } }, 200);
      if (yes && o.onConfirm) o.onConfirm();
    };
    m.onclick = (e) => {
      if (e.target === m) return finish(false);
      const b = e.target.closest('[data-cf]'); if (!b) return;
      finish(b.dataset.cf === 'yes');
    };
    setTimeout(() => { const y = $('[data-cf="yes"]', m); if (y && o.danger) y.focus({ preventScroll: true }); }, 50);
  }
  const confirmOpen = () => { const m = $('#slConfirm'); return !!(m && !m.hidden); };
  function closeConfirm() { const m = $('#slConfirm'); if (m && !m.hidden) { m.onclick && m.onclick({ target: m }); } }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (confirmOpen()) { closeConfirm(); return; }
    if (modalOpen()) closeModal();
  });

  /* ============================================================
     AUTH
     ============================================================ */
  function passScore(p) {
    let s = 0; const v = String(p || '');
    if (v.length >= 6) s = 1;
    if (v.length >= 10) s = 2;
    if (v.length >= 6 && /[A-Za-z]/.test(v) && /\d/.test(v)) s = Math.max(s, 2);
    if (v.length >= 10 && /[A-Za-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v)) s = 3;
    if (v.length >= 14) s = 4;
    return s;
  }
  const SCORE_TXT = ['Use 6+ characters. A mix of letters, numbers and symbols is stronger.', 'Weak — a little short.', 'Okay — add a number or symbol.', 'Good passcode.', 'Strong passcode.'];

  function authArt(mode) {
    const cat = S.get();
    const live = cat.products.filter((p) => p.active !== false);
    const pics = live.filter((p) => p.images && p.images.length).slice(0, 4).map((p) => p.images[0].src);
    const title = mode === 'setup' ? 'Run the shop from behind the counter.' : 'Back to the counter.';
    const copy = mode === 'setup'
      ? 'Add products, change prices and set stock for every size. Everything saves straight to your shop on this browser.'
      : 'Sign in with your passcode to manage products, prices and stock.';
    return `<div class="sl-auth-art">
      <a class="sl-auth-brand" href="index.html" aria-label="Andaaz Collection shop"><b>ANDAAZ</b><span>COLLECTION</span></a>
      <div class="sl-art-mid">
        <div class="sl-art-kick">Seller console</div>
        <h2 class="sl-art-title">${esc(title)}</h2>
        <p class="sl-art-copy">${esc(copy)}</p>
        ${pics.length ? `<div class="sl-art-strip">${pics.map((src) => `<img src="${esc(src)}" alt="" width="96" height="128">`).join('')}</div>` : ''}
      </div>
      <div class="sl-art-foot"><span><b>${live.length}</b> live products</span><span>Private to this browser</span></div>
    </div>`;
  }

  function authNote() {
    return `<div class="sl-auth-note">${ic('shield')}<div><b>Local passcode.</b> Your seller account and catalogue live in this browser only. It keeps the console private on your device — it is not server-side security.</div></div>`;
  }

  function authMsg(text) {
    const m = $('#authMsg'); if (!m) return;
    if (!text) { m.hidden = true; m.innerHTML = ''; return; }
    m.hidden = false; m.className = 'sl-msg err'; m.innerHTML = ic('alert') + `<span>${esc(text)}</span>`;
  }

  function renderAuth(info) {
    $('#slShell').hidden = true; $('#slBoot').hidden = true;
    const auth = $('#slAuth'); auth.hidden = false;
    const account = S.getAccount();
    const mode = account ? 'login' : 'setup';

    const setupForm = `
      <form class="sl-auth-form" id="authForm" novalidate>
        <div class="sl-field">
          <label class="sl-label" for="auName">Your name</label>
          <input class="sl-input" id="auName" name="name" autocomplete="name" maxlength="60" placeholder="e.g. Riya" required data-autofocus>
        </div>
        <div class="sl-field">
          <label class="sl-label" for="auEmail">Email <small>optional</small></label>
          <input class="sl-input" id="auEmail" name="email" type="email" autocomplete="email" maxlength="120" placeholder="you@example.com">
        </div>
        <div class="sl-field">
          <label class="sl-label" for="auPass">Create passcode</label>
          <input class="sl-input" id="auPass" name="passcode" type="password" autocomplete="new-password" placeholder="At least 6 characters">
          <div class="sl-pass-meter" id="auMeter" data-score="0" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <div class="sl-help" id="auMeterTxt">${SCORE_TXT[0]}</div>
        </div>
        <div class="sl-field">
          <label class="sl-label" for="auPass2">Confirm passcode</label>
          <input class="sl-input" id="auPass2" name="confirm" type="password" autocomplete="new-password" placeholder="Type it again">
        </div>
        <label class="sl-check"><input type="checkbox" id="auRemember" checked> Keep me signed in on this device for 30 days</label>
        <div class="sl-msg err" id="authMsg" hidden></div>
        <button class="sl-btn sl-btn-ink sl-btn-lg sl-btn-block" type="submit">Create seller account ${ic('arrow-r')}</button>
      </form>`;

    const loginForm = `
      <form class="sl-auth-form" id="authForm" novalidate>
        <div class="sl-field">
          <label class="sl-label" for="auWho">Email or name</label>
          <input class="sl-input" id="auWho" name="who" autocomplete="username" placeholder="${esc((account && account.name) || 'Your name')}" required data-autofocus>
        </div>
        <div class="sl-field">
          <label class="sl-label" for="auPass">Passcode</label>
          <input class="sl-input" id="auPass" name="passcode" type="password" autocomplete="current-password" placeholder="Your passcode">
        </div>
        <label class="sl-check"><input type="checkbox" id="auRemember" checked> Keep me signed in on this device for 30 days</label>
        <div class="sl-msg err" id="authMsg" hidden></div>
        <button class="sl-btn sl-btn-ink sl-btn-lg sl-btn-block" type="submit">Sign in ${ic('arrow-r')}</button>
      </form>
      <div class="sl-auth-row"><span>Forgot your passcode?</span><button class="sl-link" type="button" id="authReset">Reset console</button></div>`;

    auth.innerHTML = `${authArt(mode)}
      <div class="sl-auth-main">
        <div class="sl-auth-card">
          <div class="sl-auth-eyebrow">${ic(mode === 'setup' ? 'user' : 'lock')}Seller access</div>
          <h1>${mode === 'setup' ? 'Create your seller passcode' : 'Sign in to your console'}</h1>
          <p class="sl-auth-sub">${mode === 'setup'
            ? 'First time here? Set a passcode to lock the console on this device. You only need to do this once.'
            : `Welcome back, ${esc((account.name || 'Seller').split(' ')[0])}. Enter your details to open the console.`}</p>
          ${info ? `<div class="sl-msg info" style="margin-top:18px">${ic('check')}<span>${esc(info)}</span></div>` : ''}
          ${mode === 'setup' ? setupForm : loginForm}
          ${authNote()}
        </div>
      </div>`;

    // fresh listeners on the new form
    const form = $('#authForm');
    if (mode === 'setup') {
      const pass = $('#auPass'), meter = $('#auMeter'), meterTxt = $('#auMeterTxt');
      pass.addEventListener('input', () => {
        const sc = passScore(pass.value);
        meter.dataset.score = String(sc);
        meterTxt.textContent = SCORE_TXT[sc];
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); authMsg('');
        const name = $('#auName').value.trim(), email = $('#auEmail').value.trim();
        const p1 = $('#auPass').value, p2 = $('#auPass2').value;
        if (name.length < 2) { authMsg('Enter your name.'); $('#auName').focus(); return; }
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { authMsg('That email address does not look right.'); $('#auEmail').focus(); return; }
        if (p1.length < 6) { authMsg('Passcode must be at least 6 characters.'); $('#auPass').focus(); return; }
        if (p1 !== p2) { authMsg('The two passcodes do not match.'); $('#auPass2').focus(); return; }
        const btn = $('button[type="submit"]', form); btn.disabled = true;
        try {
          const res = await S.setupAccount({ name, email, passcode: p1 });
          if (!res.ok) { btn.disabled = false; authMsg(res.error || 'Could not create the account.'); return; }
        } catch (err) { btn.disabled = false; authMsg('Could not secure the passcode in this browser. Open the site over https and try again.'); return; }
        S.startSession($('#auRemember').checked);
        enterShell();
        toast('Account created — welcome, ' + name.split(' ')[0]);
      });
    } else {
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); authMsg('');
        const who = $('#auWho').value.trim().toLowerCase(), pass = $('#auPass').value;
        const a = S.getAccount();
        const idOk = !!a && ((a.email && a.email.toLowerCase() === who) || (a.name && a.name.toLowerCase() === who));
        if (!who) { authMsg('Enter your name or email.'); $('#auWho').focus(); return; }
        if (!idOk) { authMsg(`That does not match the seller account saved on this browser (${a && a.email ? a.email : a && a.name ? a.name : 'unknown'}).`); $('#auWho').focus(); return; }
        if (!pass) { authMsg('Enter your passcode.'); $('#auPass').focus(); return; }
        const btn = $('button[type="submit"]', form); btn.disabled = true;
        let ok = false;
        try { ok = await S.verifyPasscode(pass); } catch (err) { ok = false; }
        if (!ok) { btn.disabled = false; authMsg('Wrong passcode. Try again.'); $('#auPass').select(); return; }
        S.startSession($('#auRemember').checked);
        enterShell();
        toast('Signed in');
      });
      $('#authReset').addEventListener('click', () => {
        askConfirm({
          icon: 'trash', danger: true, title: 'Reset the console?', confirm: 'Reset everything',
          body: 'This clears your <b>passcode</b> and all <b>catalogue changes saved in this browser</b> (products, prices, stock), and brings back the original sample catalogue. Export a backup from Settings first if you might need it.',
          onConfirm: () => { S.resetConsole(); UI.inv.sel.clear(); renderAuth('Console reset. Create a new seller passcode.'); },
        });
      });
    }
    setTimeout(() => { const f = $('[data-autofocus]', auth); if (f) f.focus({ preventScroll: true }); }, 40);
    window.scrollTo(0, 0);
  }

  /* ============================================================
     SHELL (side rail, top bar, tab bar, router)
     ============================================================ */
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '').toLowerCase();
    return VIEWS.includes(h) ? h : 'home';
  }
  function go(view, replace) {
    if (!VIEWS.includes(view)) view = 'home';
    UI.view = view;
    if (parseHash() !== view) {
      if (replace) history.replaceState(null, '', '#' + view); else location.hash = '#' + view;
    }
    refresh();
    window.scrollTo(0, 0);
  }
  function refresh() {
    if ($('#slShell').hidden) return;
    renderSide(); renderTop(); renderTabbar(); renderView();
  }
  function renderView() {
    const v = $('#slView');
    if (UI.view === 'home') v.innerHTML = dashboardHTML();
    else if (UI.view === 'inventory') { v.innerHTML = inventoryHTML(); renderInvBody(); }
    else if (UI.view === 'stock') { v.innerHTML = stockHTML(); renderStockBody(); }
    else v.innerHTML = settingsHTML();
    v.dataset.view = UI.view;
    v.scrollTop = 0;
  }
  function enterShell() {
    $('#slAuth').hidden = true; $('#slBoot').hidden = true; $('#slShell').hidden = false;
    UI.view = parseHash();
    refresh();
    window.scrollTo(0, 0);
    window.addEventListener('hashchange', onHash);
  }
  function onHash() {
    if ($('#slShell').hidden) return;
    const v = parseHash();
    if (v !== UI.view) go(v, true);
  }
  function logout() {
    S.endSession();
    UI.inv.sel.clear(); UI.editor = null;
    window.removeEventListener('hashchange', onHash);
    history.replaceState(null, '', location.pathname + location.search);
    renderAuth();
    toast('Signed out');
  }

  const NAV = [
    ['home', 'grid', 'Dashboard', ''],
    ['inventory', 'box', 'Products'],
    ['stock', 'stock', 'Stock'],
    ['settings', 'settings', 'Settings'],
  ];

  function renderSide() {
    const st = S.stats();
    const acc = S.getAccount() || { name: 'Seller', email: '' };
    const badge = { home: '', inventory: String(st.products), stock: st.out ? `${st.out} out` : '', settings: '' };
    $('#slSide').innerHTML = `
      <a class="sl-side-brand" href="#home" aria-label="Seller console home"><b>ANDAAZ</b><span>SELLER CONSOLE</span></a>
      <div class="sl-side-tag"><i></i>Seller console</div>
      <nav class="sl-nav" aria-label="Seller sections">
        ${NAV.map(([v, i, label]) => `<a class="sl-nav-btn${UI.view === v ? ' on' : ''}" href="#${v}"${UI.view === v ? ' aria-current="page"' : ''}>${ic(i)}<span>${label}</span>${badge[v] ? `<em>${esc(badge[v])}</em>` : ''}</a>`).join('')}
      </nav>
      <div class="sl-side-mid">
        <h4>Storefront</h4>
        <p>Changes save to this browser only. Use Settings → Export to publish them to the live shop for everyone.</p>
        <a href="index.html" target="_blank" rel="noopener">View shop ${ic('arrow-r')}</a>
      </div>
      <div class="sl-side-foot">
        <div class="sl-account"><span class="sl-avatar">${esc(initials(acc.name))}</span><div><strong>${esc(acc.name)}</strong><span>${esc(acc.email || 'Local seller account')}</span></div></div>
        <button class="sl-logout" type="button" data-act="logout">${ic('logout')}Sign out</button>
      </div>`;
  }

  function renderTop() {
    $('#slTop').innerHTML = `
      <div class="sl-top-left">
        <a class="sl-top-brand" href="#home" aria-label="Seller console home">ANDAAZ</a>
        <div class="sl-top-title">Seller console <span aria-hidden="true">·</span> <b>${esc(VIEW_TITLE[UI.view])}</b></div>
      </div>
      <div class="sl-top-actions">
        <a class="sl-btn sl-btn-out sl-btn-sm" href="index.html" target="_blank" rel="noopener">${ic('eye')}<span>View shop</span></a>
        <button class="sl-iconbtn sl-top-user" type="button" data-act="account" aria-label="Account menu">${ic('user')}</button>
      </div>`;
  }

  function renderTabbar() {
    $('#slTabbar').innerHTML = NAV.map(([v, i, label]) =>
      `<a class="sl-tab${UI.view === v ? ' on' : ''}" href="#${v}"${UI.view === v ? ' aria-current="page"' : ''}>${ic(i)}<span>${label}</span></a>`).join('');
  }

  /* ---------- account sheet (mobile) ---------- */
  function openAccountSheet() {
    const acc = S.getAccount() || { name: 'Seller', email: '' };
    openModal(`<div class="sl-sheet sl-sheet-sm" role="dialog" aria-modal="true" aria-label="Account">
      <div class="sl-sheet-head"><h2>Account</h2><button class="sl-iconbtn" type="button" data-x="close" aria-label="Close">${ic('close')}</button></div>
      <div class="sl-sheet-body">
        <div style="display:flex;gap:12px;align-items:center">
          <span class="sl-avatar" style="width:46px;height:46px;font-size:15px">${esc(initials(acc.name))}</span>
          <div style="min-width:0"><strong style="display:block;font-size:15px">${esc(acc.name)}</strong><span style="font-size:12px;color:var(--mute);overflow-wrap:anywhere">${esc(acc.email || 'No email added')}</span></div>
        </div>
        <div class="sl-msg info" style="margin-top:16px">${ic('shield')}<span>Signed in on this browser only. Your passcode and catalogue never leave this device.</span></div>
        <div class="sl-actions-col">
          <a class="sl-btn sl-btn-ink" href="#home" data-x="close">${ic('grid')}Dashboard</a>
          <a class="sl-btn sl-btn-out" href="#settings" data-x="close">${ic('settings')}Settings</a>
          <a class="sl-btn sl-btn-out" href="index.html" target="_blank" rel="noopener">${ic('eye')}View shop</a>
          <button class="sl-btn sl-btn-danger" type="button" data-x="logout">${ic('logout')}Sign out</button>
        </div>
      </div>
    </div>`, { focus: '[data-x]' });
  }

  /* ============================================================
     DASHBOARD
     ============================================================ */
  function attentionItems() {
    const items = [];
    S.get().products.forEach((p) => {
      const total = S.totalStock(p);
      const zeros = p.sizes.filter((s) => (p.stock[s] || 0) === 0);
      const lows = p.sizes.filter((s) => { const q = p.stock[s] || 0; return q > 0 && q <= LOW; });
      if (total === 0) items.push({ p, kind: 'out', w: 0, label: 'Sold out', sub: 'Every size is out of stock' });
      else if (zeros.length) items.push({ p, kind: 'out', w: 1, label: 'Out', sub: `Out of stock: ${zeros.join(', ')}` });
      else if (lows.length) items.push({ p, kind: 'low', w: 2, label: 'Low', sub: `Running low: ${lows.map((s) => `${s} (${p.stock[s]})`).join(', ')}` });
      else if (p.stockSeeded) items.push({ p, kind: 'sample', w: 3, label: 'Sample', sub: `Sample stock — ${total} units shown, not real counts yet` });
    });
    return items.sort((a, b) => a.w - b.w);
  }

  const ACT_ICON = { add: 'plus', edit: 'edit', delete: 'trash', status: 'eye', stock: 'stock', import: 'upload', reset: 'refresh', account: 'user', export: 'download' };

  function dashboardHTML() {
    const st = S.stats(); const cat = S.get(); const acc = S.getAccount();
    const first = ((acc && acc.name) || 'Seller').split(' ')[0];
    const attn = attentionItems();
    const shown = attn.slice(0, 6);
    const more = attn.length - shown.length;
    const acts = S.activity().slice(0, 6);
    const cols = cat.collections.filter((c) => !c.virtual);
    const maxCol = Math.max(1, ...cols.map((c) => c.count));
    const bigNum = (v) => `<span style="font-size:${String(v).length > 7 ? '.72em' : '1em'}">${v}</span>`;

    const attnRows = shown.map((it) => {
      const p = it.p;
      const img = p.images && p.images[0] ? `<img src="${esc(p.images[0].src)}" alt="" width="42" height="54" loading="lazy">` : `<span class="sl-avatar" style="width:42px;height:54px;border-radius:9px;background:var(--bone);color:var(--mute)">${ic('image')}</span>`;
      return `<div class="sl-attn-row">
        ${img}
        <div class="sl-attn-info">
          <strong><button type="button" data-act="edit" data-h="${esc(p.handle)}" style="text-align:left">${esc(p.title)}</button></strong>
          <span>${esc(it.sub)}</span>
        </div>
        <div class="sl-attn-actions">
          <span class="sl-chip ${it.kind === 'out' ? 'out' : it.kind === 'low' ? 'low' : 'draft'}">${it.label}</span>
          ${it.kind === 'sample'
            ? `<button class="sl-mini-pill" type="button" data-act="set-counted" data-h="${esc(p.handle)}">Set counts</button>`
            : `<button class="sl-mini-pill" type="button" data-act="restock" data-h="${esc(p.handle)}">Restock</button>`}
        </div>
      </div>`;
    }).join('');

    const actRows = acts.map((a) => `<div class="sl-act-row">
        <span class="sl-act-dot">${ic(ACT_ICON[a.type] || 'edit')}</span>
        <div><p>${esc(a.text)}</p><time datetime="${esc(a.at)}">${esc(ago(a.at))}</time></div>
      </div>`).join('');

    const colRows = cols.map((c) => `<div class="sl-collect-row">
        <span>${esc(c.title)}</span><b>${c.count} ${c.count === 1 ? 'product' : 'products'}</b>
        <i><em style="width:${Math.round((c.count / maxCol) * 100)}%"></em></i>
      </div>`).join('');

    return `
      <div class="sl-page-head">
        <div>
          <div class="sl-eyebrow">Overview</div>
          <h1 class="sl-h1">Hi ${esc(first)}, here's your shop</h1>
          <p class="sl-sub">A quick look at products, stock and what needs a hand. Everything you change saves straight to this browser.</p>
        </div>
        <div class="sl-head-actions">
          <button class="sl-btn sl-btn-out" type="button" data-act="go-stock"><span>Open stock</span></button>
          <button class="sl-btn sl-btn-ink" type="button" data-act="add-product">${ic('plus')}<span>Add product</span></button>
        </div>
      </div>

      ${st.seeded > 0 ? `<div class="sl-banner warn">${ic('alert')}<div><b>${st.seeded} of ${st.products} products still show sample stock</b> (10 units per size). Sizes won't go “sold out” in your shop until you set real counts. <button class="sl-link" type="button" data-act="go-stock" data-filter="sample">Review sample stock</button></div></div>` : ''}
      ${st.draft > 0 && st.seeded === 0 ? `<div class="sl-banner">${ic('eye')}<div><b>${st.draft} ${st.draft === 1 ? 'product is' : 'products are'} in draft</b> and hidden from the shop. <button class="sl-link" type="button" data-act="go-inventory" data-status="draft">Review drafts</button></div></div>` : ''}

      <div class="sl-stats">
        <div class="sl-stat hot">
          <span class="sl-stat-ic">${ic('box')}</span>
          <div class="sl-stat-label">Live products</div>
          <div class="sl-stat-val">${bigNum(st.live)}</div>
          <div class="sl-stat-sub">${st.draft ? `${st.draft} in draft` : 'All published'} · ${st.products} total</div>
        </div>
        <div class="sl-stat">
          <span class="sl-stat-ic">${ic('stock')}</span>
          <div class="sl-stat-label">Units in stock</div>
          <div class="sl-stat-val">${bigNum(st.units.toLocaleString('en-IN'))}</div>
          <div class="sl-stat-sub">across ${st.variants} size variants</div>
        </div>
        <div class="sl-stat">
          <span class="sl-stat-ic">${ic('check')}</span>
          <div class="sl-stat-label">Stock value</div>
          <div class="sl-stat-val">${bigNum(fmt(st.value))}</div>
          <div class="sl-stat-sub">if everything sells at list price</div>
        </div>
        <div class="sl-stat">
          <span class="sl-stat-ic">${ic('alert')}</span>
          <div class="sl-stat-label">Needs restocking</div>
          <div class="sl-stat-val">${bigNum(st.out + st.low)}</div>
          <div class="sl-stat-sub">${st.out} out of stock · ${st.low} running low</div>
        </div>
      </div>

      <div class="sl-dash-grid">
        <div class="sl-stack">
          <section class="sl-card" aria-labelledby="attnH">
            <div class="sl-card-head"><h3 id="attnH">Needs attention</h3><span>${attn.length ? `${attn.length} ${attn.length === 1 ? 'product' : 'products'}` : 'All good'}</span></div>
            ${shown.length ? attnRows : `<div class="sl-empty"><div class="sl-empty-ic">${ic('check')}</div><strong>Everything looks stocked</strong><p>No sizes are out or running low. New problems will show up here.</p></div>`}
            ${more > 0 ? `<div style="padding:12px 18px;border-top:1px solid var(--line)"><button class="sl-link" type="button" data-act="go-stock" data-filter="${attn[6].kind === 'sample' ? 'sample' : 'all'}">View ${more} more in Stock →</button></div>` : ''}
          </section>
        </div>
        <div class="sl-stack">
          <section class="sl-card" aria-labelledby="actH">
            <div class="sl-card-head"><h3 id="actH">Recent changes</h3><span>Last ${acts.length || 0}</span></div>
            ${actRows || `<div class="sl-empty" style="padding:34px 18px"><div class="sl-empty-ic">${ic('edit')}</div><strong>No changes yet</strong><p>Edits you make to products and stock are listed here.</p></div>`}
          </section>
          <section class="sl-card" aria-labelledby="colH">
            <div class="sl-card-head"><h3 id="colH">Collections</h3><span>${cols.length} live groups</span></div>
            ${colRows}
          </section>
        </div>
      </div>`;
  }

  /* ============================================================
     INVENTORY (products list)
     ============================================================ */
  const STATUS_OPTS = [
    ['all', 'All statuses'], ['live', 'Live'], ['draft', 'Draft'], ['sale', 'On sale'],
    ['out', 'Sold out'], ['sample', 'Sample stock'],
  ];
  const SORT_OPTS = [
    ['updated', 'Recently updated'], ['name', 'Name A–Z'], ['price-asc', 'Price: low to high'],
    ['price-desc', 'Price: high to low'], ['stock-asc', 'Stock: low to high'], ['stock-desc', 'Stock: high to low'],
  ];

  function invList() {
    const q = UI.inv.q.trim().toLowerCase();
    let list = S.get().products.slice();
    const st = UI.inv.status;
    if (st === 'live') list = list.filter((p) => p.active !== false);
    else if (st === 'draft') list = list.filter((p) => p.active === false);
    else if (st === 'sale') list = list.filter((p) => p.compare > p.price);
    else if (st === 'out') list = list.filter((p) => S.totalStock(p) === 0);
    else if (st === 'sample') list = list.filter((p) => p.stockSeeded);
    if (UI.inv.coll !== 'all') list = list.filter((p) => (p.collections || []).includes(UI.inv.coll));
    if (q) list = list.filter((p) => [p.title, p.sku, p.handle, typeLabel(p.type)].some((s) => String(s || '').toLowerCase().includes(q)));
    const sorters = {
      updated: (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')),
      name: (a, b) => a.title.localeCompare(b.title),
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      'stock-asc': (a, b) => S.totalStock(a) - S.totalStock(b),
      'stock-desc': (a, b) => S.totalStock(b) - S.totalStock(a),
    };
    list.sort(sorters[UI.inv.sort] || sorters.updated);
    return list;
  }

  const thumbHTML = (p, cls, w, h) => (p.images && p.images[0]
    ? `<img class="${cls}" src="${esc(p.images[0].src)}" alt="" width="${w}" height="${h}" loading="lazy">`
    : `<span class="${cls}" style="display:grid;place-items:center;color:var(--mute);border-style:dashed">${ic('image')}</span>`);

  function stockTotalHTML(p) {
    const t = S.totalStock(p);
    const low = t > 0 && p.sizes.some((s) => (p.stock[s] || 0) <= LOW);
    return `<span class="sl-stock-total${t === 0 ? ' is-out' : low ? ' is-low' : ''}">${t} <small>${t === 1 ? 'unit' : 'units'}</small></span>`;
  }
  function variantChipsHTML(p) {
    return `<div class="sl-vchips">${p.sizes.map((s) => {
      const q = p.stock[s] || 0; const cls = q === 0 ? ' out' : q <= LOW ? ' low' : '';
      return `<span class="sl-vchip${cls}" title="${esc(s)}: ${q} in stock">${esc(s)} <b>${q}</b></span>`;
    }).join('')}${p.stockSeeded ? '<span class="sl-vchip" title="These counts are sample values">sample</span>' : ''}</div>`;
  }
  function toggleHTML(p) {
    const active = p.active !== false;
    return `<button class="sl-toggle${active ? ' on' : ''}" type="button" data-act="toggle" data-h="${esc(p.handle)}" role="switch" aria-checked="${active}" aria-label="${active ? 'Live — click to move to draft' : 'Draft — click to publish'}: ${esc(p.title)}"><i></i>${active ? 'Live' : 'Draft'}</button>`;
  }
  function priceCellHTML(p) {
    const off = p.compare > p.price ? Math.round(((p.compare - p.price) / p.compare) * 100) : 0;
    return `<b>${fmt(p.price)}</b>${off ? `<div><s>${fmt(p.compare)}</s><em>-${off}%</em></div>` : ''}`;
  }

  function invRowHTML(p) {
    const active = p.active !== false;
    const colN = (p.collections || []).length;
    return `<tr${active ? '' : ' class="is-off"'} data-h="${esc(p.handle)}">
      <td class="sl-col-check"><input type="checkbox" data-sel="${esc(p.handle)}" ${UI.inv.sel.has(p.handle) ? 'checked' : ''} aria-label="Select ${esc(p.title)}"></td>
      <td><div class="sl-prod-cell">${thumbHTML(p, 'sl-thumb', 48, 62)}<div class="sl-prod-info">
        <button class="sl-prod-name" type="button" data-act="edit" data-h="${esc(p.handle)}">${esc(p.title)}</button>
        <div class="sl-prod-meta"><span>${esc(typeLabel(p.type))}</span>${p.sku ? `<i>·</i><span>${esc(p.sku)}</span>` : ''}<i>·</i><span${colN ? '' : ' style="color:var(--signal-ink)"'}>${colN ? `${colN} ${colN === 1 ? 'collection' : 'collections'}` : 'No collection'}</span></div>
      </div></div></td>
      <td class="sl-price-cell">${priceCellHTML(p)}</td>
      <td class="sl-stock-cell">${stockTotalHTML(p)}${variantChipsHTML(p)}</td>
      <td>${toggleHTML(p)}</td>
      <td><div class="sl-updated">${esc(ago(p.updatedAt))}</div></td>
      <td><div class="sl-row-actions">
        <button class="sl-iconbtn" type="button" data-act="edit" data-h="${esc(p.handle)}" aria-label="Edit ${esc(p.title)}">${ic('edit')}</button>
        <button class="sl-iconbtn danger" type="button" data-act="del" data-h="${esc(p.handle)}" aria-label="Delete ${esc(p.title)}">${ic('trash')}</button>
      </div></td>
    </tr>`;
  }

  function invCardHTML(p) {
    const active = p.active !== false;
    return `<div class="sl-pcard"${active ? '' : ' style="opacity:.82"'}>
      <input type="checkbox" data-sel="${esc(p.handle)}" ${UI.inv.sel.has(p.handle) ? 'checked' : ''} aria-label="Select ${esc(p.title)}" style="margin-top:5px;width:18px;height:18px;accent-color:var(--ink)">
      ${thumbHTML(p, 'sl-thumb', 62, 80)}
      <div class="sl-pcard-body">
        <button class="sl-pcard-name" type="button" data-act="edit" data-h="${esc(p.handle)}">${esc(p.title)}</button>
        <div class="sl-pcard-meta">${esc(typeLabel(p.type))}${p.sku ? ` · ${esc(p.sku)}` : ''}</div>
        <div class="sl-pcard-row">
          <span class="sl-pcard-price">${priceCellHTML(p)}</span>
          <span class="sl-chip ${active ? 'live' : 'draft'}">${active ? 'Live' : 'Draft'}</span>
        </div>
        ${variantChipsHTML(p)}
      </div>
      <div class="sl-pcard-actions">
        ${toggleHTML(p)}
        <button class="sl-iconbtn" type="button" data-act="edit" data-h="${esc(p.handle)}" aria-label="Edit ${esc(p.title)}">${ic('edit')}</button>
        <button class="sl-iconbtn danger" type="button" data-act="del" data-h="${esc(p.handle)}" aria-label="Delete ${esc(p.title)}">${ic('trash')}</button>
      </div>
    </div>`;
  }

  function inventoryHTML() {
    const colls = S.REAL_META;
    return `
      <div class="sl-page-head">
        <div>
          <div class="sl-eyebrow">Catalogue</div>
          <h1 class="sl-h1">Products</h1>
          <p class="sl-sub">Add, edit, publish or remove pieces. Price and stock changes show in the shop on this browser straight away.</p>
        </div>
        <div class="sl-head-actions"><button class="sl-btn sl-btn-ink" type="button" data-act="add-product">${ic('plus')}<span>Add product</span></button></div>
      </div>
      <div class="sl-toolbar">
        <label class="sl-search"><span class="sl-sr">Search products</span>${ic('search')}<input class="sl-input" id="invQ" type="search" placeholder="Search name, SKU, type…" value="${esc(UI.inv.q)}" autocomplete="off" enterkeyhint="search"></label>
        <select class="sl-select" id="invStatus" aria-label="Filter by status">${STATUS_OPTS.map(([v, l]) => `<option value="${v}"${UI.inv.status === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <select class="sl-select" id="invColl" aria-label="Filter by collection"><option value="all">All collections</option>${colls.map((c) => `<option value="${esc(c.handle)}"${UI.inv.coll === c.handle ? ' selected' : ''}>${esc(c.title)}</option>`).join('')}</select>
        <select class="sl-select" id="invSort" aria-label="Sort products">${SORT_OPTS.map(([v, l]) => `<option value="${v}"${UI.inv.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <span class="sl-toolbar-count" id="invCount"></span>
      </div>
      <div id="invBody"></div>`;
  }

  function renderInvBody() {
    const box = $('#invBody'); if (!box) return;
    const cat = S.get();
    const list = invList();
    const total = list.length;
    const pages = Math.max(1, Math.ceil(total / PAGE));
    if (UI.inv.page > pages) UI.inv.page = pages;
    if (UI.inv.page < 1) UI.inv.page = 1;
    const start = (UI.inv.page - 1) * PAGE;
    const rows = list.slice(start, start + PAGE);

    // prune stale selections
    const exists = new Set(cat.products.map((p) => p.handle));
    Array.from(UI.inv.sel).forEach((h) => { if (!exists.has(h)) UI.inv.sel.delete(h); });
    const selCount = UI.inv.sel.size;
    const allSel = total > 0 && list.every((p) => UI.inv.sel.has(p.handle));
    const someSel = total > 0 && list.some((p) => UI.inv.sel.has(p.handle));

    const countEl = $('#invCount');
    if (countEl) countEl.textContent = total === cat.products.length ? `${cat.products.length} products` : `${total} of ${cat.products.length} products`;

    let html = '';
    if (selCount) {
      html += `<div class="sl-bulkbar" role="region" aria-label="Bulk actions"><b>${selCount} selected</b>
        <button class="sl-btn sl-btn-out" type="button" data-act="bulk-live">${ic('eye')}Publish</button>
        <button class="sl-btn sl-btn-out" type="button" data-act="bulk-draft">${ic('lock')}Move to draft</button>
        <button class="sl-btn sl-btn-signal" type="button" data-act="bulk-delete">${ic('trash')}Delete</button>
        <button class="sl-link" type="button" data-act="bulk-clear">Clear</button>
      </div>`;
    }

    if (total === 0) {
      const emptyCat = cat.products.length === 0;
      html += `<div class="sl-card"><div class="sl-empty">
        <div class="sl-empty-ic">${ic(emptyCat ? 'box' : 'search')}</div>
        <strong>${emptyCat ? 'Your catalogue is empty' : 'No products match'}</strong>
        <p>${emptyCat ? 'Add your first product and it will appear in the shop right away.' : 'Try a different search, or clear the filters to see everything again.'}</p>
        ${emptyCat
          ? `<button class="sl-btn sl-btn-ink" type="button" data-act="add-product">${ic('plus')}Add product</button>`
          : `<button class="sl-btn sl-btn-out" type="button" data-act="inv-clear">Clear filters</button>`}
      </div></div>`;
    } else {
      html += `<div class="sl-card" style="overflow:hidden">
        <div class="sl-tablewrap">
          <table class="sl-table">
            <thead><tr>
              <th class="sl-col-check"><input type="checkbox" id="invAll" ${allSel ? 'checked' : ''} aria-label="Select all filtered products"></th>
              <th>Product</th><th>Price</th><th>Stock by size</th><th>Status</th><th>Updated</th><th><span class="sl-sr">Actions</span></th>
            </tr></thead>
            <tbody>${rows.map(invRowHTML).join('')}</tbody>
          </table>
        </div>
        <div class="sl-pcards">${rows.map(invCardHTML).join('')}</div>
        <div class="sl-pager">
          <span>Showing ${start + 1}–${start + rows.length} of ${total}</span>
          ${pages > 1 ? `<div class="sl-pager-btns">
            <button class="sl-btn sl-btn-out" type="button" data-act="page" data-p="${UI.inv.page - 1}"${UI.inv.page <= 1 ? ' disabled' : ''}>${ic('arrow-l')}Prev</button>
            <button class="sl-btn sl-btn-out" type="button" data-act="page" data-p="${UI.inv.page + 1}"${UI.inv.page >= pages ? ' disabled' : ''}>Next${ic('arrow-r')}</button>
          </div>` : `<span>Page ${UI.inv.page} of ${pages}</span>`}
        </div>
      </div>`;
    }
    box.innerHTML = html;
    const all = $('#invAll');
    if (all) all.indeterminate = someSel && !allSel;
  }

  /* ---------- inventory mutations ---------- */
  function askDelete(handles) {
    const hs = [].concat(handles).filter((h) => S.findProduct(h));
    if (!hs.length) return;
    const names = hs.map((h) => S.findProduct(h).title);
    const body = hs.length === 1
      ? `“<b>${esc(names[0])}</b>” will be removed from your catalogue and shop. This cannot be undone.`
      : `<b>${hs.length} products</b> will be removed from your catalogue and shop, including their photos. This cannot be undone.`;
    askConfirm({
      icon: 'trash', danger: true, title: hs.length === 1 ? 'Delete this product?' : `Delete ${hs.length} products?`,
      body, confirm: hs.length === 1 ? 'Delete product' : `Delete ${hs.length} products`,
      onConfirm: () => {
        const n = S.deleteProducts(hs);
        hs.forEach((h) => UI.inv.sel.delete(h));
        if (!n) { toast('Could not delete — browser storage refused the change', 'warn'); return; }
        toast(hs.length === 1 ? `Deleted “${names[0]}”` : `Deleted ${n} products`);
        afterCatalogChange();
      },
    });
  }

  function bulkAct(kind) {
    const hs = Array.from(UI.inv.sel).filter((h) => S.findProduct(h));
    if (!hs.length) return;
    if (kind === 'clear') { UI.inv.sel.clear(); renderInvBody(); return; }
    if (kind === 'delete') { askDelete(hs); return; }
    const n = S.setActive(hs, kind === 'live');
    if (!n) { toast('Nothing changed'); return; }
    toast(`${kind === 'live' ? 'Published' : 'Moved to draft'}: ${n} ${n === 1 ? 'product' : 'products'}`);
    UI.inv.sel.clear();
    afterCatalogChange();
  }

  /* re-render after a catalogue change (keeps the current view) */
  function afterCatalogChange() {
    renderSide();
    if (UI.view === 'inventory') renderInvBody();
    else if (UI.view === 'home') renderView();
    else if (UI.view === 'stock') { renderView(); }
    else if (UI.view === 'settings') { /* header info only */ }
  }

  /* ============================================================
     PRODUCT EDITOR (modal)
     ============================================================ */
  const TYPE_OPTS = [
    ['Jacket', 'Jacket'], ['puffer jacket', 'Puffer Jacket'], ['Leather Jacket', 'Leather Jacket'],
    ['Embroidery Jacket', 'Embroidery Jacket'], ['CNY Jackets', 'CNY Jacket'], ['Hoodie', 'Hoodie'],
    ['sweatshirt', 'Sweatshirt'], ['T-shirt', 'T-Shirt'], ['cargo', 'Cargo'], ['Bottom', 'Bottoms / Trackpant'],
    ['Apparel', 'Streetwear / Apparel'],
  ];
  const SIZE_PRESETS = {
    alpha: ['S', 'M', 'L', 'XL', '2XL'],
    wide: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'],
    num: ['28', '30', '32', '34', '36', '38', '40', '42'],
    free: ['Free Size'],
  };

  function openEditor(handle) {
    const p = handle ? S.findProduct(handle) : null;
    if (handle && !p) { toast('That product no longer exists', 'warn'); afterCatalogChange(); return; }
    UI.editor = { draft: S.editableCopy(p), isNew: !p, handle: p ? p.handle : '', dirty: false, saving: false };
    openModal(editorHTML(p), { focus: '#edTitle', onClose: () => { UI.editor = null; } });
    bindEditor();
  }

  function sizeRowHTML(row, i) {
    return `<div class="sl-size-row" data-i="${i}">
      <input class="sl-input" data-sz="size" maxlength="12" placeholder="Size (e.g. M)" value="${esc(row.size)}" aria-label="Size name" autocomplete="off">
      <div class="sl-stepper">
        <button type="button" data-sstep="-1" aria-label="Decrease stock for size ${i + 1}">${ic('minus')}</button>
        <input type="number" inputmode="numeric" min="0" max="${S.MAX_QTY}" step="1" data-sz="qty" value="${esc(row.qty === '' ? '' : row.qty)}" aria-label="Units in stock, size ${i + 1}">
        <button type="button" data-sstep="1" aria-label="Increase stock for size ${i + 1}">${ic('plus')}</button>
      </div>
      <button class="sl-iconbtn danger" type="button" data-srm="${i}" aria-label="Remove size ${i + 1}">${ic('close')}</button>
    </div>`;
  }

  function editorHTML(p) {
    const d = UI.editor.draft;
    const cur = S.CFG.currency;
    const isNew = UI.editor.isNew;
    const known = TYPE_OPTS.some(([v]) => v.toLowerCase() === String(d.type || '').toLowerCase());
    const typeOpts = TYPE_OPTS.map(([v, l]) => `<option value="${esc(v)}"${String(d.type || '').toLowerCase() === v.toLowerCase() ? ' selected' : ''}>${esc(l)}</option>`).join('')
      + (known || !d.type ? '' : `<option value="${esc(d.type)}" selected>${esc(typeLabel(d.type))}</option>`);
    const cols = S.REAL_META;
    return `<form class="sl-sheet" id="edForm" role="dialog" aria-modal="true" aria-label="${isNew ? 'Add product' : 'Edit product'}" novalidate>
      <div class="sl-sheet-head">
        <h2>${isNew ? 'Add product' : 'Edit product'}<em>${isNew ? 'New' : esc(p ? p.handle : '')}</em></h2>
        <button class="sl-iconbtn" type="button" data-ed="close" aria-label="Close editor">${ic('close')}</button>
      </div>
      <div class="sl-sheet-body">
        <div class="sl-msg err sl-form-msg" id="edFormMsg" hidden></div>

        <section class="sl-ed-sec">
          <div class="sl-ed-sec-title"><b>1</b>Basics</div>
          <div class="sl-form-grid">
            <div class="sl-field">
              <label class="sl-label" for="edTitle">Product name</label>
              <input class="sl-input" id="edTitle" maxlength="90" placeholder="e.g. Midnight Racing Jacket" value="${esc(d.title)}" autocomplete="off" data-autofocus>
              <div class="sl-error" id="edTitleErr" hidden></div>
            </div>
            <div class="sl-ed-3">
              <div class="sl-field"><label class="sl-label" for="edType">Type</label><select class="sl-select" id="edType">${typeOpts}</select></div>
              <div class="sl-field"><label class="sl-label" for="edSku">SKU <small>optional</small></label><input class="sl-input" id="edSku" maxlength="40" placeholder="AZ-001" value="${esc(d.sku)}" autocomplete="off"></div>
              <div class="sl-field"><label class="sl-label" for="edTags">Tags <small>optional</small></label><input class="sl-input" id="edTags" maxlength="120" placeholder="winter, racing" value="${esc((d.tags || []).join(', '))}" autocomplete="off"></div>
            </div>
            <div class="sl-field">
              <label class="sl-label" for="edDesc">Description <small>optional</small></label>
              <textarea class="sl-textarea" id="edDesc" maxlength="1200" placeholder="Fabric, fit, styling notes…">${esc(d.description)}</textarea>
              <div class="sl-help">Written under the product on its page. Keep it short and specific.</div>
            </div>
          </div>
        </section>

        <section class="sl-ed-sec">
          <div class="sl-ed-sec-title"><b>2</b>Visibility</div>
          <div class="sl-radio-row">
            <label class="sl-radio"><input type="radio" name="edActive" value="live"${d.active !== false ? ' checked' : ''}><span><i></i><b style="font-weight:inherit">Live in the shop<small>Customers can see and order it</small></b></span></label>
            <label class="sl-radio"><input type="radio" name="edActive" value="draft"${d.active === false ? ' checked' : ''}><span><i></i><b style="font-weight:inherit">Draft<small>Saved, but hidden from the shop</small></b></span></label>
          </div>
        </section>

        <section class="sl-ed-sec">
          <div class="sl-ed-sec-title"><b>3</b>Pricing</div>
          <div class="sl-ed-2">
            <div class="sl-field">
              <label class="sl-label" for="edPrice">Selling price (${esc(cur)})</label>
              <input class="sl-input" id="edPrice" type="number" inputmode="numeric" min="1" step="1" placeholder="1499" value="${d.price === '' || d.price == null ? '' : esc(d.price)}">
              <div class="sl-error" id="edPriceErr" hidden></div>
            </div>
            <div class="sl-field">
              <label class="sl-label" for="edCompare">Compare-at price (${esc(cur)}) <small>optional</small></label>
              <input class="sl-input" id="edCompare" type="number" inputmode="numeric" min="0" step="1" placeholder="2999" value="${d.compare === '' || d.compare == null ? '' : esc(d.compare)}">
              <div class="sl-help" id="edMargin">Leave 0 if there is no strike-through price.</div>
              <div class="sl-error" id="edCompareErr" hidden></div>
            </div>
          </div>
        </section>

        <section class="sl-ed-sec">
          <div class="sl-ed-sec-title"><b>4</b>Sizes &amp; stock</div>
          <div class="sl-sizes-edit" id="edSizes"></div>
          <div class="sl-presets">
            <span>Quick add:</span>
            <button class="sl-preset" type="button" data-preset="alpha">S – XXL</button>
            <button class="sl-preset" type="button" data-preset="wide">XS – 3XL</button>
            <button class="sl-preset" type="button" data-preset="num">28 – 42</button>
            <button class="sl-preset" type="button" data-preset="free">Free size</button>
            <button class="sl-preset" type="button" data-ed="add-size">+ Add size</button>
            <span class="sl-ed-total" id="edTotal"></span>
          </div>
          <div class="sl-error" id="edSizesErr" style="margin-top:8px" hidden></div>
          <div class="sl-help" style="margin-top:9px">Stock is counted per size. A size with 0 units shows as “sold out” in the shop and can't be added to the bag.</div>
        </section>

        <section class="sl-ed-sec">
          <div class="sl-ed-sec-title"><b>5</b>Collections</div>
          <div class="sl-col-grid" id="edCols">
            ${cols.map((c) => { const on = (d.collections || []).includes(c.handle); return `<label class="sl-col-check${on ? ' on' : ''}"><input type="checkbox" data-col="${esc(c.handle)}"${on ? ' checked' : ''}><span>${esc(c.title)}</span></label>`; }).join('')}
          </div>
          <div class="sl-help" style="margin-top:10px">Choose where the product shows in the shop. Anything left unchecked still appears under “Shop All”.</div>
        </section>

        <section class="sl-ed-sec">
          <div class="sl-ed-sec-title"><b>6</b>Photos <span style="letter-spacing:.02em;text-transform:none;font-weight:450">· up to ${S.MAX_IMAGES}</span></div>
          <div class="sl-images" id="edImages"></div>
          <div class="sl-img-url">
            <input class="sl-input" id="edImgUrl" maxlength="600" placeholder="…or paste an image link (https://…)" autocomplete="off" aria-label="Image link">
            <button class="sl-btn sl-btn-out sl-btn-sm" type="button" data-ed="add-url">${ic('plus')}Add link</button>
          </div>
          <div class="sl-help" style="margin-top:9px">First photo is the cover. Uploaded photos are resized to 640px and kept in this browser.</div>
          <div class="sl-error" id="edImagesErr" style="margin-top:8px" hidden></div>
          <input type="file" id="edFile" accept="image/*" multiple hidden>
        </section>
      </div>
      <div class="sl-sheet-foot">
        <span class="sl-foot-note">${isNew ? 'New products go live in your shop straight away.' : `Last updated ${esc(ago(p && p.updatedAt))}`}</span>
        ${isNew ? '' : `<button class="sl-btn sl-btn-danger" type="button" data-ed="delete">${ic('trash')}Delete</button>`}
        <button class="sl-btn sl-btn-out" type="button" data-ed="close">Cancel</button>
        <button class="sl-btn sl-btn-ink" type="submit">${isNew ? 'Add product' : 'Save changes'}</button>
      </div>
    </form>`;
  }

  function imgCardHTML(im, i) {
    return `<div class="sl-img-card">
      <img src="${esc(im.src)}" alt="Product photo ${i + 1}">
      ${i === 0
        ? '<span class="sl-img-main">Cover</span>'
        : `<button class="sl-img-main" type="button" data-img-main="${i}" style="top:auto;bottom:8px;left:8px;border:0;cursor:pointer">Make cover</button>`}
      <button class="sl-img-rm" type="button" data-img-rm="${i}" aria-label="Remove photo ${i + 1}">${ic('close')}</button>
    </div>`;
  }
  function renderEdImages() {
    const box = $('#edImages'); if (!box) return;
    const imgs = UI.editor.draft.images;
    box.innerHTML = imgs.map(imgCardHTML).join('') + (imgs.length < S.MAX_IMAGES
      ? `<button class="sl-img-add" type="button" data-ed="pick-file">${ic('upload')}<span>Upload photo<small>JPG, PNG or WebP</small></span></button>` : '');
    setEdImagesErr('');
  }
  function renderEdSizes() {
    const box = $('#edSizes'); if (!box) return;
    const rows = UI.editor.draft.sizes;
    box.innerHTML = rows.length ? rows.map(sizeRowHTML).join('') : '<div class="sl-help">No sizes yet — pick a preset or add one.</div>';
    const err = $('#edSizesErr'); if (err) { err.hidden = true; err.textContent = ''; }
    updateEdTotal();
  }
  function updateEdTotal() {
    const d = UI.editor && UI.editor.draft; if (!d) return;
    const units = d.sizes.reduce((n, r) => n + clampInt(r.qty === '' ? 0 : r.qty, 0, S.MAX_QTY), 0);
    const named = d.sizes.filter((r) => String(r.size || '').trim()).length;
    const el = $('#edTotal'); if (el) el.textContent = `${units} ${units === 1 ? 'unit' : 'units'} · ${named} ${named === 1 ? 'size' : 'sizes'}`;
  }
  function syncSizesFromDom() {
    const rows = $$('#edSizes .sl-size-row');
    if (!rows.length) { UI.editor.draft.sizes = []; return; }
    UI.editor.draft.sizes = rows.map((r) => ({ size: $('[data-sz="size"]', r).value, qty: $('[data-sz="qty"]', r).value }));
  }
  function syncDraft() {
    const d = UI.editor.draft;
    const g = (id) => { const el = $('#' + id); return el ? el.value : ''; };
    d.title = g('edTitle'); d.type = g('edType'); d.sku = g('edSku'); d.description = g('edDesc');
    d.tags = g('edTags').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12);
    d.price = g('edPrice'); d.compare = g('edCompare');
    const act = $('input[name="edActive"]:checked'); d.active = !act || act.value === 'live';
    d.collections = $$('#edCols input[data-col]').filter((i) => i.checked).map((i) => i.dataset.col);
    syncSizesFromDom();
  }
  function updateMargin() {
    const el = $('#edMargin'); if (!el) return;
    const price = Number($('#edPrice').value), compare = Number($('#edCompare').value) || 0;
    if (price > 0 && compare > price) el.textContent = `Shows as ${fmt(compare)} struck through — ${Math.round(((compare - price) / compare) * 100)}% off.`;
    else el.textContent = 'Leave 0 if there is no strike-through price.';
  }
  function setEdImagesErr(text) {
    const el = $('#edImagesErr'); if (!el) return;
    el.textContent = text || ''; el.hidden = !text;
  }
  function applyPreset(name) {
    const d = UI.editor.draft;
    const have = new Set(d.sizes.map((r) => String(r.size || '').trim().toUpperCase()));
    (SIZE_PRESETS[name] || []).forEach((s) => { if (!have.has(s.toUpperCase())) { d.sizes.push({ size: s, qty: 0 }); have.add(s.toUpperCase()); } });
    renderEdSizes();
  }

  function fileToImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('not-image'));
      if (file.size > 15 * 1024 * 1024) return reject(new Error('too-big'));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad-image')); };
      img.src = url;
    });
  }
  function resizeImage(img, max, quality) {
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    const scale = Math.min(1, max / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * scale)), h = Math.max(1, Math.round(h0 * scale));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', quality || 0.72);
  }
  async function handleFiles(list) {
    if (!UI.editor) return;
    const files = Array.from(list || []).filter((f) => /^image\//.test(f.type));
    if (!files.length) { setEdImagesErr('Pick a JPG, PNG or WebP image.'); return; }
    const room = S.MAX_IMAGES - UI.editor.draft.images.length;
    if (room <= 0) { setEdImagesErr(`Up to ${S.MAX_IMAGES} photos per product. Remove one first.`); return; }
    const take = files.slice(0, room);
    setEdImagesErr('');
    const add = $('#edImages .sl-img-add');
    if (add) add.style.opacity = '0.6';
    for (const f of take) {
      try {
        const img = await fileToImage(f);
        if (!UI.editor) return;
        UI.editor.draft.images.push({ src: resizeImage(img, 640, 0.72) });
        UI.editor.dirty = true;
        renderEdImages();
      } catch (err) {
        if (!UI.editor) return;
        setEdImagesErr(err && err.message === 'too-big' ? `“${f.name}” is over 15 MB — use a smaller photo.` : `Could not read “${f.name}”. Try a JPG or PNG.`);
      }
    }
    if (UI.editor && files.length > room) setEdImagesErr(`Only the first ${room} photo${room > 1 ? 's were' : ' was'} added — up to ${S.MAX_IMAGES} per product.`);
  }
  function addImageUrl() {
    const inp = $('#edImgUrl'); if (!inp) return;
    const url = inp.value.trim();
    if (!url) { inp.focus(); return; }
    if (url.length > 600 || !/^(https?:\/\/|data:image\/|assets\/)/i.test(url)) { setEdImagesErr('Paste a full image link starting with https://'); inp.focus(); return; }
    if (UI.editor.draft.images.length >= S.MAX_IMAGES) { setEdImagesErr(`Up to ${S.MAX_IMAGES} photos per product. Remove one first.`); return; }
    UI.editor.draft.images.push({ src: url });
    UI.editor.dirty = true;
    inp.value = '';
    renderEdImages();
  }

  function showEditorErrors(errors) {
    const map = { title: 'edTitleErr', price: 'edPriceErr', compare: 'edCompareErr', sizes: 'edSizesErr', images: 'edImagesErr' };
    Object.keys(map).forEach((k) => {
      const el = $('#' + map[k]); if (!el) return;
      if (errors[k]) { el.textContent = errors[k]; el.hidden = false; } else if (k !== 'images') { el.hidden = true; el.textContent = ''; }
      else if (errors.images) { el.textContent = errors.images; el.hidden = false; }
    });
    if (!errors.images) setEdImagesErr('');
    ['title', 'price', 'compare'].forEach((k) => { const el = $('#ed' + k.charAt(0).toUpperCase() + k.slice(1)); if (el) el.classList.toggle('is-bad', !!errors[k]); });
    const fm = $('#edFormMsg');
    if (fm) { if (errors.form) { fm.hidden = false; fm.innerHTML = ic('alert') + `<span>${esc(errors.form)}</span>`; } else { fm.hidden = true; fm.innerHTML = ''; } }
    const sel = errors.form ? '#edFormMsg' : errors.title ? '#edTitle' : errors.price ? '#edPrice' : errors.compare ? '#edCompare' : errors.sizes ? '#edSizes input' : errors.images ? '#edImages' : null;
    const target = sel ? $(sel) : null;
    if (target) { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (target.focus) target.focus({ preventScroll: true }); }
  }

  function requestCloseEditor() {
    const E = UI.editor; if (!E) return;
    if (!E.dirty) { closeModal(); return; }
    askConfirm({
      icon: 'alert', danger: true, title: 'Discard changes?', confirm: 'Discard', cancel: 'Keep editing',
      body: 'Your edits to this product have not been saved yet.',
      onConfirm: () => closeModal(),
    });
  }

  function bindEditor() {
    const form = $('#edForm'); if (!form) return;
    const E = UI.editor;

    form.addEventListener('click', (e) => {
      const ed = e.target.closest('[data-ed]');
      if (ed) {
        const k = ed.dataset.ed;
        if (k === 'close') { requestCloseEditor(); return; }
        if (k === 'pick-file') { const f = $('#edFile'); if (f) f.click(); return; }
        if (k === 'add-url') { addImageUrl(); return; }
        if (k === 'add-size') { syncDraft(); E.draft.sizes.push({ size: '', qty: 0 }); E.dirty = true; renderEdSizes(); const ins = $$('#edSizes [data-sz="size"]'); if (ins.length) ins[ins.length - 1].focus(); return; }
        if (k === 'delete') {
          if (E.isNew || !E.handle) return;
          askConfirm({
            icon: 'trash', danger: true, title: 'Delete this product?', confirm: 'Delete product',
            body: 'It will be removed from your catalogue and shop. This cannot be undone.',
            onConfirm: () => { const n = S.deleteProducts([E.handle]); closeModal(); if (n) { toast('Product deleted'); } afterCatalogChange(); },
          });
          return;
        }
      }
      const pre = e.target.closest('[data-preset]');
      if (pre) { syncDraft(); E.dirty = true; applyPreset(pre.dataset.preset); return; }
      const step = e.target.closest('[data-sstep]');
      if (step) {
        syncSizesFromDom();
        const row = step.closest('.sl-size-row'); const i = Number(row.dataset.i);
        const cur = parseInt(E.draft.sizes[i].qty, 10) || 0;
        E.draft.sizes[i].qty = clampInt(cur + Number(step.dataset.sstep), 0, S.MAX_QTY);
        row.querySelector('[data-sz="qty"]').value = E.draft.sizes[i].qty;
        E.dirty = true; updateEdTotal(); return;
      }
      const rmSize = e.target.closest('[data-srm]');
      if (rmSize) { syncDraft(); E.draft.sizes.splice(Number(rmSize.dataset.srm), 1); E.dirty = true; renderEdSizes(); return; }
      const rmImg = e.target.closest('[data-img-rm]');
      if (rmImg) { E.draft.images.splice(Number(rmImg.dataset.imgRm), 1); E.dirty = true; renderEdImages(); return; }
      const mk = e.target.closest('[data-img-main]');
      if (mk) { const i = Number(mk.dataset.imgMain); const moved = E.draft.images.splice(i, 1)[0]; if (moved) E.draft.images.unshift(moved); E.dirty = true; renderEdImages(); return; }
    });

    form.addEventListener('input', (e) => {
      const t = e.target;
      if (t.closest('#edSizes')) {
        if (t.dataset.sz === 'qty') {
          t.value = t.value.replace(/[^\d]/g, '').slice(0, 4);
          const row = t.closest('.sl-size-row');
          E.draft.sizes[Number(row.dataset.i)].qty = t.value;
          updateEdTotal();
        } else if (t.dataset.sz === 'size') {
          const row = t.closest('.sl-size-row');
          E.draft.sizes[Number(row.dataset.i)].size = t.value;
        }
        E.dirty = true; return;
      }
      if (t.id === 'edPrice' || t.id === 'edCompare') updateMargin();
      E.dirty = true;
    });

    form.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.col != null) {
        t.closest('.sl-col-check').classList.toggle('on', t.checked);
        E.draft.collections = $$('#edCols input[data-col]').filter((i) => i.checked).map((i) => i.dataset.col);
        E.dirty = true;
      }
      if (t.id === 'edFile') { handleFiles(t.files); t.value = ''; }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (E.saving) return;
      syncDraft();
      const res = S.saveProduct(E.draft);
      if (!res.ok) { showEditorErrors(res.errors || {}); return; }
      E.dirty = false;
      closeModal();
      toast(res.created ? `Added “${res.product.title}”` : `Saved changes to “${res.product.title}”`);
      if (UI.inv.page !== 1 && res.created) UI.inv.page = 1;
      afterCatalogChange();
    });

    renderEdSizes();
    renderEdImages();
    updateMargin();
  }

  /* ============================================================
     STOCK
     ============================================================ */
  function stockList() {
    const q = UI.stock.q.trim().toLowerCase();
    let list = S.get().products.slice();
    if (UI.stock.only) list = list.filter((p) => p.handle === UI.stock.only);
    else {
      const f = UI.stock.filter;
      if (f === 'out') list = list.filter((p) => p.sizes.some((s) => (p.stock[s] || 0) === 0));
      else if (f === 'low') list = list.filter((p) => p.sizes.some((s) => { const n = p.stock[s] || 0; return n > 0 && n <= LOW; }));
      else if (f === 'sample') list = list.filter((p) => p.stockSeeded);
      if (q) list = list.filter((p) => [p.title, p.sku, p.handle, typeLabel(p.type)].some((s) => String(s || '').toLowerCase().includes(q)));
    }
    const weight = (p) => {
      if (p.sizes.some((s) => (p.stock[s] || 0) === 0)) return 0;
      if (p.sizes.some((s) => { const n = p.stock[s] || 0; return n > 0 && n <= LOW; })) return 1;
      return 2;
    };
    return list.map((p, i) => ({ p, w: weight(p), i })).sort((a, b) => a.w - b.w || a.p.title.localeCompare(b.p.title)).map((x) => x.p);
  }

  function stockHTML() {
    return `
      <div class="sl-page-head">
        <div>
          <div class="sl-eyebrow">Inventory counts</div>
          <h1 class="sl-h1">Stock</h1>
          <p class="sl-sub">Set how many units you have for every size. Counts save the moment you change them, and a size at 0 shows as sold out in the shop.</p>
        </div>
      </div>
      <div class="sl-toolbar">
        <label class="sl-search"><span class="sl-sr">Search products</span>${ic('search')}<input class="sl-input" id="stQ" type="search" placeholder="Search name, SKU, type…" value="${esc(UI.stock.q)}" autocomplete="off" enterkeyhint="search"></label>
        <select class="sl-select" id="stFilter" aria-label="Filter stock list">
          <option value="all">All products</option>
          <option value="out">Has a size out of stock</option>
          <option value="low">Has a size running low</option>
          <option value="sample">Sample stock not set</option>
        </select>
        <span class="sl-toolbar-count" id="stCount"></span>
      </div>
      <div id="stockBody"></div>`;
  }

  function variantHTML(p, s) {
    const q = p.stock[s] || 0;
    const cls = q === 0 ? ' out' : q <= LOW ? ' low' : '';
    return `<div class="sl-variant${cls}" data-size="${esc(s)}">
      <span class="sl-vlabel">${esc(s)}</span>
      <span class="sl-vstatus${q > LOW ? ' ok' : ''}" data-status>${q === 0 ? 'Out' : q <= LOW ? 'Low' : 'In stock'}</span>
      <div class="sl-stepper">
        <button type="button" data-stock="-1" aria-label="Remove one from size ${esc(s)}">${ic('minus')}</button>
        <input type="number" inputmode="numeric" pattern="[0-9]*" min="0" max="${S.MAX_QTY}" step="1" value="${q}" data-qty aria-label="Units in stock for size ${esc(s)}">
        <button type="button" data-stock="1" aria-label="Add one to size ${esc(s)}">${ic('plus')}</button>
      </div>
    </div>`;
  }

  function stockCardHTML(p) {
    const t = S.totalStock(p);
    const low = t > 0 && p.sizes.some((s) => (p.stock[s] || 0) <= LOW);
    return `<article class="sl-stock-card" data-h="${esc(p.handle)}">
      ${p.images && p.images[0] ? `<img src="${esc(p.images[0].src)}" alt="" width="70" height="92" loading="lazy">` : `<span style="width:70px;height:92px;border-radius:12px;background:var(--bone);display:grid;place-items:center;color:var(--mute)">${ic('image')}</span>`}
      <div style="min-width:0">
        <div class="sl-stock-head">
          <div style="min-width:0">
            <h3><button type="button" data-act="edit" data-h="${esc(p.handle)}" style="text-align:left">${esc(p.title)}</button></h3>
            <div class="sl-stock-head-meta">
              <span>${esc(p.sku || typeLabel(p.type))}</span>
              ${p.active === false ? '<span class="sl-chip draft">Draft</span>' : ''}
              ${p.stockSeeded ? '<span class="sl-chip low" data-sample>Sample stock</span>' : ''}
            </div>
          </div>
          <span class="sl-stock-totalpill${t === 0 ? ' out' : low ? ' low' : ''}" data-total>${t} ${t === 1 ? 'unit' : 'units'} total</span>
        </div>
        <div class="sl-variants">${p.sizes.map((s) => variantHTML(p, s)).join('')}</div>
        ${p.stockSeeded ? `<div class="sl-stock-foot" data-sample><span>Sample counts — ${S.SEED_STOCK} per size until you set real numbers.</span><button class="sl-link" type="button" data-act="set-counted" data-h="${esc(p.handle)}">Set as real count</button></div>` : ''}
      </div>
    </article>`;
  }

  function renderStockBody() {
    const box = $('#stockBody'); if (!box) return;
    const total = S.get().products.length;
    const list = stockList();
    const only = UI.stock.only ? S.findProduct(UI.stock.only) : null;
    const countEl = $('#stCount');
    if (countEl) countEl.textContent = only ? `1 of ${total} products` : list.length === total ? `${total} products` : `${list.length} of ${total} products`;

    let html = '';
    if (only) html += `<div class="sl-bulkbar"><b>Showing: ${esc(only.title)}</b><button class="sl-link" type="button" data-act="clear-only">Show all products</button></div>`;
    if (!list.length) {
      html += `<div class="sl-card"><div class="sl-empty"><div class="sl-empty-ic">${ic('check')}</div><strong>${UI.stock.filter === 'out' || UI.stock.filter === 'low' ? 'Nothing needs restocking' : 'No products match'}</strong><p>${UI.stock.filter === 'out' || UI.stock.filter === 'low' ? 'Every product has healthy stock for the selected filter.' : 'Try a different search or filter.'}</p><button class="sl-btn sl-btn-out" type="button" data-act="stock-clear">Show all products</button></div></div>`;
    } else {
      html += `<div class="sl-stock-list">${list.map(stockCardHTML).join('')}</div>`;
    }
    box.innerHTML = html;
  }

  function decorateVariant(variant, q) {
    variant.classList.toggle('out', q === 0);
    variant.classList.toggle('low', q > 0 && q <= LOW);
    const st = variant.querySelector('[data-status]');
    if (st) { st.textContent = q === 0 ? 'Out' : q <= LOW ? 'Low' : 'In stock'; st.classList.toggle('ok', q > LOW); }
  }
  function decorateStockCard(card, p) {
    if (!card || !p) return;
    const t = S.totalStock(p);
    const pill = card.querySelector('[data-total]');
    if (pill) {
      pill.textContent = `${t} ${t === 1 ? 'unit' : 'units'} total`;
      pill.classList.toggle('out', t === 0);
      pill.classList.toggle('low', t > 0 && p.sizes.some((s) => (p.stock[s] || 0) <= LOW));
    }
    if (!p.stockSeeded) {
      $$('[data-sample]', card).forEach((n) => n.remove());
    }
  }
  function applyStock(handle, size, qty, card, variant) {
    const before = S.findProduct(handle); if (!before) return;
    const wasSeeded = before.stockSeeded;
    const next = S.setStock(handle, size, qty, { counted: true });
    if (next == null) { toast('Could not save — browser storage refused the change', 'warn'); return; }
    const p = S.findProduct(handle);
    if (wasSeeded && !p.stockSeeded && UI.stock.filter === 'sample' && !UI.stock.only) {
      renderStockBody(); renderSide();
      toast('Counts saved as real stock');
      return;
    }
    const input = variant.querySelector('[data-qty]');
    if (input && String(input.value) !== String(next)) input.value = next;
    decorateVariant(variant, next);
    decorateStockCard(card, p);
    renderSide();
    if (wasSeeded && !p.stockSeeded) toast('Counts saved — “sample stock” cleared for this product');
  }
  function stockStep(btn) {
    const card = btn.closest('.sl-stock-card'), variant = btn.closest('.sl-variant');
    if (!card || !variant) return;
    const input = variant.querySelector('[data-qty]');
    const cur = parseInt(input.value, 10) || 0;
    applyStock(card.dataset.h, variant.dataset.size, cur + Number(btn.dataset.stock), card, variant);
  }
  function stockCommitInput(input) {
    const card = input.closest('.sl-stock-card'), variant = input.closest('.sl-variant');
    if (!card || !variant) return;
    const p = S.findProduct(card.dataset.h); if (!p) return;
    const size = variant.dataset.size;
    const raw = String(input.value).replace(/[^\d]/g, '').slice(0, 4);
    if (raw === '') { input.value = p.stock[size] || 0; return; }
    applyStock(card.dataset.h, size, parseInt(raw, 10), card, variant);
  }

  /* ============================================================
     SETTINGS
     ============================================================ */
  function storageKB() {
    try { return Math.round((localStorage.getItem(S.CATALOG_KEY) || '').length / 1024); } catch (e) { return 0; }
  }

  function settingsHTML() {
    const cat = S.get(); const acc = S.getAccount() || { name: 'Seller', email: '' }; const st = S.stats();
    const kb = storageKB();
    return `
      <div class="sl-page-head">
        <div>
          <div class="sl-eyebrow">Console</div>
          <h1 class="sl-h1">Settings</h1>
          <p class="sl-sub">Back up your catalogue, publish it to the live shop, and look after your seller profile.</p>
        </div>
      </div>
      <div class="sl-set-grid">
        <div class="sl-stack">
          <section class="sl-card sl-set-card">
            <div class="sl-card-pad">
              <h3>Catalogue &amp; backup</h3>
              <p>Your changes live in this browser. Export a backup any time, or download the catalogue file to publish to every customer.</p>
              <dl class="sl-kv" style="margin-top:14px">
                <dt>Products</dt><dd>${st.products} (${st.live} live, ${st.draft} draft)</dd>
                <dt>Last change</dt><dd>${esc(dateLabel(cat.updatedAt))}</dd>
                <dt>Saved in</dt><dd>This browser · about ${kb} KB</dd>
              </dl>
              <div class="sl-actions-col">
                <button class="sl-btn sl-btn-ink" type="button" data-act="export-js">${ic('download')}Download catalog.js for the live shop</button>
                <button class="sl-btn sl-btn-out" type="button" data-act="export-json">${ic('download')}Export JSON backup</button>
                <button class="sl-btn sl-btn-out" type="button" data-act="copy-js">${ic('copy')}Copy catalog.js to clipboard</button>
                <button class="sl-btn sl-btn-out" type="button" data-act="import">${ic('upload')}Import a catalogue file…</button>
              </div>
            </div>
            <div class="sl-card-pad">
              <div class="sl-ed-sec-title" style="margin-bottom:6px">Make changes live for every customer</div>
              <div class="sl-steps">
                <div class="sl-step"><span><b>Download catalog.js</b> above — it holds your current products, prices and stock.</span></div>
                <div class="sl-step"><span>In the project, <b>replace the contents of <code>andaaz/data/catalog.js</code></b> with the downloaded file.</span></div>
                <div class="sl-step"><span><b>Republish the site.</b> Every visitor then sees your catalogue. Until you do, only this browser shows your changes.</span></div>
              </div>
              <div class="sl-msg info" style="margin-top:14px">${ic('shield')}<span>Importing a file only updates this console on this browser — handy for restoring a backup or moving to another device. It does not change what customers see.</span></div>
            </div>
          </section>

          <section class="sl-card sl-set-card">
            <div class="sl-card-pad">
              <h3>Seller profile</h3>
              <p>Shown in the console and used to sign in.</p>
              <form class="sl-set-forms" id="pfForm" novalidate>
                <div class="sl-row">
                  <div class="sl-field"><label class="sl-label" for="pfName">Name</label><input class="sl-input" id="pfName" maxlength="60" value="${esc(acc.name)}" autocomplete="name"></div>
                  <div class="sl-field"><label class="sl-label" for="pfEmail">Email <small>optional</small></label><input class="sl-input" id="pfEmail" type="email" maxlength="120" value="${esc(acc.email || '')}" autocomplete="email"></div>
                </div>
                <div class="sl-msg err" id="pfMsg" hidden></div>
                <div><button class="sl-btn sl-btn-ink" type="submit">Save profile</button></div>
              </form>
            </div>
          </section>

          <section class="sl-card sl-set-card">
            <div class="sl-card-pad">
              <h3>Passcode</h3>
              <p>Change the passcode that locks this console on this device.</p>
              <form class="sl-set-forms" id="pwForm" novalidate>
                <div class="sl-field"><label class="sl-label" for="pwCur">Current passcode</label><input class="sl-input" id="pwCur" type="password" autocomplete="current-password"></div>
                <div class="sl-row">
                  <div class="sl-field"><label class="sl-label" for="pwNew">New passcode</label><input class="sl-input" id="pwNew" type="password" autocomplete="new-password" placeholder="At least 6 characters"></div>
                  <div class="sl-field"><label class="sl-label" for="pwNew2">Confirm new passcode</label><input class="sl-input" id="pwNew2" type="password" autocomplete="new-password"></div>
                </div>
                <div class="sl-msg err" id="pwMsg" hidden></div>
                <div><button class="sl-btn sl-btn-ink" type="submit">Update passcode</button></div>
              </form>
            </div>
          </section>

          <section class="sl-card sl-set-card sl-danger-zone">
            <div class="sl-card-pad">
              <h3>Reset</h3>
              <p>Start over from the original sample catalogue, or wipe the console completely.</p>
              <div class="sl-actions-col">
                <button class="sl-btn sl-btn-out" type="button" data-act="reset-catalog">${ic('refresh')}Reset catalogue to original products</button>
                <button class="sl-btn sl-btn-danger" type="button" data-act="reset-console">${ic('trash')}Reset console &amp; delete passcode</button>
              </div>
            </div>
          </section>
        </div>

        <div class="sl-stack">
          <section class="sl-card sl-set-card">
            <div class="sl-card-pad">
              <h3>Your data</h3>
              <p>Nothing here is sent to a server. This console keeps everything in your browser's local storage.</p>
              <dl class="sl-kv" style="margin-top:14px">
                <dt>Seller</dt><dd>${esc(acc.name)}</dd>
                <dt>Signs in with</dt><dd>${esc(acc.email ? `${acc.email} or name` : 'Name')}</dd>
                <dt>Stored in</dt><dd>This browser only</dd>
                <dt>Storage used</dt><dd>about ${kb} KB</dd>
              </dl>
            </div>
            <div class="sl-card-pad">
              <div class="sl-msg info">${ic('alert')}<span><b>Local only:</b> products, prices and stock are saved on this device and only show in the shop opened in this same browser. Clearing this browser's site data removes them, so keep a JSON backup.</span></div>
            </div>
          </section>
          <section class="sl-card sl-set-card">
            <div class="sl-card-pad">
              <h3>About</h3>
              <p>${esc(S.CFG.brand)} seller console · @${esc(S.CFG.handle)} · ${st.products} products across ${st.variants} size variants. The shop is a static site; this console and its data sit beside it in the same folder.</p>
            </div>
          </section>
        </div>
      </div>`;
  }

  function onProfileSubmit() {
    const msg = $('#pfMsg'); if (!msg) return;
    const name = $('#pfName').value.trim(), email = $('#pfEmail').value.trim();
    const fail = (t) => { msg.hidden = false; msg.className = 'sl-msg err'; msg.innerHTML = ic('alert') + `<span>${esc(t)}</span>`; };
    if (name.length < 2) return fail('Enter your name (at least 2 characters).');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('That email address does not look right.');
    S.updateAccount({ name, email });
    S.log('account', 'Seller profile updated');
    msg.hidden = false; msg.className = 'sl-msg ok'; msg.innerHTML = ic('check') + '<span>Profile saved. Use this name or email to sign in.</span>';
    renderSide(); renderTop(); toast('Profile updated');
  }

  async function onPassSubmit(form) {
    const msg = $('#pwMsg'); if (!msg) return;
    const cur = $('#pwCur').value, n1 = $('#pwNew').value, n2 = $('#pwNew2').value;
    const show = (cls, t) => { msg.hidden = false; msg.className = 'sl-msg ' + cls; msg.innerHTML = ic(cls === 'ok' ? 'check' : 'alert') + `<span>${esc(t)}</span>`; };
    if (!cur) { show('err', 'Enter your current passcode.'); $('#pwCur').focus(); return; }
    if (n1.length < 6) { show('err', 'New passcode must be at least 6 characters.'); $('#pwNew').focus(); return; }
    if (n1 !== n2) { show('err', 'The new passcodes do not match.'); $('#pwNew2').focus(); return; }
    if (n1 === cur) { show('err', 'Choose a new passcode that is different from the current one.'); $('#pwNew').focus(); return; }
    const btn = $('button[type="submit"]', form); btn.disabled = true;
    let res;
    try { res = await S.changePasscode(cur, n1); } catch (e) { res = { ok: false, error: 'Could not update the passcode in this browser.' }; }
    btn.disabled = false;
    if (!res.ok) { show('err', res.error || 'Could not update the passcode.'); return; }
    form.reset(); show('ok', 'Passcode updated. Use it next time you sign in.'); toast('Passcode updated');
    S.log('account', 'Seller passcode changed');
  }

  /* ============================================================
     GLOBAL EVENTS (delegated — views re-render their own DOM)
     ============================================================ */
  function toggleProductLive(handle) {
    const p = S.findProduct(handle); if (!p) return;
    const next = p.active === false;
    if (!S.setActive([handle], next)) return;
    toast(next ? `“${p.title}” is now live in the shop` : `“${p.title}” moved to draft`);
    afterCatalogChange();
  }

  function onClick(e) {
    if ($('#slShell').hidden) return;

    const modal = e.target.closest('#slModal');
    if (modal) {
      if (e.target === modal) { closeModal(); return; }
      const x = e.target.closest('[data-x]');
      if (x) {
        closeModal();
        if (x.dataset.x === 'logout') logout();
        return; // anchors keep their own navigation
      }
      return;
    }

    const stBtn = e.target.closest('[data-stock]');
    if (stBtn && !stBtn.disabled) { stockStep(stBtn); return; }

    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act, h = el.dataset.h || '';
    switch (act) {
      case 'add-product': openEditor(null); break;
      case 'logout': logout(); break;
      case 'account': openAccountSheet(); break;
      case 'edit': openEditor(h); break;
      case 'del': askDelete([h]); break;
      case 'toggle': toggleProductLive(h); break;
      case 'go-stock': UI.stock = { q: '', filter: el.dataset.filter || 'all', only: '' }; go('stock'); break;
      case 'go-inventory': UI.inv = Object.assign({}, UI.inv, { status: el.dataset.status || 'all', coll: 'all', q: '', page: 1 }); go('inventory'); break;
      case 'restock': UI.stock = { q: '', filter: 'all', only: h }; go('stock'); break;
      case 'clear-only': UI.stock.only = ''; renderView(); break;
      case 'stock-clear': UI.stock = { q: '', filter: 'all', only: '' }; renderView(); break;
      case 'inv-clear': UI.inv = Object.assign({}, UI.inv, { q: '', status: 'all', coll: 'all', page: 1 }); renderView(); break;
      case 'page': UI.inv.page = clampInt(el.dataset.p, 1, 9999); renderInvBody(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
      case 'bulk-live': bulkAct('live'); break;
      case 'bulk-draft': bulkAct('draft'); break;
      case 'bulk-delete': bulkAct('delete'); break;
      case 'bulk-clear': bulkAct('clear'); break;
      case 'set-counted': {
        const p = S.findProduct(h); if (!p) break;
        if (S.setCounted(h, true)) { toast(`“${p.title}” now uses real counts`); afterCatalogChange(); }
        break;
      }
      case 'export-js':
        download('catalog.js', S.serializeCatalogJS(), 'text/javascript');
        toast('catalog.js downloaded — replace andaaz/data/catalog.js, then republish');
        break;
      case 'export-json':
        download(`andaaz-catalogue-${today()}.json`, JSON.stringify(S.exportObject()), 'application/json');
        toast('Backup downloaded');
        break;
      case 'copy-js':
        copyText(S.serializeCatalogJS()).then((ok) => toast(ok ? 'catalog.js copied to clipboard' : 'Copy blocked by the browser — use Download instead', ok ? undefined : 'warn'));
        break;
      case 'import': {
        const f = $('#slFileImport'); if (f) { f.value = ''; f.click(); }
        break;
      }
      case 'reset-catalog':
        askConfirm({
          icon: 'refresh', danger: true, title: 'Reset the catalogue?', confirm: 'Reset catalogue',
          body: `All your changes — added or edited products, prices and stock — will be replaced by the <b>original sample catalogue</b> (${(S.CAT.products || []).length} products). Your seller account stays. Export a backup first if you might need it.`,
          onConfirm: () => { S.resetCatalog(); UI.inv.sel.clear(); afterCatalogChange(); toast('Catalogue reset to the original products'); },
        });
        break;
      case 'reset-console':
        askConfirm({
          icon: 'trash', danger: true, title: 'Reset the whole console?', confirm: 'Delete everything',
          body: 'This removes your <b>seller account and passcode</b>, every <b>catalogue change</b> saved in this browser and the activity history. The shop goes back to the original catalogue. This cannot be undone.',
          onConfirm: () => {
            S.resetConsole(); UI.inv.sel.clear();
            window.removeEventListener('hashchange', onHash);
            history.replaceState(null, '', location.pathname + location.search);
            renderAuth('Console reset. Create a new seller passcode.');
          },
        });
        break;
      default: break;
    }
  }

  const invSearchDebounced = debounce(() => renderInvBody(), 160);
  const stockSearchDebounced = debounce(() => renderStockBody(), 160);

  function onInput(e) {
    if ($('#slShell').hidden) return;
    const t = e.target;
    if (t.id === 'invQ') { UI.inv.q = t.value; UI.inv.page = 1; invSearchDebounced(); return; }
    if (t.id === 'stQ') { UI.stock.q = t.value; if (t.value.trim()) UI.stock.only = ''; stockSearchDebounced(); return; }
    if (t.matches && t.matches('[data-qty]')) { const clean = String(t.value).replace(/[^\d]/g, '').slice(0, 4); if (clean !== t.value) t.value = clean; return; }
    if (t.id === 'edPrice' || t.id === 'edCompare') updateMargin();
  }

  function onChange(e) {
    if ($('#slShell').hidden) return;
    const t = e.target;
    if (t.id === 'invStatus') { UI.inv.status = t.value; UI.inv.page = 1; renderInvBody(); return; }
    if (t.id === 'invColl') { UI.inv.coll = t.value; UI.inv.page = 1; renderInvBody(); return; }
    if (t.id === 'invSort') { UI.inv.sort = t.value; UI.inv.page = 1; renderInvBody(); return; }
    if (t.id === 'stFilter') { UI.stock.filter = t.value; UI.stock.only = ''; renderView(); return; }
    if (t.id === 'invAll') {
      const list = invList();
      if (t.checked) list.forEach((p) => UI.inv.sel.add(p.handle)); else list.forEach((p) => UI.inv.sel.delete(p.handle));
      renderInvBody(); return;
    }
    if (t.dataset && t.dataset.sel != null) {
      if (t.checked) UI.inv.sel.add(t.dataset.sel); else UI.inv.sel.delete(t.dataset.sel);
      renderInvBody(); return;
    }
    if (t.matches && t.matches('[data-qty]')) { stockCommitInput(t); return; }
    if (t.id === 'slFileImport') { handleImportFile(t.files && t.files[0]); t.value = ''; return; }
  }

  function onSubmit(e) {
    if ($('#slShell').hidden) return;
    const f = e.target;
    if (f.id === 'pfForm') { e.preventDefault(); onProfileSubmit(); }
    else if (f.id === 'pwForm') { e.preventDefault(); onPassSubmit(f); }
  }

  function handleImportFile(file) {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) { toast('That file is too large (over 12 MB)', 'warn'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      // dry-run the parse before asking
      let data = null;
      try { data = JSON.parse(text); } catch (err) { const m = text.match(/=\s*(\{[\s\S]*\})\s*;?\s*$/); if (m) { try { data = JSON.parse(m[1]); } catch (e2) { data = null; } } }
      if (!data || !Array.isArray(data.products) || !data.products.length) { toast('That file is not an Andaaz catalogue', 'warn'); return; }
      askConfirm({
        icon: 'upload', danger: true, title: 'Replace your catalogue?', confirm: `Import ${data.products.length} products`,
        body: `Importing “<b>${esc(file.name)}</b>” replaces the products, prices and stock saved in this console with the ${data.products.length} products in the file. Your seller account stays.`,
        onConfirm: () => {
          const res = S.importCatalog(text);
          if (!res.ok) { toast(res.error || 'Import failed', 'warn'); return; }
          UI.inv.sel.clear(); UI.inv.page = 1;
          afterCatalogChange();
          toast(`Imported ${res.count} products from ${file.name}`);
        },
      });
    };
    reader.onerror = () => toast('Could not read that file', 'warn');
    reader.readAsText(file);
  }

  /* ============================================================
     BOOT
     ============================================================ */
  function boot() {
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    try { S.load(); } catch (e) { /* seeding may fail if storage is blocked; UI still loads */ }
    if (S.hasSession() && S.getAccount()) enterShell(); else renderAuth();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
