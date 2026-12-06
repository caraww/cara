#!/usr/bin/env node
/* Adds the shared Cara visual system and assistant loader to public pages.
   Run after page builds: node tools/sync-assistant.js
   Idempotent; private/operator pages never receive public assistant UI. */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const LOADER_VERSION = "20261206-minimal4";
const VISUAL_VERSION = "20261206-system2";
const LOADER_SRC = `/js/cara-assistant-loader.js?v=${LOADER_VERSION}`;
const VISUAL_HREF = `/css/cara-visual-refresh.css?v=${VISUAL_VERSION}`;
const LOADER_TAG = `<script src="${LOADER_SRC}" defer></script>`;
const VISUAL_TAG = `<link rel="stylesheet" href="${VISUAL_HREF}" data-cara-visual="1">`;
const SKIP = new Set([
  "admin.html", "admin-reviews.html", "challenge-admin.html",
  "customers.html", "offline.html", "share-target.html",
]);

function htmlFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) htmlFiles(full, out);
    else if (entry.isFile() && entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

const pages = [
  ...fs.readdirSync(ROOT, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
    .map((entry) => path.join(ROOT, entry.name)),
  ...["colors", "bracelet", "category", "blog"].flatMap((dir) => htmlFiles(path.join(ROOT, dir))),
];
let changed = 0;

for (const full of [...new Set(pages)]) {
  const before = fs.readFileSync(full, "utf8");
  let src = before;
  const relative = path.relative(ROOT, full);
  const isRootPage = !relative.includes(path.sep);
  const privatePage = isRootPage && SKIP.has(path.basename(full));

  /* Keep one loader cache token throughout the complete HTML tree, including
     older nested generated pages and private pages that already carry a tag. */
  if (src.includes("cara-assistant-loader.js")) {
    src = src.replace(
      /\/js\/cara-assistant-loader\.js\?v=[^"\s]+/g,
      LOADER_SRC
    );
  }

  if (!privatePage) {
    /* Append at the end of <head>: after page CSS, theme and builder-app layers. */
    if (/\/css\/cara-visual-refresh\.css\?v=[^"\s]+/.test(src)) {
      src = src.replace(
        /\/css\/cara-visual-refresh\.css\?v=[^"\s]+/g,
        VISUAL_HREF
      );
    } else if (src.includes("</head>")) {
      src = src.replace("</head>", `  ${VISUAL_TAG}\n</head>`);
    }

    if (!src.includes("cara-assistant-loader.js") && src.includes("</body>")) {
      const eol = src.includes("\r\n") ? "\r\n" : "\n";
      src = src.replace(/<\/body>/, `  ${LOADER_TAG}${eol}</body>`);
    }
  }

  if (src !== before) {
    fs.writeFileSync(full, src);
    changed++;
  }
}
console.log(`${changed} page(s) updated with Cara's visual system and assistant loader`);
