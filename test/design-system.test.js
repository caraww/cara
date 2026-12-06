const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("shared visual CSS parses cleanly before browsers load it", () => {
  const { transform } = require("lightningcss");
  const css = Buffer.from(read("css/cara-visual-refresh.css"));
  assert.doesNotThrow(() => transform({ filename: "cara-visual-refresh.css", code: css }));
});

test("shared design system defines light and dark semantic roles", () => {
  const css = read("css/cara-visual-refresh.css");
  for (const token of [
    "--cara-bg", "--cara-surface", "--cara-surface-2", "--cara-surface-3",
    "--cara-text", "--cara-muted", "--cara-line", "--cara-accent",
    "--cara-gold", "--cara-type-body", "--cara-type-h1", "--cara-type-h2",
    "--cara-space-1", "--cara-space-8", "--cara-radius-control",
    "--cara-radius-card", "--cara-button-height", "--cara-control-height",
  ]) assert.ok(css.includes(token), "missing design token: " + token);
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.match(css, /--cara-type-body:\s*16px/);
  assert.match(css, /--cara-space-1:\s*4px/);
  assert.match(css, /--cara-space-8:\s*64px/);
});

test("shared visual stylesheet is loaded once, last, on representative public pages", () => {
  const pages = [
    "index.html", "builder.html", "upload.html", "gallery.html",
    "cart.html", "checkout.html", "account.html", "faq.html",
    "about.html", "blog/index.html", "blog/miyuki-delica.html",
    "bracelet/خطر.html", "colors/DB0010.html", "category/beaded-bracelet.html",
  ];
  for (const page of pages) {
    const html = read(page);
    const head = html.match(/<head\b[\s\S]*?<\/head>/i)?.[0] || "";
    const matches = head.match(/cara-visual-refresh\.css\?v=/g) || [];
    assert.equal(matches.length, 1, page + " must load the shared system exactly once");
    const themeIndex = head.indexOf("/css/theme.css");
    const visualIndex = head.indexOf("cara-visual-refresh.css");
    assert.ok(themeIndex < 0 || visualIndex > themeIndex, page + ": visual system must follow theme.css");
    assert.match(head, /data-cara-visual="1"/);
    const styleLinks = [...head.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)]
      .map(([tag]) => head.indexOf(tag));
    assert.ok(visualIndex > Math.max(-1, ...styleLinks.filter((index) => index !== visualIndex)),
      page + ": visual system must be the final linked stylesheet");
  }
});

test("typography, controls and responsive type floors follow the shared scale", () => {
  const css = read("css/cara-visual-refresh.css");
  assert.match(css, /font-family:\s*var\(--cara-font\)/);
  assert.match(css, /--cara-type-body:\s*16px/);
  assert.match(css, /--cara-control-height:\s*48px/);
  assert.match(css, /--cara-tap:\s*44px/);
  assert.match(css, /font-size: 12px !important/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /feed-heading h1/);
  assert.ok(css.includes("font-size: clamp(28px, 7vw, 34px)"));
});

test("Cara assistant uses a compact chat icon with contrast on both launcher themes", () => {
  const js = read("js/cara-assistant.js");
  const css = read("css/cara-assistant.css");
  assert.match(js, /viewBox="0 0 24 24"/);
  assert.match(js, /cara-ai__icon/);
  assert.doesNotMatch(js, /<circle cx="36" cy="36"/);
  assert.match(css, /Minimal assistant launcher/);
  assert.match(css, /cara-ai__label\s*\{\s*display:\s*none/);
  assert.ok(css.includes("color: #343b64;"));
  assert.ok(css.includes('html[data-theme="dark"] #cara-ai .cara-ai__icon { color: #f2eef7; }'));
});

test("semantic text and CTA pairs meet WCAG AA contrast for normal text", () => {
  const css = read("css/cara-visual-refresh.css");
  const darkStart = css.indexOf('html[data-theme="dark"] {');
  const darkEnd = css.indexOf("\n}", darkStart);
  assert.ok(darkStart >= 0 && darkEnd > darkStart, "dark theme tokens must be present");
  const darkBlock = css.slice(darkStart, darkEnd);
  const value = (source, token) => {
    const start = source.indexOf(token + ":");
    assert.ok(start >= 0, "missing color token " + token);
    const match = source.slice(start + token.length + 1).match(/#[0-9a-fA-F]{6}/);
    assert.ok(match, "missing hex value for " + token);
    return match[0];
  };
  const luminance = (hex) => {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const channels = rgb.map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  };
  const ratio = (a, b) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + .05) / (low + .05);
  };
  const lightAccent = value(css, "--cara-accent");
  const darkAccent = value(darkBlock, "--cara-accent");
  const lightGold = value(css, "--cara-gold");
  const darkGold = value(darkBlock, "--cara-gold");
  const onGold = value(css, "--cara-on-gold");
  const lightText = value(css, "--cara-text");
  const lightMuted = value(css, "--cara-muted");
  const lightBg = value(css, "--cara-bg");
  const darkText = value(darkBlock, "--cara-text");
  const darkMuted = value(darkBlock, "--cara-muted");
  const darkBg = value(darkBlock, "--cara-bg");
  assert.ok(ratio(lightAccent, "#ffffff") >= 4.5, "light primary CTA text");
  assert.ok(ratio(darkAccent, "#ffffff") >= 4.5, "dark primary CTA text");
  assert.ok(ratio(lightGold, onGold) >= 4.5, "light gold CTA text");
  assert.ok(ratio(darkGold, onGold) >= 4.5, "dark gold CTA text");
  assert.ok(ratio(lightText, lightBg) >= 4.5, "light body text");
  assert.ok(ratio(lightMuted, lightBg) >= 4.5, "light secondary text");
  assert.ok(ratio(darkText, darkBg) >= 4.5, "dark body text");
  assert.ok(ratio(darkMuted, darkBg) >= 4.5, "dark secondary text");
});

test("independent page shells use the shared heading and body scale", () => {
  const css = read("css/cara-visual-refresh.css");
  for (const shell of ["blog-article", "size-wrap", "track-wrap", "chl"]) {
    assert.ok(css.includes("main." + shell + " h1"), shell + " needs shared H1 sizing");
    assert.ok(css.includes("main." + shell + " h2"), shell + " needs shared H2 sizing");
    assert.ok(css.includes("main." + shell + " p"), shell + " needs shared body sizing");
  }
  assert.match(css, /feed-heading h1/);
  assert.ok(css.includes("font-size: clamp(28px, 7vw, 34px)"));
});
