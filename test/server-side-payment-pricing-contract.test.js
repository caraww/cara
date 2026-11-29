const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const worker = fs.readFileSync(path.join(root, "index.js"), "utf8");
const start = worker.search(/async function createPayment\(request, env(?:, ctx)?\) \{/);
const end = worker.indexOf("/* تأیید پرداخت با زیبال.", start);
assert.ok(start >= 0 && end > start, "Worker createPayment boundary must remain identifiable");
const createPayment = worker.slice(start, end);

test("pattern and gallery payment amounts are calculated from server-owned data", () => {
  assert.match(createPayment, /listPriceToman = Math\.round\(C\.base \+ pattern\.total \* C\.price\)/);
  assert.match(createPayment, /priceToman = globalThis\.CARA_WORK_PRICING\.sale\.final\(listPriceToman\)/);
  assert.match(createPayment, /const \{ list, prices, basePrices \} = await pricedWorks\(env\)/);
  assert.match(createPayment, /priceToman = prices\[String\(work\.id\)\]/);
  assert.match(createPayment, /priceToman,/);
  assert.match(createPayment, /siteDiscountToman > 0 \? \{ listPriceToman, siteDiscountToman \}/);
});

test("client-supplied price or amount fields cannot determine the payment total", () => {
  assert.doesNotMatch(createPayment, /body\.(?:price|amount|total|priceToman)\b/);
  assert.match(createPayment, /a: priceToman \* 10/);
  assert.match(createPayment, /priceToman \* 10 >= 10000/);
});

test("discount is validated and applied by the Worker after the authoritative base price", () => {
  const basePrice = createPayment.indexOf("listPriceToman = Math.round(C.base + pattern.total * C.price)");
  const validateCode = createPayment.indexOf("dc = await checkCode(env, body.discountCode)");
  const applyDiscount = createPayment.indexOf("priceToman = Math.round(priceToman * (1 - ((await codeDiscount(env, dc)) || DISCOUNT)))");
  const createOrder = createPayment.indexOf("const order = {");
  assert.ok(basePrice >= 0 && validateCode > basePrice);
  assert.ok(applyDiscount > validateCode && createOrder > applyDiscount);
});


test("payment creation rejects missing, foreign, and insecure Origin headers", () => {
  assert.ok(worker.includes("function isSameSiteRequest(request, env)"));
  assert.ok(createPayment.includes('if (!isSameSiteRequest(request, env)) return json({ error: "درخواست معتبر نیست." }, 403);'));
  assert.ok(createPayment.indexOf("isSameSiteRequest") < createPayment.indexOf("rateLimit"));
});

test("flat shipping is added by the Worker after the product total", () => {
  assert.match(createPayment, /const shippingToman = C\.shipping;/);
  assert.match(createPayment, /priceToman \+= shippingToman;/);
  assert.match(createPayment, /shippingToman > 0 \? \{ shippingToman \}/);
  assert.match(worker, /shipping: Number\(env\.SHIPPING_TOMAN\) \|\| 0/);
});
