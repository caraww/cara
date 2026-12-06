const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const read = (path) => fs.readFileSync(path, "utf8");

test("homepage contains one interactive live-weaving section and all controls", () => {
  const html = read("index.html");
  assert.equal((html.match(/id="loom"/g) || []).length, 1);
  assert.equal((html.match(/class="hx__card/g) || []).length, 3, "the current hero must keep all three bracelet cards");
  for (const id of ["wvCanvas", "wvCount", "wvFill", "wvName", "wvFg", "wvBg", "wvAcross", "wvSpeed", "wvWarn", "wvPlay", "wvAgain", "wvDone", "wvOrder", "wvEdit"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /اسمت رو با منجوق بنویس/);
  assert.match(html, /اسمت رو بنویس و رنگ‌ها رو انتخاب کن؛\s*منجوق‌ها یکی‌یکی روی دار\s*می‌شینن و تعدادشون رو همون لحظه می‌بینی/);
  assert.doesNotMatch(html, /<h2 id="wvTitle">ببین چطور می‌بافم/);
  assert.match(html, /<section\s+class="cara-weaving"[\s\S]*?id="weaving"/);
  assert.match(html, /ببین چطور می‌بافم/);
  assert.match(html, /data-src="\/media\/cara-weaving\.MP4(?:\?v=\d+)?"/);
  assert.match(html, /<style data-home-bundle="1">/);
  assert.match(html, /data-lazy-video/);
  assert.match(html, /src="\/js\/lazy-video\.js\?v=1"/);
  assert.ok(html.indexOf('class="cara-weaving"') < html.indexOf('class="wv-home"'), "video section should appear before interactive name weaving");
  assert.equal((html.match(/class="cara-weaving"/g) || []).length, 1, "the video section appears exactly once");
  assert.ok(html.indexOf('class="wv-home"') > html.indexOf('<section class="sec" id="paths">'), "interactive weaving follows the start paths");
});

test("weaving script loads after the shared palette and before decor", () => {
  const html = read("index.html");
  const pos = (re) => { const m = html.match(re); return m ? m.index : -1; };
  const palette = pos(/src="js\/palette\.js\?v=[\w.-]+"/);
  const defer = pos(/data-src="\/js\/home-defer\.bundle\.js\?v=[\w.-]+"/);
  assert.ok(palette >= 0 && defer > palette, "the deferred bundle loads after palette");
  const build = read("tools/build-home-js.js");
  assert.ok(build.indexOf('"js/weave.js"') < build.indexOf('"js/decor.js"'), "weave runs before decor inside the bundle");
  assert.match(html, /<style data-home-bundle="1">/);
});

test("decor keeps the shared loom dialog and restores the original homepage loom animation", () => {
  const decor = read("js/decor.js");
  assert.match(decor, /function Loom\(/);
  assert.match(decor, /function openWeave\(/);
  assert.match(decor, /sec\.id = "loom-demo"/);
  assert.match(decor, /منجوق به منجوق می‌رم و میام/);
  assert.match(decor, /steps\.insertAdjacentElement\("beforebegin", sec\)/);
});

test("homepage weaving script parses and has reduced-motion support", () => {
  const js = read("js/weave.js");
  assert.doesNotThrow(() => new vm.Script(js));
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /C\.savePattern\(/);
});

test("weaving styles include mobile layout and reduced-motion handling", () => {
  const css = read("css/weave.css");
  assert.match(css, /max-width: 560px/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /\.wv-scroll/);
  assert.match(css, /text-align: right !important/);
  assert.match(css, /\.wv-heading h2::after/);
  assert.match(css, /width: 104px/);
  assert.match(css, /radial-gradient\(circle, var\(--gold\)/);
  assert.match(css, /direction: rtl/);
  assert.match(css, /font-family: var\(--font, "Vazir"/);
  assert.match(css, /font-size: 17px !important/);
  assert.match(css, /font-weight: 700 !important/);
  assert.match(css, /font-weight: 700/);
});
