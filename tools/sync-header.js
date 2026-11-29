#!/usr/bin/env node
/* Apply the single shared public header to every page.
   Run from the repo root:  node tools/sync-header.js          (apply)
                            node tools/sync-header.js --dry    (report only)
   Menu order lives in lib/site-header.js — edit it there and re-run. */
const fs = require("fs");
const path = require("path");
const { headerHTML } = require("../lib/site-header.js");

const root = path.resolve(__dirname, "..");
const dry = process.argv.includes("--dry");
const SKIP = new Set([
  "admin.html",
  "admin-reviews.html",
  "challenge-admin.html",
  "customers.html",
  "offline.html",
  "share-target.html",
]);
const HEADER_RE = /<header\b[^>]*class="[^"]*\b(?:sh|top|cn-header)\b[^"]*"[^>]*>[\s\S]*?<\/header>/;

let changed = 0;
for (const dirName of ["", "colors", "bracelet", "category", "blog"]) {
  const dir = path.join(root, dirName);
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".html"))) {
    if (dirName === "" && SKIP.has(file)) continue;
    const full = path.join(dir, file);
    const src = fs.readFileSync(full, "utf8");
    if (!HEADER_RE.test(src)) continue;
    const eol = src.includes("\r\n") ? "\r\n" : "\n";
    const current = dirName
      ? `/${dirName}/${file}`
      : file === "index.html"
        ? "/"
        : `/${file}`;
    const solid = file !== "index.html" || dirName !== "";
    let out = src.replace(HEADER_RE, () =>
      headerHTML({ current, solid }).replace(/\n/g, eol),
    );
    if (!/js\/nav-hero\.js/.test(out)) {
      out = out.replace(
        /<\/body>/,
        `  <script src="/js/nav-hero.js?v=20261128-cache1" defer></script>${eol}</body>`,
      );
    }
    if (out !== src) {
      changed++;
      if (!dry) fs.writeFileSync(full, out);
    }
  }
}
console.log((dry ? "[dry] " : "") + changed + " file(s) updated");
