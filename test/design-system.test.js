const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("shared design system defines light and dark semantic roles", () => {
  const css = read("css/cara-visual-refresh.css");
  for (const token of [
    "--cara-bg", "--cara-surface", "--cara-surface-2", "--cara-surface-3",
    "--cara-text", "--cara-muted", "--cara-line", "--cara-accent",
    "--cara-gold", "--cara-type-body", "--cara-type-h1", "--cara-type-h2",
    "--cara-space-1", "--cara-space-8", "--cara-radius-control",
    "--cara-radius-card", "--cara-button-height", "--cara-control-height",
  ]) assert.ok(css.includes(token), `missing design token: ${token}`);
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.match(css, /--cara-type-body:\s*16px/);
  assert.match(css, /--cara-space-1:\s*4px/);
  assert.match(css, /--cara-space-8:\s*64px/);
});

test("shared visual stylesheet is linked once in the head on primary pages", () => {
  const pages = [
    "index.html", "builder.html", "upload.html", "gallery.html",
    "cart.html", "checkout.html", "account.html", "faq.html",
    "about.html", "blog/index.html",
  ];
  for (const page of pages) {
    const html = read(page);
    const head = html.match(/<head\b[\s\S]*?<\/head>/i)?.[0] || "";
    const matches = head.match(/cara-visual-refresh\.css\?v=/g) || [];
    assert.equal(matches.length, 1, `${page} must load the shared design system exactly once`);
    const themeIndex = head.indexOf("/css/theme.css");
    const visualIndex = head.indexOf("cara-visual-refresh.css");
    assert.ok(themeIndex < 0 || visualIndex > themeIndex, `${page}: visual system must follow theme.css`);
    assert.match(head, /data-cara-visual="1"/);
  }
});

test("visual system respects Persian typography, accessible control sizes and reduced motion", () => {
  const css = read("css/cara-visual-refresh.css");
  assert.match(css, /font-family:\s*var\(--cara-font\)/);
  assert.match(css, /--cara-type-body:\s*16px/);
  assert.match(css, /--cara-control-height:\s*48px/);
  assert.match(css, /--cara-tap:\s*44px/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /font-size:\s*max\(12px,\s*0\.875em\)/);
});

test("Cara assistant launcher uses the minimal outline icon", () => {
  const js = read("js/cara-assistant.js");
  const css = read("css/cara-assistant.css");
  assert.match(js, /viewBox="0 0 24 24"/);
  assert.match(js, /cara-ai__icon/);
  assert.doesNotMatch(js, /<circle cx="36" cy="36"/);
  assert.match(css, /Minimal assistant launcher/);
  assert.match(css, /cara-ai__label\s*\{\s*display:\s*none/);
});
