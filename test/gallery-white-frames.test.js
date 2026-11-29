const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("gallery image areas stay pure white in cards and enlarged view", () => {
  const css = fs.readFileSync("css/gallery.css", "utf8");
  const html = fs.readFileSync("gallery.html", "utf8");
  assert.match(css, /\.wk-grid > \.wk-card,[\s\S]*?background: #fff !important/);
  assert.match(css, /\.wk-grid img\s*\{\s*background: #fff !important/);
  assert.match(css, /\.wk-stage\s*\{\s*background: #fff !important/);
  assert.match(css, /\.wk-stage #lbImg\s*\{\s*background: #fff !important/);
  assert.match(css, /html\[data-theme="dark"\] body main\.wrap #wkGrid > \.wk-card > img[\s\S]*?background: #fff !important/);
  assert.match(css, /html\[data-theme="dark"\] body main\.wrap #wkGrid > \.wk-card > figcaption \{[\s\S]*?background: var\(--panel, #1b1a2b\) !important/);
  assert.match(css, /html\[data-theme="dark"\] body main\.wrap #wkGrid > \.wk-card > figcaption \.wk-price[\s\S]*?background: transparent !important/);
  assert.match(css, /html\[data-theme="dark"\] body main\.wrap #wkGrid > \.wk-card > figcaption \.wk-price[\s\S]*?text-align: center !important/);
  assert.doesNotMatch(css, /html\[data-theme="dark"\][\s\S]*?#lbPrice\s*\{[^}]*background:\s*#fff/);
  assert.match(html, /<style data-gallery-bundle="1">/);
});
