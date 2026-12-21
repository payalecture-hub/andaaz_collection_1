import pkg from 'pg';
const { Client } = pkg;

function getClient() {
  return new Client({ connectionString: process.env.DATABASE_URL });
}
function auth(req) {
  return req.headers['authorization'] === `Bearer ${process.env.ADMIN_SECRET}`;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();

  /* Public GET — storefront catalogue */
  if (req.method === 'GET') {
    const client = getClient();
    try {
      await client.connect();
      const { rows } = await client.query(`SELECT * FROM products WHERE active=true ORDER BY sort_order ASC, created_at DESC`);
      return res.status(200).json(rows);
    } catch (e) { return res.status(500).json({ error: e.message }); }
    finally { await client.end(); }
  }

  if (!auth(req)) return res.status(401).json({ error: 'Unauthorized' });

  /* POST — create product */
  if (req.method === 'POST') {
    const { title, type, sku, price, compare, sizes, stock, images, collections, tags, description, active } = req.body || {};
    if (!title || !price) return res.status(400).json({ error: 'title and price required' });
    const handle = title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'') + '-' + Date.now().toString(36);
    const client = getClient();
    try {
      await client.connect();
      const { rows } = await client.query(
        `INSERT INTO products (handle,title,type,sku,price,compare,sizes,stock,images,collections,tags,description,active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
        [handle,title,type||'Apparel',sku||null,price,compare||0,JSON.stringify(sizes||[]),JSON.stringify(stock||{}),
         JSON.stringify(images||[]),JSON.stringify(collections||[]),JSON.stringify(tags||[]),description||null,active!==false]
      );
      return res.status(201).json(rows[0]);
    } catch (e) { return res.status(500).json({ error: e.message }); }
    finally { await client.end(); }
  }

  /* PUT — update product */
  if (req.method === 'PUT') {
    const { id, ...fields } = req.body || {};
    if (!id) return res.status(400).json({ error: 'id required' });
    const allowed = ['title','type','sku','price','compare','sizes','stock','images','collections','tags','description','active','sort_order'];
    const sets = [], vals = [];
    allowed.forEach((k) => {
      if (k in fields) {
        vals.push(typeof fields[k] === 'object' ? JSON.stringify(fields[k]) : fields[k]);
        sets.push(`${k}=$${vals.length}`);
      }
    });
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(id);
    const client = getClient();
    try {
      await client.connect();
      const { rows } = await client.query(`UPDATE products SET ${sets.join(',')} WHERE id=$${vals.length} RETURNING *`, vals);
      return res.status(200).json(rows[0]);
    } catch (e) { return res.status(500).json({ error: e.message }); }
    finally { await client.end(); }
  }

  /* DELETE — delete product */
  if (req.method === 'DELETE') {
    const { id } = req.body || {};
    if (!id) return res.status(400).json({ error: 'id required' });
    const client = getClient();
    try {
      await client.connect();
      await client.query('DELETE FROM products WHERE id=$1', [id]);
      return res.status(200).json({ success: true });
    } catch (e) { return res.status(500).json({ error: e.message }); }
    finally { await client.end(); }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
