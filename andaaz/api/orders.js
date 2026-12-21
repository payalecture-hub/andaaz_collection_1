import pkg from 'pg';
import nodemailer from 'nodemailer';
const { Client } = pkg;

function getClient() {
  return new Client({ connectionString: process.env.DATABASE_URL });
}

const BRAND = 'Andaaz Collection';
const SITE  = 'https://andaaz-collection-1.vercel.app';
const WA    = 'https://wa.me/918421616883';

const STATUS_SUBJECT = {
  confirmed:  '✅ Your order is confirmed',
  processing: '📦 Your order is being packed',
  shipped:    '🚚 Your order is on its way!',
  delivered:  '🎉 Your order has been delivered',
  cancelled:  'Update on your order',
};
const STATUS_MSG = {
  confirmed:  'Great news — your order is confirmed and we\'re getting it ready.',
  processing: 'Your order is being packed and will ship very soon.',
  shipped:    'Your order has been dispatched! Expect delivery in 1–3 days.',
  delivered:  'Your order has been delivered. We hope you love your new piece!',
  cancelled:  'Your order has been cancelled. If you have questions, reach us on WhatsApp.',
};

function escHtml(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function buildEmail({ order_id, customer_name, items, total_amount, status, tracking_url }) {
  const parsedItems = Array.isArray(items) ? items : JSON.parse(items || '[]');
  const firstName = (customer_name || 'there').split(' ')[0];
  const isNew = status === 'new';
  const headline = isNew
    ? `We've received your order!`
    : (STATUS_MSG[status] || `Here's an update on order #${order_id}.`);

  const itemRows = parsedItems.map(i => `
    <tr>
      <td style="padding:9px 0;border-bottom:1px solid #f0f0ee;font-size:14px;color:#222">${escHtml(i.title||i.handle)}</td>
      <td style="padding:9px 0;border-bottom:1px solid #f0f0ee;font-size:13px;color:#888;white-space:nowrap">Size ${escHtml(i.size)} × ${i.qty}</td>
      <td style="padding:9px 0;border-bottom:1px solid #f0f0ee;font-size:14px;font-weight:600;text-align:right">₹${Number((i.price||0)*(i.qty||1)).toLocaleString('en-IN')}</td>
    </tr>`).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Order #${order_id} — ${BRAND}</title></head>
<body style="margin:0;padding:0;background:#f4f4f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f4f4f2;padding:36px 16px">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:520px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.09)">

  <!-- Brand header -->
  <tr><td style="background:#0d0d0d;padding:26px 32px;text-align:center">
    <p style="margin:0;color:#ffffff;font-size:11px;letter-spacing:.2em;text-transform:uppercase;font-weight:700">ANDAAZ</p>
    <p style="margin:3px 0 0;color:#aaaaaa;font-size:10px;letter-spacing:.2em;text-transform:uppercase">COLLECTION</p>
  </td></tr>

  <!-- Body -->
  <tr><td style="padding:30px 32px 24px">
    <p style="margin:0 0 4px;font-size:22px;font-weight:800;color:#111">Hi ${escHtml(firstName)}! 👋</p>
    <p style="margin:0 0 22px;font-size:15px;color:#555;line-height:1.6">${escHtml(headline)}</p>

    <!-- Order ID chip -->
    <table cellpadding="0" cellspacing="0" style="background:#f7f7f5;border-radius:10px;margin-bottom:22px">
      <tr>
        <td style="padding:12px 20px">
          <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.08em;font-weight:600">Order</span>
          <span style="font-size:20px;font-weight:800;color:#111;margin-left:10px">#${order_id}</span>
        </td>
      </tr>
    </table>

    <!-- Items -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:6px">
      ${itemRows}
      <tr>
        <td colspan="2" style="padding:12px 0 0;font-size:14px;font-weight:700;color:#111">Order total</td>
        <td style="padding:12px 0 0;text-align:right;font-size:16px;font-weight:800;color:#111">₹${Number(total_amount||0).toLocaleString('en-IN')}</td>
      </tr>
    </table>
  </td></tr>

  <!-- CTA -->
  <tr><td style="padding:4px 32px 28px;text-align:center">
    <a href="${tracking_url}" style="display:inline-block;background:#0d0d0d;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:9px;font-size:14px;font-weight:700;letter-spacing:.02em">🚚 Track your order</a>
    <p style="margin:16px 0 0;font-size:13px;color:#999">Questions? <a href="${WA}" style="color:#0d0d0d;font-weight:600">Chat on WhatsApp</a> — we reply within minutes.</p>
  </td></tr>

  <!-- Footer -->
  <tr><td style="background:#f7f7f5;padding:16px 32px;text-align:center;border-top:1px solid #ebebeb">
    <p style="margin:0;font-size:11px;color:#aaa">© ${new Date().getFullYear()} ${BRAND} · <a href="${SITE}" style="color:#aaa;text-decoration:none">andaaz-collection-1.vercel.app</a></p>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>`;

  const text = `Hi ${firstName}!\n\n${headline}\n\nOrder #${order_id}\nTotal: ₹${Number(total_amount||0).toLocaleString('en-IN')}\n\nTrack your order: ${tracking_url}\n\nQuestions? Chat on WhatsApp: ${WA}\n\n${BRAND}`;

  return { html, text };
}

function getTransporter() {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASS) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASS },
  });
}

async function sendEmail(to, subject, html, text) {
  if (!to || !to.includes('@')) return;
  const transporter = getTransporter();
  if (!transporter) {
    console.log('Email skipped — GMAIL_USER/GMAIL_APP_PASS not set');
    return;
  }
  try {
    await transporter.sendMail({
      from: `${BRAND} <${process.env.GMAIL_USER}>`,
      to, subject, html, text,
    });
  } catch (e) {
    console.error('Email error:', e.message);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();

  /* ---- GET /api/orders  (admin: list orders) ---- */
  if (req.method === 'GET') {
    if (req.headers['authorization'] !== `Bearer ${process.env.ADMIN_SECRET}`)
      return res.status(401).json({ error: 'Unauthorized' });
    const client = getClient();
    try {
      await client.connect();
      const { rows } = await client.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 500');
      return res.status(200).json(rows);
    } catch (e) { return res.status(500).json({ error: e.message }); }
    finally { await client.end(); }
  }

  /* ---- POST /api/orders  (storefront: place order) ---- */
  if (req.method === 'POST') {
    const { customer_name, customer_phone, customer_email, customer_city, customer_address, customer_pincode, items, total_amount } = req.body || {};
    if (!items || !Array.isArray(items) || items.length === 0)
      return res.status(400).json({ error: 'items required' });
    const client = getClient();
    try {
      await client.connect();
      const { rows } = await client.query(
        `INSERT INTO orders (customer_name, customer_phone, customer_email, customer_city, customer_address, customer_pincode, items, total_amount)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, created_at`,
        [customer_name||null, customer_phone||null, customer_email||null, customer_city||null, customer_address||null, customer_pincode||null, JSON.stringify(items), total_amount||null]
      );
      const order = rows[0];

      // Send confirmation email (non-blocking)
      if (customer_email) {
        const trackUrl = `${SITE}/#/track?id=${order.id}&phone=${encodeURIComponent((customer_phone||'').replace(/\s/g,''))}`;
        const { html, text } = buildEmail({ order_id: order.id, customer_name, items, total_amount, status: 'confirmed', tracking_url: trackUrl });
        sendEmail(customer_email, `Order #${order.id} received — ${BRAND}`, html, text);
      }

      return res.status(201).json({ success: true, order_id: order.id, created_at: order.created_at });
    } catch (e) { return res.status(500).json({ error: e.message }); }
    finally { await client.end(); }
  }

  /* ---- PATCH /api/orders  (admin: update status) ---- */
  if (req.method === 'PATCH') {
    if (req.headers['authorization'] !== `Bearer ${process.env.ADMIN_SECRET}`)
      return res.status(401).json({ error: 'Unauthorized' });
    const { id, status } = req.body || {};
    const valid = ['pending','confirmed','processing','shipped','delivered','cancelled'];
    if (!id || !valid.includes(status)) return res.status(400).json({ error: 'Invalid id or status' });
    const client = getClient();
    try {
      await client.connect();
      await client.query('UPDATE orders SET status=$1 WHERE id=$2', [status, id]);

      // Send status update email
      if (STATUS_SUBJECT[status]) {
        const { rows } = await client.query('SELECT customer_email, customer_name, customer_phone, items, total_amount FROM orders WHERE id=$1', [id]);
        const o = rows[0];
        if (o?.customer_email) {
          const trackUrl = `${SITE}/#/track?id=${id}&phone=${encodeURIComponent((o.customer_phone||'').replace(/\s/g,''))}`;
          const { html, text } = buildEmail({ order_id: id, customer_name: o.customer_name, items: o.items, total_amount: o.total_amount, status, tracking_url: trackUrl });
          sendEmail(o.customer_email, `${STATUS_SUBJECT[status]} — Order #${id}`, html, text);
        }
      }

      return res.status(200).json({ success: true });
    } catch (e) { return res.status(500).json({ error: e.message }); }
    finally { await client.end(); }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
