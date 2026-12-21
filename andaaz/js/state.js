/* ============================================================
   Andaaz Collection — core: config, catalog indexes, storage,
   formatting helpers, drawers, toasts.
   ============================================================ */
(function () {
  'use strict';

  const CFG = Object.assign({
    brand: 'Andaaz Collection', wordmarkTop: 'ANDAAZ', wordmarkBottom: 'COLLECTION', handle: 'andaaz_collection_1',
    whatsapp: '918421616883', instagram: '', email: '', phone: '+91 84216 16883',
    currency: '₹', freeShipOver: 999, shippingFee: 99, codNote: 'Cash on delivery available', hero: [],
  }, window.ANDRAAZ_CONFIG || {});
  const BASE_CAT = window.ANDRAAZ_CATALOG || { collections: [], products: [] };
  /* If the seller console has saved a catalogue in this browser, it wins —
     so price/stock edits show in the shop on the same device. */
  let CAT = BASE_CAT;
  try {
    const saved = JSON.parse(localStorage.getItem('andaaz_seller_catalog_v1') || 'null');
    if (saved && Array.isArray(saved.products)) CAT = saved;
  } catch (e) { /* fall back to the published catalogue */ }

  /* Normalise every product: usable sizes only, stock map, in-stock list. */
  function normaliseProducts(list) {
    return (list || []).filter((p) => p && p.handle && p.active !== false && p.images && p.images.length).map((p) => {
      const allSizes = Array.isArray(p.sizes) && p.sizes.length ? p.sizes.map(String) : ['Free Size'];
      const stock = {};
      allSizes.forEach((s) => { stock[s] = p.stock && p.stock[s] != null ? Number(p.stock[s]) || 0 : null; });
      const hasStock = allSizes.some((s) => stock[s] != null);
      const inStockSizes = hasStock ? allSizes.filter((s) => (stock[s] || 0) > 0) : allSizes;
      return {
        ...p,
        title: String(p.title || 'Untitled piece'),
        type: String(p.type || 'Apparel'),
        price: Math.round(Number(p.price) || 0),
        compare: Math.round(Number(p.compare) || 0),
        tags: Array.isArray(p.tags) ? p.tags : [],
        images: p.images.map((im) => ({ src: im.src || im.local })).filter((im) => im.src),
        allSizes, sizes: inStockSizes, stock,
        totalStock: hasStock ? allSizes.reduce((n, s) => n + (stock[s] || 0), 0) : null,
        soldOut: hasStock && inStockSizes.length === 0,
      };
    });
  }

  const PRODUCTS = normaliseProducts(CAT.products);
  const byHandle = new Map(PRODUCTS.map((p) => [p.handle, p]));
  const COLLECTIONS = (CAT.collections || []).map((c) => {
    const items = (c.items || []).filter((h) => byHandle.has(h));
    const first = byHandle.get(items[0]);
    return { ...c, items, count: items.length, cover: c.cover || (first ? first.images[0].src : null) };
  }).filter((c) => !c.virtual ? c.items.length > 0 : true);
  const P = byHandle;
  const C = new Map(COLLECTIONS.map((c) => [c.handle, c]));
  const REAL = COLLECTIONS.filter((c) => !c.virtual);            // the ten shoppable collections

  /* ---------- storage (fails quietly in private mode) ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
    },
  };
  const KEYS = { bag: 'andaaz_bag_v2', wish: 'andaaz_wish_v1', news: 'andaaz_news_v1' };

  /* Bag lines are re-validated against live stock, so a size that has sold
     out (or shrunk below the qty in the bag) is trimmed or dropped. */
  function sanitiseBag(list) {
    const out = [];
    (Array.isArray(list) ? list : []).forEach((l) => {
      if (!l || !P.has(l.handle)) return;
      const p = P.get(l.handle);
      if (!p.allSizes.includes(String(l.size))) return;
      let qty = Math.max(1, Math.floor(Number(l.qty)) || 1);
      if (p.stock && p.stock[l.size] != null) {
        if (p.stock[l.size] <= 0) return;
        qty = Math.min(qty, p.stock[l.size], 10);
      } else qty = Math.min(qty, 10);
      out.push({ handle: l.handle, size: l.size, qty });
    });
    return out;
  }
  const state = {
    bag: sanitiseBag(store.get(KEYS.bag, [])),
    wish: store.get(KEYS.wish, []).filter((h) => P.has(h)),
  };

  /* ---------- formatting ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (n) => CFG.currency + Math.round(Number(n) || 0).toLocaleString('en-IN');
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const icon = (name, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  const TYPE_LABEL = {
    'puffer jacket': 'Puffer Jacket', 'cny jackets': 'CNY Jacket', 'embroidery jacket': 'Embroidery Jacket',
    'leather jacket': 'Leather Jacket', 't-shirt': 'T-Shirt', 'tshirt': 'T-Shirt', 'sweatshirt': 'Sweatshirt',
    'hoodie': 'Hoodie', 'cargo': 'Cargo', 'bottom': 'Bottoms', 'jacket': 'Jacket', 'apparel': 'Streetwear',
  };
  const pType = (p) => TYPE_LABEL[(p.type || '').toLowerCase()] || (p.type ? p.type.replace(/\b\w/g, (m) => m.toUpperCase()) : 'Streetwear');
  const offPct = (p) => (p.compare > p.price ? Math.round(((p.compare - p.price) / p.compare) * 100) : 0);
  const isNew = (p) => { const t = Date.parse(p.published || ''); return !!t && Date.now() - t < 31 * 864e5; };
  const plural = (n, one, many) => `${n} ${n === 1 ? (one || 'piece') : (many || 'pieces')}`;

  /* ---------- bag / wishlist ---------- */
  const refreshMiniBag = () => { if (window.AZ && typeof window.AZ.onBagChange === 'function') window.AZ.onBagChange(); };
  const redrawBag = () => { if (window.AZ && window.AZ.renderBag) window.AZ.renderBag(); };
  const redrawWish = () => { if (window.AZ && window.AZ.renderWish) window.AZ.renderWish(); };
  const lineKey = (l) => `${l.handle}::${l.size}`;
  function bagCount() { return state.bag.reduce((n, l) => n + l.qty, 0); }
  function bagSubtotal() { return state.bag.reduce((sum, l) => { const p = P.get(l.handle); return sum + (p ? p.price * l.qty : 0); }, 0); }
  function bagCompare() { return state.bag.reduce((sum, l) => { const p = P.get(l.handle); return sum + (p && p.compare > p.price ? p.compare * l.qty : 0); }, 0); }
  function bagTotals() {
    const subtotal = bagSubtotal();
    const savings = Math.max(0, bagCompare() - subtotal);
    const shipping = subtotal === 0 || subtotal >= CFG.freeShipOver ? 0 : CFG.shippingFee;
    return { subtotal, savings, shipping, total: subtotal + shipping };
  }
  function saveBag() { store.set(KEYS.bag, state.bag); }
  function saveWish() { store.set(KEYS.wish, state.wish); }

  const stockOf = (p) => (p && p.totalStock != null ? p.totalStock : null);
  const sizeStock = (p, size) => (p && p.stock && p.stock[size] != null ? p.stock[size] : null);
  function capQty(p, size, qty) {
    let cap = 10;
    const avail = sizeStock(p, size);
    if (avail != null) cap = Math.min(cap, avail);
    return Math.max(0, Math.min(cap, Math.floor(Number(qty)) || 0));
  }
  function addToBag(handle, size, qty) {
    const p = P.get(handle); if (!p || p.soldOut) return false;
    const avail = sizeStock(p, size);
    if (avail != null && avail <= 0) return false;
    qty = capQty(p, size, Math.max(1, Number(qty) || 1));
    if (!qty) return false;
    const key = `${handle}::${size}`;
    const line = state.bag.find((l) => lineKey(l) === key);
    if (line) line.qty = capQty(p, size, line.qty + qty); else state.bag.push({ handle, size, qty });
    state.bag = state.bag.filter((l) => l.qty > 0);
    saveBag(); syncBadges(); redrawBag();
    return true;
  }
  function setQty(key, qty) {
    const line = state.bag.find((l) => lineKey(l) === key); if (!line) return;
    const p = P.get(line.handle);
    line.qty = capQty(p, line.size, Math.round(Number(qty) || 0));
    if (line.qty === 0) state.bag = state.bag.filter((l) => lineKey(l) !== key);
    saveBag(); syncBadges(); redrawBag(); refreshMiniBag();
  }
  function removeLine(key) {
    state.bag = state.bag.filter((l) => lineKey(l) !== key);
    saveBag(); syncBadges(); redrawBag(); refreshMiniBag();
  }
  function toggleWish(handle) {
    if (!P.has(handle)) return false;
    const i = state.wish.indexOf(handle);
    if (i >= 0) state.wish.splice(i, 1); else state.wish.unshift(handle);
    saveWish(); syncBadges(); redrawWish();
    $$(`[data-wish="${CSS.escape(handle)}"]`).forEach((b) => {
      const on = state.wish.includes(handle);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? 'Remove from wishlist' : 'Save to wishlist');
    });
    return state.wish.includes(handle);
  }
  function inWish(handle) { return state.wish.includes(handle); }

  function syncBadges() {
    const bc = bagCount(), wc = state.wish.length;
    const b = $('#bagCount'), w = $('#wishCount');
    if (b) { b.textContent = bc; b.hidden = !bc; }
    if (w) { w.textContent = wc; w.hidden = !wc; }
    const bh = $('#bagHeadCount'), wh = $('#wishHeadCount');
    if (bh) bh.textContent = bc ? `(${bc})` : '';
    if (wh) wh.textContent = wc ? `(${wc})` : '';
  }

  /* ---------- WhatsApp ordering ---------- */
  const waLink = (text) => `https://wa.me/${String(CFG.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
  function checkoutText() {
    const lines = state.bag.map((l) => {
      const p = P.get(l.handle);
      return `• ${p.title} — Size ${l.size} × ${l.qty} = ${fmt(p.price * l.qty)}`;
    });
    const t = bagTotals();
    return [
      `Hi ${CFG.brand}! I'd like to place an order:`, '', ...lines, '',
      `Subtotal: ${fmt(t.subtotal)}`,
      t.savings ? `You save: ${fmt(t.savings)}` : null,
      `Shipping: ${t.shipping ? fmt(t.shipping) : 'FREE'}`,
      `Total: ${fmt(t.total)}`, '',
      'Please confirm availability and share payment / COD details.',
    ].filter((x) => x !== null).join('\n');
  }
  const checkoutLink = () => waLink(checkoutText());

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg, ic) {
    const box = $('#toasts'); if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `${icon(ic || 'check')}<span>${esc(msg)}</span>`;
    box.appendChild(t);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    clearTimeout(toastTimer);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 2400);
  }

  /* ---------- drawers / overlays ---------- */
  const scrim = () => $('#scrim');
  let scrimTimer = null;
  function lockScroll() {
    const anyOpen = $$('.drawer.open').length || $('#searchBox.on') || !$('#quickAdd').hidden;
    document.body.classList.toggle('no-scroll', !!anyOpen);
  }
  function showScrim() {
    const s = scrim(); if (!s) return;
    clearTimeout(scrimTimer);
    s.hidden = false; void s.offsetWidth; s.classList.add('on');
  }
  function hideScrim() {
    const s = scrim(); if (!s) return;
    clearTimeout(scrimTimer);
    s.classList.remove('on');
    scrimTimer = setTimeout(() => { if (!s.classList.contains('on')) s.hidden = true; }, 340);
  }
  function openDrawer(id) {
    $$('.drawer.open').forEach((d) => { if (d.id !== id) { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); } });
    const api = window.AZ || {};
    if (api.closeSearch) api.closeSearch(true);
    if (id === 'bagDrawer' && api.renderBag) api.renderBag();
    if (id === 'wishDrawer' && api.renderWish) api.renderWish();
    if (id === 'menuDrawer' && api.renderMenu) api.renderMenu();
    const d = document.getElementById(id); if (!d) return;
    d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
    d.dataset.returnFocus = '1';
    showScrim(); lockScroll();
    const btn = $('#btnMenu'); if (btn) btn.setAttribute('aria-expanded', id === 'menuDrawer' ? 'true' : 'false');
  }
  function closeDrawers() {
    $$('.drawer.open').forEach((d) => { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); });
    $('#btnMenu')?.setAttribute('aria-expanded', 'false');
    lockScroll();
    if (!$('.drawer.open') && !$('#searchBox.on') && $('#quickAdd').hidden) hideScrim();
    else if ($('#searchBox.on')) { /* search keeps its own backdrop */ }
  }

  /* ---------- recent searches ---------- */
  const recent = {
    list: () => store.get('andaaz_recent_v1', []),
    add(q) {
      q = String(q || '').trim(); if (q.length < 2) return;
      const l = recent.list().filter((x) => x.toLowerCase() !== q.toLowerCase());
      l.unshift(q); store.set('andaaz_recent_v1', l.slice(0, 5));
    },
  };

  window.AZ = {
    CFG, CAT, PRODUCTS, COLLECTIONS, P, C, REAL, state, KEYS, store,
    esc, fmt, $, $$, icon, pType, offPct, isNew, plural,
    lineKey, bagCount, bagTotals, addToBag, setQty, removeLine, toggleWish, inWish, syncBadges, stockOf, sizeStock, capQty,
    waLink, checkoutLink, toast, openDrawer, closeDrawers, lockScroll, hideScrim, showScrim, recent,
  };
})();
