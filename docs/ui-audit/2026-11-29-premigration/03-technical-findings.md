# Technical findings

## A. Builder first tap was swallowed for 2.5 s

**Symptom:** a tap/click in the middle of the canvas did nothing; `#total`
stayed «—» even though the tool was «قلم».

**Root cause:** `builder.html` declared:

```html
<style>#grid { visibility: hidden; }</style>
<script>
  document.addEventListener("studio:change", show, { once: true });
  setTimeout(show, 2500);
</script>
```

`visibility:hidden` removes the canvas from hit-testing. The first user paint
was the only thing that would fire `studio:change`, so the first tap could not
paint and the canvas stayed hidden until the 2.5 s fallback.

**Fix:** `setTimeout(show, 0)`. The canvas is visible on the next task, after
`builder.js` has laid it out; the `studio:change` listener remains as a second
safety net.

**Verification:** at 300 ms after `domcontentloaded`, `#grid` computed
`visibility:visible`; a click placed ۱ bead and `#mbNext` became enabled.

## B. Builder cart CTA was active with an empty pattern

**Root cause:** `#addDesignToCart` and `#mbNext` were plain links. The click
handler prevented navigation, but only wrote a message into `#saved`; the CTA
still looked enabled and stayed in the tab order.

**Fix:** `syncCartCtas(total)` in `js/builder.js` sets/removes `.is-disabled`,
`aria-disabled` and `tabindex="-1"` whenever `summary()` runs. CSS in
`css/builder-studio.css` dims and disables pointer events.

**Verification:** initial state `aria-disabled=true`, class `btn accent
is-disabled`, `tabindex=-1`; after one bead `aria-disabled=false`, class
`btn accent`, click navigates to `/cart.html?add=design`.

## C. Builder scroll region was not keyboard-focusable

`axe-core`:

```
scrollable-region-focusable
#gridWrap
```

`#gridWrap` has `overflow:auto` but no focus target. Added `tabindex="0"`,
`role="region"` and `aria-label="بوم طراحی؛ با کلیدهای جهت‌دار جابه‌جا شوید"`.
After the change axe reports **0 violations** on builder in light and dark.

## D. Upload conversion had no progress state

`js/upload.js` runs a synchronous resample/quantize pass. A large photo can
block the main thread for a noticeable time with no visual feedback.

**Fix:** renamed the worker to `convertNow()` and added a small wrapper
`convert()` that:

1. guards re-entry with `convert.busy`;
2. shows «دارم عکس رو به الگو تبدیل می‌کنم…»;
3. yields for 30 ms so the message paints;
4. runs `convertNow()` and clears the busy flag.

`convertNow()` still hides the message on success or replaces it with the
existing error text on failure. No algorithm or palette code was changed.

## E. Checkout trust was only in the footer

`checkout.html` had the Enamad seal and support phone only in `footer.sf`.
Added `.pay-trust` directly after the pay button:

- official Enamad link/image (same ID as the footer);
- `tel:+989352528201` support link;
- «پرداخت امن · ارسال با پست».

CSS was appended to `css/content-blocks.css`; the cache token was bumped for
all pages that load that file.

## F. Homepage LCP was not discoverable

**Root cause:** `js/hero-stage.js` replaced the whole static `.hx__ring` with
randomly ordered cards:

```js
const frag = document.createDocumentFragment();
shuffled.forEach(...);
ring.replaceChildren(frag);
```

The LCP image was therefore created only after the JS bundle ran. Lighthouse
mobile reported LCP **5.7 s** and performance **72**.

**Fix:**

1. Keep the first static card (which already has `fetchpriority="high"` and
   `loading="eager"`), append the shuffled rest after it, and filter the static
   card's own ID from the shuffled list to avoid a duplicate.
2. Set `img.fetchPriority = "high"` for the first generated card as a fallback.
3. Reuse the card image's `srcset` for the 46 px thumbnails (`sizes="46px"`)
   instead of downloading the full 700 px image.

**Result:** Lighthouse index **92**, LCP **2.4 s**, TBT 190 ms, CLS 0.
The first card is now always «آبشار رنگی»; the remaining cards still shuffle.

## G. Homepage videos downloaded eagerly

Both `.cara-weaving__video` elements had `autoplay` and
`preload="metadata"`; the first MP4 is ~1.3 MB. The old inline script only
paused them off-screen after they had already started loading.

**Fix:** `preload="none"`, `data-lazy-video`, `<source data-src=...>`, and
`js/lazy-video.js` with `IntersectionObserver`. When visible, the loader
assigns `src`, calls `load()` and then `play()` unless
`prefers-reduced-motion` is set. Posters and width/height remain.

**Verification:** at the top of index both videos report `data-loaded` unset
(no network request); after scrolling near the weaving section they load.

## H. Header/footer audit

The shop header/footer markup is identical across the audited pages. The only
different header is the editorial `.feed-header` on `blog/index.html`; it is a
deliberate design, not a broken shared component.

## I. Remaining maintainability issue

`index.html` still loads/inlines a large home bundle with overlapping
hero/nav/polish/fixes layers. Consolidation is a separate refactor because it
touches the studio and every page's critical CSS; this audit did not perform it
to avoid visual regressions. A follow-up can:

1. extract the shared `.sh`, `.sf`, button and token rules into one `site.css`;
2. remove the duplicated hero layers after a visual-diff pass at 375/768/1280;
3. move the remaining inline footer/SEO/FAQ styles into the shared files;
4. keep `css/studio.css` and `css/builder.css` unchanged except for the
   explicit studio fixes above.

## Protected files

No changes were made to:

- `index.js` (Worker payment logic)
- `server.js`
- `wrangler.jsonc`
- `js/palette.js`
- pattern/bead algorithms or `js/works.js` data
- `tools/build-works.js` or generated product prices
