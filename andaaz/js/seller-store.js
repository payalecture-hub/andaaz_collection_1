/* ============================================================
   Andaaz Collection — seller data layer
   Local-first catalogue + passcode account for the seller console.
   Everything is stored in this browser (localStorage); the storefront
   reads the same key to show the seller's changes on this device.
   ============================================================ */
(function () {
  'use strict';

  const CATALOG_KEY = 'andaaz_seller_catalog_v1';
  const ACCOUNT_KEY = 'andaaz_seller_account_v1';
  const ACTIVITY_KEY = 'andaaz_seller_activity_v1';
  const SESSION_KEY = 'andaaz_seller_session_v1';
  const SEED_STOCK = 10;
  const MAX_IMAGES = 3;
  const MAX_QTY = 9999;

  const CFG = Object.assign({
    brand: 'Andaaz Collection', wordmarkTop: 'ANDAAZ', wordmarkBottom: 'COLLECTION', handle: 'andaaz_collection_1',
    currency: '₹', whatsapp: '918421616883',
  }, window.ANDRAAZ_CONFIG || {});
  const CAT = window.ANDRAAZ_CATALOG || { collections: [], products: [] };
  const REAL_META = (CAT.collections || []).filter((c) => !c.virtual).map((c) => ({ handle: c.handle, title: c.title }));
  const REAL_HANDLES = REAL_META.map((c) => c.handle);

  /* ---------- tiny helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (n) => CFG.currency + Math.round(Number(n) || 0).toLocaleString('en-IN');
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/g, '');
  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const nowISO = () => new Date().toISOString();
  const clampInt = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min; };
  const TYPE_LABEL = {
    'puffer jacket': 'Puffer Jacket', 'cny jackets': 'CNY Jacket', 'embroidery jacket': 'Embroidery Jacket',
    'leather jacket': 'Leather Jacket', 't-shirt': 'T-Shirt', 'tshirt': 'T-Shirt', 'sweatshirt': 'Sweatshirt',
    'hoodie': 'Hoodie', 'cargo': 'Cargo', 'bottom': 'Bottoms', 'jacket': 'Jacket', 'apparel': 'Streetwear',
  };
  const typeLabel = (t) => TYPE_LABEL[String(t || '').toLowerCase()] || (t ? String(t).replace(/\b\w/g, (m) => m.toUpperCase()) : 'Streetwear');

  /* ---------- localStorage wrappers ---------- */
  function read(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }

  /* ---------- seed ---------- */
  function seedProduct(p) {
    const sizes = (p.sizes || []).slice();
    const stock = {};
    sizes.forEach((s) => { stock[s] = SEED_STOCK; });
    const inCollections = REAL_META.filter((c) => {
      const meta = (CAT.collections || []).find((x) => x.handle === c.handle);
      return meta && meta.items.includes(p.handle);
    }).map((c) => c.handle);
    return {
      ...clone(p),
      sizes,
      stock,
      stockSeeded: true,                  // starting counts are sample values until the seller sets real ones
      active: true,
      collections: inCollections,
      description: p.description || '',
      sku: p.sku || '',
      createdAt: p.published || nowISO(),
      updatedAt: p.published || nowISO(),
    };
  }
  function seedCatalog() {
    const products = (CAT.products || []).map(seedProduct);
    const cat = { version: 1, seeded: true, createdAt: nowISO(), updatedAt: nowISO(), products, collections: [] };
    cat.collections = rebuildCollections(cat, (CAT.collections || []).filter((c) => !c.virtual));
    return cat;
  }

  /* ---------- collections are derived from active products ---------- */
  function rebuildCollections(cat, previous) {
    const prev = previous || (cat.collections || []);
    const active = cat.products.filter((p) => p.active !== false && p.images && p.images.length);
    const out = [];
    REAL_META.forEach((meta) => {
      const old = prev.find((c) => c.handle === meta.handle) || (CAT.collections || []).find((c) => c.handle === meta.handle) || {};
      const assigned = active.filter((p) => (p.collections || []).includes(meta.handle));
      const set = new Set(assigned.map((p) => p.handle));
      const items = [];
      (old.items || []).forEach((h) => { if (set.has(h) && !items.includes(h)) items.push(h); });
      assigned.forEach((p) => { if (!items.includes(p.handle)) items.push(p.handle); });
      out.push({ handle: meta.handle, title: old.title || meta.title, blurb: old.blurb || '', items, cover: null, count: items.length });
    });
    const sale = active.filter((p) => p.compare > p.price);
    out.push({ handle: 'sale', title: 'On Sale', blurb: 'Marked-down heat — while stock lasts.', items: sale.map((p) => p.handle), virtual: true, count: sale.length, cover: null });
    out.push({ handle: 'all', title: 'Shop All', blurb: 'Every piece in the Andaaz Collection wardrobe.', items: active.map((p) => p.handle), virtual: true, count: active.length, cover: null });
    const P = new Map(cat.products.map((p) => [p.handle, p]));
    out.forEach((c) => {
      c.items = c.items.filter((h) => P.has(h));
      c.count = c.items.length;
      const first = P.get(c.items[0]);
      c.cover = first && first.images && first.images[0] ? first.images[0].src : null;
    });
    return out;
  }

  /* ---------- catalog load / save ---------- */
  function normaliseCatalog(cat) {
    if (!cat || !Array.isArray(cat.products)) return null;
    const clean = [];
    const seen = new Set();
    cat.products.forEach((raw) => {
      if (!raw || !raw.handle || seen.has(raw.handle)) return;
      seen.add(raw.handle);
      const sizes = Array.isArray(raw.sizes) && raw.sizes.length ? raw.sizes.map(String) : ['Free Size'];
      const stock = {};
      sizes.forEach((s) => { stock[s] = clampInt(raw.stock && raw.stock[s] != null ? raw.stock[s] : 0, 0, MAX_QTY); });
      const images = (Array.isArray(raw.images) ? raw.images : []).filter((im) => im && (im.src || im.local)).slice(0, MAX_IMAGES).map((im) => ({ src: im.src || im.local }));
      clean.push({
        ...raw,
        title: String(raw.title || 'Untitled piece').trim(),
        type: String(raw.type || 'Apparel'),
        price: clampInt(raw.price, 0, 1e7),
        compare: clampInt(raw.compare || 0, 0, 1e7),
        sizes, stock, images,
        active: raw.active !== false,
        stockSeeded: !!raw.stockSeeded,
        collections: (Array.isArray(raw.collections) ? raw.collections : []).filter((h) => REAL_HANDLES.includes(h)),
        description: String(raw.description || ''),
        sku: String(raw.sku || ''),
        updatedAt: raw.updatedAt || nowISO(),
        createdAt: raw.createdAt || raw.published || nowISO(),
      });
    });
    const next = { version: 1, seeded: !!cat.seeded, createdAt: cat.createdAt || nowISO(), updatedAt: cat.updatedAt || nowISO(), products: clean, collections: [] };
    next.collections = rebuildCollections(next, Array.isArray(cat.collections) ? cat.collections : null);
    return next;
  }
  let state = null;
  function load() {
    if (state) return state;
    let saved = read(CATALOG_KEY, null);
    const norm = normaliseCatalog(saved);
    if (norm) { state = norm; return state; }
    state = seedCatalog();
    persist();
    return state;
  }
  function persist() {
    state.updatedAt = nowISO();
    state.collections = rebuildCollections(state);
    const ok = write(CATALOG_KEY, state);
    return ok;
  }
  function get() { return load(); }
  function stats() {
    const cat = load();
    let units = 0, value = 0, low = 0, out = 0, variants = 0, live = 0, draft = 0, seeded = 0;
    cat.products.forEach((p) => {
      if (p.active === false) draft++; else live++;
      if (p.stockSeeded) seeded++;
      p.sizes.forEach((s) => {
        const q = p.stock[s] == null ? 0 : p.stock[s];
        variants++; units += q; value += q * p.price;
        if (q === 0) out++; else if (q <= 3) low++;
      });
    });
    return { products: cat.products.length, live, draft, units, value, low, out, variants, seeded };
  }
  const totalStock = (p) => p.sizes.reduce((n, s) => n + (p.stock[s] || 0), 0);
  const findProduct = (handle) => load().products.find((p) => p.handle === handle) || null;

  /* ---------- activity ---------- */
  function log(type, text) {
    const list = read(ACTIVITY_KEY, []);
    list.unshift({ at: nowISO(), type, text });
    write(ACTIVITY_KEY, list.slice(0, 40));
  }
  const activity = () => read(ACTIVITY_KEY, []);

  /* ---------- mutations ---------- */
  function uniqueHandle(base, ownHandle) {
    const cat = load();
    let root = slug(base) || 'product';
    let candidate = root;
    let n = 2;
    while (cat.products.some((p) => p.handle === candidate && p.handle !== ownHandle)) { candidate = `${root.slice(0, 66)}-${n++}`; }
    return candidate;
  }
  function editableCopy(p) {
    if (!p) {
      return {
        id: '', handle: '', title: '', short: '', type: 'Jacket', tags: [], price: '', compare: '', images: [],
        sizes: ['S', 'M', 'L', 'XL', '2XL'].map((size) => ({ size, qty: 0 })),
        active: true, collections: [], description: '', sku: '',
      };
    }
    return {
      ...clone(p),
      sizes: p.sizes.map((s) => ({ size: s, qty: p.stock[s] || 0 })),
      images: p.images.map((im) => ({ src: im.src })),
      stock: undefined,
    };
  }
  /**
   * Validate + save a product draft. Returns {ok:true, product, created} or {ok:false, errors:{field:msg}}.
   */
  function saveProduct(draft) {
    const cat = load();
    const errors = {};
    const title = String(draft.title || '').trim().replace(/\s+/g, ' ');
    if (title.length < 2) errors.title = 'Enter a product name (at least 2 characters).';
    const price = Math.round(Number(draft.price));
    if (!Number.isFinite(price) || price <= 0) errors.price = 'Enter a selling price above 0.';
    if (price > 1e7) errors.price = 'That price looks too high.';
    const compare = draft.compare === '' || draft.compare == null ? 0 : Math.round(Number(draft.compare));
    if (!Number.isFinite(compare) || compare < 0) errors.compare = 'Compare-at price must be 0 or more.';
    else if (compare > 0 && compare <= price) errors.compare = 'Compare-at price must be higher than the selling price (or leave it 0).';
    const sizes = [];
    const stock = {};
    (draft.sizes || []).forEach((row) => {
      const s = String(row.size || '').trim().toUpperCase().replace(/\s+/g, ' ');
      if (!s || sizes.includes(s)) return;
      sizes.push(s);
      stock[s] = clampInt(row.qty === '' || row.qty == null ? 0 : row.qty, 0, MAX_QTY);
    });
    if (!sizes.length) errors.sizes = 'Add at least one size.';
    const images = (draft.images || []).filter((im) => im && im.src).slice(0, MAX_IMAGES);
    if (!images.length) errors.images = 'Add at least one product photo.';
    if (Object.keys(errors).length) return { ok: false, errors };

    const existing = draft.id ? cat.products.find((p) => p.id === draft.id) : null;
    const handle = existing ? existing.handle : uniqueHandle(draft.handle || title);
    const product = {
      id: existing ? existing.id : uid('azp'),
      handle,
      title,
      short: slug(title).replace(/-/g, ' '),
      type: String(draft.type || '').trim() || 'Apparel',
      tags: Array.isArray(draft.tags) ? draft.tags : [],
      price, compare,
      sizes, stock,
      images,
      active: draft.active !== false,
      collections: (draft.collections || []).filter((h) => REAL_HANDLES.includes(h)),
      description: String(draft.description || '').trim().slice(0, 1200),
      sku: String(draft.sku || '').trim().toUpperCase().slice(0, 40),
      stockSeeded: false,
      published: existing ? existing.published : nowISO(),
      createdAt: existing ? existing.createdAt : nowISO(),
      updatedAt: nowISO(),
    };
    if (existing) Object.assign(existing, product); else cat.products.unshift(product);
    if (!persist()) return { ok: false, errors: { form: 'Browser storage is full. Remove a photo or export your catalogue, then try again.' } };
    log(existing ? 'edit' : 'add', `${existing ? 'Updated' : 'Added'} “${title}” · ${fmt(price)} · ${sizes.reduce((n, s) => n + stock[s], 0)} units`);
    return { ok: true, product, created: !existing };
  }
  function deleteProducts(handles) {
    const cat = load();
    const set = new Set([].concat(handles));
    const removed = cat.products.filter((p) => set.has(p.handle));
    if (!removed.length) return 0;
    cat.products = cat.products.filter((p) => !set.has(p.handle));
    if (!persist()) return 0;
    log('delete', `Removed ${removed.length} product${removed.length > 1 ? 's' : ''}: ${removed.slice(0, 3).map((p) => p.title).join(', ')}${removed.length > 3 ? '…' : ''}`);
    return removed.length;
  }
  function setActive(handles, active) {
    const cat = load(); const set = new Set([].concat(handles)); let n = 0;
    cat.products.forEach((p) => { if (set.has(p.handle) && p.active !== active) { p.active = active; p.updatedAt = nowISO(); n++; } });
    if (n && persist()) log('status', `${active ? 'Published' : 'Moved to draft'} ${n} product${n > 1 ? 's' : ''}`);
    return n;
  }
  function setStock(handle, size, qty, opts) {
    const cat = load(); const p = findProduct(handle);
    if (!p || !p.sizes.includes(size)) return null;
    const before = p.stock[size] || 0;
    p.stock[size] = clampInt(qty, 0, MAX_QTY);
    if (opts && opts.counted) p.stockSeeded = false;
    p.updatedAt = nowISO();
    if (!persist()) { p.stock[size] = before; return null; }
    return p.stock[size];
  }
  function setCounted(handle, counted) {
    const p = findProduct(handle); if (!p) return false;
    p.stockSeeded = !counted; p.updatedAt = nowISO(); return persist();
  }
  function resetCatalog() {
    state = seedCatalog(); persist(); log('reset', 'Reset the catalogue to the original store data');
  }
  function importCatalog(text) {
    let data = null;
    const s = String(text || '').trim();
    try { data = JSON.parse(s); } catch (e) {
      const m = s.match(/=\s*(\{[\s\S]*\})\s*;?\s*$/);
      if (m) { try { data = JSON.parse(m[1]); } catch (e2) { data = null; } }
    }
    if (!data || !Array.isArray(data.products)) return { ok: false, error: 'That file is not an Andaaz catalogue. Upload catalog.js or a JSON backup exported from this console.' };
    const norm = normaliseCatalog(data);
    if (!norm || !norm.products.length) return { ok: false, error: 'The file has no products in it.' };
    state = norm; persist();
    log('import', `Imported a catalogue with ${norm.products.length} products`);
    return { ok: true, count: norm.products.length };
  }
  function exportObject() {
    const cat = load();
    return { builtAt: cat.updatedAt, collections: cat.collections, products: cat.products };
  }
  function serializeCatalogJS() {
    return '/* Andaaz Collection catalogue — exported from the seller console on ' + new Date().toISOString() + ' */\nwindow.ANDRAAZ_CATALOG = ' + JSON.stringify(exportObject()) + ';\n';
  }

  /* ---------- account (local passcode) ---------- */
  const enc = new TextEncoder();
  const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  function fromHex(hex) { const out = new Uint8Array(hex.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16); return out; }
  async function hashPass(pass, saltHex) {
    const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromHex(saltHex), iterations: 120000, hash: 'SHA-256' }, key, 256);
    return toHex(bits);
  }
  const randHex = (bytes) => toHex(crypto.getRandomValues(new Uint8Array(bytes)));
  const getAccount = () => read(ACCOUNT_KEY, null);
  async function setupAccount({ name, email, passcode }) {
    if (String(passcode || '').length < 6) return { ok: false, error: 'Use a passcode of at least 6 characters.' };
    const salt = randHex(16);
    const passHash = await hashPass(passcode, salt);
    const account = { name: String(name || '').trim().slice(0, 60) || 'Seller', email: String(email || '').trim().slice(0, 120), salt, passHash, createdAt: nowISO(), prefs: { lowStockAt: 3 } };
    if (!write(ACCOUNT_KEY, account)) return { ok: false, error: 'Could not save the account in this browser.' };
    return { ok: true, account };
  }
  async function verifyPasscode(passcode) {
    const a = getAccount(); if (!a) return false;
    const h = await hashPass(String(passcode || ''), a.salt);
    return h === a.passHash;
  }
  async function changePasscode(current, next) {
    if (!(await verifyPasscode(current))) return { ok: false, error: 'Current passcode is incorrect.' };
    if (String(next || '').length < 6) return { ok: false, error: 'New passcode must be at least 6 characters.' };
    const a = getAccount(); const salt = randHex(16);
    a.salt = salt; a.passHash = await hashPass(next, salt); write(ACCOUNT_KEY, a);
    return { ok: true };
  }
  function updateAccount(patch) {
    const a = getAccount(); if (!a) return;
    if (patch.name != null) a.name = String(patch.name).trim().slice(0, 60) || a.name;
    if (patch.email != null) a.email = String(patch.email).trim().slice(0, 120);
    write(ACCOUNT_KEY, a);
  }
  /* session is per-tab unless "keep me signed in" is ticked */
  function startSession(remember) {
    const token = randHex(24);
    try { sessionStorage.setItem(SESSION_KEY, token); } catch (e) { /* ignore */ }
    if (remember) write(SESSION_KEY + '_remember', { token, until: Date.now() + 30 * 864e5 });
    else { try { localStorage.removeItem(SESSION_KEY + '_remember'); } catch (e) { /* ignore */ } }
  }
  function hasSession() {
    try { if (sessionStorage.getItem(SESSION_KEY)) return true; } catch (e) { /* ignore */ }
    const r = read(SESSION_KEY + '_remember', null);
    return !!(r && r.token && r.until > Date.now());
  }
  function endSession() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
    try { localStorage.removeItem(SESSION_KEY + '_remember'); } catch (e) { /* ignore */ }
  }
  function resetConsole() {
    endSession();
    [CATALOG_KEY, ACCOUNT_KEY, ACTIVITY_KEY].forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    state = null;
  }

  window.AZSeller = {
    CFG, CAT, REAL_META, REAL_HANDLES, SEED_STOCK, MAX_IMAGES, MAX_QTY, CATALOG_KEY,
    esc, fmt, clone, slug, uid, nowISO, clampInt, typeLabel, totalStock,
    load, get, persist, stats, findProduct, uniqueHandle, editableCopy,
    saveProduct, deleteProducts, setActive, setStock, setCounted, resetCatalog, importCatalog,
    exportObject, serializeCatalogJS, log, activity,
    getAccount, setupAccount, verifyPasscode, changePasscode, updateAccount, startSession, hasSession, endSession, resetConsole,
  };
})();
