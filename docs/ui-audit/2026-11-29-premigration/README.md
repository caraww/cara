# Pre-migration UI/UX audit — 2026-11-29

Scope: static pages in `caraw/cara` (Persian RTL, GitHub Pages) plus the
Cloudflare Worker API boundary. Audit performed on the working tree
(`pre-migration/stabilization`) against `de61589d` as the baseline.

## Method

- Playwright 1.65 + system Chromium.
- Viewports: **360, 375, 768, 1280 px** (360 used for the overflow gate;
  375/768/1280 captured for before/after).
- Pages: index, gallery, builder, upload, cart, checkout, game, faq, about,
  sale, blog index, product page, colors/category pages.
- Checks: horizontal overflow (`scrollWidth`), clipped RTL headings, visible
  controls, console/page errors, keyboard/Escape/outside-click, `axe-core`
  WCAG 2 A/AA in light and dark, Lighthouse mobile.
- The local static server has no Worker, so `/api/*` was mocked for the
  checkout and cart journeys. No real payment was created.
- External requests (GTM, Clarity, Enamad) were blocked for repeatable
  screenshots; the production Enamad seal is loaded from the official host.

## Baseline results

| Check | Baseline |
|---|---|
| Horizontal scroll at 360 px | 0 real cases on audited pages |
| Clipped RTL text | 0 real cases (builder `h1` is intentionally 1 px, screen-reader-only) |
| `axe-core` WCAG A/AA (10 views) | 1 violation: builder `#gridWrap` scrollable region not focusable |
| Lighthouse index (mobile) | Performance **72**, Accessibility **100**, LCP 5.7 s, TBT 220 ms |
| Lighthouse gallery (mobile) | Performance **92**, Accessibility **100**, LCP 2.1 s, TBT 240 ms |
| Guest gallery → cart → checkout | Passed with mocked cart/API |
| Builder → cart | Passed only after the canvas became visible; CTA stayed active with an empty pattern |
| Upload → pattern | Passed; no progress state during conversion |
| Real payment / Telegram / account | **Not tested** (no safe sandbox / credentials) |

## After the fixes in this branch

| Check | After |
|---|---|
| Lighthouse index | Performance **92**, Accessibility **100**, LCP **2.4 s**, TBT 190 ms, CLS 0 |
| Lighthouse gallery | Performance **92**, Accessibility **100**, LCP 2.1 s, TBT 250 ms, CLS 0 |
| `axe-core` WCAG A/AA (light + dark, 10 views) | **0 violations** |
| Horizontal scroll at 360/375/768/1280 | 0 (same result as baseline) |
| Builder first click | Canvas is visible immediately; a bead is placed on the first tap |
| Builder empty CTA | Disabled (`aria-disabled=true`, dimmed, not focusable) until a bead exists |
| Upload conversion | Shows «دارم عکس رو به الگو تبدیل می‌کنم…» and then enables actions |
| Checkout pay area | Trust seal + support phone + «پرداخت امن · ارسال با پست» under the pay button |

## Files

- [`01-visual-audit.md`](01-visual-audit.md) — page-by-page visual findings.
- [`02-user-journeys.md`](02-user-journeys.md) — tested journeys and blockers.
- [`03-technical-findings.md`](03-technical-findings.md) — root causes and code evidence.
- [`04-fixes-and-changes.md`](04-fixes-and-changes.md) — what changed and how it was verified.
- `before-*.webp` / `after-*.webp` — full-page screenshots at 375, 768, 1280 for
  index, gallery, builder, upload, checkout, cart, game.

## Not changed on purpose

- `index.js`, `server.js`, `wrangler.jsonc`, `js/palette.js`, pattern/bead logic,
  photo-to-pattern algorithm and Worker payment logic.
- The editorial header on `blog/index.html` (`.feed-header`) is intentionally
  different from the shop header; changing it would be a redesign, not a bug.
- Checkout payment-provider integration was exercised only through a mocked
  `/api/create-payment`; no real charge or order was created.
