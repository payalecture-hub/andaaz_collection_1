# Andaaz Collection — core project

This workspace's only project is the **Andaaz Collection** storefront in `andaaz/`
(handle `andaaz_collection_1`, WhatsApp **+91 84216 16883**), with its seller
console at `andaaz/seller.html`. The former 3D interior project was removed
completely on 2026-12-20.

## Run / publish

- Preview: `.freecode/preview.sh` serves `andaaz/` on `$PORT`.
- Published site: `wrangler.jsonc` → `assets.directory: "./andaaz"`.
- Ready-to-upload copy: `artifacts/andaaz-collection-site.zip` (index.html at root).
- Full notes: `AGENTS.md` and `andaaz/README.md`.

Catalogue rebuild sources live outside the published folder in `andaaz-source/`
(`node andaaz-source/tools/build-catalog.mjs [--no-img]`).
