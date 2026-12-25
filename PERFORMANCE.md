# Product loading

## Changes

- Public catalog reads no longer attach a bearer token. Logged-in visitors avoid the extra CORS preflight for these requests; mutations, cart, orders, profile and admin category reads retain authentication.
- Catalog responses survive reloads within the same browser tab using sessionStorage. Responses younger than 60 seconds are reused. Older responses, up to 30 minutes after expiry, display immediately while one shared request refreshes them. Successful admin edits clear both caches. Product details and checkout requests are not persisted.
- Storage is optional and bounded to 12 responses / 1 million serialized characters. Private browsing, quota failures and malformed entries do not prevent network loading.
- Best sellers are fetched only for an empty result instead of competing with the initial product list.
- MongoDB compound indexes cover active products ordered by date/popularity, category/popularity, customizable/date and flash-sale discount. These indexes need to exist in the deployed database; Mongoose normally creates them when autoIndex is enabled. Do not use syncIndexes to deploy this change, because it can remove other indexes.
- The browser can establish the API connection before Angular starts.

## 2026-12-25: page weight pass

Measured with production builds at 1440x900, DPR 1, empty cache, scrolled to the bottom. The live API and image CDN supplied the data. Values are compressed transfer sizes; "after" API values use the new backend code with a copy of the public catalog. Nothing in this section is live until both applications are deployed.

| Page | Before | After | After + icon migration |
| --- | --- | --- | --- |
| Home | 19.4 MB | 5.1 MB | 2.4 MB |
| Product list | 16.7 MB | 4.3 MB | 1.5 MB |
| Product detail (`snap-key`) | 5.9 MB | 1.3 MB | 1.3 MB |

| Item | Before | After |
| --- | --- | --- |
| `GET /categories` JSON (uncompressed) | 3.71 MB | about 3 KB |
| `GET /categories`, isolated local MongoDB, median of 15 | 88 ms | 7 ms |
| `GET /products/slug/:slug` with an inline category icon, same setup | 651 KB, 35 ms | 51 KB, 9 ms |
| Material Symbols font | 4.03 MB | 465 KB |
| Product images on the list page | 9.05 MB | 863 KB |
| Sidebar/footer logo and favicon / home logo | 670 KB / 794 KB | 14 KB / 62 KB |
| Initial JS + CSS (gzip) | 144.6 KB | 145.3 KB (unchanged in practice) |

- **Category icons.** Six categories store their icon as a 0.4-0.75 MB data URL inside MongoDB. The list now returns an absolute `/categories/:id/icon?v=<updatedAt>` URL for these, served with a one-year immutable cache. Editing a category changes the URL. The admin list still returns the stored value so that saving a form keeps it. The oversized response also exceeded the 1 MB session cache and emptied it on every page; catalog reload caching now works again.
- **Product detail / by ID** no longer include the category icon.
- **Images.** `cdnImage` / `cdnSrcset` (`frontend/src/app/shared/pipes/cdn-image.pipe.ts`) request WebP/AVIF at the displayed size from Cloudinary. Other hosts, SVG, GIF and already transformed URLs are untouched. The lightbox still opens the original. Each new size counts once towards the Cloudinary transformation quota.
- **Fonts.** Only the FILL axis of Material Symbols is requested; the CSS already fixed the other axes to their defaults. If a different icon weight or optical size is needed, add that axis in `index.html`. Vietnamese Noto Serif text no longer downloads the 186 KB latin-ext file.
- **Static caching.** Vercel sent `max-age=0` for everything. Hashed `chunk-/main-/styles-` files are now immutable, fonts are cached for 30 days, and logos/images for one day. A missing hashed file returns 404 instead of `index.html`, so HTML is never cached as JavaScript. Keep the two `vercel.json` files in step.
- **Not changed.** Cloudflare already compresses API responses with Brotli in front of Render, so no compression package was added. No index was added: the catalog has 37 products and the existing compound indexes cover its sort orders.

### Optional: move the icons to Cloudinary

The six icons are still 2.8 MB on a first visit, although they no longer block the category list and are cached afterwards. This command moves them to Cloudinary, where the page requests about 3 KB each. It also shrinks other responses that embed the icon, such as `/custom-studio/templates` (2.65 MB).

```
cd backend
npm run migrate:category-icons               # dry run: lists icons, changes nothing
npm run migrate:category-icons -- --apply    # writes a local JSON backup, uploads, updates MongoDB
```

It uses `MONGODB_URI` and the `CLOUDINARY_*` variables. It has been tested against an isolated database with a stub uploader, not run against the real one.

## Verify and deploy

Run `npm run test:catalog` and `npm run test:auth` in frontend, `npm run test:products` and `npm run test:catalog` in backend, then `npm run build` in both frontend and backend. Deploy both applications through the existing Vercel / Render deployment flow. Local edits alone do not change the public sites.

On 2026-10-19 a read-only probe of the existing deployed API (`/api/products?view=catalog&sort=popular&page=1&limit=12`) returned HTTP 200, 11,545 bytes, first byte in approximately 0.95 seconds. This is one observation of the existing deployment, not a before/after benchmark or evidence of cold-start latency.

In browser DevTools, compare the first visit, reload within 60 seconds, and reload after 60 seconds. The second visit should restore saved catalog data without a product request; the third should display saved data before the background refresh finishes. Change filters to verify each query has its own response. An empty/first-time browser tab still needs the backend.

## Render cold starts

On 2026-12-25 the first request to the deployed API took 31 seconds; the following ones took 0.6-1.3 seconds for the small catalog endpoints. The first figure is consistent with a sleeping instance waking up.

The deployed instance plan has not been verified. If it uses Render Free, Render documents that services sleep after 15 minutes without inbound traffic and need about one minute to start again: https://render.com/docs/free#spinning-down-on-idle . Client caching improves return visits but cannot eliminate that wait for a visitor with no saved data. To remove this source of first-visit latency, use an instance that remains running. No hosting plan or billing changes are made by this patch.
