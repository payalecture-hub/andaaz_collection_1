# Andaaz Collection — standalone storefront

This folder is a complete, self-contained static website (no build step, no server code).
This folder is the core project of the workspace.

## Run locally
Open `index.html` in a browser, or serve the folder:

    python3 -m http.server 8080 --directory .

## Publish as its own site
Upload the contents of this folder (or `artifacts/andaaz-collection-site.zip`, which has
`index.html` at its root) as a new static site. No environment variables or secrets are needed.

## Before going live
- `config.js`: WhatsApp/phone are set to the shop number `+91 84216 16883` (`918421616883`). Still set a real `email` if you want one shown.
- `js/home.js`: the `REVIEWS` array at the top is demo copy — replace it with real customer reviews
  or remove the section.
- Check the hero slides and copy in `config.js`, and the text in `js/views.js` (`docsHTML`).

## Seller console (`seller.html`)

Open `seller.html` (or the **Seller login** link in the shop footer / mobile menu). The first visit asks you to create a local seller passcode; after that you sign in with your name/email + passcode. From the console you can:

- **Dashboard** — live/draft products, units, stock value, low/out-stock alerts.
- **Products** — add/edit/delete products, photos (up to 3), prices, collections, and publish or move to draft.
- **Stock** — set the quantity for every size with steppers; 0 shows as sold out in the shop.
- **Settings** — export a backup, download `catalog.js`, import a file, change your passcode.

Everything is saved **in that browser only** (localStorage). To make your changes live for every customer: in the console go to **Settings → Download catalog.js**, replace the contents of `data/catalog.js` in this folder with the downloaded file, then republish the site. Until you do that, only the browser you used will show the changes.

## How it works
- Hash routes: `#/`, `#/c/<handle>`, `#/p/<handle>`, `#/wishlist`, `#/page/<slug>`.
- Bag, wishlist and newsletter signups are stored in the visitor's browser (localStorage) only.
- Checkout opens WhatsApp with the bag contents pre-filled; there is no payment gateway.
- Products and photos live in `data/catalog.js` and `assets/img/products/`; rebuild them with
  `node tools/build-catalog.mjs` from the raw feeds in `data/`.
