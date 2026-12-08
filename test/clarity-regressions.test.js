const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("the enamad seal never blocks the first load", () => {
  const footer = read("lib/site-footer.js");
  assert.doesNotMatch(footer, /class="sf__seal" hidden/);
  assert.match(footer, /alt="نماد اعتماد الکترونیکی"[^>]*loading="lazy"/);
});

test("gallery eager-loads enough cards to fill the first mobile screens", () => {
  const gallery = read("js/gallery.js");
  assert.match(gallery, /i < 8 \? "eager"/);
  assert.match(gallery, /max-width:560px\) 44vw, 240px/);
});

test("the delayed homepage bundle still registers the service worker", () => {
  const pwa = read("js/pwa.js");
  assert.match(pwa, /document\.readyState === "complete"\) register\(\)/);
  assert.match(pwa, /NEXT_BY_PAGE/);
});

test("the service worker keeps the key shop pages available offline", () => {
  const sw = read("sw.js");
  for (const page of ["/gallery.html", "/cart.html", "/checkout.html", "/faq.html"]) {
    assert.match(sw, new RegExp(`"${page}"`));
  }
});

test("the Digipay banner is a visible checkout entry point", () => {
  const index = read("index.html");
  assert.match(index, /class="cara-payment-promo__banner-link" href="\/checkout\.html"/);
  assert.match(index, /class="cara-payment-promo__banner"[\s\S]*?loading="eager"/);
  assert.doesNotMatch(index, /class="cara-payment-promo__banner"[\s\S]*?fetchpriority="high"/);
});
