/* ============================================================
   Andaaz Collection — router + global event wiring
   Routes: #/  #/c/<handle>  #/p/<handle>  #/wishlist  #/page/<slug>  #/search?q=
   ============================================================ */
(function () {
  'use strict';
  const AZ = window.AZ, { CFG, P, C, esc, $, $$ } = AZ;
  const app = $('#app');

  /* ---------- router ---------- */
  let lastPath = null;

  /* ---------- track order pill (shown when user has past orders) ---------- */
  function maybeShowTrackPill() {
    if (document.getElementById('trackPill')) return;
    try {
      const saved = JSON.parse(localStorage.getItem('andaaz_my_orders_v1') || '[]');
      if (!saved.length) return;
    } catch(e) { return; }
    const pill = document.createElement('a');
    pill.id = 'trackPill';
    pill.href = '#/track';
    pill.innerHTML = `<svg class="ic" style="width:14px;height:14px"><use href="#i-truck"/></svg> Track your order`;
    pill.setAttribute('aria-label', 'Track your order');
    document.body.appendChild(pill);
  }
  function parseHash() {
    const raw = (location.hash || '#/').replace(/^#\/?/, '');
    const [pathPart, queryPart] = raw.split('?');
    return { path: pathPart.replace(/\/+$/, ''), query: new URLSearchParams(queryPart || '') };
  }
  function setActiveNav(path) {
    $$('#hdrNav > a, #hdrNav .mega a').forEach((a) => a.classList.remove('on'));
    const seg = path.split('/');
    let sel = null;
    if (seg[0] === 'c') sel = `[data-nav="c-${CSS.escape(seg[1] || '')}"]`;
    else if (seg[0] === '') sel = '[data-nav="c-all"]';
    if (sel) { const a = $(`#hdrNav ${sel}`); if (a && !a.classList.contains('mega-all')) a.classList.add('on'); }
  }
  function setMeta(title, desc) {
    document.title = title ? `${title} · ${CFG.brand}` : `${CFG.brand} — Racing Jackets, Leather, Puffer & Streetwear`;
    const m = document.querySelector('meta[name="description"]'); if (m && desc) m.setAttribute('content', desc);
  }
  function closeMega() { const n = $('#navCats'); if (n) { n.classList.remove('open'); $('.nav-btn', n)?.setAttribute('aria-expanded', 'false'); } }

  function route() {
    const { path, query } = parseHash();
    const seg = path.split('/');
    AZ.stopHero && AZ.stopHero();
    document.body.classList.remove('has-stickybar');
    AZ.clearAppHandlers();
    closeMega();
    let html = '', after = null, title = '', desc = '';

    if (path === '') {
      html = AZ.homeView(); after = () => AZ.afterHome(); desc = `${CFG.brand}: racing jackets, leather, puffers, hoodies, trackpants and streetwear. Free shipping over ${AZ.fmt(CFG.freeShipOver)} · COD available.`;
    } else if (seg[0] === 'c' && seg[1]) {
      const c = C.get(seg[1]);
      html = AZ.collectionView(seg[1]); after = () => AZ.afterCollection(seg[1]);
      title = c ? c.title : 'Collection not found'; if (c) desc = c.blurb;
    } else if (seg[0] === 'p' && seg[1]) {
      const p = P.get(seg[1]);
      html = AZ.productView(seg[1]); after = () => AZ.afterProduct(seg[1]);
      title = p ? p.title : 'Product not found'; if (p) desc = `${p.title} — ${AZ.fmt(p.price)} at ${CFG.brand}.`;
    } else if (seg[0] === 'wishlist') {
      html = AZ.wishlistView(); title = 'Wishlist';
    } else if (seg[0] === 'track') {
      html = AZ.trackView(query.get('id'), query.get('phone')); after = () => AZ.afterTrack();
      title = 'Track order';
    } else if (seg[0] === 'page' && seg[1]) {
      const docs = AZ.docsHTML();
      html = AZ.pageView(seg[1], docs);
      title = seg[1].replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
    } else {
      html = AZ.notFoundView(); title = 'Page not found';
    }

    app.innerHTML = html;
    setMeta(title, desc);
    setActiveNav(path);
    const samePage = lastPath === path;
    if (!samePage) window.scrollTo({ top: 0, behavior: 'auto' });
    lastPath = path;
    if (after) after();
    if (path !== '') { AZ.pdpSticky && AZ.pdpSticky(); }
  }

  /* ---------- global click delegation ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target;
    const hit = (sel) => t.closest(sel);
    let el;

    // close things
    if (hit('[data-close]')) { AZ.closeDrawers(); return; }
    if (hit('[data-close-drawer]')) { if (hit('a[href]')) AZ.closeDrawers(); return; }
    if (hit('[data-close-search]')) { AZ.closeSearch(); return; }

    // header
    if (hit('#btnMenu')) { AZ.openDrawer('menuDrawer'); return; }
    if (hit('#btnBag')) { AZ.openDrawer('bagDrawer'); return; }
    if (hit('#btnWish')) { AZ.openDrawer('wishDrawer'); return; }
    if (hit('#btnSearch')) { AZ.openSearch(''); return; }
    if ((el = hit('#navCats .nav-btn'))) {
      const item = el.closest('.nav-item'), open = !item.classList.contains('open');
      item.classList.toggle('open', open); el.setAttribute('aria-expanded', open ? 'true' : 'false'); return;
    }
    if (hit('#hdrNav a')) { closeMega(); return; }
    if (hit('#scrim')) { AZ.closeDrawers(); return; }

    // wishlist heart (anywhere)
    if ((el = hit('[data-wish]'))) {
      const on = AZ.toggleWish(el.dataset.wish);
      AZ.toast(on ? 'Saved to your wishlist' : 'Removed from wishlist', 'heart');
      if (parseHash().path === 'wishlist') route();
      return;
    }
    // quick add (cards, wishlist drawer, PDP "open size guide")
    if ((el = hit('[data-quick]'))) {
      if (parseHash().path.startsWith('p/')) { AZ.quickState.guide = true; AZ.openQuickGuide(el.dataset.quick); }
      else AZ.openQuick(el.dataset.quick);
      return;
    }

    // hero
    if ((el = hit('[data-hero-dot]'))) { AZ.heroGo(+el.dataset.heroDot); return; }
    if ((el = hit('[data-hero-dir]'))) { AZ.heroStep(+el.dataset.heroDir); return; }

    // rails
    if ((el = hit('[data-rail-dir]'))) {
      const rail = el.closest('.sec-tools, .sec-head, .wrap')?.parentElement?.querySelector('[data-rail]') || el.closest('.wrap')?.querySelector('[data-rail]');
      if (rail) rail.scrollBy({ left: (+el.dataset.railDir) * Math.max(260, rail.clientWidth * 0.7), behavior: 'smooth' });
      return;
    }

    // bag
    if ((el = hit('[data-bag-inc]'))) { const k = el.dataset.bagInc; const l = AZ.state.bag.find((x) => AZ.lineKey(x) === k); if (l) AZ.setQty(k, l.qty + 1); return; }
    if ((el = hit('[data-bag-dec]'))) { const k = el.dataset.bagDec; const l = AZ.state.bag.find((x) => AZ.lineKey(x) === k); if (l) AZ.setQty(k, l.qty - 1); return; }
    if ((el = hit('[data-bag-rm]'))) { AZ.removeLine(el.dataset.bagRm); AZ.toast('Removed from bag', 'trash'); return; }
    if ((el = hit('[data-rmwish]'))) { AZ.toggleWish(el.dataset.rmwish); AZ.toast('Removed from wishlist', 'heart'); return; }
    if (hit('#bagCheckout')) { AZ.recent && null; AZ.toast('Opening WhatsApp to confirm your order…', 'wa'); return; }

    // quick-add modal
    const qaEl = hit('#quickAdd');
    if (qaEl) {
      if (hit('[data-qa-close]')) { if (hit('a[href]')) AZ.closeQuick(); else AZ.closeQuick(); return; }
      if (hit('[data-qa-guide]')) { AZ.searchGuide(); $('#qaAdd')?.focus({ preventScroll: true }); return; }
      if (hit('[data-qa-back]')) { AZ.searchGuideBack(); return; }
      if ((el = hit('[data-qa-size]'))) {
        const s = el.dataset.qaSize; AZ.quickState.size = s;
        $$('#qaSizes .size-btn').forEach((b) => { b.classList.toggle('on', b.dataset.qaSize === s); b.setAttribute('aria-pressed', b.dataset.qaSize === s ? 'true' : 'false'); });
        return;
      }
      if (hit('[data-qa-restock]')) {
        const p = P.get(AZ.quickState.handle); if (!p) return;
        AZ.closeQuick();
        window.open(AZ.waLink(`Hi ${AZ.CFG.brand}! Please notify me when "${p.title}" is back in stock.`), '_blank', 'noopener');
        return;
      }
      if (hit('#qaAdd')) {
        const p = P.get(AZ.quickState.handle); if (!p) return;
        if (!AZ.quickState.size) { const s = $('#qaSizes'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); AZ.toast('Pick a size first', 'ruler'); return; }
        if (!AZ.addToBag(p.handle, AZ.quickState.size, 1)) { AZ.toast(`Only ${AZ.sizeStock(p, AZ.quickState.size)} left in size ${AZ.quickState.size}`, 'alert'); return; }
        AZ.closeQuick();
        AZ.toast(`Added · Size ${AZ.quickState.size}`, 'check');
        AZ.openDrawer('bagDrawer');
        return;
      }
      if (t === qaEl) { AZ.closeQuick(); return; }
    }

    // search overlay
    if (hit('#searchBox')) {
      const box = $('#searchBox');
      if (t === box) { AZ.closeSearch(); return; }
      if ((el = hit('[data-search-q]'))) { const inp = $('#searchInput'); inp.value = el.dataset.searchQ; AZ.recent.add(inp.value); AZ.searchSetLimit(8); AZ.renderSearch(); return; }
      if (hit('[data-search-more]')) { AZ.searchSetLimit(16); AZ.renderSearch(); return; }
      if (hit('[data-clear-search]')) { $('#searchInput').value = ''; $('#searchInput').focus(); AZ.renderSearch(); return; }
      if (hit('#searchBody a[href]')) { AZ.recent.add($('#searchInput').value); AZ.closeSearch(); return; }
    }
  });

  /* ---------- form + input events ---------- */
  document.addEventListener('input', (e) => {
    if (e.target.id === 'searchInput') { AZ.searchSetLimit(8); AZ.renderSearch(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('#quickAdd').hidden) { AZ.closeQuick(); return; }
      if ($('#searchBox').classList.contains('on')) { AZ.closeSearch(); return; }
      if ($('.drawer.open')) { AZ.closeDrawers(); return; }
      closeMega();
    }
    if (e.key === 'Enter' && e.target.id === 'searchInput') { AZ.recent.add(e.target.value); }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('.drawer.open') && $('#quickAdd').hidden) { e.preventDefault(); AZ.openSearch(''); }
    // arrow keys inside quick-add size group, hero dots
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && $('#hero') && !$('#hero').closest('[hidden]') && !$('.drawer.open') && $('#quickAdd').hidden && !$('#searchBox').classList.contains('on') && document.activeElement === document.body) {
      AZ.heroStep(e.key === 'ArrowRight' ? 1 : -1);
    }
  });
  // close mega on outside click
  document.addEventListener('click', (e) => { if (!e.target.closest('#navCats')) closeMega(); });
  // header shadow on scroll
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { $('#hdr')?.classList.toggle('sunk', scrollY > 8); ticking = false; });
  }, { passive: true });
  // sync bag across tabs
  window.addEventListener('storage', (e) => {
    if (e.key === AZ.KEYS.bag || e.key === AZ.KEYS.wish) location.reload();
  });
  window.addEventListener('hashchange', route);

  /* ---------- boot ---------- */
  AZ.renderChrome();
  maybeShowTrackPill();
  route();
})();
