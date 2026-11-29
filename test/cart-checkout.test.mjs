import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const cart = fs.readFileSync(path.join(root, "lib/cart.mjs"), "utf8");
const worker = fs.readFileSync(path.join(root, "index.js"), "utf8");
const page = fs.readFileSync(path.join(root, "cart.html"), "utf8");
const client = fs.readFileSync(path.join(root, "js/cart.js"), "utf8");
const checkout = fs.readFileSync(path.join(root, "js/checkout.js"), "utf8");
const schema = fs.readFileSync(path.join(root, "migrations/0001_accounts.sql"), "utf8");
const admin = fs.readFileSync(path.join(root, "admin.html"), "utf8");

test("cart schema has one owner per cart and bounded item quantities", () => {
  assert.match(schema, /CREATE TABLE IF NOT EXISTS carts/);
  assert.match(schema, /carts_one_per_user_idx/);
  assert.match(schema, /carts_one_per_guest_idx/);
  assert.match(schema, /UNIQUE \(cart_id, item_key\)/);
  assert.match(schema, /quantity BETWEEN 1 AND 20/);
});

test("guest cart uses a high-entropy HttpOnly Secure SameSite cookie", () => {
  assert.match(cart, /__Host-cara_guest/);
  assert.match(cart, /crypto\.getRandomValues\(new Uint8Array\(32\)\)/);
  assert.match(cart, /HttpOnly; Secure; SameSite=Lax/);
  assert.match(cart, /request\.headers\.get\("Origin"\)/);
  assert.match(cart, /method === "GET" && path === "\/api\/cart"/);
});

test("cart mutations are scoped to the resolved owner and enforce quantity and item limits", () => {
  assert.match(cart, /SELECT id FROM carts WHERE \$\{column\} = \?/);
  assert.match(cart, /WHERE id = \? AND cart_id = \?/);
  assert.match(cart, /MAX_ITEMS = 30/);
  assert.match(cart, /key = "work:" \+ workId/);
  assert.match(cart, /key = "design:" \+ await sha256\(JSON\.stringify\(design\)\)/);
  assert.match(cart, /MAX_QUANTITY = 20/);
  assert.match(cart, /quantity < 1 \|\| quantity > MAX_QUANTITY/);
  assert.match(cart, /ON CONFLICT\(cart_id, item_key\) DO UPDATE SET quantity = MIN\(cart_items\.quantity \+ excluded\.quantity, 20\)/);
});

test("cart prices are recomputed from server-owned catalog and validated designs", () => {
  assert.match(cart, /options\.getWork\(snapshot\.workId\)/);
  assert.match(cart, /options\.cleanPattern\(snapshot\.design\)/);
  assert.match(cart, /options\.baseFee \+ pattern\.total \* options\.pricePerBead/);
  assert.doesNotMatch(cart, /body\.(?:price|amount|total|unitPrice|lineTotal)\b/);
  assert.match(worker, /price: prices\[String\(work\.id\)\]/);
});

test("guest-to-account merge is transactional and idempotent by cart item key", () => {
  assert.match(cart, /POST" && path === "\/api\/cart\/merge"/);
  assert.match(cart, /await env\.ACCOUNTS_DB\.batch\(statements\)/);
  assert.match(cart, /ON CONFLICT\(cart_id, item_key\) DO UPDATE/);
  assert.match(cart, /DELETE FROM carts WHERE id = \? AND guest_id = \?/);
});

test("cart checkout totals are server-calculated and purchased rows clear only after verified payment", () => {
  assert.match(worker, /body\.cart === true/);
  assert.match(worker, /priceToman = cart\.totalToman/);
  assert.match(worker, /listPriceToman = cart\.originalTotalToman/);
  assert.match(worker, /cartSnapshot:/);
  const paidBlock = worker.slice(worker.indexOf("if (paid) {"), worker.indexOf("if (markFailed)", worker.indexOf("if (paid) {")));
  assert.match(paidBlock, /clearPurchasedCartItems\(env, order\.cartSnapshot\)/);
  assert.match(cart, /DELETE FROM cart_items WHERE id = \? AND cart_id = \? AND updated_at = \?/);
});

test("cart page exposes accessible quantity controls and cart checkout entry", () => {
  assert.match(page, /id="cartItems"/);
  assert.match(page, /id="cartMessage" role="status"/);
  assert.match(page, /checkout\.html\?cart=1/);
  assert.match(client, /method: "PATCH"/);
  assert.match(client, /method: "DELETE"/);
  assert.match(client, /aria-label", "زیاد کردن تعداد " \+ item\.title/);
  assert.match(client, /aria-label", "کم کردن تعداد " \+ item\.title/);
  assert.match(client, /حذف " \+ item\.title \+ " از سبد خرید/);
});

test("checkout submits a cart without trusting browser-supplied totals", () => {
  assert.match(checkout, /const cartMode = q\.get\("cart"\) === "1"/);
  assert.match(checkout, /cart: true, customer:/);
  assert.match(checkout, /data\.items\.some\(\(item\) => !item\.available\)/);
});

test("cart orders remain visible in admin details and exports", () => {
  assert.match(worker, /items: Array\.isArray\(o\.items\)/);
  assert.match(admin, /o\.kind === "cart"/);
  assert.match(admin, /r\.kind === "cart"/);
  assert.match(admin, /item\.design/);
});

test("existing single-item and guest checkout paths remain available", () => {
  assert.match(worker, /body\.workId != null/);
  assert.match(worker, /cleanPattern\(body\.pattern\)/);
  assert.match(checkout, /q\.get\("work"\)/);
  assert.match(checkout, /pattern: \{ width: p\.width, height: p\.height, data: p\.data \}/);
});

test("cart page styles load before the shared visual layer", () => {
  for (const file of ["cart.html", "checkout.html"]) {
    const html = fs.readFileSync(path.join(root, file), "utf8");
    const cartStyle = html.search(/\/css\/cart\.css\?v=\d+/);
    const polishStyle = html.search(/\/css\/polish\.css\?v=\d+/);
    assert.ok(cartStyle >= 0 && polishStyle > cartStyle, file + " should load cart styles before polish.css");
  }
});


test("cart updates preserve keyboard focus and provide item-specific control names", () => {
  assert.match(client, /const active = document\.activeElement/);
  assert.match(client, /root\.contains\(active\)/);
  assert.match(client, /card\.dataset\.cartItemId = String\(item\.id\)/);
  assert.match(client, /data-cart-action/);
  assert.match(client, /target\?\.focus\(\)/);
  assert.match(client, /\$\("cartEmpty"\)\.querySelector\("a"\)\?\.focus\(\)/);
  assert.doesNotMatch(client, /render\(await api\(/);
});


test("cart quantity and removal changes are announced through the live status region", () => {
  assert.ok(page.includes('id="cartMessage" role="status" aria-live="polite"'));
  assert.ok(client.includes('message(updatedItem ? `تعداد ${updatedItem.title} به ${fa(updatedItem.quantity)} تغییر کرد.` : "سبد خرید به‌روزرسانی شد.");'));
  assert.ok(client.includes('message("کالا از سبد خرید حذف شد.");'));
  assert.match(page, /\/js\/cart\.js\?v=[\w.-]+/);
});

test("checkout and cart show the flat shipping line and grand total", () => {
  assert.match(checkout, /let shippingToman = 100000/);
  assert.match(checkout, /هزینه ارسال/);
  assert.match(checkout, /مبلغ قابل پرداخت/);
  assert.match(page, /id="cartShipping"/);
  assert.match(client, /cartGrand/);
});
