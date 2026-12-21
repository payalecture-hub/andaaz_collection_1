/* ============================================================
   Andaaz Collection — checkout modal
   Replaces WhatsApp bag checkout with a proper order form.
   On success: shows confirmation with order ID.
   ============================================================ */
(function () {
  'use strict';
  const AZ = window.AZ;
  const API = '/api/orders';

  /* ---- inject modal shell once ---- */
  function ensureModal() {
    if (document.getElementById('checkoutModal')) return;
    const el = document.createElement('div');
    el.id = 'checkoutModal';
    el.className = 'co-modal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Place your order');
    el.hidden = true;
    el.innerHTML = `
      <div class="co-sheet">
        <div class="co-head">
          <span class="co-title" id="coTitle">Place order</span>
          <button class="icon-btn" id="coClose" aria-label="Close">&times;</button>
        </div>
        <div class="co-body" id="coBody"></div>
      </div>`;
    document.body.appendChild(el);
    document.getElementById('coClose').addEventListener('click', closeCheckout);
    el.addEventListener('click', (e) => { if (e.target === el) closeCheckout(); });
  }

  function openCheckout() {
    ensureModal();
    renderForm();
    // close bag drawer if open
    if (window.AZ && window.AZ.closeDrawers) window.AZ.closeDrawers();
    const m = document.getElementById('checkoutModal');
    m.hidden = false;
    document.body.classList.add('co-open');
    setTimeout(() => m.querySelector('input')?.focus(), 60);
  }

  function closeCheckout() {
    const m = document.getElementById('checkoutModal');
    if (m) m.hidden = true;
    document.body.classList.remove('co-open');
  }

  function renderForm() {
    const { fmt, state, P } = AZ;
    const bag = state.bag;
    const lines = bag.map(l => {
      const p = P.get(l.handle); if (!p) return null;
      return { handle: l.handle, title: p.title, size: l.size, qty: l.qty, price: p.price };
    }).filter(Boolean);
    if (!lines.length) { closeCheckout(); return; }
    const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0);
    const shipping = subtotal >= (AZ.CFG.freeShipOver || 999) ? 0 : (AZ.CFG.shippingFee || 99);
    const total = subtotal + shipping;

    document.getElementById('coBody').innerHTML = `
      <div class="co-items">
        ${lines.map(l => `
          <div class="co-item">
            <span class="co-item-name">${esc(l.title)} <em>· ${esc(l.size)}</em></span>
            <span class="co-item-qty">×${l.qty}</span>
            <span class="co-item-price">${fmt(l.price * l.qty)}</span>
          </div>`).join('')}
        <div class="co-item co-subtotal">
          <span>Subtotal</span><span></span><span>${fmt(subtotal)}</span>
        </div>
        <div class="co-item">
          <span>Shipping</span><span></span><span>${shipping === 0 ? '<b style="color:var(--green,#2a9d5c)">Free</b>' : fmt(shipping)}</span>
        </div>
        <div class="co-item co-total">
          <span><b>Total</b></span><span></span><span><b>${fmt(total)}</b></span>
        </div>
      </div>
      <form id="coForm" class="co-form" novalidate>
        <div class="co-field">
          <label for="coName">Full name <span aria-hidden="true">*</span></label>
          <input id="coName" name="customer_name" type="text" autocomplete="name" placeholder="Your name" required>
        </div>
        <div class="co-field">
          <label for="coPhone">WhatsApp / phone <span aria-hidden="true">*</span></label>
          <input id="coPhone" name="customer_phone" type="tel" autocomplete="tel" placeholder="+91 XXXXX XXXXX" required>
        </div>
        <div class="co-field">
          <label for="coEmail">Email <span style="color:#888;font-weight:400">(for order updates)</span></label>
          <input id="coEmail" name="customer_email" type="email" autocomplete="email" placeholder="you@email.com">
        </div>
        <div class="co-field">
          <label for="coAddress">Delivery address <span aria-hidden="true">*</span></label>
          <input id="coAddress" name="customer_address" type="text" autocomplete="street-address" placeholder="House no, street, area" required>
        </div>
        <div class="co-row">
          <div class="co-field">
            <label for="coCity">City <span aria-hidden="true">*</span></label>
            <input id="coCity" name="customer_city" type="text" autocomplete="address-level2" placeholder="City" required>
          </div>
          <div class="co-field">
            <label for="coPincode">Pincode <span aria-hidden="true">*</span></label>
            <input id="coPincode" name="customer_pincode" type="text" inputmode="numeric" pattern="[0-9]{6}" autocomplete="postal-code" placeholder="6-digit pincode" required>
          </div>
        </div>
        <div id="coError" class="co-error" hidden></div>
        <button class="btn btn-ink btn-block co-submit" type="submit" id="coSubmit">Confirm order · ${fmt(total)}</button>
        <p class="co-note">We will confirm on WhatsApp within minutes. COD available.</p>
      </form>`;

    document.getElementById('coForm').addEventListener('submit', (e) => {
      e.preventDefault();
      submitOrder(lines, total);
    });
  }

  function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  async function submitOrder(lines, total) {
    const form = document.getElementById('coForm');
    const btn = document.getElementById('coSubmit');
    const errEl = document.getElementById('coError');
    errEl.hidden = true;

    // basic validation
    const name = form.customer_name.value.trim();
    const phone = form.customer_phone.value.trim();
    const email = form.customer_email ? form.customer_email.value.trim() : '';
    const address = form.customer_address.value.trim();
    const city = form.customer_city.value.trim();
    const pincode = form.customer_pincode.value.trim();
    if (!name || !phone || !address || !city || !pincode) {
      errEl.textContent = 'Please fill in all required fields.';
      errEl.hidden = false; return;
    }
    if (!/^[0-9]{6}$/.test(pincode)) {
      errEl.textContent = 'Enter a valid 6-digit pincode.';
      errEl.hidden = false; return;
    }

    btn.disabled = true;
    btn.textContent = 'Placing order…';

    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: name, customer_phone: phone,
          customer_email: email || null,
          customer_address: address, customer_city: city, customer_pincode: pincode,
          items: lines.map(l => ({ handle: l.handle, title: l.title, size: l.size, qty: l.qty, price: l.price })),
          total_amount: total,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to place order');
      // Save order locally for My Orders page
      if (window.AZ && window.AZ.saveOrderLocally) {
        AZ.saveOrderLocally(data.order_id, phone, name, total);
      }
      // Clear bag
      AZ.state.bag = [];
      if (AZ.saveBag) AZ.saveBag();
      if (AZ.onBagChange) AZ.onBagChange();
      if (AZ.renderBag) AZ.renderBag();
      // Show track pill immediately
      if (!document.getElementById('trackPill')) {
        const pill = document.createElement('a');
        pill.id = 'trackPill';
        pill.href = '#/track';
        pill.innerHTML = `<svg class="ic" style="width:14px;height:14px"><use href="#i-truck"/></svg> Track your order`;
        document.body.appendChild(pill);
      }
      renderConfirm(data.order_id, name, phone);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = btn.textContent.replace('Placing order…', 'Confirm order');
      errEl.textContent = 'Something went wrong. Please try again or contact us on WhatsApp.';
      errEl.hidden = false;
    }
  }

  function renderConfirm(orderId, name, phone) {
    document.getElementById('coTitle').textContent = 'Order placed!';
    document.getElementById('coBody').innerHTML = `
      <div class="co-confirm">
        <div class="co-confirm-icon">✓</div>
        <h2>Thank you, ${esc(name.split(' ')[0])}!</h2>
        <p>Your order <b>#${orderId}</b> has been received.</p>
        <p>We will confirm it on WhatsApp at ${esc(AZ.CFG.phone || '+91 84216 16883')} within minutes.</p>
        <a class="btn btn-ink" href="#/track?id=${orderId}&phone=${encodeURIComponent(phone)}" onclick="document.getElementById('checkoutModal').hidden=true;document.body.classList.remove('co-open')">
          Track my order
        </a>
        <a class="btn btn-out" href="${esc(AZ.waLink ? AZ.waLink(`Hi! I just placed order #${orderId} on your website. Please confirm.`) : '#')}" target="_blank" rel="noopener" style="margin-top:8px">
          Chat on WhatsApp
        </a>
        <button class="btn btn-out" style="margin-top:8px" onclick="document.getElementById('checkoutModal').hidden=true;document.body.classList.remove('co-open')">Continue shopping</button>
      </div>`;
  }

  /* ---- expose ---- */
  window.AZ = window.AZ || {};
  window.AZ.openCheckout = openCheckout;
  window.AZ.closeCheckout = closeCheckout;
})();
