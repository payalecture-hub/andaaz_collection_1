import pkg from 'pg';
const { Client } = pkg;

function getClient() {
  return new Client({ connectionString: process.env.DATABASE_URL });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();

  /* ---- GET /api/orders  (admin: list orders) ---- */
  if (req.method === 'GET') {
    const auth = req.headers['authorization'];
    if (auth !== `Bearer ${process.env.ADMIN_SECRET}`) return res.status(401).json({ error: 'Unauthorized' });
    const client = getClient();
    try {
      await client.connect();
      const { rows } = await client.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 500');
      return res.status(200).json(rows);
    } catch (e) {
      return res.status(500).json({ error: e.message });
    } finally { await client.end(); }
  }

  /* ---- POST /api/orders  (storefront: place order) ---- */
  if (req.method === 'POST') {
    const { customer_name, customer_phone, customer_city, customer_address, customer_pincode, items, total_amount } = req.body || {};
    if (!items || !Array.isArray(items) || items.length === 0)
      return res.status(400).json({ error: 'items required' });
    const client = getClient();
    try {
      await client.connect();
      const { rows } = await client.query(
        `INSERT INTO orders (customer_name, customer_phone, customer_city, customer_address, customer_pincode, items, total_amount)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, created_at`,
        [customer_name||null, customer_phone||null, customer_city||null, customer_address||null, customer_pincode||null, JSON.stringify(items), total_amount||null]
      );
      return res.status(201).json({ success: true, order_id: rows[0].id, created_at: rows[0].created_at });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    } finally { await client.end(); }
  }

  /* ---- PATCH /api/orders  (admin: update status) ---- */
  if (req.method === 'PATCH') {
    const auth = req.headers['authorization'];
    if (auth !== `Bearer ${process.env.ADMIN_SECRET}`) return res.status(401).json({ error: 'Unauthorized' });
    const { id, status } = req.body || {};
    const valid = ['pending','confirmed','processing','shipped','delivered','cancelled'];
    if (!id || !valid.includes(status)) return res.status(400).json({ error: 'Invalid id or status' });
    const client = getClient();
    try {
      await client.connect();
      await client.query('UPDATE orders SET status=$1 WHERE id=$2', [status, id]);
      return res.status(200).json({ success: true });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    } finally { await client.end(); }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
