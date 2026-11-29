import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const OUT = process.env.AUDIT_OUT || "/tmp/cara-audit";
const BASE = process.env.AUDIT_BASE || "http://127.0.0.1:3000";
const WIDTHS = [360, 390, 768, 1440];
const THEMES = ["light", "dark"];
const PAGES = [
  { name: "index", path: "/" },
  { name: "gallery", path: "/gallery.html" },
  { name: "builder", path: "/builder.html" },
  { name: "upload", path: "/upload.html" },
  { name: "cart", path: "/cart.html" },
  { name: "checkout", path: "/checkout.html?work=" + encodeURIComponent("آبشار رنگی") },
  { name: "faq", path: "/faq.html" },
  { name: "about", path: "/about.html" },
];

fs.mkdirSync(OUT, { recursive: true });
const results = [];

function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 220);
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.max(420, innerHeight * 0.8);
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 45));
    }
    scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 120));
  });
}

async function screenshot(page, file) {
  for (let quality = 50; quality >= 25; quality -= 5) {
    const buffer = await page.screenshot({ fullPage: true, type: "jpeg", quality });
    fs.writeFileSync(file, buffer);
    if (buffer.length < 300 * 1024) return { quality, bytes: buffer.length };
  }
  return { quality: 25, bytes: fs.statSync(file).size };
}

async function auditPage(browser, pageInfo, width, theme) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
    locale: "fa-IR",
    colorScheme: theme,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await context.addInitScript(({ theme }) => {
    try {
      localStorage.setItem("cara-theme", theme);
      localStorage.setItem("cara-consent", "1");
    } catch {}
    window.__cls = 0;
    window.__shifts = [];
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__cls += entry.value;
            if (entry.value > 0.005) {
              window.__shifts.push({
                value: Number(entry.value.toFixed(4)),
                time: Math.round(entry.startTime),
                sources: (entry.sources || []).map((s) => s.node ? (s.node.id || s.node.className || s.node.tagName) : "?").slice(0, 3),
              });
            }
          }
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}
  }, { theme });

  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(clean(msg.text())); });
  page.on("pageerror", (err) => pageErrors.push(clean(err.message)));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return route.continue();
    return route.abort();
  });

  const url = BASE + pageInfo.path;
  let status = 0;
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    status = response ? response.status() : 0;
    await page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
    await scrollThrough(page);
    await page.waitForTimeout(900);
  } catch (err) {
    pageErrors.push("navigation: " + clean(err.message));
  }

  const metrics = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const all = [...document.querySelectorAll("body *")];
    const visible = (el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
    };
    const overflow = Math.max(0, document.documentElement.scrollWidth - vw);
    const offenders = all.filter((el) => {
      if (!visible(el)) return false;
      const s = getComputedStyle(el);
      if (s.position === "fixed" || s.position === "sticky") return false;
      const r = el.getBoundingClientRect();
      return r.right > vw + 1 || r.left < -1;
    }).slice(0, 12).map((el) => {
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        cls: String(el.className || "").slice(0, 80),
        id: el.id || "",
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
      };
    });
    const interactive = [...document.querySelectorAll("a[href],button,input,select,textarea,summary,[role=button],[tabindex]:not([tabindex='-1'])")];
    const small = interactive.filter((el) => {
      if (!visible(el) || el.disabled) return false;
      const r = el.getBoundingClientRect();
      return r.width < 44 || r.height < 44;
    }).slice(0, 20).map((el) => {
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || el.getAttribute("aria-label") || el.getAttribute("title") || "").trim().slice(0, 45),
        cls: String(el.className || "").slice(0, 70),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
    const brokenImages = [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.currentSrc || img.src).slice(0, 12);
    const fonts = {
      status: document.fonts.status,
      vazir: document.fonts.check("16px Vazir"),
      vazir900: document.fonts.check("900 16px Vazir"),
    };
    return {
      title: document.title,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      theme: document.documentElement.getAttribute("data-theme"),
      overflow,
      offenders,
      small,
      brokenImages,
      fonts,
      cls: Number((window.__cls || 0).toFixed(4)),
      shifts: (window.__shifts || []).slice(0, 6),
      bodyWidth: document.body.scrollWidth,
      docHeight: document.documentElement.scrollHeight,
    };
  });

  let axe = { violations: [] };
  try {
    await page.addScriptTag({ path: axePath });
    axe = await page.evaluate(async () => {
      const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } });
      return {
        violations: r.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target.join(" "), summary: n.failureSummary })),
        })),
      };
    });
  } catch (err) {
    axe = { violations: [], error: clean(err.message) };
  }

  const file = path.join(OUT, `${pageInfo.name}-${width}-${theme}.jpg`);
  const shot = await screenshot(page, file);
  results.push({
    page: pageInfo.name,
    width,
    theme,
    status,
    url,
    screenshot: file,
    shot,
    consoleErrors: [...new Set(consoleErrors)].slice(0, 8),
    pageErrors: [...new Set(pageErrors)].slice(0, 8),
    ...metrics,
    axe,
  });
  console.log(`${pageInfo.name} ${width} ${theme} overflow=${metrics.overflow} small=${metrics.small.length} cls=${metrics.cls} axe=${axe.violations.length} shot=${Math.round(shot.bytes / 1024)}KB`);
  await context.close();
}

const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", headless: true, args: ["--no-sandbox"] });
try {
  for (const pageInfo of PAGES) {
    for (const width of WIDTHS) {
      for (const theme of THEMES) {
        await auditPage(browser, pageInfo, width, theme);
      }
    }
  }
} finally {
  await browser.close();
}

fs.writeFileSync(path.join(OUT, "audit.json"), JSON.stringify(results, null, 2));
const summary = {
  generatedAt: new Date().toISOString(),
  pages: PAGES.map((p) => p.name),
  widths: WIDTHS,
  themes: THEMES,
  total: results.length,
  overflow: results.filter((r) => r.overflow > 0).length,
  smallTargets: results.reduce((n, r) => n + r.small.length, 0),
  axeViolations: results.reduce((n, r) => n + r.axe.violations.length, 0),
  brokenImages: results.reduce((n, r) => n + r.brokenImages.length, 0),
  consoleErrors: results.reduce((n, r) => n + r.consoleErrors.length + r.pageErrors.length, 0),
  maxCls: Math.max(...results.map((r) => r.cls)),
};
fs.writeFileSync(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
