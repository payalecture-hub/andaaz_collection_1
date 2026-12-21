import pkg from 'pg';
const { Client } = pkg;

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { id, phone } = req.query;
  if (!id || !phone) return res.status(400).json({ error: 'Order ID and phone required' });

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    const { rows } = await client.query(
      'SELECT id, created_at, status, items, total_amount, customer_name, customer_city FROM orders WHERE id=$1 AND customer_phone=$2',
      [Number(id), String(phone).replace(/\s/g,'')]
    );
    if (!rows.length) return res.status(404).json({ error: 'Order not found. Check your order ID and phone number.' });
    return res.status(200).json(rows[0]);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  } finally {
    await client.end();
  }
}
