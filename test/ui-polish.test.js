const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("shared cara visual system is loaded after all page styles on public primary pages", () => {
  for (const file of [
    "index.html", "builder.html", "upload.html", "gallery.html",
    "checkout.html", "account.html", "game.html", "name-bracelet.html",
    "admin.html", "customers.html",
  ]) {
    const html = read(file);
    const asset = "cara-visual-refresh.css";
    if (file === "admin.html" || file === "customers.html") {
      assert.equal(html.includes(asset), false, file + " must not load the public visual layer");
      continue;
    }

    const assetIndex = html.indexOf(asset);
    assert.ok(assetIndex >= 0, file + " should load the shared visual system from the head");
    assert.equal(html.indexOf(asset, assetIndex + asset.length), -1, file + " should load the visual system once");
    const linkStart = html.lastIndexOf("<link", assetIndex);
    const linkEnd = html.indexOf(">", assetIndex);
    const visualTag = html.slice(linkStart, linkEnd + 1);
    assert.ok(visualTag.includes('rel="stylesheet"'), file + " visual system must be a stylesheet");
    assert.ok(visualTag.includes('data-cara-visual="1"'), file + " visual stylesheet needs its stable marker");

    const styleLinks = [...html.matchAll(/<link[^>]*>/g)]
      .filter(([tag]) => tag.includes('rel="stylesheet"') && !tag.includes(asset))
      .map(([tag]) => html.indexOf(tag));
    assert.ok(assetIndex > Math.max(-1, ...styleLinks), file + " should load the visual system after all stylesheets");

    if (file === "index.html") {
      assert.ok(html.includes('<style data-home-bundle="1">'), file + " should keep its bundled homepage styles");
      continue;
    }
    if (file === "gallery.html") {
      assert.ok(html.includes('<style data-gallery-bundle="1">'), file + " should keep its bundled gallery styles");
      continue;
    }
    assert.ok(html.includes("/css/polish.css?v="), file + " should keep its existing shared polish layer");
    if (html.includes("/css/theme.css")) {
      assert.ok(html.indexOf("/css/theme.css") < assetIndex, file + " should load theme.css before the visual system");
    }
    if (html.includes("css/builder-app.css")) {
      assert.ok(html.indexOf("css/builder-app.css") < assetIndex, file + " should load the builder app layer before the visual system");
    }
  }
});

test("generated bracelet and color pages share the same navigation and visual system", () => {
  const layout = read("lib/generated-page-layout.js");
  assert.ok(layout.includes("/css/accessibility.css"));
  assert.match(layout, /\/css\/site-nav\.css\?v=[\w.-]+/);
  assert.ok(layout.includes("/css/bracelet-pages.css?v=13"));
  assert.match(layout, /\/css\/polish\.css\?v=[\w.-]+/);
  assert.ok(layout.includes("/css/premium.css?v=2"));
  assert.doesNotMatch(layout, /\/js\/contact\.js/);
  assert.match(layout, /\/css\/nav-hero\.css\?v=[\w.-]+/);
  assert.match(layout, /\/js\/nav-hero\.js\?v=[\w.-]+/);
});

test("navigation places account first and the designer CTA at the opposite edge", () => {
  const css = read("css/polish.css");
  assert.match(css, /a\[href\*="account\.html"\]\s*\{\s*order:0;/);
  assert.match(css, /a:not\(\[href\*="account\.html"\]\):not\(\[href\*="builder\.html"\]\)\s*\{\s*order:10;/);
  assert.match(css, /a\[href\*="builder\.html"\]\s*\{\s*order:20;/);
});


test("shared header rules do not target admin order-card .top elements", () => {
  const css = read("css/polish.css");
  assert.ok(css.includes("header.top {"));
  assert.equal(css.includes("\n.top {"), false);
});


test("Gallery mobile menu stays compact and fully opaque", () => {
  const css = read("css/polish.css");
  assert.match(css, /width:min\(196px,calc\(100vw - 24px\)\) !important;/);
  assert.doesNotMatch(css, /width:min\(238px,calc\(100vw - 24px\)\) !important;/, "narrow phones must not override the 196px menu cap");
  const finalMenu = css.slice(css.lastIndexOf("/* Final mobile menu surface:"));
  assert.match(finalMenu, /background:#fffdfb !important;/);
  assert.match(finalMenu, /backdrop-filter:none !important;/);
  assert.match(finalMenu, /max-height:min\(44vh,320px\) !important;/);
});


test("shared navigation has explicit contrast for transparent and solid headers", () => {
  const css = read("css/polish.css");
  assert.match(css, /header\.top:not\(\.solid\) nav a:not\(\.btn\):not\(\.cta\)\s*\{\s*color:#F1EFF7;/);
  assert.match(css, /header\.top\.solid nav a:not\(\.btn\):not\(\.cta\)\s*\{\s*color:var\(--cara-text\);/);
  assert.match(css, /header\.top\.solid nav a:not\(\.btn\):not\(\.cta\):hover/);
});


test("desktop cart link is a hover/focus disclosure from the account navigation item", () => {
  const css = read("css/site-nav.css");
  assert.match(css, /nav:has\(a\[href\*="account\.html"\]:hover\) a\[href\*="cart\.html"\]/);
  assert.match(css, /nav:has\(a\[href\*="account\.html"\]:focus-visible\) a\[href\*="cart\.html"\]/);
  assert.match(css, /opacity: 0 !important;[\s\S]*visibility: hidden;[\s\S]*pointer-events: none;/);
  assert.match(css, /@media \(min-width: 851px\)/);
});
