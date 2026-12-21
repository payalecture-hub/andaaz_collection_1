/* ============================================================
   Andaaz Collection — store settings
   Edit this one file to change the shop's name, contact details,
   WhatsApp ordering number and shipping rules.
   ============================================================ */
window.ANDRAAZ_CONFIG = {
  brand: 'Andaaz Collection',
  wordmarkTop: 'ANDAAZ',
  wordmarkBottom: 'COLLECTION',
  handle: 'andaaz_collection_1',

  /* ---- contact & ordering (replace the placeholders with the shop's real details) ---- */
  whatsapp: '918421616883',                         // WhatsApp number with country code, digits only
  instagram: 'https://www.instagram.com/andaaz_collection_1/',
  email: 'hello@andaazcollection.in',               // placeholder
  phone: '+91 84216 16883',

  /* ---- money & delivery ---- */
  currency: '₹',
  freeShipOver: 999,                                // prepaid orders over this amount ship free
  shippingFee: 99,
  codNote: 'Cash on delivery available',

  /* ---- home page hero slides (product handles from data/catalog.js) ---- */
  hero: [
    { product: 'f1-porsche-embroidery-unisex-racing-jacket', kicker: 'New drop · Embroidery', title: 'Race the streets.', sub: 'Heavyweight shells with stitched motorsport crests. Built to be seen, made to last.', cta: 'Shop jackets', href: '#/c/premium-embroidery-jacket' },
    { product: 'f1-bmw-parachute-puffer-jacket', kicker: 'Puffer season', title: 'Winter, but louder.', sub: 'Oversized volume, track-day graphics and warmth that actually shows up.', cta: 'Shop puffers', href: '#/c/puffer-jacket' },
    { product: 'cny-inspired-premium-suede-jacket', kicker: 'CNY suede capsule', title: 'Suede, but make it festive.', sub: 'Six statement shades in premium suede. The jacket the whole group chat asks about.', cta: 'Shop the capsule', href: '#/c/cny-jackets' },
  ],
};
