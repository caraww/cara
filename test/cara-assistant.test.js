const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("Cara assistant is loaded on every public page", () => {
  const dirs = ["", "colors", "bracelet", "category", "blog"];
  const skip = new Set(["admin.html", "admin-reviews.html", "challenge-admin.html", "customers.html", "offline.html", "share-target.html"]);
  let checked = 0;
  for (const dir of dirs) {
    for (const file of fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(".html"))) {
      if (!dir && skip.has(file)) continue;
      const html = read(path.join(dir, file));
      assert.match(html, /cara-assistant-loader\.js\?v=/, `${dir || "."}/${file} is missing the assistant loader`);
      checked++;
    }
  }
  assert.ok(checked > 70, `expected most pages to be checked, got ${checked}`);
});

test("private operator pages do not load the assistant", () => {
  for (const file of ["admin.html", "admin-reviews.html", "challenge-admin.html", "customers.html", "offline.html", "share-target.html"]) {
    assert.doesNotMatch(read(file), /cara-assistant-loader\.js/, `${file} should stay private`);
  }
});

test("assistant UI is accessible and RTL-aware", () => {
  const js = read("js/cara-assistant.js");
  const css = read("css/cara-assistant.css");
  assert.match(js, /role="dialog"/);
  assert.match(js, /aria-live="polite"/);
  assert.match(js, /e\.key === "Escape"/);
  assert.match(js, /aria-expanded/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /min-height:44px/);
  assert.match(css, /direction:rtl/);
});

test("assistant answers stay on-site and do not ship user text to a third party", () => {
  const js = read("js/cara-assistant.js");
  assert.match(js, /fetch\("\/api\/works"/);
  assert.doesNotMatch(js, /fetch\("https?:/);
  assert.doesNotMatch(js, /api\.openai\.com|generativelanguage|anthropic/i);
});
