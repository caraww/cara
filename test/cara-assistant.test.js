const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("Cara assistant is loaded on every public page", () => {
  const dirs = ["", "colors", "bracelet", "category", "blog"];
  const skip = new Set(["admin.html", "admin-reviews.html", "challenge-admin.html", "customers.html", "offline.html", "share-target.html"]);
  let checked = 0;
  for (const dir of dirs) {
    for (const file of fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(".html"))) {
      if (!dir && skip.has(file)) continue;
      const html = read(path.join(dir, file));
      assert.match(html, /cara-assistant-loader\.js\?v=/, `${dir || "."}/${file} is missing the assistant loader`);
      checked++;
    }
  }
  assert.ok(checked > 70, `expected most pages to be checked, got ${checked}`);
});

test("private operator pages do not load the assistant", () => {
  for (const file of ["admin.html", "admin-reviews.html", "challenge-admin.html", "customers.html", "offline.html", "share-target.html"]) {
    assert.doesNotMatch(read(file), /cara-assistant-loader\.js/, `${file} should stay private`);
  }
});

test("assistant UI is accessible and RTL-aware", () => {
  const js = read("js/cara-assistant.js");
  const css = read("css/cara-assistant.css");
  assert.match(js, /role="dialog"/);
  assert.match(js, /aria-live="polite"/);
  assert.match(js, /e\.key === "Escape"/);
  assert.match(js, /aria-expanded/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /min-height:44px/);
  assert.match(css, /direction:rtl/);
});

test("assistant answers stay on-site and do not ship user text to a third party", () => {
  const js = read("js/cara-assistant.js");
  assert.match(js, /fetch\("\/api\/works"/);
  assert.doesNotMatch(js, /fetch\("https?:/);
  assert.doesNotMatch(js, /api\.openai\.com|generativelanguage|anthropic/i);
});

test("assistant uses a free Workers AI model and the AI binding", async () => {
  const { ASSISTANT_MODEL, buildSystemPrompt } = await import("../lib/assistant.mjs");
  assert.equal(ASSISTANT_MODEL, "@cf/zai-org/glm-4.7-flash");
  const prompt = buildSystemPrompt(
    [{ id: "تست", title: "دستبند تست", tags: ["هدیه"] }],
    { "تست": 123000 },
    "/gallery.html",
  );
  assert.match(prompt, /۱۲۳٬۰۰۰ تومان/);
  assert.match(prompt, /گالری دستبندها/);
  assert.doesNotMatch(prompt, /llama|mistral/i);
  assert.match(read("wrangler.jsonc"), /"ai"\s*:\s*\{\s*"binding"\s*:\s*"AI"/);
  assert.match(read("index.js"), /\/api\/assistant/);
  assert.match(read("js/cara-assistant.js"), /fetch\("\/api\/assistant"/);
});

test("assistant backend keeps a daily free-quota cap", () => {
  const backend = read("lib/assistant.mjs");
  assert.match(backend, /DAILY_CAP = 60/);
  assert.match(backend, /HOURLY_IP_CAP = 12/);
  assert.match(backend, /assistant:[\w]+:day/);
  assert.doesNotMatch(backend, /llama-3\.1-8b|mistral-7b/i);
});

test("assistant route calls Workers AI with generated prices and returns a reply", async () => {
  const { handleAssistantRequest, ASSISTANT_MODEL } = await import("../lib/assistant.mjs");
  let seen;
  const request = new Request("https://caraw.ir/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://caraw.ir" },
    body: JSON.stringify({ message: "یه دستبند برای هدیه معرفی کن", page: "/gallery.html" }),
  });
  const env = {
    BASE_URL: "https://caraw.ir",
    GAME: {},
    AI: { run: async (model, options) => { seen = { model, options }; return { response: "این دستبند تست رو ببین." }; } },
  };
  const deps = {
    rateLimit: async () => true,
    clientIp: () => "127.0.0.1",
    pricedWorks: async () => ({ list: [{ id: "x", title: "دستبند تست", tags: ["هدیه"] }], prices: { x: 123000 } }),
  };
  const response = await handleAssistantRequest(request, env, new URL(request.url), deps);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.reply, "این دستبند تست رو ببین.");
  assert.equal(seen.model, ASSISTANT_MODEL);
  assert.equal(seen.options.prompt, undefined, "prompt and messages together fail the model oneOf schema");
  assert.equal(seen.options.chat_template_kwargs.enable_thinking, false, "GLM should answer without spending the budget on hidden thinking");
  assert.match(seen.options.messages[0].content, /۱۲۳٬۰۰۰ تومان/);
  assert.match(seen.options.messages[0].content, /گالری دستبندها/);
});

test("assistant falls back to Llama if GLM returns no visible text", async () => {
  const { handleAssistantRequest, ASSISTANT_MODEL } = await import("../lib/assistant.mjs");
  const models = [];
  const request = new Request("https://caraw.ir/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://caraw.ir" },
    body: JSON.stringify({ message: "یه دستبند برای هدیه معرفی کن" }),
  });
  const env = {
    BASE_URL: "https://caraw.ir",
    AI: { run: async (model) => { models.push(model); return model === ASSISTANT_MODEL ? {} : { response: "پاسخ جایگزین" }; } },
  };
  const response = await handleAssistantRequest(request, env, new URL(request.url), {
    rateLimit: async () => true,
    clientIp: () => "127.0.0.1",
    pricedWorks: async () => ({ list: [], prices: {} }),
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.reply, "پاسخ جایگزین");
  assert.notEqual(body.model, ASSISTANT_MODEL);
  assert.deepEqual(models, [ASSISTANT_MODEL, ASSISTANT_MODEL, body.model]);
});

test("assistant route rejects phone/email before calling the model", async () => {
  const { handleAssistantRequest } = await import("../lib/assistant.mjs");
  const request = new Request("https://caraw.ir/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://caraw.ir" },
    body: JSON.stringify({ message: "شماره من ۰۹۱۲۳۴۵۶۷۸۹ است" }),
  });
  const response = await handleAssistantRequest(request, {
    BASE_URL: "https://caraw.ir",
    AI: { run: async () => { throw new Error("must not be called"); } },
  }, new URL(request.url), { rateLimit: async () => true, clientIp: () => "127.0.0.1", pricedWorks: async () => ({ list: [], prices: {} }) });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "sensitive_message");
});


test("assistant product links use the generated bracelet slugs", () => {
  const js = read("js/cara-assistant.js");
  assert.match(js, /const productSlug = \(id\) => String\(id\)\.trim\(\)\.replace\(\/\[\\s\\u200c\]\+\/g, "-"\)/);
  assert.match(js, /const productHref = \(w\) => `\/bracelet\/\$\{encodeURIComponent\(productSlug\(w\.id\)\)\}\.html`/);
  const slug = (id) => String(id).trim().replace(/[\s\u200c]+/g, "-").replace(/[\/\\?#%.]+/g, "");
  for (const work of JSON.parse(read("data/works.json"))) {
    const file = path.join("bracelet", `${slug(work.id)}.html`);
    assert.ok(fs.existsSync(path.join(ROOT, file)), `assistant link for "${work.id}" has no page: ${file}`);
  }
});

test("mobile assistant tab sits at the bottom-left and above CTA bars", () => {
  const css = read("css/cara-assistant.css");
  assert.match(css, /cara-ai-peek/);
  assert.doesNotMatch(css, /cara-contact/);
  assert.match(css, /#cara-ai\{left:0;right:auto;bottom:calc\(18px/);
  assert.match(css, /body:has\(\.m-cta\.on\) #cara-ai[\s\S]*?bottom:calc\(88px/);
});
