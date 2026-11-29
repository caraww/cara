const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("css/nav-hero.css", "utf8");
const script = fs.readFileSync("js/hero-stage.js", "utf8");

test("homepage loads one versioned nav-hero stylesheet and one hero stage script", () => {
  const styles = html.match(/<style data-home-bundle="1">/g) || [];
  assert.equal(styles.length, 1, "homepage must inline one authoritative home stylesheet bundle");
  const scripts = html.match(/data-home-defer="1"/g) || [];
  assert.equal(scripts.length, 1, "homepage must load the deferred hero bundle once");
});

test("current hero styles target the hx section and the photo stage", () => {
  assert.match(html, /class="hx"/);
  assert.match(html, /class="hx__stage"/);
  assert.match(css, /\.hx__in/);
  assert.match(css, /\.hx__stage/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /\.hero\.hero2/);
  assert.doesNotMatch(css, /\.cn-hero/);
});

test("hero stage script parses and supports reduced motion, keyboard, swipe, and pause", () => {
  assert.doesNotThrow(() => new vm.Script(script));
  assert.match(script, /getElementById\("heroStage"\)/);
  assert.match(script, /prefers-reduced-motion/);
  assert.match(script, /ArrowLeft/);
  assert.match(script, /touchend/);
  assert.match(script, /pointerleave/);
  assert.match(script, /document\.hidden/);
});
