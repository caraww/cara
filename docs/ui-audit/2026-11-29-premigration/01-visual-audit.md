# Visual audit — page by page

All widths below are CSS pixels. “Pass” means no horizontal scroll
(`scrollWidth <= clientWidth`), no clipped real text, and no overlapping
controls found in the DOM/screenshot. The only flagged “clipped” element was
`builder .page-title` (1 px, `position:absolute`), which is intentionally
screen-reader-only.

## Summary table

| Page | 360 | 375 | 768 | 1280 | Notes |
|---|---|---|---|---|---|
| `index.html` | Pass | Pass | Pass | Pass | Hero LCP was the only material visual-performance issue |
| `gallery.html` | Pass | Pass | Pass | Pass | Lightbox and carousel work; images are large but responsive |
| `builder.html` | Pass | Pass | Pass | Pass | First-tap dead zone on the canvas; empty cart CTA looked active |
| `upload.html` | Pass | Pass | Pass | Pass | Actions correctly disabled before a pattern; no progress text |
| `cart.html` | Pass | Pass | Pass | Pass | Empty and filled states both have a next step |
| `checkout.html` | Pass | Pass | Pass | Pass | Form is complete; trust block was only in the footer |
| `game.html` | Pass | Pass | Pass | Pass | No overflow; controls are compact but usable |
| `faq.html` / `about.html` | Pass | Pass | Pass | Pass | Long Persian copy wraps correctly |
| `sale.html` | Pass | Pass | Pass | Pass | Banner and countdown fit |
| `blog/index.html` | Pass | Pass | Pass | Pass | Editorial header is different by design; footer is shared |
| product page | Pass | Pass | Pass | Pass | Price and direct-checkout CTA are visible |
| `colors/` / `category/` | Pass | Pass | Pass | Pass | No clipped headings |

## Suspected issues: confirmed / rejected

### 1. Header and navigation

- **Confirmed already fixed in the tree:** all shop pages use the same
  `.sh` header with the same six items in the same order: گالری، طراحی دستبند،
  عکس به الگو، راهنما، سبد خرید، سفارش. The footer carries بازی/چالش/حساب کاربری.
- Mobile hamburger is 44×44 px, opens `#shNav`, closes with Escape and with an
  outside click. `aria-expanded` is correct.
- **Rejected as a bug:** `blog/index.html` uses `.feed-header` (brand mark and
  editorial heading) instead of the shop header. It is a separate editorial
  surface with a clear link home and the shared footer. Replacing it would be a
  redesign; it is recorded as an intentional inconsistency.
- **Rejected as a bug:** the unused `.menu-toggle` script mentioned in the brief
  is not present in the current `index.html`.

### 2. CSS consolidation

- **Confirmed, not changed:** `index.html` still carries a large inlined home
  bundle and several overlapping layers. This is a maintainability issue, not a
  visual break. A safe consolidation needs a separate, visual-diff-heavy PR;
  doing it inside this audit would risk the studio and checkout. See
  `03-technical-findings.md` for the file map and recommendation.

### 3. Footer

- **Confirmed already fixed:** `footer.sf` exists on index, gallery, builder,
  upload, cart, checkout, faq, about, sale, game, blog and product pages.
- **Confirmed gap:** checkout had the trust seal only in the footer, far from
  the pay button. Fixed with a compact `.pay-trust` block next to the form CTA.

### 4. Checkout

- **Confirmed:** استان، شهر، کدپستی (10 digits) and address exist; phone and
  postal errors are inline and associated with `aria-describedby`.
- **Confirmed:** order summary shows item price, shipping and grand total from
  the cart/config API. No prices were invented.
- **Confirmed:** terms and return-policy links are present above the pay button.
- **Confirmed gap:** no trust seal/support phone near the pay button. Fixed.
- **Confirmed good:** cart → checkout is a real flow; direct product checkout
  also works when `/api/work` returns the product.

### 5. Builder

- **Confirmed:** «متن به الگو» is a primary tab and «پالت رنگ» is labelled.
- **Confirmed bug:** the canvas starts as `visibility:hidden` and was only shown
  after `studio:change` or a **2500 ms** timeout. A first tap inside that window
  did nothing. Fixed by showing it on the next task (`setTimeout(..., 0)`).
- **Confirmed bug:** «افزودن به سبد» stayed visually active with zero beads.
  Fixed with `aria-disabled`, dimming and removal from the tab order.
- **Confirmed:** price row is visible by default; it fills from `/api/config`.
  With the API unavailable it remains «—», which is an API-state, not a layout
  bug. The production Worker supplies the value.
- **Confirmed accessibility bug:** `#gridWrap` is a scrollable region without a
  keyboard focus target. Fixed with `tabindex="0"`, `role="region"` and a label.
- **Confirmed:** tool rail uses icon-only buttons with visible labels for the
  main text/palette actions; touch users are not forced to hover. The old
  “right-click = eraser” hint is not shown as the only instruction.

### 6. Upload

- **Confirmed already fixed:** «ویرایشش کن» / «ادامه سفارش» start disabled and
  enable after a pattern exists; crop controls are hidden until an upload.
- **Confirmed:** «یه عکس انتخاب کن» and «عکس بگیر» (`capture="environment"`)
  are present on mobile; the drop area and camera button both open a file
  chooser.
- **Confirmed:** «تنظیمات پیشرفته» is a closed `<details>` by default.
- **Confirmed gap:** conversion had no visible progress state. Fixed with a
  status message while the synchronous converter runs.

### 7. Homepage conversion

- **Confirmed already fixed:** starting price «دستبندها از ۷۰۰٬۰۰۰ تومان شروع
  می‌شه» and three trust points (handmade, ≤7 days, secure payment/post) are
  near the hero CTA.
- **Confirmed already fixed:** the Black-Friday banner is rendered on index via
  the shared sale layer.
- **Confirmed already fixed:** the SEO link dump is inside
  `<details class="sf__links">` in the footer.
- **Rejected as a bug:** the truncated name «و من یتق ..» is not present in the
  current tree; the product name is complete in the generated product pages.

### 8. Copy

- `grep` over active HTML/JS found no remaining «میبافم»، «دونه های» or «میشه»
  in user-facing copy. The English eyebrow is not present in the current
  homepage. The hard-coded «۹ روز مونده» fallback is not rendered without JS.
- **Rejected as a bug:** matches in `docs/archive/` are historical records and
  were not edited.

### 9. Performance and graphics

- **Confirmed:** the weaving videos had `autoplay` + `preload="metadata"` and
  started downloading two large MP4s on the homepage. They now use
  `preload="none"`, `data-src`, posters, width/height and a shared
  `IntersectionObserver` loader (`js/lazy-video.js`).
- **Confirmed:** the hero carousel replaced its static first card with a random
  card at runtime, so the LCP image was not discoverable in the initial HTML.
  The first static card is now preserved and keeps `fetchpriority="high"`;
  thumbnails now reuse the responsive `srcset`.
- **Confirmed:** `index.html` Lighthouse mobile went from **72 → 92**
  performance; LCP **5.7 s → 2.4 s**.
- **Not changed:** PNG logos and the GIF banner were not converted in this
  pass; they are already served as WebP/AVIF on the pages inspected. This is
  recorded as remaining work if a full asset conversion is desired.

### 10. Theme and contrast

- Light/dark theme applies on the audited pages and the toggle is visible.
- `axe-core` found **0 WCAG A/AA violations** after the builder focus fix in
  both themes on index, gallery, checkout, upload and builder.
- Gold `#b8975a` text was checked on light surfaces; no contrast failure was
  reported by axe for the rendered text. Decorative gold rules are not text.

### 11. Analytics and consent

- GTM is loaded with the same delayed pattern on the audited pages; no stray
  gtag stub was found in the active HTML.
- A minimal consent banner exists (`js/consent.js`). Not changed in this pass.

### 12. SEO data

- Product JSON-LD already contains `offers` with `price`, `priceCurrency` and
  `availability`. The gallery page links products; generated product pages are
  built by `tools/build-works.js`.
- `<meta name="keywords">` was not found in the audited pages.
- `sitemap.xml` includes bracelet and color URLs; verify again after the next
  content build. Not changed in this pass.

## Additional visual bugs found

1. **Builder first-tap dead zone** (2.5 s) — fixed.
2. **Builder empty-pattern CTA** — fixed.
3. **Builder grid scroll region not keyboard-focusable** — fixed.
4. **Upload conversion had no progress/disabled feedback** — fixed.
5. **Checkout trust seal was far from the pay button** — fixed.
6. **Homepage LCP was hidden behind runtime hero replacement** — fixed.
7. **Two homepage videos downloaded eagerly** — fixed.
