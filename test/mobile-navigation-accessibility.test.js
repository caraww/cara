const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");

test("shared mobile navigation is left-anchored, accessible, and overlays without blank page space", () => {
  const js = fs.readFileSync(path.join(root, "js/mobile-nav.js"), "utf8");
  const css = fs.readFileSync(path.join(root, "css/mobile-nav.css"), "utf8");
  const polish = fs.readFileSync(path.join(root, "css/polish.css"), "utf8");
  assert.match(js, /aria-controls/);
  assert.match(js, /aria-expanded/);
  assert.match(js, /event\.key === "Escape"/);
  assert.match(js, /toggle\.focus\(\)/);
  assert.match(js, /window\.innerWidth > 850/);
  assert.doesNotMatch(js, /mobile-nav-spacer|getBoundingClientRect\(\)\.height|syncSpacer/);
  assert.match(css, /left: 14px/);
  assert.match(css, /right: auto/);
  assert.match(css, /display: none !important/);
  assert.match(css, /display: flex !important/);
  assert.ok(css.includes("width: min(196px, calc(100vw - 24px))"));
  assert.ok(css.includes("background: rgba(255,255,255,.985)"));
  assert.match(polish, /left:14px !important/);
  assert.match(polish, /inset-inline-start:auto !important/);
  const finalMenu = polish.slice(polish.lastIndexOf("/* Final mobile menu surface:"));
  assert.ok(finalMenu.includes("max-height:min(44vh,320px) !important;"));
  assert.ok(finalMenu.includes("gap:2px !important;"));
  assert.ok(finalMenu.includes("padding:7px !important;"));
  assert.ok(finalMenu.includes("background:#fffdfb !important;"));
  assert.ok(finalMenu.includes("backdrop-filter:none !important;"));
  assert.ok(finalMenu.includes("min-height:40px !important;"));
});

test("all primary and generated pages receive the shared mobile menu", () => {
  const pages = ["index.html", "builder.html", "upload.html", "gallery.html", "checkout.html", "game.html", "name-bracelet.html", "account.html"];
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const navScript = html.indexOf("js/nav-hero.js?v=");
    assert.ok(navScript >= 0, page + " loads the current shared header behavior");
    if (page === "index.html") {
      assert.match(html, /<style data-home-bundle="1">/, page + " loads the bundled shared styles");
    } else if (page === "gallery.html") {
      assert.match(html, /<style data-gallery-bundle="1">/, page + " inlines the bundled shared styles");
    } else {
      const navCss = html.indexOf("/css/nav-hero.css?v=");
      const polishCss = html.search(/\/css\/polish\.css\?v=\d+/);
      assert.ok(navCss >= 0, page + " loads the current shared header stylesheet");
      assert.ok(polishCss >= 0 && navCss > polishCss, page + " loads the header layer after shared polish");
    }
    if (page === "index.html") {
      assert.match(html, /class="sh"/);
      assert.match(html, /class="sh__toggle"/);
      assert.match(html, /class="sh__nav"/);
    }
  }
  // Primary pages now load nav-hero directly; generated pages keep their own shared-nav template checks below.
  const template = fs.readFileSync(path.join(root, "lib/generated-page-layout.js"), "utf8");
  const siteNavToken = template.match(/\/css\/site-nav\.css\?v=([\w.-]+)/)[1];
  const siteNavRef = `/css/site-nav.css?v=${siteNavToken}`;
  assert.ok(template.includes(siteNavRef));
  assert.ok(template.includes("/css/nav-hero.css?v="));
  assert.ok(template.includes("/js/nav-hero.js?v="));
  assert.match(template, /\/js\/contact\.js\?v=[\w.-]+/);
  const templateBraceletCss = template.indexOf("/css/bracelet-pages.css?v=12");
  const templateSiteNavCss = template.indexOf(siteNavRef);
  assert.ok(templateSiteNavCss > templateBraceletCss, "generated pages load the shared navigation as the final visual layer");
});


test("all generated bracelet and color pages load current shared navigation assets", () => {
  for (const folder of ["bracelet", "colors"]) {
    const names = fs.readdirSync(path.join(root, folder)).filter((name) => name.endsWith(".html"));
    assert.ok(names.length > 0, folder + " generated pages must exist");
    for (const name of names) {
      const page = path.join(folder, name);
      const html = fs.readFileSync(path.join(root, page), "utf8");
      const braceletCss = html.indexOf("/css/bracelet-pages.css?v=12");
      const navCss = html.indexOf("/css/site-nav.css?v=");
      assert.ok(braceletCss >= 0 && navCss > braceletCss, page + " loads shared navigation after the bracelet page styles");
      assert.match(html, /\/js\/contact\.js\?v=[\w.-]+/, page + " uses the fresh contact fallback URL");
      assert.ok(html.includes("/js/nav-hero.js?v="), page + " loads the shared menu behavior");
    }
  }
});

test("mobile navigation closes when keyboard focus leaves the header", () => {
  const source = fs.readFileSync(path.join(root, "js/mobile-nav.js"), "utf8");
  const headerHandlers = {};
  const navHandlers = {};
  const documentHandlers = {};
  const windowHandlers = {};
  const attributes = {};
  const classes = new Set();
  const insideHeader = new Set();
  let toggleFocusCount = 0;
  const firstLink = { focus() {} };
  const nav = {
    id: "",
    hasAttribute: () => false,
    setAttribute() {},
    querySelector: () => firstLink,
    addEventListener: (name, handler) => { navHandlers[name] = handler; },
    before() {},
  };
  const toggle = {
    setAttribute: (name, value) => { attributes[name] = value; },
    addEventListener: (name, handler) => { toggleHandlers[name] = handler; },
    focus: () => { toggleFocusCount += 1; },
  };
  const toggleHandlers = {};
  const header = {
    classList: {
      contains: (name) => classes.has(name),
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      toggle: (name, force) => force ? classes.add(name) : classes.delete(name),
    },
    querySelector: (selector) => selector === "nav" ? nav : null,
    addEventListener: (name, handler) => { headerHandlers[name] = handler; },
    contains: (target) => insideHeader.has(target),
  };
  insideHeader.add(toggle);
  insideHeader.add(firstLink);
  const document = {
    querySelector: () => header,
    createElement: () => toggle,
    addEventListener: (name, handler) => { documentHandlers[name] = handler; },
  };
  const window = {
    innerWidth: 390,
    addEventListener: (name, handler) => { windowHandlers[name] = handler; },
  };
  vm.runInNewContext(source, { document, window });

  toggleHandlers.click();
  assert.equal(classes.has("menu-open"), true);
  assert.equal(attributes["aria-expanded"], "true");

  headerHandlers.focusout({ relatedTarget: firstLink });
  assert.equal(classes.has("menu-open"), true, "focus moving within the header must keep the menu open");

  headerHandlers.focusout({ relatedTarget: {} });
  assert.equal(classes.has("menu-open"), false, "focus leaving the header must close the menu");
  assert.equal(attributes["aria-expanded"], "false");

  toggleHandlers.click();
  documentHandlers.keydown({ key: "Escape" });
  assert.equal(classes.has("menu-open"), false);
  assert.ok(toggleFocusCount > 0, "Escape should restore focus to the menu toggle");
});


test("current nav-hero closes on lost keyboard focus and restores focus on Escape", () => {
  const source = fs.readFileSync(path.join(root, "js/nav-hero.js"), "utf8");
  const handlers = { toggle: {}, nav: {}, header: {}, document: {}, window: {} };
  const classes = new Set();
  const attributes = {};
  let focusCount = 0;
  const link = {};
  const toggle = {
    addEventListener: (name, fn) => { handlers.toggle[name] = fn; },
    setAttribute: (name, value) => { attributes[name] = value; },
    focus: () => { focusCount += 1; },
  };
  const nav = {
    addEventListener: (name, fn) => { handlers.nav[name] = fn; },
    querySelectorAll: () => [],
  };
  const header = {
    dataset: { sh: "solid" },
    classList: {
      toggle: (name, force) => force ? classes.add(name) : classes.delete(name),
      contains: (name) => classes.has(name),
    },
    querySelector: (selector) => selector === ".sh__toggle" ? toggle : selector === ".sh__nav" ? nav : null,
    contains: (target) => target === toggle || target === nav || target === link,
    addEventListener: (name, fn) => { handlers.header[name] = fn; },
  };
  const document = {
    body: { classList: { toggle() {} } },
    querySelector: () => header,
    addEventListener: (name, fn) => { handlers.document[name] = fn; },
  };
  const context = {
    document,
    innerWidth: 390,
    scrollY: 0,
    addEventListener: (name, fn) => { handlers.window[name] = fn; },
  };
  vm.runInNewContext(source, context);

  handlers.toggle.click();
  assert.equal(classes.has("is-open"), true);
  handlers.header.focusout({ relatedTarget: link });
  assert.equal(classes.has("is-open"), true, "focus inside the header keeps the menu open");
  handlers.header.focusout({ relatedTarget: null });
  assert.equal(classes.has("is-open"), false, "a null relatedTarget still closes the menu");

  handlers.toggle.click();
  handlers.document.keydown({ key: "Escape" });
  assert.equal(classes.has("is-open"), false);
  assert.ok(focusCount > 0, "Escape restores focus to the toggle");
});
