import pkg from 'pg';
import { Resend } from 'resend';
const { Client } = pkg;

function getClient() {
  return new Client({ connectionString: process.env.DATABASE_URL });
}

const BRAND = 'Andaaz Collection';
const SITE  = 'https://andaaz-collection-1.vercel.app';
const FROM  = `${BRAND} <orders@andaazcollection.in>`;

const STATUS_SUBJECT = {
  confirmed:  'Your order is confirmed ✅',
  processing: 'Your order is being packed 📦',
  shipped:    'Your order is on its way 🚚',
  delivered:  'Your order has been delivered 🎉',
  cancelled:  'Update on your order',
};
const STATUS_MSG = {
  confirmed:  'Great news — your order has been confirmed and we\'re getting it ready.',
  processing: 'Your order is being packed and will ship very soon.',
  shipped:    'Your order has been dispatched and is on its way to you. Expect delivery in 1–3 days.',
  delivered:  'Your order has been delivered! We hope you love your new piece.',
  cancelled:  'Your order has been cancelled. If you have any questions, please reach out to us on WhatsApp.',
};

function orderEmailHTML({ order_id, customer_name, items, total_amount, status, tracking_url }) {
  const parsedItems = Array.isArray(items) ? items : JSON.parse(items || '[]');
  const firstName = (customer_name || 'there').split(' ')[0];
  const itemsHTML = parsedItems.map(i => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #f0f0ee;font-size:14px">${escHtml(i.title || i.handle)}</td>
      <td style="padding:8px 0;border-bottom:1px solid #f0f0ee;font-size:14px;color:#888">Size ${escHtml(i.size)} × ${i.qty}</td>
      <td style="padding:8px 0;border-bottom:1px solid #f0f0ee;font-size:14px;text-align:right;font-weight:600">₹${Number((i.price||0)*(i.qty||1)).toLocaleString('en-IN')}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f3;padding:32px 16px">
  <tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08)">
      <!-- header -->
      <tr><td style="background:#0d0d0d;padding:24px 32px;text-align:center">
        <div style="color:#fff;font-size:11px;letter-spacing:.18em;text-transform:uppercase;margin-bottom:2px">ANDAAZ</div>
        <div style="color:#fff;font-size:11px;letter-spacing:.18em;text-transform:uppercase">COLLECTION</div>
      </td></tr>
      <!-- body -->
      <tr><td style="padding:28px 32px">
        <p style="margin:0 0 6px;font-size:20px;font-weight:700">Hi ${escHtml(firstName)}!</p>
        <p style="margin:0 0 20px;font-size:15px;color:#555">${escHtml(STATUS_MSG[status] || 'Here\'s an update on your order.')}</p>

        <!-- order ID badge -->
        <div style="background:#f7f7f5;border-radius:8px;padding:12px 16px;margin-bottom:20px;display:inline-block">
          <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.08em">Order</span>
          <span style="font-size:18px;font-weight:750;margin-left:8px">#${order_id}</span>
        </div>

        <!-- items table -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px">
          ${itemsHTML}
          <tr>
            <td colspan="2" style="padding:10px 0 0;font-weight:700;font-size:14px">Total</td>
            <td style="padding:10px 0 0;text-align:right;font-weight:700;font-size:14px">₹${Number(total_amount||0).toLocaleString('en-IN')}</td>
          </tr>
        </table>

        <!-- track button -->
        <div style="text-align:center;margin:24px 0">
          <a href="${tracking_url}" style="display:inline-block;background:#0d0d0d;color:#fff;text-decoration:none;padding:13px 28px;border-radius:8px;font-weight:650;font-size:14px">Track your order</a>
        </div>

        <p style="margin:0;font-size:13px;color:#888;text-align:center">Questions? Reply to this email or <a href="https://wa.me/918421616883" style="color:#0d0d0d">chat on WhatsApp</a>.</p>
      </td></tr>
      <!-- footer -->
      <tr><td style="background:#f7f7f5;padding:16px 32px;text-align:center;font-size:12px;color:#aaa">
        © ${new Date().getFullYear()} ${BRAND} · <a href="${SITE}" style="color:#aaa">Visit store</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

function escHtml(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function sendEmail(to, subject, html) {
  if (!process.env.RESEND_API_KEY || !to || !to.includes('@')) return;
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({ from: FROM, to, subject, html });
  } catch (e) {
    console.error('Email send failed:', e.message);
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
        sendEmail(
          customer_email,
          `Order #${order.id} received — ${BRAND}`,
          orderEmailHTML({ order_id: order.id, customer_name, items, total_amount, status: 'confirmed', tracking_url: trackUrl })
        );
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

      // Send status update email if applicable
      if (STATUS_SUBJECT[status]) {
        const { rows } = await client.query('SELECT customer_email, customer_name, customer_phone, items, total_amount FROM orders WHERE id=$1', [id]);
        const o = rows[0];
        if (o?.customer_email) {
          const trackUrl = `${SITE}/#/track?id=${id}&phone=${encodeURIComponent((o.customer_phone||'').replace(/\s/g,''))}`;
          sendEmail(
            o.customer_email,
            `${STATUS_SUBJECT[status]} — Order #${id}`,
            orderEmailHTML({ order_id: id, customer_name: o.customer_name, items: o.items, total_amount: o.total_amount, status, tracking_url: trackUrl })
          );
        }
      }

      return res.status(200).json({ success: true });
    } catch (e) { return res.status(500).json({ error: e.message }); }
    finally { await client.end(); }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
