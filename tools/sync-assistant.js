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
let changed = 0;

for (const dirName of ["", "colors", "bracelet", "category", "blog"]) {
  const dir = path.join(ROOT, dirName);
  if (!fs.existsSync(dir)) continue;

  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".html"))) {
    const full = path.join(dir, file);
    const before = fs.readFileSync(full, "utf8");
    let src = before;
    const privatePage = dirName === "" && SKIP.has(file);

    /* Keep one loader cache version across public and private pages, including
       pages that already contain a loader and therefore used to be skipped. */
    if (src.includes("cara-assistant-loader.js")) {
      src = src.replace(
        /\/js\/cara-assistant-loader\.js\?v=[^"\s]+/g,
        LOADER_SRC
      );
    }

    if (!privatePage) {
      /* The visual stylesheet belongs in <head>, after page CSS and theme.css,
         so fonts, colors and component geometry are correct at first paint. */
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
}
console.log(`${changed} page(s) updated with Cara's visual system and assistant loader`);
