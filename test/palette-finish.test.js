const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { CARA_PALETTE } = require("../js/palette.js");
const builderSource = fs.readFileSync(path.join(__dirname, "../js/builder.js"), "utf8");

/* «قرمز شفاف» و «قرمز آجری» کد رنگی تقریباً یکسانی دارند؛ تفکیکشان کار سطح
   منجوق است (شیشه‌ای در برابر تخت)، نه تغییر hex. */
test("every palette colour exposes a known surface finish", () => {
  const known = new Set(["glass", "matte", "gloss", "satin", "metal", "pearl", "solid"]);
  for (const p of CARA_PALETTE) {
    assert.ok(known.has(p.finish), `${p.code} finish نامعتبر است: ${p.finish}`);
  }
  assert.equal(CARA_PALETTE.find((p) => p.code === "DB0774").finish, "glass");
  assert.notEqual(
    CARA_PALETTE.find((p) => p.code === "DB0774").finish,
    CARA_PALETTE.find((p) => p.code === "DB2119").finish,
  );
});

test("studio swatches stay colour tiles with a finish, not bead photos", () => {
  assert.doesNotMatch(builderSource, /img\/beads\/thumbs/);
  assert.match(builderSource, /b\.dataset\.finish = p\.finish/);
});


