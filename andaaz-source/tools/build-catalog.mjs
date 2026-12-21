/* ============================================================
   Andaaz Collection — catalog builder
   Lives OUTSIDE the published site (andaaz-source/). Reads the raw product
   feeds (andaaz-source/data/products.raw.json + coll-*.json), cleans the
   titles, downloads product photos into andaaz/assets/img/products/ and
   writes andaaz/data/catalog.js (the only data file the site ships).

   node andaaz-source/tools/build-catalog.mjs            rebuild everything
   node andaaz-source/tools/build-catalog.mjs --no-img   skip photo downloads
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');                       // andaaz-source/ (feeds + this script, NOT published)
const DATA = path.join(ROOT, 'data');
const SITE = path.join(ROOT, '..', 'andaaz');             // andaaz/ (the published static site)
const IMG_DIR = path.join(SITE, 'assets/img/products');
const NO_IMG = process.argv.includes('--no-img');
const PER_PRODUCT = 3;          // photos kept per product
const IMG_W = 640;              // stored width in px

fs.mkdirSync(IMG_DIR, { recursive: true });

/* ---------- collections to surface (order = display order) ---------- */
const COLLECTIONS = [
  { handle: 'jacket',                           title: 'Best Sellers',        blurb: 'The jackets everyone is racing for.' },
  { handle: 'premium-embroidery-jacket',        title: 'Embroidery Jackets',  blurb: 'Heavyweight shells, stitched motorsport crests.' },
  { handle: 'leather-jacket',                   title: 'Leather Jackets',     blurb: 'Full-grain attitude for the night run.' },
  { handle: 'puffer-jacket',                    title: 'Puffer Jackets',      blurb: 'Oversized volume, track-day graphics.' },
  { handle: 'boxy-cropped-faux-leather-jacket', title: 'Boxy Faux Leather',   blurb: 'Cropped, boxy and built to be seen.' },
  { handle: 'cny-jackets',                      title: 'CNY Suede Jackets',   blurb: 'Premium suede in six statement shades.' },
  { handle: 'hoodie',                           title: 'Hoodies',             blurb: 'Puff-print and heavyweight fleece.' },
  { handle: 'trackpant',                        title: 'Trackpants & Baggy',  blurb: 'Straight-fit baggy pants and zip-cuff trackies.' },
  { handle: 'aesthetic-cargo',                  title: 'Cargo Pants',         blurb: 'Utility pockets, relaxed fits.' },
  { handle: 't-shirt',                          title: 'T-Shirts',            blurb: 'Motorsport tees and polos.' },
];

/* ---------- title cleanup: strip the old store's name, keep the product name ---------- */
function cleanTitle(t) {
  let s = ' ' + t + ' ';
  // remove "by stylestitch", "| stylestitch", "l stylestitch", "– stylestitch", "(Stylestitch)" etc.
  s = s.replace(/\s*[|l\-–—]?\s*(?:by\s+)?style\s*stitch(?:\.in)?\s*/gi, ' ');
  s = s.replace(/\s+\bTSF\b\s*$/i, '');
  s = s.replace(/\s+/g, ' ').trim();
  // tidy dangling separators
  s = s.replace(/^[\s|,;:–—-]+|[\s|,;:–—-]+$/g, '');
  // collapse doubled words like "Jacket Jacket"
  s = s.replace(/\b(\w+)\s+\1\b/gi, '$1');
  return s;
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);

/* public URL handle for the Andaaz catalogue: same product, without the old store's name or copy suffixes */
function cleanHandle(h) {
  let s = h.toLowerCase();
  s = s.replace(/-+(?:by-)?styl(e*)stitch(?=-|$)/g, '');
  s = s.replace(/-+(?:l|copy)(?=-|$)/g, '');
  s = s.trim().replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/g, '');
  return s || 'piece';
}

/* ---------- read raw feed ---------- */
const raw = JSON.parse(fs.readFileSync(path.join(DATA, 'products.raw.json'), 'utf8')).products;
const memberships = new Map();             // collection handle -> [product handle]
for (const c of COLLECTIONS) {
  const f = path.join(DATA, `coll-${c.handle}.json`);
  if (!fs.existsSync(f)) { console.warn('missing collection file', f); continue; }
  const list = JSON.parse(fs.readFileSync(f, 'utf8')).products;
  memberships.set(c.handle, list.map((p) => p.handle));
}

/* ---------- normalise products ---------- */
const products = [];
const handleMap = new Map();               // feed handle -> public Andaaz handle
const usedHandles = new Set();
const fileRenames = [];                    // old photo names -> new public photo names
for (const p of raw) {
  const v0 = p.variants[0] || {};
  const price = Math.round(parseFloat(v0.price || '0'));
  if (!price) continue;                                    // skip "Partial Payment" placeholder variants
  const compare = v0.compare_at_price ? Math.round(parseFloat(v0.compare_at_price)) : 0;
  const sizes = [];
  if ((p.options[0]?.name || 'Size') === 'Size') {
    for (const v of p.variants) if (v.option1 && !sizes.includes(v.option1)) sizes.push(v.option1);
  }
  const title = cleanTitle(p.title);
  let handle = cleanHandle(p.handle);
  for (let n = 2; usedHandles.has(handle); n++) handle = `${cleanHandle(p.handle).slice(0, 66)}-${n}`;
  usedHandles.add(handle);
  handleMap.set(p.handle, handle);
  products.push({
    id: String(p.id),
    handle,
    title,
    short: slug(title).replace(/-/g, ' '),
    type: (p.product_type || '').trim() || 'Apparel',
    tags: p.tags || [],
    price,
    compare: compare > price ? compare : 0,
    sizes: sizes.length ? sizes : ['Free Size'],
    images: (p.images || []).slice(0, PER_PRODUCT).map((im, i) => ({
      remote: im.src,                       // only used while building; not shipped in the catalogue
      local: `assets/img/products/${slug(handle)}-${i + 1}.jpg`,
      ...(slug(handle) !== slug(p.handle) ? { legacy: `assets/img/products/${slug(p.handle)}-${i + 1}.jpg` } : {}),
    })),
    published: p.published_at,
  });
}

/* photos downloaded under the old feed names are renamed to match the public handle once */
for (const p of products) {
  for (const im of p.images) {
    if (!im.legacy) continue;
    const from = path.join(SITE, im.legacy), to = path.join(SITE, im.local);
    if (fs.existsSync(from) && !fs.existsSync(to)) { fs.renameSync(from, to); fileRenames.push(im.legacy); }
    delete im.legacy;
  }
}
if (fileRenames.length) console.log(`photos: renamed ${fileRenames.length} files to public product handles`);

/* ---------- download photos (skip ones already on disk) ---------- */
async function dl(url, file) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error('http ' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) throw new Error('too small');
  fs.writeFileSync(file, buf);
}
async function pool(items, limit, fn) {
  let i = 0, ok = 0, fail = 0;
  const workers = Array.from({ length: limit }, async () => {
    while (i < items.length) {
      const it = items[i++];
      try { await fn(it); ok++; } catch (e) { fail++; console.warn('  ! failed', it.local || it, e.message); }
    }
  });
  await Promise.all(workers);
  return { ok, fail };
}

if (!NO_IMG) {
  const jobs = [];
  for (const p of products) {
    for (const im of p.images) jobs.push(im);
  }
  // resume: only fetch the missing ones
  const missing = jobs.filter((j) => !fs.existsSync(path.join(SITE, j.local)));
  console.log(`photos: ${jobs.length} referenced · ${jobs.length - missing.length} already on disk · ${missing.length} to fetch`);
  const t0 = Date.now();
  const r = await pool(missing, 8, (im) => dl(`${im.remote}${im.remote.includes('?') ? '&' : '?'}width=${IMG_W}`, path.join(SITE, im.local)));
  console.log(`photos: fetched ${r.ok}, failed ${r.fail} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
for (const p of products) {
  for (const im of p.images) {
    im.src = fs.existsSync(path.join(SITE, im.local)) ? im.local : im.remote;
    delete im.remote;                      // the shop's own copy is shipped; the source CDN link is not
  }
}

/* ---------- collections ---------- */
const byHandle = new Map(products.map((p) => [p.handle, p]));
const collections = COLLECTIONS.map((c) => ({
  handle: c.handle,
  title: c.title,
  blurb: c.blurb,
  items: (memberships.get(c.handle) || []).map((h) => handleMap.get(h)).filter((h) => byHandle.has(h)),
})).filter((c) => c.items.length);
collections.push({ handle: 'sale', title: 'On Sale', blurb: 'Marked-down heat — while stock lasts.', items: products.filter((p) => p.compare > p.price).map((p) => p.handle), virtual: true });
collections.push({ handle: 'all', title: 'Shop All', blurb: 'Every piece in the Andaaz Collection wardrobe.', items: products.map((p) => p.handle), virtual: true });

/* collection cover = first product photo of its first item */
for (const c of collections) {
  const p = byHandle.get(c.items[0]);
  c.cover = p ? p.images[0]?.src : null;
  c.count = c.items.length;
}

/* order: newest first for "all", otherwise keep the store's ordering */
const catalog = { builtAt: new Date().toISOString(), collections, products };
const catalogJS = '/* generated by andaaz-source/tools/build-catalog.mjs — do not edit by hand */\nwindow.ANDRAAZ_CATALOG = ' + JSON.stringify(catalog) + ';\n';
fs.writeFileSync(path.join(DATA, 'catalog.json'), JSON.stringify(catalog));
fs.writeFileSync(path.join(DATA, 'catalog.js'), catalogJS);
fs.mkdirSync(path.join(SITE, 'data'), { recursive: true });
fs.writeFileSync(path.join(SITE, 'data', 'catalog.js'), catalogJS);     // the only data file shipped with the site
console.log(`catalog: ${products.length} products · ${collections.length} collections · images kept ${products.reduce((n, p) => n + p.images.length, 0)}`);
for (const c of collections) console.log(`  ${String(c.count).padStart(2)}  ${c.title.padEnd(22)} #/c/${c.handle}`);
