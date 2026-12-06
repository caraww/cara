# Fixes applied in this branch

All changes are UI/markup/CSS/UI-JS only. No payment, palette, pattern or
photo-to-pattern algorithm was changed.

## 1. Builder: first tap and empty CTA

| File | Change |
|---|---|
| `builder.html` | `setTimeout(show, 2500)` → `setTimeout(show, 0)`; `#gridWrap` gets `tabindex="0"`, `role="region"` and an accessible label. |
| `js/builder.js` | `syncCartCtas(total)` disables/enables `#addDesignToCart` and `#mbNext` from `summary()`. |
| `css/builder-studio.css` | `.is-disabled` style for the two CTAs. |

Cache tokens: `builder.js?v=20261207-cta1`,
`builder-studio.css?v=20261207-labels2`.

## 2. Upload: visible conversion progress

| File | Change |
|---|---|
| `js/upload.js` | Renamed the converter to `convertNow()`; added `convert()` wrapper with re-entry guard and «دارم عکس رو به الگو تبدیل می‌کنم…» before the 30 ms yield. |

Cache token: `upload.js?v=20261207-progress1`.

## 3. Checkout: trust next to the pay button

| File | Change |
|---|---|
| `checkout.html` | `.pay-trust` after `#pay`: Enamad seal, support phone, «پرداخت امن · ارسال با پست». |
| `css/content-blocks.css` | `.pay-trust` layout + dark-theme colors. |

Cache token: `content-blocks.css?v=20261207-paytrust1` on checkout and cart.

## 4. Homepage performance

| File | Change |
|---|---|
| `index.html` | Videos: `autoplay`/`preload="metadata"` → `preload="none"`, `data-lazy-video`, `<source data-src>`; old inline video observer replaced with `js/lazy-video.js`. |
| `js/lazy-video.js` | New IntersectionObserver loader; poster stays, video loads when near viewport. |
| `js/hero-stage.js` | Preserve the static first card (LCP), append shuffled rest, set `fetchPriority` and responsive thumbnail `srcset`. |

Cache tokens: `hero-stage.js?v=20261207-lcp2`, `lazy-video.js?v=1`.

## 5. Verification commands

```bash
node tools/asset-versions.js check --no-git
node tools/sync-valid.js index.js --check   # palette not touched; still passes
npm run build
```

Playwright checks:

- Gallery → lightbox → next → add to cart → cart → checkout → invalid phone →
  invalid postal → valid submit → mocked `/api/create-payment`.
- Builder at 300 ms: `#grid` visible, one bead placed, CTA enabled only after
  the bead.
- Upload: sample PNG → progress message → `#out` visible → edit enabled.
- Mobile nav: open, Escape, outside click.
- Overflow at 360/375/768/1280.

Lighthouse mobile:

| Page | Before | After |
|---|---|---|
| index | Perf 72, A11y 100, LCP 5.7 s | **Perf 92, A11y 100, LCP 2.4 s** |
| gallery | Perf 92, A11y 100, LCP 2.1 s | Perf 92, A11y 100, LCP 2.1 s |

`axe-core` (WCAG 2 A/AA) in light and dark, 10 views: **0 violations**.

## 6. Screenshots

Full-page before/after at 375, 768 and 1280:

- `before-index.html-375.webp` / `after-index.html-375.webp`
- `before-gallery.html-375.webp` / `after-gallery.html-375.webp`
- `before-builder.html-375.webp` / `after-builder.html-375.webp`
- `before-upload.html-375.webp` / `after-upload.html-375.webp`
- `before-checkout.html-375.webp` / `after-checkout.html-375.webp`
- `before-cart.html-375.webp` / `after-cart.html-375.webp`
- `before-game.html-375.webp` / `after-game.html-375.webp`
- same set at `-768.webp` and `-1280.webp`.

The `before-*` set is from a clean worktree at `de61589d`; `after-*` is the
current working tree. External resources were blocked for repeatable captures.

## 7. Intentionally not done

- **CSS consolidation** of the 12 home layers: high-risk refactor, separate PR.
- **PNG logo/GIF conversion:** the inspected pages already use WebP/AVIF for
  hero and product images; a global asset conversion should be its own change.
- **Blog editorial header:** deliberate design difference, not a shared-header
  bug.
- **Real payment / Telegram login:** blocked by credentials and safety; only
  mocked UI paths were tested.
