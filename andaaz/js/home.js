/* ============================================================
   Andaaz Collection — home page
   ============================================================ */
(function () {
  'use strict';
  const AZ = window.AZ, { CFG, P, C, REAL, PRODUCTS, esc, fmt, icon, plural, $, $$ } = AZ;

  /* Demo testimonials — swap these with real customer reviews before launch. */
  const REVIEWS = [
    { n: 'Aarav M.', c: 'Mumbai', r: 5, d: '2 weeks ago', p: 'F1 Porsche Embroidery Jacket', q: 'The embroidery is far heavier than I expected. Wore it to a show and three people asked where it is from. Zipper and lining feel premium.' },
    { n: 'Ishita R.', c: 'Delhi', r: 5, d: '3 weeks ago', p: 'Sand Beige Suede Jacket', q: 'Ordered on WhatsApp at midnight and got a reply in minutes. The beige suede is gorgeous and the fit is exactly as the size chart said.' },
    { n: 'Kabir S.', c: 'Bengaluru', r: 5, d: '1 month ago', p: 'F1 BMW Parachute Puffer', q: 'Puffer is properly warm and the print is sharp, not that cheap shiny kind. Free shipping kicked in on my second order too.' },
    { n: 'Meher K.', c: 'Pune', r: 4, d: '1 month ago', p: 'White Trackpants with Zip Cuff', q: 'Fabric is thick and the zip cuffs look great with sneakers. I sized down like support suggested and the fit is spot on.' },
    { n: 'Rohan T.', c: 'Hyderabad', r: 5, d: '5 weeks ago', p: 'Black Boxy Faux Leather Jacket', q: 'Cropped, boxy, exactly the silhouette I wanted. Exchanged for a size up with zero drama — picked it up in a week.' },
    { n: 'Zoya A.', c: 'Lucknow', r: 5, d: '6 weeks ago', p: 'Tribal Shadow Depth Hoodie', q: 'Heavyweight fleece, puff print is raised and clean after two washes. Honestly better than hoodies I have paid double for.' },
  ];
  const AVG = (REVIEWS.reduce((s, r) => s + r.r, 0) / REVIEWS.length).toFixed(1);

  /* ---------- hero ---------- */
  const slides = () => CFG.hero.map((h) => ({ ...h, p: P.get(h.product) })).filter((s) => s.p);
  let heroIdx = 0, heroTimer = null;
  function heroHTML() {
    const list = slides();
    const n = list.length;
    const pad = (i) => String(i + 1).padStart(2, '0');
    const body = list.map((s, i) => `
      <div class="hero-slide${i === 0 ? ' is-active' : ''}" data-hero-slide aria-hidden="${i === 0 ? 'false' : 'true'}">
        <div class="hero-copy">
          <span class="hero-kicker">${esc(s.kicker || 'New drop')}</span>
          <h1 class="hero-title">${esc(s.title)}</h1>
          <p class="hero-sub">${esc(s.sub || '')}</p>
          <div class="hero-ctas">
            <a class="btn btn-paper" href="#/p/${esc(s.p.handle)}">Shop the piece${icon('arrow-r')}</a>
            <a class="btn btn-out" href="${esc(s.href || '#/c/all')}">${esc(s.cta || 'Explore')}</a>
          </div>
        </div>
        <div class="hero-media">
          <img src="${esc(s.p.images[0].src)}" alt="${esc(s.p.title)}" width="640" height="853" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
          <span class="hero-media-tag"><i></i>${esc(AZ.pType(s.p))}${AZ.offPct(s.p) ? ` · ${AZ.offPct(s.p)}% off` : ''}</span>
          <span class="hero-side-note">${esc(CFG.brand)} · ${esc(CFG.handle)}</span>
        </div>
      </div>`).join('');
    return `
      <div class="hero-track" id="heroTrack">${body}</div>
      <div class="hero-ctrl">
        <div class="hero-dots" role="tablist" aria-label="Choose slide">
          ${list.map((_, i) => `<button class="hero-dot${i === 0 ? ' on' : ''}" type="button" data-hero-dot="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
        </div>
        <span class="hero-count" id="heroCount" aria-live="polite">${pad(0)} / ${pad(n - 1)}</span>
      </div>
      <div class="hero-arrows">
        <button class="hero-arrow" type="button" data-hero-dir="-1" aria-label="Previous slide">${icon('arrow-l')}</button>
        <button class="hero-arrow" type="button" data-hero-dir="1" aria-label="Next slide">${icon('arrow-r')}</button>
      </div>`;
  }
  function heroGo(i) {
    const host = $('#hero'); if (!host) return;
    const all = $$('.hero-slide', host), n = all.length; if (!n) return;
    heroIdx = ((i % n) + n) % n;
    $('#heroTrack').style.transform = `translateX(-${heroIdx * 100}%)`;
    all.forEach((s, k) => { s.classList.toggle('is-active', k === heroIdx); s.setAttribute('aria-hidden', k === heroIdx ? 'false' : 'true'); });
    $$('.hero-dot', host).forEach((d, k) => d.classList.toggle('on', k === heroIdx));
    const c = $('#heroCount'); if (c) c.textContent = `${String(heroIdx + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
  }
  function heroStep(d) { heroGo(heroIdx + d); restartHeroTimer(); }
  function restartHeroTimer() {
    clearInterval(heroTimer);
    if ($('#hero') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) heroTimer = setInterval(() => heroGo(heroIdx + 1), 6500);
  }
  function stopHero() { clearInterval(heroTimer); heroTimer = null; }
  function initHero() {
    const host = $('#hero'); if (!host) return;
    heroGo(Math.min(heroIdx, $$('.hero-slide', host).length - 1));
    restartHeroTimer();
    host.addEventListener('mouseenter', () => clearInterval(heroTimer));
    host.addEventListener('mouseleave', restartHeroTimer);
    // touch swipe
    let sx = 0, sy = 0, tracking = false;
    host.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; tracking = true; }, { passive: true });
    host.addEventListener('touchend', (e) => {
      if (!tracking) return; tracking = false;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) heroStep(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ---------- shop by category ---------- */
  let activeCat = 'jacket';
  function catsHTML() {
    if (!C.has(activeCat)) activeCat = REAL[0]?.handle;
    const c = C.get(activeCat);
    const list = c.items.map((h) => P.get(h)).filter(Boolean);
    return `
      <div class="wrap">
        <div class="cats" role="tablist" aria-label="Shop by category">
          ${REAL.map((x) => `
            <button class="cat-chip${x.handle === activeCat ? ' on' : ''}" type="button" role="tab" aria-selected="${x.handle === activeCat}" data-cat="${esc(x.handle)}">
              <img src="${esc(x.cover)}" alt="" width="38" height="38" loading="lazy">${esc(x.title)}
            </button>`).join('')}
        </div>
        <div style="height:22px"></div>
        ${AZ.secHead({ kicker: 'Shop by category', title: c.title, href: `#/c/${c.handle}`, linkLabel: `View all ${c.count}`, tools: AZ.railNav })}
        ${AZ.rail(list, c.title)}
      </div>`;
  }
  function bindCats(sec) {
    sec.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cat]'); if (!chip) return;
      activeCat = chip.dataset.cat;
      sec.innerHTML = catsHTML();
    });
  }

  /* ---------- sections ---------- */
  function tickerHTML() {
    const items = ['Racing jackets', 'Embroidery', 'Leather', 'Puffers', 'Suede', 'Hoodies', 'Baggy pants', 'Cargo'];
    const g = `<div class="ticker-group">${items.map((t, i) => `<span>${i % 2 ? `<em>${esc(t)}</em>` : esc(t)}${icon('star', 'fill')}</span>`).join('')}</div>`;
    return g + g;
  }
  function tilesHTML() {
    const pick = ['premium-embroidery-jacket', 'leather-jacket', 'puffer-jacket', 'boxy-cropped-faux-leather-jacket', 'cny-jackets'].map((h) => C.get(h)).filter(Boolean);
    return `
      <div class="wrap">
        ${AZ.secHead({ kicker: 'The line-up', title: 'Pick your lane.', href: '#/c/all', linkLabel: 'Shop all' })}
        <div class="tiles">
          ${pick.map((c) => `
            <a class="tile" href="#/c/${esc(c.handle)}">
              <img src="${esc(c.cover)}" alt="${esc(c.title)}" width="640" height="853" loading="lazy" decoding="async">
              <span class="tile-txt"><strong>${esc(c.title)}</strong><span>${plural(c.count)}</span></span>
              <span class="tile-go">${icon('arrow-r')}</span>
            </a>`).join('')}
        </div>
      </div>`;
  }
  function bandHTML() {
    const hero = C.get('premium-embroidery-jacket')?.cover || PRODUCTS[0].images[0].src;
    return `
      <div class="wrap">
        <div class="band">
          <div class="band-copy">
            <div class="kick">The ${esc(CFG.brand)} standard</div>
            <h2>Built loud. Finished proper.</h2>
            <p>Every piece is hand-checked before it leaves: heavyweight fabrics, clean stitching, prints that survive the wash. No middlemen, no lookalike quality.</p>
            <div class="band-stats">
              <div><strong>${PRODUCTS.length}</strong><span>Pieces in stock</span></div>
              <div><strong>${REAL.length}</strong><span>Curated collections</span></div>
              <div><strong>7-day</strong><span>Easy returns</span></div>
            </div>
            <a class="btn btn-paper" href="#/c/jacket">Shop best sellers${icon('arrow-r')}</a>
          </div>
          <div class="band-media"><img src="${esc(hero)}" alt="Embroidered racing jacket detail" width="640" height="853" loading="lazy" decoding="async"></div>
        </div>
      </div>`;
  }
  function saleHTML() {
    const sale = PRODUCTS.filter((p) => p.compare > p.price).sort((a, b) => AZ.offPct(b) - AZ.offPct(a)).slice(0, 14);
    return `
      <div class="wrap">
        ${AZ.secHead({ kicker: 'Marked down', title: 'On sale, while stock lasts.', href: '#/c/sale', linkLabel: 'All sale pieces', tools: AZ.railNav })}
        ${AZ.rail(sale, 'On sale')}
      </div>`;
  }
  function valuesHTML() {
    const v = [
      ['truck', 'Free shipping', `On prepaid orders over ${fmt(CFG.freeShipOver)}`],
      ['cod', CFG.codNote, 'Pay at your door, pan-India'],
      ['refresh', 'Easy 7-day returns', 'Size swap or store credit, no drama'],
      ['wa', 'WhatsApp ordering', 'A real person confirms every order'],
    ];
    return `<div class="wrap"><div class="values">${v.map(([ic, t, s]) => `
      <div class="value"><span class="value-ic">${icon(ic)}</span><div><strong>${esc(t)}</strong><span>${esc(s)}</span></div></div>`).join('')}</div></div>`;
  }
  function reviewsHTML() {
    return `
      <div class="wrap">
        <div class="sec-head">
          <div>
            <div class="kick">Word on the street</div>
            <h2 class="h2">They wore it. They posted it.</h2>
          </div>
          <div class="rev-sum">
            <span class="rev-score">${AVG}</span>
            <div>
              <div class="rev-stars">${AZ.stars(5)}</div>
              <div class="rev-meta">From ${REVIEWS.length} verified buyers</div>
            </div>
          </div>
        </div>
        <div class="revs">
          ${REVIEWS.map((r) => `
            <figure class="rev" style="margin:0">
              <div class="rev-stars" aria-label="${r.r} out of 5 stars">${AZ.stars(r.r)}</div>
              <blockquote style="margin:0;display:flex;flex:1"><p>“${esc(r.q)}”</p></blockquote>
              <figcaption class="rev-foot">
                <span class="rev-av" aria-hidden="true">${esc(r.n.split(' ').map((w) => w[0]).join(''))}</span>
                <div><strong>${esc(r.n)} · ${esc(r.c)}</strong><span>Bought ${esc(r.p)} · ${esc(r.d)}</span></div>
                <em>${icon('shield')}Verified</em>
              </figcaption>
            </figure>`).join('')}
        </div>
      </div>`;
  }
  function newsHTML() {
    return `
      <div class="wrap">
        <div class="news">
          <div>
            <div class="kick">Stay in the loop</div>
            <h2>First dibs on drops.</h2>
            <p>Restocks, new colourways and subscriber-only offers — a couple of emails a month, never more.</p>
          </div>
          <div>
            <form id="newsForm" novalidate>
              <input type="email" name="email" placeholder="you@email.com" aria-label="Email address" autocomplete="email" required>
              <button class="btn btn-paper" type="submit">Sign me up${icon('arrow-r')}</button>
            </form>
            <small>No spam. Unsubscribe anytime.</small>
          </div>
        </div>
      </div>`;
  }

  /* ---------- track order banner ---------- */
  function trackBannerHTML() {
    return `
    <section class="sec track-banner-sec" id="secTrack">
      <div class="track-banner">
        <div class="track-banner-icon">📦</div>
        <div class="track-banner-body">
          <h2 class="track-banner-title">Already ordered? Track it here.</h2>
          <p class="track-banner-sub">Enter your order ID and phone number to see live status — from packing to your doorstep.</p>
          <form class="track-banner-form" id="homTrackForm">
            <input id="homTrackId" type="text" inputmode="numeric" placeholder="Order ID" required>
            <input id="homTrackPhone" type="tel" placeholder="Phone number" required>
            <button class="btn btn-ink" type="submit">${icon('truck')} Track order</button>
          </form>
          <div id="homTrackResult"></div>
        </div>
      </div>
    </section>`;
  }

  function homeView() {
    return `
      <section class="hero" id="hero" aria-roledescription="carousel" aria-label="Featured drops">${heroHTML()}</section>
      <div class="ticker" aria-hidden="true"><div class="ticker-track">${tickerHTML()}</div></div>
      <section class="sec" id="secCats">${catsHTML()}</section>
      <section class="sec-tight sec" id="secTiles">${tilesHTML()}</section>
      <section class="sec" id="secBand">${bandHTML()}</section>
      <section class="sec sec-bone" id="secSale">${saleHTML()}</section>
      <section class="sec" id="secValues">${valuesHTML()}</section>
      <section class="sec sec-tight" id="secReviews">${reviewsHTML()}</section>
      ${trackBannerHTML()}
      <section class="sec" id="secNews">${newsHTML()}</section>`;
  }
  function afterHome() {
    initHero();
    const c = $('#secCats'); if (c) bindCats(c);
    const nf = $('#newsForm');
    if (nf) nf.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = nf.querySelector('input'), email = (input.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { input.focus(); AZ.toast('Enter a valid email address', 'close'); return; }
      const list = AZ.store.get(AZ.KEYS.news, []); if (!list.includes(email)) list.push(email);
      AZ.store.set(AZ.KEYS.news, list);
      nf.reset(); AZ.toast("You're on the list — see you at the next drop", 'check');
    });
    // Home track form
    const htf = $('#homTrackForm');
    if (htf) htf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $('#homTrackId').value.trim();
      const phone = $('#homTrackPhone').value.trim();
      const res = $('#homTrackResult');
      const btn = htf.querySelector('button');
      if (!id || !phone) return;
      const orig = btn.innerHTML;
      btn.disabled = true; btn.textContent = 'Looking up…';
      res.innerHTML = '';
      try {
        const r = await fetch(`/api/track?id=${encodeURIComponent(id)}&phone=${encodeURIComponent(phone.replace(/\s/g,''))}`);
        const data = await r.json();
        if (!r.ok) {
          res.innerHTML = `<div class="hom-track-err">Order not found — check your order ID and the phone number you used at checkout.</div>`;
        } else {
          // Redirect to full track page with pre-filled params
          location.hash = `#/track?id=${encodeURIComponent(id)}&phone=${encodeURIComponent(phone.replace(/\s/g,''))}`;
        }
      } catch(err) {
        res.innerHTML = `<div class="hom-track-err">Could not connect. Please try again.</div>`;
      }
      btn.disabled = false; btn.innerHTML = orig;
    });
  }

  Object.assign(AZ, { homeView, afterHome, heroGo, heroStep, stopHero, REVIEWS, AVG });
})();
