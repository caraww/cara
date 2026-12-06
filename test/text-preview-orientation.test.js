const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("text placed along the wrist keeps the same orientation in builder and checkout previews", () => {
  const builder = read("js/builder.js");
  assert.match(builder, /const FLIP_ROWS = false, FLIP_COLS = false;/);
  assert.match(builder, /const r = r0 \+ \(along \? x : y\), c = c0 \+ \(along \? y : x\);/);
  assert.match(builder, /if \(!horizontal\) return \{ x: M \+ \(w - 1 - c\) \* cw, y: T \+ r \* ch/);
  assert.match(builder, /r = Math\.floor\(dy \/ ch\); c = w - 1 - Math\.floor\(dx \/ cw\);/);

  const checkout = read("js/checkout.js");
  assert.match(checkout, /g\.setTransform\(0, 1, 1, 0, 0, 0\);/);
  assert.doesNotMatch(checkout, /rotate\(Math\.PI \/ 2\)/);

  const name = read("js/name-bracelet.js");
  assert.match(name, /visible\[mirror \? across - 1 - col : col\]\[row\]/);
  assert.doesNotMatch(name, /visible\[mirror \? col : across - 1 - col\]\[row\]/);
});

test("homepage weave saves and loom renders the same canonical orientation", () => {
  const weave = read("js/weave.js");
  assert.match(weave, /Array\.from\(\{ length: rows \}, \(_, c\) => cells\[r\]\[c\]\)/);
  assert.doesNotMatch(weave, /cells\[r\]\[rows - 1 - c\]/);

  const decor = read("js/decor.js");
  assert.match(decor, /const cx = \(r\) => x0 \+ r \* s \+ s \/ 2, cy = \(c\) => y0 \+ c \* s \+ s \/ 2;/);
  assert.doesNotMatch(decor, /FLIP_COLS = true/);
});
