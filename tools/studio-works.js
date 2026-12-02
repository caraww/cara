#!/usr/bin/env node
/*
 * Normalise work cut-outs onto one studio canvas.
 *
 * Every product gets the same 1024x1024 transparent frame, is scaled to the
 * same maximum box, and receives a mild white-balance/contrast pass. Patterns
 * and bead colours are not changed; only framing and exposure are levelled so
 * the gallery reads as one consistent studio set.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const DIR = path.join(__dirname, "..", "img", "works-cutouts-transparent");
const SKIP = new Set(["info.json"]);
const SILVER_ENDS = new Set(["دو گربه.png"]);
// Bead centres in the source photo; the shadow cleanup must not erase them.
const PROTECT = { "دو گربه.png": [[872, 442, 62], [912, 905, 62]] };
const CANVAS = 1024;
const MAX_BOX = 820;
const ALPHA_CUT = 32;
const ALPHA_TRIM = 8;
const ALPHA_OPAQUE = 200;
/* The two-cats render changed the hand-woven body. Keep the approved render's
   strap and pearls, but put the original first-upload body back in place. */
const ORIGINAL_BODY = {
  "دو گربه.png": path.join(__dirname, "assets", "دو گربه-body.png"),
};
const BODY_BOX = { left: 248, top: 184, width: 334, height: 666 };
const BODY_SRC = { left: 30, top: 80, width: 583, height: 1242 };
const SHADOW_RADIUS = Number(process.env.STUDIO_SHADOW_RADIUS || 2);
const SHADOW_LUMA = Number(process.env.STUDIO_SHADOW_LUMA || 0.9);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function dilate(mask, width, height, radius) {
  const tmp = new Uint8Array(width * height);
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let hit = 0;
      const from = Math.max(0, x - radius);
      const to = Math.min(width - 1, x + radius);
      for (let k = from; k <= to && !hit; k += 1) hit = mask[y * width + k];
      tmp[y * width + x] = hit;
    }
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let hit = 0;
      const from = Math.max(0, y - radius);
      const to = Math.min(height - 1, y + radius);
      for (let k = from; k <= to && !hit; k += 1) hit = tmp[k * width + x];
      out[y * width + x] = hit;
    }
  }
  return out;
}

async function normalise(file) {
  const input = path.join(DIR, file);
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  if (channels !== 4) throw new Error(`${file}: expected RGBA`);

  const total = width * height;
  const samples = [];
  const bright = new Uint8Array(total);
  const colourful = new Uint8Array(total);
  const body = new Uint8Array(total);
  const silver = SILVER_ENDS.has(file);
  // The two-cats photo has a broad grey shadow to the right of the strap.
  // Everything near the body/strap/beads is kept; only distant neutral grey
  // is dropped so the string keeps its soft edge.
  const cleanShadow = silver;
  const bodyBox = { left: 140, right: 745, top: 210, bottom: 1595 };
  const protect = PROTECT[file] || [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      const i = p * 4;
      const alpha = data[i + 3];
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = (max - min) / Math.max(max, 1e-5);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (alpha > ALPHA_CUT && luma > 0.86) bright[p] = 1;
      if (alpha > ALPHA_CUT && sat > 0.15) colourful[p] = 1;
      if (cleanShadow && x >= bodyBox.left && x <= bodyBox.right && y >= bodyBox.top && y <= bodyBox.bottom) {
        body[p] = 1;
      }
      for (const [cx, cy, radius] of protect) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) body[p] = 1;
      }
      if (alpha > ALPHA_OPAQUE) samples.push([luma, r, g, b]);
    }
  }

  if (samples.length === 0) {
    console.warn(`skip ${file}: no visible pixels`);
    return;
  }

  const keep = new Uint8Array(total);
  for (let p = 0; p < total; p += 1) keep[p] = bright[p] | colourful[p] | body[p];
  const near = cleanShadow ? dilate(keep, width, height, SHADOW_RADIUS) : null;

  // White balance from the brightest pixels (the whites/highlights), so dark
  // bead colours are not pushed towards grey.
  samples.sort((a, b) => b[0] - a[0]);
  const top = samples.slice(0, Math.max(1, Math.floor(samples.length * 0.15)));
  const mean = [0, 0, 0];
  for (const [, r, g, b] of top) {
    mean[0] += r;
    mean[1] += g;
    mean[2] += b;
  }
  mean[0] /= top.length;
  mean[1] /= top.length;
  mean[2] /= top.length;
  const avg = (mean[0] + mean[1] + mean[2]) / 3;
  let wb = [avg / mean[0], avg / mean[1], avg / mean[2]].map((v) => clamp(v, 0.9, 1.1));
  const wbLuma = 0.299 * wb[0] + 0.587 * wb[1] + 0.114 * wb[2];
  wb = wb.map((v) => v / wbLuma);

  const out = Buffer.alloc(width * height * 4);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      const i = p * 4;
      let r = data[i] / 255;
      let g = data[i + 1] / 255;
      let b = data[i + 2] / 255;
      let alpha = data[i + 3];

      if (silver) {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = (max - min) / Math.max(max, 1e-5);
        if (sat > 0.32 && r > g * 1.04 && g > b * 1.08 && max > 0.3) {
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          const metal = 0.62 + 0.38 * luma;
          r = metal;
          g = metal;
          b = Math.min(1, metal + 0.02);
        }
      }

      if (near && !body[p]) {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = (max - min) / Math.max(max, 1e-5);
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (!near[p] && sat < 0.13 && luma < SHADOW_LUMA) alpha = 0;
      }

      // Keep the pale cord and pearl ends opaque; otherwise they vanish on the
      // white card background.
      const cordMax = Math.max(r, g, b);
      const cordMin = Math.min(r, g, b);
      const cordSat = (cordMax - cordMin) / Math.max(cordMax, 1e-5);
      const cordLuma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (alpha > 8 && cordSat < 0.14 && cordLuma > 0.7) alpha = Math.max(alpha, 235);

      r = clamp((r * wb[0] - 0.5) * 1.05 + 0.5, 0, 1);
      g = clamp((g * wb[1] - 0.5) * 1.05 + 0.5, 0, 1);
      b = clamp((b * wb[2] - 0.5) * 1.05 + 0.5, 0, 1);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = clamp(luma + (r - luma) * 1.05, 0, 1);
      g = clamp(luma + (g - luma) * 1.05, 0, 1);
      b = clamp(luma + (b - luma) * 1.05, 0, 1);

      out[i] = Math.round(r * 255);
      out[i + 1] = Math.round(g * 255);
      out[i + 2] = Math.round(b * 255);
      out[i + 3] = alpha <= 8 ? 0 : alpha;

      if (alpha > ALPHA_TRIM) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) {
    console.warn(`skip ${file}: nothing left after cleanup`);
    return;
  }

  const product = await sharp(out, { raw: { width, height, channels: 4 } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .resize({ width: MAX_BOX, height: MAX_BOX, fit: "inside", kernel: "lanczos3" })
    .sharpen({ sigma: 0.6, m1: 0.3, m2: 1.1 })
    .png()
    .toBuffer();

  const tmp = `${input}.tmp.png`;
  await sharp({
    create: {
      width: CANVAS,
      height: CANVAS,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: product, gravity: "centre" }])
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(tmp);

  fs.renameSync(tmp, input);
  await composeOriginalBody(input, file);
  console.log(`ok ${file}`);
}

async function composeOriginalBody(input, file) {
  const bodyPath = ORIGINAL_BODY[file];
  if (!bodyPath || !fs.existsSync(bodyPath)) return;
  const clear = await sharp({
    create: {
      width: BODY_BOX.width,
      height: BODY_BOX.height,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
  const body = await sharp(bodyPath)
    .extract(BODY_SRC)
    .resize(BODY_BOX.width, BODY_BOX.height, { fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();
  const tmp = `${input}.compose.png`;
  await sharp(input)
    .ensureAlpha()
    .composite([
      { input: clear, left: BODY_BOX.left, top: BODY_BOX.top, blend: "dest-out" },
      { input: body, left: BODY_BOX.left, top: BODY_BOX.top },
    ])
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(tmp);
  fs.renameSync(tmp, input);
  console.log(`original body restored in ${file}`);
}

(async () => {
  const args = process.argv.slice(2);
  if (args[0] === "--compose-only") {
    for (const [file, bodyPath] of Object.entries(ORIGINAL_BODY)) {
      if (fs.existsSync(bodyPath)) await composeOriginalBody(path.join(DIR, file), file);
    }
    return;
  }
  const only = new Set(args);
  const files = fs
    .readdirSync(DIR)
    .filter((file) => file.toLowerCase().endsWith(".png") && !SKIP.has(file))
    .filter((file) => only.size === 0 || only.has(file))
    .sort();
  for (const file of files) await normalise(file);
})();
