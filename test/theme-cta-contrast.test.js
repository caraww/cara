const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");

test("dark mode keeps gold CTA labels readable on hover", () => {
  const theme = read("css/theme.css");
  assert.match(theme, /html\[data-theme="dark"\] \.sh__nav a\.sh__cta:hover,[\s\S]*?color: #202033;/);
  assert.match(theme, /html\[data-theme="dark"\] \.bf__cta,[\s\S]*?color: #241a35;/);

  const home = read("index.html");
  assert.match(home, /html\[data-theme=dark\] \.sh__nav a\.sh__cta:hover[^}]*color:#202033/);
  assert.match(home, /html\[data-theme=dark\] \.bf__cta[^}]*color:#241a35/);
});
