const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { build, BUNDLE } = require("../tools/build-home-css.js");

const root = path.resolve(__dirname, "..");

test("homepage CSS bundle matches its source manifest", () => {
  const { css, html } = build();
  assert.equal(fs.readFileSync(path.join(root, BUNDLE), "utf8"), css, "run npm run build:home-css");
  assert.match(html, /<style data-home-bundle="1">/, "homepage should inline the bundle");
  assert.ok(html.includes(css), "inlined CSS must match the generated bundle");
});
