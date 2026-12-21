import { Client } from 'pg';

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { customer_name, customer_phone, customer_city, items, total_amount } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items is required' });
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });

  try {
    await client.connect();
    const result = await client.query(
      `INSERT INTO orders (customer_name, customer_phone, customer_city, items, total_amount)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, created_at`,
      [customer_name || null, customer_phone || null, customer_city || null, JSON.stringify(items), total_amount || null]
    );
    return res.status(201).json({ success: true, order_id: result.rows[0].id, created_at: result.rows[0].created_at });
  } catch (err) {
    console.error('DB error:', err.message);
    return res.status(500).json({ error: 'Failed to save order' });
  } finally {
    await client.end();
  }
}
