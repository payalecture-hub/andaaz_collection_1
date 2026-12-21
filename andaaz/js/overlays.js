/* ============================================================
   Andaaz Collection — overlays: mobile menu, search, quick add,
   size guide.
   ============================================================ */
(function () {
  'use strict';
  const AZ = window.AZ, { CFG, P, REAL, PRODUCTS, esc, fmt, icon, pType, plural, $, $$ } = AZ;

  /* ---------- mobile menu drawer ---------- */
  function renderMenu() {
    const body = $('#menuBody'); if (!body) return;
    const wa = AZ.waLink(`Hi ${CFG.brand}! I'd like some help choosing a piece.`);
    body.innerHTML = `
      <nav aria-label="Collections">
        <ul class="menu-links">
          <li><a href="#/c/all" data-close-drawer><span>Shop All</span><em>${PRODUCTS.length}</em></a></li>
          ${REAL.map((c) => `<li><a href="#/c/${esc(c.handle)}" data-close-drawer><span>${esc(c.title)}</span><em>${c.count}</em></a></li>`).join('')}
          <li><a href="#/c/sale" data-close-drawer style="color:var(--signal)"><span>On Sale</span><em>${(AZ.C.get('sale') || {}).count || 0}</em></a></li>
        </ul>
      </nav>
      <div class="menu-sub">
        <a href="#/wishlist" data-close-drawer>Wishlist</a>
        <a href="#/page/size-guide" data-close-drawer>Size guide</a>
        <a href="#/page/shipping" data-close-drawer>Shipping &amp; COD</a>
        <a href="#/page/returns" data-close-drawer>Returns</a>
        <a href="#/page/about" data-close-drawer>Our story</a>
        <a href="#/page/contact" data-close-drawer>Contact</a>
        <a href="seller.html">Seller login</a>
      </div>
      <div class="menu-foot">
        <a class="btn btn-ink btn-block" href="${esc(wa)}" target="_blank" rel="noopener">${icon('wa')}Order on WhatsApp</a>
        <a class="btn btn-out btn-block" href="#/page/size-guide" data-close-drawer>${icon('ruler')}Size guide</a>
      </div>
      <div class="menu-handle">@${esc(CFG.handle)}</div>`;
  }

  /* ---------- size guide ---------- */
  const APPAREL_GUIDE = [
    ['S', '38', '21', '27'], ['M', '40', '22', '28'], ['L', '42', '23', '29'],
    ['XL', '44', '24', '30'], ['2XL', '46', '25', '31'], ['3XL', '48', '26', '32'],
  ];
  const BOTTOM_GUIDE = [['28', '28–29'], ['30', '30–31'], ['32', '32–33'], ['34', '34–35'], ['36', '36–37'], ['38', '38–39'], ['40', '40–41'], ['42', '42–43']];
  const isBottom = (p) => ['bottom', 'cargo', 'trackpant'].some((k) => (p.type || '').toLowerCase().includes(k) || /trackpant|baggy|cargo|pants/i.test(p.title));
  function guideTable(p) {
    if (p && isBottom(p)) {
      return `<table class="qa-table"><thead><tr><th>Size</th><th>Waist (in)</th></tr></thead><tbody>${BOTTOM_GUIDE.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table>
        <p class="qa-note">Baggy and straight-fit bottoms run relaxed. If you are between sizes, take the smaller size for a cleaner fit.</p>`;
    }
    return `<table class="qa-table"><thead><tr><th>Size</th><th>Chest (in)</th><th>Length (in)</th><th>Shoulder (in)</th></tr></thead><tbody>${APPAREL_GUIDE.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table>
      <p class="qa-note">Measured flat, in inches. Jackets are cut true to size with room for a hoodie underneath; size up if you want an oversized drop. Allow ±0.5 in tolerance.</p>`;
  }

  /* ---------- quick add modal ---------- */
  const qa = { handle: null, size: null, guide: false };
  function quickAddHTML(p, guide) {
    if (guide) {
      return `<div class="qa-card" role="document">
        <button class="icon-btn qa-close" type="button" data-qa-close aria-label="Close">${icon('close')}</button>
        <div class="qa-title">Size guide</div>
        ${guideTable(p)}
        <button class="btn btn-ink btn-block" type="button" data-qa-back>${icon('arrow-l')}Back to ${esc(p.title.length > 26 ? 'product' : p.title)}</button>
      </div>`;
    }
    const off = AZ.offPct(p);
    return `<div class="qa-card" role="document">
      <button class="icon-btn qa-close" type="button" data-qa-close aria-label="Close">${icon('close')}</button>
      <div class="qa-prod">
        <img src="${esc(p.images[0].src)}" alt="${esc(p.title)}" width="86" height="114">
        <div>
          <span class="card-type">${esc(pType(p))}</span><br>
          <strong>${esc(p.title)}</strong>
          <div class="qa-price">${fmt(p.price)}${p.compare > p.price ? `<s>${fmt(p.compare)}</s>` : ''}</div>
        </div>
      </div>
      <div class="pdp-label" style="margin-top:20px">
        <span style="color:var(--ink);letter-spacing:.16em;text-transform:uppercase;font-weight:650;font-size:11px">Select size</span>
        <button class="link-btn" type="button" data-qa-guide>${icon('ruler')}Size guide</button>
      </div>
      <div class="sizes" id="qaSizes">
        ${p.sizes.map((s) => `<button class="size-btn${qa.size === s ? ' on' : ''}" type="button" data-qa-size="${esc(s)}" aria-pressed="${qa.size === s}">${esc(s)}</button>`).join('')}
      </div>
      ${p.soldOut
        ? `<button class="btn btn-out btn-block" type="button" data-qa-restock>${icon('wa')}Notify me on WhatsApp</button>`
        : `<button class="btn btn-ink btn-block" type="button" id="qaAdd">${icon('bag')}Add to bag · ${fmt(p.price)}</button>`}
      <div class="qa-note">${off ? `${off}% off today · ` : ''}${esc(CFG.codNote)} · Free shipping over ${fmt(CFG.freeShipOver)}. <a class="link-btn" href="#/p/${esc(p.handle)}" data-qa-close style="text-transform:none;letter-spacing:0">Full details</a></div>
    </div>`;
  }
  function openQuick(handle) {
    const p = P.get(handle); if (!p) return;
    const el = $('#quickAdd');
    qa.handle = handle; qa.size = p.sizes.length === 1 ? p.sizes[0] : null; qa.guide = false;
    el.innerHTML = quickAddHTML(p, false);
    el.hidden = false;
    AZ.closeDrawers();
    requestAnimationFrame(() => { el.classList.add('on'); });
    AZ.lockScroll();
    const first = $('#qaSizes .size-btn.on', el) || $('.qa-close', el);
    if (first) first.focus({ preventScroll: true });
  }
  function paintQuick() {
    const p = P.get(qa.handle); if (!p) return;
    $('#quickAdd').innerHTML = quickAddHTML(p, qa.guide);
  }
  function closeQuick() {
    const el = $('#quickAdd'); if (!el || el.hidden) return;
    el.classList.remove('on');
    setTimeout(() => { if (!el.classList.contains('on')) { el.hidden = true; el.innerHTML = ''; } }, 230);
    AZ.lockScroll();
  }
  AZ.onBagChange = () => { if (!$('#quickAdd').hidden) closeQuick(); };
  AZ.openQuickGuide = (handle) => { openQuick(handle); qa.guide = true; paintQuick(); };

  /* ---------- search overlay ---------- */
  const TRENDING = ['Racing jacket', 'Embroidery', 'Puffer', 'Suede', 'Hoodie', 'Cargo', 'Trackpant', 'T-shirt'];
  let searchLimit = 8;
  function searchResults(q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const out = [];
    for (const p of PRODUCTS) {
      const hay = { t: p.title.toLowerCase(), ty: (p.type || '').toLowerCase(), tg: (p.tags || []).join(' ').toLowerCase(), h: p.handle.replace(/-/g, ' ') };
      let score = 0, ok = true;
      for (const term of terms) {
        const stem = term.length > 3 && term.endsWith('s') ? term.slice(0, -1) : term;
        let hit = 0;
        if (hay.t.includes(term) || hay.t.includes(stem)) hit += 3;
        if (hay.ty.includes(stem)) hit += 2;
        if (hay.tg.includes(stem)) hit += 1;
        if (hay.h.includes(stem)) hit += 1;
        if (!hit) { ok = false; break; }
        score += hit;
      }
      if (ok) out.push({ p, score });
    }
    return out.sort((a, b) => b.score - a.score || a.p.price - b.p.price).map((x) => x.p);
  }
  function renderSearch() {
    const input = $('#searchInput'), body = $('#searchBody'); if (!body) return;
    const q = (input.value || '').trim();
    if (!q) {
      const recent = AZ.recent.list();
      const loved = (AZ.C.get('jacket')?.items || []).slice(0, 4).map((h) => P.get(h)).filter(Boolean);
      body.innerHTML = `
        ${recent.length ? `<div class="sb-title"><span>Recent searches</span></div>
          <div class="sb-chips">${recent.map((r) => `<button type="button" data-search-q="${esc(r)}">${esc(r)}</button>`).join('')}</div>` : ''}
        <div class="sb-title"><span>Trending searches</span></div>
        <div class="sb-chips">${TRENDING.map((t) => `<button type="button" data-search-q="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        <div class="sb-title"><span>Most loved right now</span><a class="link-btn" href="#/c/all" data-close-search>Shop all ${icon('arrow-r')}</a></div>
        <div class="pgrid">${AZ.cards(loved)}</div>`;
      return;
    }
    const all = searchResults(q);
    const show = all.slice(0, searchLimit);
    if (!all.length) {
      body.innerHTML = `<div class="sb-empty">
          <p style="font-family:var(--font-d);font-weight:700;font-size:26px;text-transform:uppercase;color:var(--ink);margin-bottom:8px">No matches for “${esc(q)}”</p>
          <p>Try a shorter word like “jacket”, “puffer” or “cargo”.</p>
          <div class="sb-chips" style="justify-content:center;margin-top:18px">${TRENDING.slice(0, 5).map((t) => `<button type="button" data-search-q="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        </div>`;
      return;
    }
    body.innerHTML = `
      <div class="sb-title"><span>${plural(all.length, 'piece')} for “${esc(q)}”</span><button class="link-btn" type="button" data-clear-search>Clear</button></div>
      <div class="pgrid">${AZ.cards(show)}</div>
      ${all.length > show.length ? `<div class="sb-more"><button class="btn btn-out btn-sm" type="button" data-search-more>Show ${Math.min(8, all.length - show.length)} more</button></div>` : ''}`;
  }
  function openSearch(q) {
    const box = $('#searchBox'), input = $('#searchInput'); if (!box) return;
    AZ.closeDrawers();
    $('#quickAdd').classList.contains('on') && closeQuick();
    searchLimit = 8;
    box.style.display = '';
    box.setAttribute('aria-hidden', 'false');
    box.classList.add('on');
    AZ.lockScroll();
    if (typeof q === 'string') input.value = q;
    renderSearch();
    setTimeout(() => { input.focus({ preventScroll: true }); input.select(); }, 60);
  }
  function closeSearch(silent) {
    const box = $('#searchBox'); if (!box || !box.classList.contains('on')) return;
    box.classList.remove('on');
    box.setAttribute('aria-hidden', 'true');
    AZ.lockScroll();
    if (!silent) { /* nothing else to restore */ }
  }

  Object.assign(AZ, {
    renderMenu, openQuick, closeQuick, openSearch, closeSearch, renderSearch, guideTable, isBottom, APPAREL_GUIDE, BOTTOM_GUIDE, TRENDING,
  });
  AZ.searchSetLimit = (n) => { searchLimit = n; };
  AZ.searchGuide = () => { qa.guide = true; paintQuick(); };
  AZ.searchGuideBack = () => { qa.guide = false; paintQuick(); };
  AZ.quickState = qa;
})();
