#!/usr/bin/env node
/* Adds the Cara assistant loader to every public page.
   Run after page builds:  node tools/sync-assistant.js
   Idempotent; private/operator pages are skipped. */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const TAG = '<script src="/js/cara-assistant-loader.js?v=20261206-minimal4" defer></script>';
const SKIP = new Set(["admin.html", "admin-reviews.html", "challenge-admin.html", "customers.html", "offline.html", "share-target.html"]);
let changed = 0;

for (const dirName of ["", "colors", "bracelet", "category", "blog"]) {
  const dir = path.join(ROOT, dirName);
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".html"))) {
    if (dirName === "" && SKIP.has(file)) continue;
    const full = path.join(dir, file);
    let src = fs.readFileSync(full, "utf8");
    const before = src;
    if (src.includes("cara-assistant-loader.js")) {
      src = src.replace(/cara-assistant-loader\.js\?v=[^"\s]+/g, "cara-assistant-loader.js?v=20261206-minimal4");
      if (src !== before) {
        fs.writeFileSync(full, src);
        changed++;
      }
      continue;
    }
    if (!src.includes("</body>")) continue;
    const eol = src.includes("\r\n") ? "\r\n" : "\n";
    const before = src;
    src = src.replace(/<\/body>/, `  ${TAG}${eol}</body>`);
    if (src !== before) {
      fs.writeFileSync(full, src);
      changed++;
    }
  }
}
console.log(`${changed} page(s) updated with the Cara assistant loader`);
