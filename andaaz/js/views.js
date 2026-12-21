/* ============================================================
   Andaaz Collection — views: collection, product, wishlist, pages
   ============================================================ */
(function () {
  'use strict';
  const AZ = window.AZ, { CFG, P, C, REAL, PRODUCTS, esc, fmt, icon, pType, offPct, isNew, plural, $, $$ } = AZ;

  const SORTS = {
    featured: ['Featured', (a, b) => 0],
    'price-asc': ['Price: low to high', (a, b) => a.price - b.price],
    'price-desc': ['Price: high to low', (a, b) => b.price - a.price],
    'off-desc': ['Biggest discount', (a, b) => offPct(b) - offPct(a)],
    'newest': ['Newest first', (a, b) => Date.parse(b.published || 0) - Date.parse(a.published || 0)],
  };
  const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];
  const sizeRank = (s) => { const i = SIZE_ORDER.indexOf(s); return i >= 0 ? i : 100 + (parseInt(s, 10) || 0) / 100; };
  const PAGE_SIZE = 24;
  const appHandlers = [];
  const bindAppClick = (fn) => { $('#app').addEventListener('click', fn); appHandlers.push(fn); };
  const clearAppHandlers = () => { while (appHandlers.length) $('#app').removeEventListener('click', appHandlers.pop()); };

  /* ---------- collection ---------- */
  const col = { size: 'all', type: 'all', sort: 'featured', shown: PAGE_SIZE };
  function colBase(handle) {
    const c = C.get(handle); if (!c) return [];
    const idx = new Map(c.items.map((h, i) => [h, i]));
    return c.items.map((h) => P.get(h)).filter(Boolean);
  }
  function colFiltered(handle) {
    let list = colBase(handle);
    if (col.size !== 'all') list = list.filter((p) => p.sizes.includes(col.size));
    if (col.type !== 'all') list = list.filter((p) => pType(p) === col.type);
    const fn = (SORTS[col.sort] || SORTS.featured)[1];
    // stable sort keeps the store's own ordering for "featured"
    return list.map((p, i) => ({ p, i })).sort((a, b) => fn(a.p, b.p) || a.i - b.i).map((x) => x.p);
  }
  function colSizes(base) {
    const set = new Set(); base.forEach((p) => p.sizes.forEach((s) => set.add(s)));
    return [...set].sort((a, b) => sizeRank(a) - sizeRank(b));
  }
  function colTypes(base) {
    const m = new Map(); base.forEach((p) => { const t = pType(p); m.set(t, (m.get(t) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }
  function pgridHTML(list) {
    return `<div class="pgrid" id="pgrid">${list.map(AZ.card).join('')}</div>`;
  }
  function colGrid(handle) {
    const all = colFiltered(handle), show = all.slice(0, col.shown);
    const countEl = $('#colCount'); if (countEl) countEl.textContent = `${plural(all.length, 'piece')}`;
    const grid = $('#colResults'); if (!grid) return;
    if (!all.length) {
      grid.innerHTML = `<div class="empty"><div class="big">Nothing matches</div><p>Try removing a filter or two — the right piece is probably one tap away.</p><button class="btn btn-ink btn-sm" type="button" data-col-clear>Clear filters</button></div>`;
      return;
    }
    grid.innerHTML = pgridHTML(show) + (all.length > show.length
      ? `<div class="loadmore"><button class="btn btn-out btn-sm" type="button" data-loadmore>Load ${Math.min(PAGE_SIZE, all.length - show.length)} more · ${all.length - show.length} left</button></div>` : '');
  }
  function colTools(handle, base) {
    const sizes = colSizes(base), types = colTypes(base);
    return `
      <div class="col-tools">
        <div class="frow" aria-label="Filter by size">
          <span class="flabel">Size</span>
          <button class="fchip${col.size === 'all' ? ' on' : ''}" type="button" data-fsize="all">All</button>
          ${sizes.map((s) => `<button class="fchip${col.size === s ? ' on' : ''}" type="button" data-fsize="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>
        ${types.length > 1 ? `<div class="frow" aria-label="Filter by type">
          <span class="flabel">Style</span>
          <button class="fchip${col.type === 'all' ? ' on' : ''}" type="button" data-ftype="all">All</button>
          ${types.map(([t, n]) => `<button class="fchip${col.type === t ? ' on' : ''}" type="button" data-ftype="${esc(t)}">${esc(t)} <span style="opacity:.55">${n}</span></button>`).join('')}
        </div>` : ''}
        <div class="frow-end">
          <div class="frow" style="gap:2px">
            ${(col.size !== 'all' || col.type !== 'all') ? `<button class="fclear" type="button" data-col-clear>${icon('close')}Clear filters</button>` : ''}
          </div>
          <label class="sort-wrap">
            <span class="sr-only">Sort products</span>
            <select id="colSort" aria-label="Sort products">
              ${Object.entries(SORTS).map(([k, v]) => `<option value="${k}"${col.sort === k ? ' selected' : ''}>${v[0]}</option>`).join('')}
            </select>${icon('chev')}
          </label>
        </div>
      </div>`;
  }
  function collectionView(handle) {
    const c = C.get(handle);
    if (!c) return AZ.notFoundView();
    if (col.sort === 'featured' && col.size === 'all' && col.type === 'all') col.shown = PAGE_SIZE;
    const base = colBase(handle);
    return `
    <div class="wrap page">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><i>/</i>${c.virtual ? '' : '<a href="#/c/all">Categories</a><i>/</i>'}<b>${esc(c.title)}</b></nav>
      <header class="col-head">
        <div>
          ${c.virtual ? `<div class="kick">${esc(c.handle === 'sale' ? 'Limited-time markdowns' : 'The full wardrobe')}</div>` : `<div class="kick">Collection</div>`}
          <h1>${esc(c.title)}</h1>
          <p class="col-blurb">${esc(c.blurb)}</p>
        </div>
        <span class="col-count" id="colCount">${plural(c.count, 'piece')}</span>
      </header>
      <div id="colTools">${colTools(handle, base)}</div>
      <div id="colResults">${pgridHTML(colFiltered(handle).slice(0, col.shown))}</div>
      <div class="col-note">${icon('shield')}<span>Not sure about sizing? Message us on WhatsApp before you order — we reply within minutes during shop hours.</span></div>
      ${handle !== 'all' ? `<section class="sec" style="padding-bottom:0">
        ${AZ.secHead({ kicker: 'Keep exploring', title: 'More collections', href: '#/c/all', linkLabel: 'Shop all' })}
        <div class="cats">${REAL.filter((x) => x.handle !== handle).slice(0, 8).map((x) => `<a class="cat-chip" href="#/c/${esc(x.handle)}"><img src="${esc(x.cover)}" alt="" width="38" height="38" loading="lazy">${esc(x.title)}</a>`).join('')}</div>
      </section>` : ''}
    </div>`;
  }
  function afterCollection(handle) {
    const c = C.get(handle); if (!c) return;
    const base = colBase(handle);
    const tools = $('#colTools'), results = $('#colResults');
    const rerender = () => {
      tools.innerHTML = colTools(handle, base);
      colGrid(handle);
    };
    bindAppClick((e) => {
      if (!document.contains(tools)) return;
      const fs = e.target.closest('[data-fsize]'), ft = e.target.closest('[data-ftype]');
      const clr = e.target.closest('[data-col-clear]'), more = e.target.closest('[data-loadmore]');
      if (fs) { col.size = fs.dataset.fsize; col.shown = PAGE_SIZE; rerender(); }
      else if (ft) { col.type = ft.dataset.ftype; col.shown = PAGE_SIZE; rerender(); }
      else if (clr) { col.size = 'all'; col.type = 'all'; col.shown = PAGE_SIZE; rerender(); }
      else if (more) { col.shown += PAGE_SIZE; colGrid(handle); }
      else return;
      if (!more) { const y = tools.getBoundingClientRect().top + scrollY - 150; if (scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
    });
    tools.addEventListener('change', (e) => {
      if (e.target.id !== 'colSort') return;
      col.sort = e.target.value; col.shown = PAGE_SIZE; colGrid(handle);
    });
  }

  /* ---------- product detail ---------- */
  const pdp = { handle: null, img: 0, size: null, qty: 1 };
  function related(p) {
    const c = REAL.find((x) => x.items.includes(p.handle));
    const same = c ? c.items.map((h) => P.get(h)).filter((x) => x && x.handle !== p.handle) : [];
    const fill = PRODUCTS.filter((x) => x.handle !== p.handle && !same.some((s) => s.handle === x.handle));
    return same.concat(fill).slice(0, 8);
  }
  function pdpTrust() {
    return `<ul class="pdp-trust">
      <li>${icon('truck')}<span><b>Free shipping</b> on prepaid orders over ${fmt(CFG.freeShipOver)} · else ${fmt(CFG.shippingFee)}</span></li>
      <li>${icon('cod')}<span>${esc(CFG.codNote)} across India</span></li>
      <li>${icon('refresh')}<span>Easy 7-day size exchange or return</span></li>
      <li>${icon('wa')}<span>Order on WhatsApp — a real person confirms every order</span></li>
    </ul>`;
  }
  function pdpAcc(p) {
    const bottom = AZ.isBottom(p);
    return `
    <div class="pdp-acc">
      <details class="acc" open>
        <summary>Product details${icon('chev')}</summary>
        <div class="acc-body">
          <p>${esc(p.title)} — a ${esc(pType(p).toLowerCase())} from the ${esc(CFG.brand)} ${esc(AZ.pType(p))} line${p.compare > p.price ? `, currently <b>${offPct(p)}% off</b>` : ''}.</p>
          <ul>
            <li>Style: ${esc(pType(p))} · Fit: ${bottom ? 'relaxed / baggy' : 'true to size with room to layer'}</li>
            <li>Care: gentle cold machine wash inside out, do not bleach, low iron on reverse</li>
            <li>Colour may vary slightly between screens and batches</li>
          </ul>
        </div>
      </details>
      <details class="acc">
        <summary>Size &amp; fit${icon('chev')}</summary>
        <div class="acc-body">
          <p>Available in ${p.sizes.map(esc).join(', ')}. ${bottom ? 'Bottoms run relaxed — if between sizes, take the smaller one.' : 'Jackets are cut true to size; size up for an oversized drop.'}</p>
          <button class="link-btn" type="button" style="margin-top:10px" data-quick="${esc(p.handle)}">${icon('ruler')}Open size guide</button>
        </div>
      </details>
      <details class="acc">
        <summary>Shipping &amp; COD${icon('chev')}</summary>
        <div class="acc-body">
          <p>Orders are dispatched within 24–48 working hours and usually delivered in 4–7 days across India. Prepaid orders over ${fmt(CFG.freeShipOver)} ship free; otherwise a flat ${fmt(CFG.shippingFee)} applies. ${esc(CFG.codNote)}.</p>
        </div>
      </details>
      <details class="acc">
        <summary>Returns &amp; exchange${icon('chev')}</summary>
        <div class="acc-body">
          <p>Wrong size or not as described? Message us on WhatsApp within 7 days of delivery with your order details for a size exchange, store credit or refund. Pieces must be unworn with tags intact. Sale items are eligible for size exchange only.</p>
        </div>
      </details>
    </div>`;
  }
  function productView(handle) {
    const p = P.get(handle);
    if (!p) return AZ.notFoundView();
    if (pdp.handle !== handle) { pdp.handle = handle; pdp.img = 0; pdp.size = p.sizes.length === 1 ? p.sizes[0] : null; pdp.qty = 1; }
    if (pdp.size && !p.sizes.includes(pdp.size)) pdp.size = p.sizes.length === 1 ? p.sizes[0] : null;
    const soldOutSizes = p.allSizes.filter((s) => !p.sizes.includes(s));
    const selStock = pdp.size ? AZ.sizeStock(p, pdp.size) : null;
    pdp.qty = Math.max(1, Math.min(10, pdp.qty || 1));
    if (selStock != null) pdp.qty = Math.min(pdp.qty, Math.max(1, selStock));
    const off = offPct(p), liked = AZ.inWish(handle), colName = REAL.find((c) => c.items.includes(handle));
    const rel = related(p);
    return `
    <div class="wrap page">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><i>/</i>${colName ? `<a href="#/c/${esc(colName.handle)}">${esc(colName.title)}</a><i>/</i>` : ''}<b>${esc(p.title)}</b></nav>
      <div class="pdp" id="pdp">
        <div class="pdp-gallery">
          <div class="pdp-thumbs" id="pdpThumbs">
            ${p.images.map((im, i) => `<button class="pdp-thumb${i === pdp.img ? ' on' : ''}" type="button" data-pdp-img="${i}" aria-label="View photo ${i + 1}"><img src="${esc(im.src)}" alt="${esc(p.title)} — photo ${i + 1}" width="78" height="104" ${i === 0 ? '' : 'loading="lazy"'}></button>`).join('')}
          </div>
          <div class="pdp-main" id="pdpMain">
            <img src="${esc(p.images[pdp.img].src)}" alt="${esc(p.title)}" width="640" height="853" id="pdpImg" fetchpriority="high">
            ${p.soldOut ? '<span class="badge badge-soldout">Sold out</span>' : off ? `<span class="badge badge-off">${off}% off</span>` : (isNew(p) ? '<span class="badge badge-new">New</span>' : '')}
            <button class="card-wish${liked ? ' on' : ''}" type="button" data-wish="${esc(p.handle)}" aria-pressed="${liked}" aria-label="${liked ? 'Remove from wishlist' : 'Save to wishlist'}">${icon('heart')}</button>
            ${p.images.length > 1 ? `<div class="pdp-dots" id="pdpDots">${p.images.map((_, i) => `<i class="${i === pdp.img ? 'on' : ''}"></i>`).join('')}</div>` : ''}
          </div>
        </div>
        <div class="pdp-info">
          <span class="pdp-type">${esc(pType(p))}${isNew(p) ? ' · New drop' : ''}</span>
          <h1>${esc(p.title)}</h1>
          <div class="pdp-rate">${icon('shield')}<b>${off ? `${off}% off` : 'Fair price'}</b><span>· ${esc(CFG.codNote)} · Ships in 24–48 h</span></div>
          <div class="pdp-price">
            <strong>${fmt(p.price)}</strong>
            ${p.compare > p.price ? `<s>${fmt(p.compare)}</s><i class="pdp-off">Save ${fmt(p.compare - p.price)}</i>` : ''}
          </div>
          <div class="pdp-tax">Inclusive of all taxes · Free shipping over ${fmt(CFG.freeShipOver)}</div>
          <div class="pdp-block">
            <div class="pdp-label"><span style="color:var(--ink);letter-spacing:.15em;text-transform:uppercase;font-weight:650;font-size:11.5px">Select size</span><button class="link-btn" type="button" data-quick="${esc(p.handle)}">${icon('ruler')}Size guide</button></div>
            <div class="sizes" id="pdpSizes">
              ${p.allSizes.map((s) => { const inStock = p.sizes.includes(s); const n = AZ.sizeStock(p, s); return `<button class="size-btn${pdp.size === s ? ' on' : ''}" type="button" data-size="${esc(s)}" aria-pressed="${pdp.size === s}"${inStock ? '' : ' disabled aria-disabled="true"'} title="${inStock ? (n != null ? n + ' in stock' : '') : 'Sold out'}">${esc(s)}${n != null && n > 0 && n <= 3 ? `<span class="size-left">· ${n} left</span>` : ''}</button>`; }).join('')}
            </div>
            ${soldOutSizes.length ? `<div class="pdp-stocknote">Sold out: ${soldOutSizes.map(esc).join(', ')}</div>` : ''}
          </div>
          ${p.soldOut
            ? `<a class="btn btn-signal btn-block pdp-buynow" href="${esc(AZ.waLink(`Hi ${CFG.brand}! Please notify me when “${p.title}” is back in stock.`))}" target="_blank" rel="noopener">${icon('wa')}Notify me on WhatsApp</a>`
            : `<div class="buy-row">
                <span class="qty">
                  <button type="button" id="qtyMinus" aria-label="Decrease quantity">${icon('minus')}</button>
                  <output id="qtyOut" aria-label="Quantity">${pdp.qty}</output>
                  <button type="button" id="qtyPlus" aria-label="Increase quantity">${icon('plus')}</button>
                </span>
                <button class="btn btn-ink" type="button" id="pdpAdd">Add to bag</button>
              </div>
              <button class="btn btn-signal btn-block pdp-buynow" type="button" id="pdpBuy">${icon('bag')}Place order</button>`}
          ${pdpTrust()}
          ${pdpAcc(p)}
        </div>
      </div>
      <section class="sec">
        ${AZ.secHead({ kicker: 'Complete the fit', title: 'You may also like', href: '#/c/all', linkLabel: 'Shop all', tools: AZ.railNav })}
        ${AZ.rail(rel, 'You may also like')}
      </section>
    </div>
    <div class="stickybar" id="stickyBar">
      <div class="sb-price"><strong>${fmt(p.price)}</strong>${p.compare > p.price ? `<s>${fmt(p.compare)}</s>` : ''}</div>
      ${p.soldOut
        ? `<a class="btn btn-signal" href="${esc(AZ.waLink(`Hi ${CFG.brand}! Please notify me when “${p.title}” is back in stock.`))}" target="_blank" rel="noopener">${icon('wa')}Notify me</a>`
        : `<button class="btn btn-ink" type="button" id="stickyAdd">${icon('bag')}Add to bag</button>`}
    </div>`;
  }
  function pdpSetImg(i) {
    const p = P.get(pdp.handle); if (!p) return;
    const n = p.images.length; pdp.img = ((i % n) + n) % n;
    const img = $('#pdpImg'); if (img) img.src = p.images[pdp.img].src;
    $$('#pdpThumbs .pdp-thumb').forEach((t, k) => t.classList.toggle('on', k === pdp.img));
    $$('#pdpDots i').forEach((d, k) => d.classList.toggle('on', k === pdp.img));
  }
  function pdpSetSize(s) {
    pdp.size = s;
    $$('#pdpSizes .size-btn').forEach((b) => { const on = b.dataset.size === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  function pdpSetQty(q) {
    let cap = 10; const p = P.get(pdp.handle);
    if (p) { const n = AZ.sizeStock(p, pdp.size); if (n != null) cap = Math.min(cap, Math.max(1, n)); }
    pdp.qty = Math.max(1, Math.min(cap, q)); const o = $('#qtyOut'); if (o) o.textContent = pdp.qty;
  }
  function pdpAdd(openDrawer) {
    const p = P.get(pdp.handle); if (!p) return;
    if (!pdp.size) { const s = $('#pdpSizes'); if (s) { s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); s.scrollIntoView({ block: 'center', behavior: 'smooth' }); } AZ.toast('Pick a size first', 'ruler'); return; }
    if (!AZ.addToBag(p.handle, pdp.size, pdp.qty)) { AZ.toast(p.soldOut ? 'This piece is sold out' : `Only ${AZ.sizeStock(p, pdp.size)} left in size ${pdp.size}`, 'alert'); return; }
    AZ.toast(`${p.title.length > 34 ? p.title.slice(0, 33).trim() + '…' : p.title} · ${pdp.size} added`, 'check');
    if (openDrawer) AZ.openDrawer('bagDrawer');
  }
  function afterProduct(handle) {
    const p = P.get(handle); if (!p) return;
    const main = $('#pdpMain');
    let sx = 0, sy = 0;
    main.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    main.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) pdpSetImg(pdp.img + (dx < 0 ? 1 : -1)); }, { passive: true });
    bindAppClick((e) => {
      if (pdp.handle !== handle) return;
      const th = e.target.closest('[data-pdp-img]'); if (th) { pdpSetImg(+th.dataset.pdpImg); return; }
      const sz = e.target.closest('#pdpSizes [data-size]'); if (sz) { pdpSetSize(sz.dataset.size); return; }
      if (e.target.closest('#qtyMinus')) { pdpSetQty(pdp.qty - 1); return; }
      if (e.target.closest('#qtyPlus')) { pdpSetQty(pdp.qty + 1); return; }
      if (e.target.closest('#pdpAdd')) { pdpAdd(false); return; }
      if (e.target.closest('#stickyAdd')) { pdpAdd(true); return; }
      if (e.target.closest('#pdpBuy')) { pdpAdd(false); if (window.AZ && window.AZ.openCheckout) { AZ.closeDrawers && AZ.closeDrawers(); AZ.openCheckout(); } return; }
    });
    window.addEventListener('scroll', pdpSticky, { passive: true });
    pdpSticky();
  }
  function pdpSticky() {
    const bar = $('#stickyBar'); if (!bar) return;
    // the sticky buy bar is always shown on phones/tablets, so keep the fab + footer clear of it from the top of the page
    const mobile = window.matchMedia('(max-width: 860px)').matches;
    const buy = $('#pdpAdd');
    const show = mobile || !!(buy && buy.getBoundingClientRect().bottom < 0);
    document.body.classList.toggle('has-stickybar', show);
  }

  /* ---------- wishlist ---------- */
  function wishlistView() {
    const list = AZ.state.wish.map((h) => P.get(h)).filter(Boolean);
    return `
    <div class="wrap page">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><i>/</i><b>Wishlist</b></nav>
      <header class="col-head">
        <div><div class="kick">Saved for later</div><h1>Your wishlist</h1><p class="col-blurb">The pieces you couldn't stop thinking about. Tap the heart anytime to remove one.</p></div>
        <span class="col-count">${plural(list.length, 'piece')}</span>
      </header>
      <div style="height:26px"></div>
      ${list.length ? pgridHTML(list) : `<div class="empty">
        <div class="big">Nothing saved yet</div>
        <p>Tap the heart on any product and it will wait for you here.</p>
        <a class="btn btn-ink btn-sm" href="#/c/jacket">Shop best sellers${icon('arrow-r')}</a>
      </div>`}
    </div>`;
  }

  /* ---------- static pages ---------- */
  function docsHTML() {
    const wa = AZ.waLink(`Hi ${CFG.brand}!`);
    return {
      about: `
        <h1>Our story</h1>
        <p class="lead">${esc(CFG.brand)} is an India-based streetwear label built around one idea: clothes should turn heads when you walk in.</p>
        <p>We started with motorsport-inspired jackets — embroidered crests, heavyweight shells, loud colourways — and grew into a full wardrobe: leathers, puffers, suede, hoodies, baggy pants and cargos. Every piece is designed in-house, produced in small batches and checked by hand before it ships.</p>
        <p>We sell direct, so there is no store markup and no middleman. The result is limited-run pieces at honest prices, backed by real people on WhatsApp.</p>
        <h2>What we stand for</h2>
        <ul><li><b>Loud designs, quiet quality.</b> Fabrics and finishes that hold up after the hype.</li><li><b>No gatekeeping.</b> Streetwear for every body — most pieces are unisex and size up to 3XL.</li><li><b>Straight talk.</b> Honest sizing, honest photos, honest prices.</li></ul>
        <div class="doc-cards">
          <a class="doc-card" href="#/c/jacket"><strong>Shop best sellers${icon('arrow-r')}</strong><span>The pieces our customers keep coming back for.</span></a>
          <a class="doc-card" href="${esc(wa)}" target="_blank" rel="noopener"><strong>Talk to us${icon('wa')}</strong><span>Questions about fit, fabric or an order? Message us.</span></a>
        </div>`,
      shipping: `
        <h1>Shipping &amp; COD</h1>
        <p class="lead">We ship pan-India, and most orders leave our studio within 24–48 working hours.</p>
        <h2>Charges &amp; timelines</h2>
        <ul>
          <li><b>Free shipping</b> on all prepaid orders over ${fmt(CFG.freeShipOver)}.</li>
          <li>A flat shipping fee of ${fmt(CFG.shippingFee)} applies on smaller orders.</li>
          <li>Delivery usually takes <b>4–7 working days</b> after dispatch. Remote pin codes can take a little longer.</li>
          <li>${esc(CFG.codNote)} on eligible pin codes. You can also place orders directly on WhatsApp.</li>
        </ul>
        <h2>Tracking</h2>
        <p>As soon as your parcel is picked up you get a tracking link on WhatsApp and email. If it has not arrived within 8 working days, message us with your order name and we will chase it for you.</p>`,
      returns: `
        <h1>Returns &amp; exchange</h1>
        <p class="lead">Wrong size, wrong vibe, or something not as described? We keep it simple.</p>
        <h2>The 7-day window</h2>
        <p>Message us on WhatsApp within <b>7 days of delivery</b> with your order name and a photo of the piece. We will arrange a size exchange, store credit or refund once the item reaches us.</p>
        <ul>
          <li>Pieces must be unworn, unwashed and have their original tags intact.</li>
          <li>Sale items are eligible for size exchange or store credit only.</li>
          <li>Return shipping is shared on both sides where possible, except for damaged or wrong items, which are on us.</li>
        </ul>
        <p>Refunds are processed to the original payment method within 5–7 working days of us receiving the return.</p>`,
      'size-guide': `
        <h1>Size guide</h1>
        <p class="lead">Measurements are in inches, taken flat. Allow a ±0.5 in tolerance. When between sizes, size up for a relaxed drop.</p>
        <h2>Jackets, hoodies &amp; tees</h2>
        ${AZ.guideTable({})}
        <h2 style="margin-top:34px">Trackpants, baggy pants &amp; cargos</h2>
        ${AZ.guideTable({ type: 'bottom' })}
        <p style="margin-top:20px">Still unsure? Send us your height, weight and usual size on <a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a> and we will pick the right one for you.</p>`,
      privacy: `
        <h1>Privacy policy</h1>
        <p class="lead">We only collect what we need to fulfil your order and improve your shopping experience.</p>
        <h2>What we collect</h2>
        <ul><li>Order details you share with us on WhatsApp or by email, such as your name, address, phone number and size.</li><li>Basic anonymous usage data, like pages viewed, to understand what customers love.</li><li>Your email address if you choose to subscribe to our drop alerts.</li></ul>
        <h2>How we use it</h2>
        <p>Your details are used to process and deliver orders, handle returns and — only if you opt in — send you updates about new drops. We never sell your data. Bag, wishlist and recent searches are stored in your own browser only.</p>
        <p>To access, correct or delete your data, email <a href="mailto:${esc(CFG.email)}">${esc(CFG.email)}</a>.</p>`,
      terms: `
        <h1>Terms of service</h1>
        <p class="lead">By browsing or ordering from ${esc(CFG.brand)} you agree to the simple terms below.</p>
        <h2>Orders &amp; pricing</h2>
        <ul><li>All prices are listed in Indian Rupees and include applicable taxes.</li><li>Orders placed over WhatsApp are confirmed only once our team replies with availability and payment details.</li><li>We reserve the right to cancel orders with pricing errors or suspected misuse, with a full refund.</li></ul>
        <h2>Product imagery</h2>
        <p>We try to show colours accurately, but screens and lighting can make shades look slightly different in real life. Most pieces are produced in small batches, so minor variations are normal.</p>
        <h2>Contact</h2>
        <p>Questions about these terms? Email <a href="mailto:${esc(CFG.email)}">${esc(CFG.email)}</a> or message us on <a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>.</p>`,
      contact: `
        <h1>Contact</h1>
        <p class="lead">We are a small team and we actually reply. WhatsApp is the fastest way to reach us — usually within minutes during shop hours.</p>
        <div class="doc-cards">
          <a class="doc-card" href="${esc(wa)}" target="_blank" rel="noopener"><strong>WhatsApp${icon('wa')}</strong><span>${esc(CFG.phone || ('+' + CFG.whatsapp))} · Mon–Sat, 10 am – 7 pm IST</span></a>
          <a class="doc-card" href="mailto:${esc(CFG.email)}"><strong>Email${icon('arrow-r')}</strong><span>${esc(CFG.email)} · replies within one working day</span></a>
          <a class="doc-card" href="${esc(CFG.instagram)}" target="_blank" rel="noopener"><strong>Instagram${icon('ig')}</strong><span>@${esc(CFG.handle)} · new drops, styling and restocks</span></a>
          <a class="doc-card" href="#/page/size-guide"><strong>Size guide${icon('ruler')}</strong><span>Charts for tops and bottoms, plus fit advice.</span></a>
        </div>
        <h2>Before you message</h2>
        <p>For order queries, include your name and the style you ordered. For sizing help, share your height, weight and usual size — we will do the rest.</p>`,
    };
  }
  function pageView(slug, docs) {
    const html = docs[slug];
    if (!html) return AZ.notFoundView();
    return `<div class="wrap page"><nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><i>/</i><b>${esc(slug.replace(/-/g, ' '))}</b></nav><article class="doc">${html}</article></div>`;
  }
  function notFoundView() {
    return `<div class="wrap page"><div class="empty">
      <div class="big">Wrong turn</div>
      <p>That page has moved or never existed. The good stuff is back on the grid.</p>
      <a class="btn btn-ink btn-sm" href="#/">Back to home${icon('arrow-r')}</a>
    </div></div>`;
  }

  /* ---------- order tracking ---------- */
  const TRACK_STEPS = ['pending','confirmed','processing','shipped','delivered'];
  const TRACK_LABELS = { pending:'Order placed', confirmed:'Order confirmed', processing:'Being packed', shipped:'Out for delivery', delivered:'Delivered' };
  const TRACK_ICONS  = { pending:'📋', confirmed:'✅', processing:'📦', shipped:'🚚', delivered:'🎉' };
  const TRACK_DESC = {
    pending:   'We\'ve received your order and will confirm it on WhatsApp shortly.',
    confirmed: 'Your order is confirmed and we\'re getting it ready.',
    processing:'Your order is being packed and will ship very soon.',
    shipped:   'Your order is on its way! Delivery usually takes 1–3 days.',
    delivered: 'Delivered! We hope you love it.',
    cancelled: 'This order was cancelled. Message us on WhatsApp if you need help.',
  };

  /* Saved orders: [{id, phone, name, date, status_hint}] in localStorage */
  const ORDERS_KEY = 'andaaz_my_orders_v1';
  function getSavedOrders() { try { return JSON.parse(localStorage.getItem(ORDERS_KEY)||'[]'); } catch(e) { return []; } }
  function saveOrderLocally(id, phone, name, total) {
    const list = getSavedOrders();
    if (!list.find(o => o.id === id)) list.unshift({ id, phone, name, total, date: new Date().toISOString() });
    try { localStorage.setItem(ORDERS_KEY, JSON.stringify(list.slice(0,20))); } catch(e) {}
  }
  AZ.saveOrderLocally = saveOrderLocally;

  function trackView(id, phone) {
    const saved = getSavedOrders();
    const hasSaved = saved.length > 0;
    return `<div class="wrap page">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><i>/</i><b>My orders</b></nav>
      <div class="myorders-wrap">

        ${hasSaved ? `
        <div class="myorders-history" id="myOrdersHistory">
          <h2 class="myorders-section-title">Your recent orders</h2>
          <div class="myorders-list">
            ${saved.map(o => `
              <div class="myorders-row" data-load-order="${esc(o.id)}" data-load-phone="${esc(o.phone)}">
                <div class="myorders-row-left">
                  <div class="myorders-row-id">Order #${esc(o.id)}</div>
                  <div class="myorders-row-meta">${o.name ? esc(o.name) + ' · ' : ''}${o.date ? new Date(o.date).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : ''}</div>
                  ${o.total ? `<div class="myorders-row-total">₹${Number(o.total).toLocaleString('en-IN')}</div>` : ''}
                </div>
                <div class="myorders-row-right">
                  <span class="myorders-track-btn">View status ${icon('arrow-r')}</span>
                </div>
              </div>`).join('')}
          </div>
        </div>` : ''}

        <div class="myorders-lookup ${hasSaved ? 'myorders-lookup-compact' : ''}">
          ${hasSaved
            ? `<h2 class="myorders-section-title">Track a different order</h2>`
            : `<div class="myorders-hero">
                <div class="myorders-hero-icon">📦</div>
                <h1>Track your order</h1>
                <p>Enter your order ID and phone number to see your order status.</p>
              </div>`}
          <form id="trackForm" class="track-form">
            <div class="track-fields">
              <div class="track-field-wrap">
                <label for="trackId">Order ID</label>
                <input id="trackId" type="text" inputmode="numeric" placeholder="e.g. 42" value="${esc(id||'')}" required>
              </div>
              <div class="track-field-wrap">
                <label for="trackPhone">Phone number</label>
                <input id="trackPhone" type="tel" placeholder="+91 XXXXX XXXXX" value="${esc(phone||'')}" required>
              </div>
            </div>
            <button class="btn btn-ink track-submit-btn" type="submit" id="trackBtn">
              ${icon('truck')} Track order
            </button>
          </form>
        </div>

        <div id="trackResult"></div>

        <div class="myorders-help">
          <div class="myorders-help-title">Need help with your order?</div>
          <div class="myorders-help-cards">
            <a class="myorders-help-card" href="${esc(AZ.waLink ? AZ.waLink('Hi! I need help with my order.') : '#')}" target="_blank" rel="noopener">
              ${icon('wa')}<span>Chat on WhatsApp</span>
            </a>
            <a class="myorders-help-card" href="#/page/returns">
              ${icon('refresh')}<span>Returns &amp; exchange</span>
            </a>
            <a class="myorders-help-card" href="#/page/shipping">
              ${icon('truck')}<span>Shipping info</span>
            </a>
          </div>
        </div>

      </div>
    </div>`;
  }

  function renderTrackResult(order) {
    const items = Array.isArray(order.items) ? order.items : JSON.parse(order.items||'[]');
    const stepIdx = TRACK_STEPS.indexOf(order.status);
    const cancelled = order.status === 'cancelled';
    const stepsHTML = cancelled
      ? `<div class="track-cancelled">❌ This order was cancelled.</div>`
      : `<div class="track-steps">
          ${TRACK_STEPS.map((s,i) => `
            <div class="track-step${i <= stepIdx ? ' done' : ''}${i === stepIdx ? ' active' : ''}">
              <div class="track-dot">${i < stepIdx ? '✓' : i === stepIdx ? TRACK_ICONS[s]||'●' : ''}</div>
              <div class="track-step-label">${TRACK_LABELS[s]}</div>
            </div>`).join('')}
        </div>`;
    return `
      <div class="track-card" id="trackCard">
        <div class="track-card-head">
          <div>
            <div class="track-order-id">Order #${esc(order.id)}</div>
            <div class="track-order-date">${new Date(order.created_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</div>
            ${order.customer_name ? `<div style="font-size:13px;margin-top:2px;color:#666">${esc(order.customer_name)}${order.customer_city ? ' · '+esc(order.customer_city) : ''}</div>` : ''}
          </div>
          <span class="badge badge-${esc(order.status)}" style="font-size:12px">${esc(order.status.charAt(0).toUpperCase()+order.status.slice(1))}</span>
        </div>
        <div class="track-status-banner track-status-banner-${esc(order.status)}">
          <span class="track-status-emoji">${TRACK_ICONS[order.status]||'📋'}</span>
          <span>${esc(TRACK_DESC[order.status]||'')}</span>
        </div>
        ${stepsHTML}
        <div class="track-items">
          <div class="track-items-title">Items in your order</div>
          ${items.map(i=>`
            <div class="track-item">
              <div class="track-item-info">
                <div class="track-item-name">${esc(i.title||i.handle)}</div>
                <div class="track-item-meta">Size ${esc(i.size)} · Qty ${esc(i.qty)}</div>
              </div>
              <div class="track-item-price">₹${Number((i.price||0)*(i.qty||1)).toLocaleString('en-IN')}</div>
            </div>`).join('')}
          <div class="track-total-row">
            <span>Order total</span>
            <span>₹${Number(order.total_amount||0).toLocaleString('en-IN')}</span>
          </div>
        </div>
        <div class="track-card-foot">
          <a class="btn btn-out btn-sm" href="${esc(AZ.waLink ? AZ.waLink('Hi! I have a question about order #'+order.id+'.') : '#')}" target="_blank" rel="noopener">${icon('wa')}Question about this order</a>
        </div>
      </div>`;
  }

  function afterTrack() {
    const form = $('#trackForm'); if (!form) return;
    const id = $('#trackId').value.trim(), phone = $('#trackPhone').value.trim();
    if (id && phone) doTrack(id, phone);
    form.addEventListener('submit', (e) => { e.preventDefault(); doTrack($('#trackId').value.trim(), $('#trackPhone').value.trim()); });
    // click on saved order row
    document.addEventListener('click', function onRowClick(e) {
      if (!$('#trackForm')) { document.removeEventListener('click', onRowClick); return; }
      const row = e.target.closest('[data-load-order]');
      if (!row) return;
      $('#trackId').value = row.dataset.loadOrder;
      $('#trackPhone').value = row.dataset.loadPhone;
      doTrack(row.dataset.loadOrder, row.dataset.loadPhone);
      document.getElementById('trackResult')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  async function doTrack(id, phone) {
    const btn = $('#trackBtn'), res = $('#trackResult'); if (!btn||!res) return;
    const origHTML = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = 'Looking up…';
    res.innerHTML = `<div class="track-loading"><div class="track-spinner"></div>Fetching your order…</div>`;
    try {
      const r = await fetch(`/api/track?id=${encodeURIComponent(id)}&phone=${encodeURIComponent(phone.replace(/\s/g,''))}`);
      const data = await r.json();
      if (!r.ok) {
        res.innerHTML = `<div class="track-error">
          <b>Order not found.</b> ${esc(data.error||'')}
          <div style="margin-top:8px;font-size:13px">Double-check the order ID from your confirmation screen and the phone number you entered at checkout.</div>
        </div>`;
      } else {
        res.innerHTML = renderTrackResult(data);
        res.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch(e) {
      res.innerHTML = `<div class="track-error">Could not connect. Please check your internet and try again.</div>`;
    }
    btn.disabled = false; btn.innerHTML = origHTML;
  }


  Object.assign(AZ, {
    collectionView, afterCollection, productView, afterProduct, pdpSetImg, pdpSetSize, pdpSetQty, pdpAdd, pdpSticky,
    wishlistView, pageView, notFoundView, docsHTML, SORTS, clearAppHandlers,
    trackView, afterTrack,
  });
  AZ.colState = col;
  AZ.related = related;
  AZ.pdpState = pdp;
})();
