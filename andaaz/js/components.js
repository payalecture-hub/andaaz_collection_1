/* ============================================================
   Andaaz Collection — shared UI: chrome (header, footer, pill),
   product cards, rails, bag drawer, wishlist drawer.
   ============================================================ */
(function () {
  'use strict';
  const AZ = window.AZ, { CFG, P, C, REAL, PRODUCTS, esc, fmt, icon, pType, offPct, isNew, plural, $, $$ } = AZ;

  const stars = (n) => Array.from({ length: 5 }, (_, i) => icon('star', i < n ? 'fill' : '')).join('');

  /* ---------- product card ---------- */
  function card(p) {
    const off = offPct(p), isnew = isNew(p), second = p.images[1] || p.images[0];
    const liked = AZ.inWish(p.handle);
    const stock = AZ.stockOf(p), lowStock = stock != null && stock > 0 && stock <= 3;
    return `
    <article class="card" data-handle="${esc(p.handle)}">
      <a class="card-media" href="#/p/${esc(p.handle)}" aria-label="${esc(p.title)}" tabindex="-1">
        <img class="main" src="${esc(p.images[0].src)}" alt="${esc(p.title)}" width="640" height="853" loading="lazy" decoding="async">
        <img class="alt" src="${esc(second.src)}" alt="" width="640" height="853" loading="lazy" decoding="async" aria-hidden="true">
        <span class="card-badges">
          ${p.soldOut ? '<span class="badge badge-soldout">Sold out</span>' : off ? `<span class="badge badge-off">${off}% off</span>` : ''}
          ${isnew && !p.soldOut ? '<span class="badge badge-new">New</span>' : ''}
          ${lowStock ? '<span class="badge badge-low">Only ' + stock + ' left</span>' : ''}
        </span>
      </a>
      <button class="card-wish${liked ? ' on' : ''}" type="button" data-wish="${esc(p.handle)}" aria-pressed="${liked}" aria-label="${liked ? 'Remove from wishlist' : 'Save to wishlist'}">${icon('heart')}</button>
      ${p.soldOut
        ? `<button class="card-quick is-out" type="button" data-quick="${esc(p.handle)}">${icon('bag')}Notify me on restock</button>`
        : `<button class="card-quick" type="button" data-quick="${esc(p.handle)}">${icon('bag')}Quick add</button>`}
      <div class="card-body">
        <span class="card-type">${esc(pType(p))}</span>
        <a class="card-title" href="#/p/${esc(p.handle)}">${esc(p.title)}</a>
        <div class="card-price">
          <span>${fmt(p.price)}</span>
          ${p.compare > p.price ? `<s>${fmt(p.compare)}</s><em>${off}% off</em>` : ''}
        </div>
      </div>
    </article>`;
  }
  const cards = (list) => list.map(card).join('');

  /* ---------- section header + rail ---------- */
  function secHead({ kicker, title, href, linkLabel, tools }) {
    return `
    <div class="sec-head">
      <div>
        ${kicker ? `<div class="kick">${esc(kicker)}</div>` : ''}
        <h2 class="h2">${esc(title)}</h2>
      </div>
      <div class="sec-tools">
        ${tools || ''}
        ${href ? `<a class="sec-link" href="${esc(href)}">${esc(linkLabel || 'View all')}${icon('arrow-r')}</a>` : ''}
      </div>
    </div>`;
  }
  function rail(list, label) {
    return `
    <div class="rail" data-rail role="list" aria-label="${esc(label || 'Products')}">
      ${list.map(card).join('')}
    </div>`;
  }
  const railNav = `<div class="rail-nav" aria-hidden="true">
      <button class="rail-btn" type="button" data-rail-dir="-1" aria-label="Scroll left" tabindex="-1">${icon('arrow-l')}</button>
      <button class="rail-btn" type="button" data-rail-dir="1" aria-label="Scroll right" tabindex="-1">${icon('arrow-r')}</button>
    </div>`;

  /* ---------- header ---------- */
  function renderAnnounce() {
    const items = [
      `Free shipping over ${fmt(CFG.freeShipOver)}`, 'Cash on delivery available', 'Easy 7-day returns',
      'Order on WhatsApp', 'New drops every week',
    ];
    const group = `<div class="announce-group" aria-hidden="false">${items.map((t) => `<span>${esc(t)}<b>✦</b></span>`).join('')}</div>`;
    $('#announceTrack').innerHTML = group + group.replace('aria-hidden="false"', 'aria-hidden="true"');
  }

  function renderNav() {
    const cats = REAL.map((c) => `<a href="#/c/${esc(c.handle)}" data-nav="c-${esc(c.handle)}"><span>${esc(c.title)}</span><em>${c.count}</em></a>`).join('');
    $('#hdrNav').innerHTML = `
      <a href="#/c/all" data-nav="c-all">Shop All</a>
      <div class="nav-item" id="navCats">
        <button class="nav-btn" type="button" aria-expanded="false" aria-haspopup="true">Categories${icon('chev')}</button>
        <div class="mega" role="menu">
          ${cats}
          <a class="mega-all" href="#/c/all" role="menuitem"><span>${icon('bag')}Shop all pieces</span><em>${PRODUCTS.length}</em></a>
        </div>
      </div>
      <a href="#/c/sale" data-nav="c-sale" style="color:var(--signal)">On Sale</a>`;
  }

  function renderFooter() {
    const shop = ['jacket', 'premium-embroidery-jacket', 'leather-jacket', 'puffer-jacket', 'hoodie', 'trackpant']
      .map((h) => C.get(h)).filter(Boolean)
      .map((c) => `<li><a href="#/c/${esc(c.handle)}">${esc(c.title)}</a></li>`).join('');
    const wa = AZ.waLink(`Hi ${CFG.brand}! I have a question.`);
    $('#siteFooter').innerHTML = `
    <div class="wrap">
      <div class="ftr-grid">
        <div class="ftr-brand">
          <a class="logo" href="#/" aria-label="${esc(CFG.brand)} — home">
            <span class="logo-top">${esc(CFG.wordmarkTop)}</span>
            <span class="logo-bottom">${esc(CFG.wordmarkBottom)}</span>
          </a>
          <p class="ftr-about">Motorsport-inspired jackets, leathers, puffers and everyday streetwear — designed in India, made for the streets. Order straight from WhatsApp.</p>
          <div class="ftr-socials">
            ${CFG.instagram ? `<a href="${esc(CFG.instagram)}" target="_blank" rel="noopener" aria-label="Instagram">${icon('ig')}</a>` : ''}
            <a href="${esc(wa)}" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('wa')}</a>
          </div>
        </div>
        <div>
          <h4>Shop</h4>
          <ul class="ftr-links">${shop}<li><a href="#/c/all">Shop All</a></li><li><a href="#/c/sale">On Sale</a></li></ul>
        </div>
        <div>
          <h4>Help</h4>
          <ul class="ftr-links">
            <li><a href="#/wishlist">Wishlist</a></li>
            <li><a href="#/track">Track your order</a></li>
            <li><a href="#/page/size-guide">Size guide</a></li>
            <li><a href="#/page/shipping">Shipping &amp; COD</a></li>
            <li><a href="#/page/returns">Returns &amp; exchange</a></li>
            <li><a href="#/page/about">Our story</a></li>
            <li><a href="#/page/contact">Contact</a></li>
          </ul>
        </div>
        <div class="ftr-contact">
          <h4>Talk to us</h4>
          <ul>
            <li><span>WhatsApp orders</span><a href="${esc(wa)}" target="_blank" rel="noopener">${esc(CFG.phone || ('+' + CFG.whatsapp))}</a></li>
            ${CFG.email ? `<li><span>Email</span><a href="mailto:${esc(CFG.email)}">${esc(CFG.email)}</a></li>` : ''}
            <li><span>Instagram</span><a href="${esc(CFG.instagram || '#')}" target="_blank" rel="noopener">@${esc(CFG.handle)}</a></li>
            <li><span>Hours</span>Mon–Sat · 10 am – 7 pm IST</li>
          </ul>
        </div>
      </div>
      <div class="ftr-bottom">
        <span>© ${new Date().getFullYear()} ${esc(CFG.brand)} · All rights reserved · <a href="#/page/privacy">Privacy</a> · <a href="#/page/terms">Terms</a> · <a href="seller.html">Seller login</a></span>
        <div class="pay"><span>UPI</span><span>Cards</span><span>${esc(CFG.codNote)}</span><span>WhatsApp order</span></div>
      </div>
    </div>`;
  }

  /* ---------- bag drawer ---------- */
  function shipBarHTML() {
    const { subtotal } = AZ.bagTotals();
    const over = subtotal >= CFG.freeShipOver;
    const pct = Math.min(100, Math.round((subtotal / CFG.freeShipOver) * 100));
    const txt = over
      ? `<b>Free shipping unlocked.</b> Your order ships free.`
      : (subtotal > 0 ? `Add <b>${fmt(CFG.freeShipOver - subtotal)}</b> more for <b>free shipping</b>.` : `Free shipping on prepaid orders over <b>${fmt(CFG.freeShipOver)}</b>.`);
    return `<div class="sb-txt">${icon('truck')}<span>${txt}</span></div>
      <div class="ship-track"><i style="width:${pct}%"></i></div>`;
  }
  function lineHTML(l) {
    const p = P.get(l.handle); if (!p) return '';
    const key = AZ.lineKey(l);
    return `
    <div class="bline" data-key="${esc(key)}">
      <a class="bline-img" href="#/p/${esc(p.handle)}" data-close-drawer><img src="${esc(p.images[0].src)}" alt="${esc(p.title)}" width="84" height="112" loading="lazy"></a>
      <div>
        <div class="bline-top"><a class="bline-title" href="#/p/${esc(p.handle)}" data-close-drawer>${esc(p.title)}</a></div>
        <div class="bline-meta">Size ${esc(l.size)} · ${fmt(p.price)} each${AZ.sizeStock(p, l.size) != null ? ` · ${AZ.sizeStock(p, l.size)} in stock` : ''}</div>
        <div class="bline-bot">
          <span class="qty-sm">
            <button type="button" data-bag-dec="${esc(key)}" aria-label="Decrease quantity">${icon('minus')}</button>
            <output aria-label="Quantity">${l.qty}</output>
            <button type="button" data-bag-inc="${esc(key)}" aria-label="Increase quantity">${icon('plus')}</button>
          </span>
          <span class="bline-price">${fmt(p.price * l.qty)}${p.compare > p.price ? `<s>${fmt(p.compare * l.qty)}</s>` : ''}</span>
        </div>
        <button class="bline-rm" type="button" data-bag-rm="${esc(key)}">Remove</button>
      </div>
    </div>`;
  }
  function renderBag() {
    const body = $('#bagBody'), foot = $('#bagFoot'), ship = $('#shipBar');
    if (!body) return;
    const n = AZ.bagCount();
    if (!n) {
      ship.hidden = true; foot.hidden = true; foot.innerHTML = '';
      body.innerHTML = `<div class="drawer-empty">
        <span class="de-ic">${icon('bag')}</span>
        <strong>Your bag is empty</strong>
        <p>Fresh drops are waiting. Start with the jackets everyone's talking about.</p>
        <a class="btn btn-ink btn-sm" href="#/c/jacket" data-close-drawer>Shop best sellers${icon('arrow-r')}</a>
      </div>`;
      return;
    }
    const t = AZ.bagTotals();
    ship.hidden = false; ship.classList.toggle('done', t.subtotal >= CFG.freeShipOver);
    ship.innerHTML = shipBarHTML();
    body.innerHTML = AZ.state.bag.map(lineHTML).join('');
    foot.hidden = false;
    foot.innerHTML = `
      <div class="sum-row"><span>Subtotal</span><b>${fmt(t.subtotal)}</b></div>
      ${t.savings ? `<div class="sum-row save"><span>You save</span><b>− ${fmt(t.savings)}</b></div>` : ''}
      <div class="sum-row"><span>Shipping</span><b>${t.shipping ? fmt(t.shipping) : 'FREE'}</b></div>
      <div class="sum-row total"><span>Total</span><b>${fmt(t.total)}</b></div>
      <button class="btn btn-signal btn-block" id="bagCheckout" type="button" onclick="window.AZ&&window.AZ.openCheckout?window.AZ.openCheckout():null">${icon('bag')}Place order</button>
      <div class="secure-note">${icon('shield')}<span>${esc(CFG.codNote)} · We confirm every order before dispatch.</span></div>`;
  }

  /* ---------- wishlist drawer ---------- */
  function renderWish() {
    const body = $('#wishBody'); if (!body) return;
    if (!AZ.state.wish.length) {
      body.innerHTML = `<div class="drawer-empty">
        <span class="de-ic">${icon('heart')}</span>
        <strong>Nothing saved yet</strong>
        <p>Tap the heart on any piece to keep it here for later.</p>
        <a class="btn btn-ink btn-sm" href="#/c/all" data-close-drawer>Browse the collection${icon('arrow-r')}</a>
      </div>`;
      return;
    }
    body.innerHTML = AZ.state.wish.map((h) => {
      const p = P.get(h); if (!p) return '';
      return `
      <div class="bline">
        <a class="bline-img" href="#/p/${esc(p.handle)}" data-close-drawer><img src="${esc(p.images[0].src)}" alt="${esc(p.title)}" width="84" height="112" loading="lazy"></a>
        <div>
          <div class="bline-top"><a class="bline-title" href="#/p/${esc(p.handle)}" data-close-drawer>${esc(p.title)}</a></div>
          <div class="bline-meta">${fmt(p.price)}${p.compare > p.price ? ` · <s>${fmt(p.compare)}</s>` : ''}</div>
          <div class="bline-bot">
            <button class="btn btn-ink btn-sm" type="button" data-quick="${esc(p.handle)}">${icon('bag')}Add to bag</button>
            <button class="bline-rm" type="button" data-rmwish="${esc(p.handle)}">Remove</button>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  function renderChrome() {
    document.title = `${CFG.brand} — Racing Jackets, Leather, Puffer & Streetwear`;
    $('#logoTop').textContent = CFG.wordmarkTop;
    $('#logoBottom').textContent = CFG.wordmarkBottom;
    renderAnnounce(); renderNav(); renderFooter();
    const fab = $('#waFab');
    if (fab) fab.href = AZ.waLink(`Hi ${CFG.brand}! I'd like to know more about your collection.`);
    AZ.syncBadges(); renderBag(); renderWish();
  }

  Object.assign(AZ, { card, cards, secHead, rail, railNav, stars, renderChrome, renderBag, renderWish, renderNav, shipBarHTML });
})();
