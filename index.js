import { handleGame, mintCode, checkCode, codeDiscount, reserveCode, releaseCode, useCode, rateLimit, DISCOUNT } from "./game-worker.js";
import { handleAccountRequest, getAccountUser } from "./lib/accounts.mjs";
import { handleChallengeRequest } from "./lib/challenge.mjs";
import { handleCartRequest, loadCartForRequest, clearPurchasedCartItems } from "./lib/cart.mjs";
import { handleReviewRequest } from "./lib/reviews.mjs";
import { handleTrackRequest, issueOrderToken } from "./lib/track.mjs";
import { mirrorOrder, unmirrorOrder, backfillOrders, compareOrders } from "./lib/order-store.mjs";
import { digipayConfigured, digipayCreateTicket, digipayVerify } from "./lib/digipay.mjs";
import "./lib/works-pricing.js";
import { clientIp } from "./lib/client-ip.mjs";
import { verifiedAmountMatches } from "./lib/payment-policy.mjs";
import { handleAssistantRequest } from "./lib/assistant.mjs";
export { GameDO } from "./game-worker.js"; /* Durable Object بازی */

/* API سایت cara روی Cloudflare Worker: پرداخت با زیبال (zibal.ir) + ثبت و مدیریت سفارش‌ها.
   مسیرها: /api/config  /api/works  /api/work  /api/create-payment  /api/payment-callback  /api/digipay-callback  /api/admin/orders  /api/admin/debug  /api/assistant
   تنظیمات (داشبورد Cloudflare → Worker → Settings، یا  npx wrangler secret put <اسم>):
     Variables (توی wrangler.jsonc):  PRICE_PER_BEAD   BASE_FEE   BASE_URL
     Secrets:    ZIBAL_MERCHANT  (کد merchant درگاه زیبال؛ برای تست بنویس zibal)
                 ADMIN_TOKEN     (یه رمز دلخواه برای صفحه‌ی admin.html)
                 GAME_SECRET     (راز امضای بازی؛ حداقل ۱۶ کاراکتر و جدا از ADMIN_TOKEN؛ بدونش بازی فقط حالت تمرین داره)
                 DIGIPAY_CLIENT_ID  DIGIPAY_CLIENT_SECRET  DIGIPAY_USERNAME  DIGIPAY_PASSWORD  (کیف پول دیجی‌پی؛ اختیاری. تست: DIGIPAY_BASE=https://uat.mydigipay.info/digipay/api)
                 TELEGRAM_BOT_TOKEN  و  TELEGRAM_CHAT_ID  (اعلان سفارش جدید توی تلگرام؛ اختیاری)
     اختیاری:    CALLBACK_URL    (پیش‌فرض: BASE_URL/api/payment-callback)
                 ZIBAL_BASE + ZIBAL_RELAY_KEY  (فقط اگه زیبال آی‌پی ثابت می‌خواد؛ zibal-relay.js رو ببین)
     KV binding: ORDERS */

/* کدهای معتبر منجوق؛ باید با js/palette.js یکی باشه. بعد از هر تغییر توی palette.js این رو بزن:  node tools/sync-valid.js <مسیر این فایل> */
/* SYNC:START (خودکار؛ دستی ویرایش نکن: node tools/sync-valid.js) */
const VALID = new Set([
  "FGB0370", "DB0010", "DB0654", "DB0757", "DB2103", "DB0310", "DB0732", "DB0726", "DB0727", "DB0157",
  "DB1498", "DB0725", "DB0321", "DB0721", "DB2359", "DB0756", "DB1133", "DB0724", "DB0774", "DB1134",
  "DB2109", "DB0351", "DB0200", "DB2264", "DB0785", "DB0628", "DB0766", "DB1832", "DB1582", "DB0680",
  "DB1268", "DB2116", "DB0389", "DB1135", "DB0768", "DB0209", "DB1139", "DB2119", "DB0659", "DB2037",
  "DB2133", "DB2404", "DB0281",
]);
/* SYNC:END */
const LIM = { MAX_W: 40, MAX_H: 200 };
const GATEWAY = "https://gateway.zibal.ir"; /* صفحه‌ی پرداخت: مرورگر مشتری می‌ره این‌جا */
const FULFIL = ["new", "weaving", "shipped"]; /* جدید / در حال بافت / ارسال شد */

const json = (obj, code = 200) =>
  new Response(JSON.stringify(obj), {
    status: code,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
const digits = (s) =>
  String(s)
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const normalizeIranMobile = (value) => {
  let phone = digits(String(value || "")).replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff().-]/g, "");
  phone = phone.replace(/^(?:\+98|0098|98)0?(?=9\d{9}$)/, "0");
  if (/^9\d{9}$/.test(phone)) phone = "0" + phone;
  return /^09\d{9}$/.test(phone) ? phone : "";
};
/* کد کپی‌شده از صفحه‌ی راست‌به‌چپ ممکنه رقم فارسی یا کاراکتر نامرئی داشته باشه؛ اینجا درستش می‌کنیم */
const clean = (s) => digits(String(s || "")).replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "");

/* سفارش‌سازی فقط از مبدأ امن خود فروشگاه پذیرفته می‌شود؛ callback درگاه مسیر جداگانه دارد. */
function isSameSiteRequest(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try {
    const expected = new URL(env.BASE_URL || "https://caraw.ir");
    const received = new URL(origin);
    const host = expected.hostname.replace(/^www\./, "");
    return received.origin === `https://${host}` || received.origin === `https://www.${host}`;
  } catch { return false; }
}

function cfg(env) {
  const merchant = clean(env.ZIBAL_MERCHANT);
  return {
    merchant,
    sandbox: merchant === "zibal", /* کد آزمایشی زیبال */
    api: String(env.ZIBAL_BASE || GATEWAY).trim().replace(/\/+$/, "").replace(/^(?!https?:\/\/)/, "https://"),
    relayKey: String(env.ZIBAL_RELAY_KEY || "").trim(),
    relaySecret: String(env.RELAY_SECRET || "").trim(), /* رمز مشترک امضا بین Worker و هاست ایرانی */
    payUrl: String(env.RELAY_PAY_URL || "https://relay.caraw.ir/pay.php").trim(),
    price: Number(env.PRICE_PER_BEAD) || 0,
    base: Number(env.BASE_FEE) || 0,
    shipping: Number(env.SHIPPING_TOMAN) || 0,
    callback: String(env.CALLBACK_URL || "").trim(),
    site: (env.BASE_URL || "https://caraw.ir").replace(/\/+$/, "").replace(/^(?!https?:\/\/)/, "https://"),
  };
}
const callbackOf = (C) => C.callback || `${C.site}/api/payment-callback`;

/* امضای HMAC بین Worker و فایل‌های PHP روی هاست ایرانی (pay.php / callback.php) */
const b64u = (s) => { const b = new TextEncoder().encode(s); let t = ""; for (const x of b) t += String.fromCharCode(x); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64u = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))); };
async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sg = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
  return [...new Uint8Array(sg)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/* درخواست به API زیبال (merchant خودکار اضافه می‌شه). همیشه یه آبجکت برمی‌گردونه؛ result === 100 یعنی موفق */
async function zibal(C, endpoint, body) {
  try {
    const r = await fetch(`${C.api}/v1/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; cara-shop/1.0; +https://caraw.ir)",
        ...(C.relayKey ? { "X-Relay-Key": C.relayKey } : {}),
      },
      body: JSON.stringify({ merchant: C.merchant, ...body }),
      signal: AbortSignal.timeout(15000),
    });
    const t = await r.text();
    try { return JSON.parse(t); } catch { return { result: -1, message: `bad response (${r.status}): ` + t.slice(0, 200) }; }
  } catch (e) {
    return { result: -1, message: "network: " + String(e).slice(0, 150) };
  }
}

/* KV مرجع اصلیه؛ کپی D1 فقط «تلاش می‌کنه» و خطاش هیچ‌وقت پرداخت رو خراب نمی‌کنه (lib/order-store.mjs) */
const saveOrder = async (env, o) => {
  await env.ORDERS.put("order:" + o.id, JSON.stringify(o));
  await mirrorOrder(env, o);
};
const removeOrder = async (env, o) => {
  await env.ORDERS.delete("order:" + o.id);
  if (o.trackId) await env.ORDERS.delete("pn:" + o.trackId);
  await unmirrorOrder(env, o.id);
};
const getOrder = async (env, id) => {
  const t = await env.ORDERS.get("order:" + id);
  return t ? JSON.parse(t) : null;
};

function cleanPattern(p) {
  if (!p || !Array.isArray(p.data)) return null;
  const h = p.data.length;
  if (h < 1 || h > LIM.MAX_H || !Array.isArray(p.data[0])) return null;
  const w = p.data[0].length;
  if (w < 1 || w > LIM.MAX_W) return null;
  const counts = {};
  let total = 0;
  const data = [];
  for (const row of p.data) {
    if (!Array.isArray(row) || row.length !== w) return null;
    const out = [];
    for (const c of row) {
      if (c == null) { out.push(null); continue; }
      if (!VALID.has(c)) return null;
      total++;
      counts[c] = (counts[c] || 0) + 1;
      out.push(c);
    }
    data.push(out);
  }
  return total ? { width: w, height: h, data, counts, total } : null;
}

/* Gift options are presentation data only; they never affect price or payment state. */
function cleanGift(g) {
  if (!g || typeof g !== "object" || Array.isArray(g)) return null;
  const wrap = !!g.wrap, hidePrice = !!g.hidePrice;
  const message = String(g.message || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
  return wrap || hidePrice || message ? { wrap, hidePrice, message } : null;
}

/* کارهای گالری: از js/works.js خود سایت خونده می‌شه (فایل خودکار ساخته می‌شه؛ قیمت رو این‌جا کنترل می‌کنیم).
   اگه توی works.js برای یه اثر فیلد price (تومان) باشه همون استفاده می‌شه، وگرنه قیمت خودکار (PRICE_OVERRIDES بالای همین بخش). */
function extractArray(text) {
  const m = text.match(/\bworks\s*=\s*\[/);
  if (!m) return null;
  const start = m.index + m[0].length - 1;
  let depth = 0, str = null, esc = false;
  for (let j = start; j < text.length; j++) {
    const ch = text[j];
    if (str) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === str) str = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { str = ch; continue; }
    if (ch === "[") depth++;
    else if (ch === "]" && --depth === 0) return text.slice(start, j + 1);
  }
  return null;
}
function parseLoose(src) {
  try { return JSON.parse(src); } catch {}
  const fixed = src
    .replace(/,\s*([\]}])/g, "$1")
    .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
    .replace(/'([^'\\\n]*)'/g, (_, t) => JSON.stringify(t));
  return JSON.parse(fixed);
}
async function loadWorks(C) {
  try {
    const r = await fetch(`${C.site}/js/works.js`, { cf: { cacheTtl: 60, cacheEverything: true } });
    if (!r.ok) { console.error("works.js status", r.status); return []; }
    const a = extractArray(await r.text());
    const list = a ? parseLoose(a) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    console.error("works load failed", String(e));
    return [];
  }
}
const findWork = async (C, id) => (await loadWorks(C)).find((w) => String(w.id) === String(id)) || null;

/* Pricing policy is shared with the static SEO page generator to prevent price drift. */
const priceMap = globalThis.CARA_WORK_PRICING.priceMap;
/* محصول آزمایشی ۱۰٬۰۰۰ تومانی: فقط وقتی TEST_MODE="1" باشه وجود داره و توی گالری نمایش داده نمی‌شه (فقط با لینک مستقیم قابل سفارشه) */
const TEST_WORK = { id: "cara-test-digipay-10000", title: "تست پرداخت دیجی‌پی", src: "img/cara-favicon.png", price: 10000 };
async function pricedWorks(env) {
  const list = await loadWorks(cfg(env));
  if (String(env.TEST_MODE) === "1") list.push({ ...TEST_WORK });
  return { list, prices: priceMap(list), basePrices: globalThis.CARA_WORK_PRICING.baseMap(list) };
}

function cartWorkResolver(env) {
  let catalogPromise;
  return async (id) => {
    catalogPromise ||= pricedWorks(env);
    const { list, prices, basePrices } = await catalogPromise;
    const work = list.find((item) => String(item.id) === String(id));
    return work ? { ...work, price: prices[String(work.id)], listPrice: basePrices[String(work.id)] } : null;
  };
}

/* قیمت همه‌ی کارها برای نمایش توی گالری (فقط نمایشه؛ مبلغ پرداخت همیشه دوباره سمت سرور حساب می‌شه) */
async function worksInfo(env) {
  const { list, prices, basePrices } = await pricedWorks(env);
  return json(list.map((w) => ({
    id: String(w.id),
    title: w.title || "",
    price: prices[String(w.id)],
    listPrice: basePrices[String(w.id)],
  })));
}

async function workInfo(env, url) {
  const { list, prices, basePrices } = await pricedWorks(env);
  const w = list.find((x) => String(x.id) === String(url.searchParams.get("id")));
  if (!w || w.noOrder) return json({ error: "not found" }, 404);
  return json({
    id: String(w.id),
    title: w.title || "",
    src: w.src,
    price: prices[String(w.id)],
    listPrice: basePrices[String(w.id)],
    promo: globalThis.CARA_WORK_PRICING.sale.info(),
  });
}

async function createPayment(request, env, ctx) {
  if (!isSameSiteRequest(request, env)) return json({ error: "درخواست معتبر نیست." }, 403);
  const C = cfg(env);
  if (!env.ORDERS) return json({ error: "ذخیره‌ساز سفارش (KV) به Worker وصل نشده." }, 500);
  /* جلوی انبار شدن سفارش‌های pending توسط ربات */
  if (!(await rateLimit(env, "pay:" + clientIp(request), 10, 10 * 60 * 1000)))
    return json({ error: "تعداد تلاش‌ها زیاده؛ چند دقیقه بعد دوباره امتحان کن." }, 429);
  let body;
  try { body = await request.json(); } catch { return json({ error: "درخواست معتبر نیست." }, 400); }
  const account = await getAccountUser(request, env);
  const c = (body && body.customer) || {};
  const customer = {
    firstName: String(c.firstName || "").trim().slice(0, 60),
    lastName: String(c.lastName || "").trim().slice(0, 60),
    phone: normalizeIranMobile(c.phone),
    address: String(c.address || "").trim().slice(0, 500),
  };
  if (!customer.firstName || !customer.lastName || !customer.address)
    return json({ error: "اسم، فامیلی و آدرس رو کامل بنویس." }, 400);
  if (!/^09\d{9}$/.test(customer.phone)) return json({ error: "شماره موبایل باید شبیه 09123456789 باشه." }, 400);
  const gift = cleanGift(body.gift);

  let priceToman, listPriceToman = 0, siteDiscountToman = 0, extra;
  if (body.workId != null && body.workId !== "") {
    /* سفارش مستقیم از گالری؛ قیمت همیشه سمت سرور تعیین می‌شه */
    const { list, prices, basePrices } = await pricedWorks(env);
    const work = list.find((x) => String(x.id) === String(body.workId));
    if (!work) return json({ error: "این دستبند پیدا نشد؛ از گالری دوباره انتخابش کن." }, 404);
    if (work.noOrder || !prices[String(work.id)]) return json({ error: "این نمونه قابل سفارش مستقیم نیست؛ از «عکس به الگو» یا «طراحی دستی» سفارش بده." }, 400);
    listPriceToman = basePrices[String(work.id)];
    priceToman = prices[String(work.id)];
    siteDiscountToman = listPriceToman - priceToman;
    extra = { kind: "work", work: { id: String(work.id), title: work.title || "", src: work.src } };
  } else if (body.cart === true) {
    const cart = await loadCartForRequest(request, env, {
      cleanPattern, getWork: cartWorkResolver(env),
      pricePerBead: C.price, baseFee: C.base,
    });
    if (!cart.cartId || !cart.items.length) return json({ error: "سبد خریدت خالیه." }, 400);
    if (cart.items.some((item) => !item.available || !Number.isSafeInteger(item.unitPrice) || item.unitPrice <= 0))
      return json({ error: "یکی از کالاهای سبد دیگه قابل سفارش نیست؛ سبد رو بررسی و به‌روزرسانی کن." }, 400);
    priceToman = cart.totalToman;
    listPriceToman = cart.originalTotalToman;
    siteDiscountToman = cart.siteDiscountToman;
    extra = {
      kind: "cart",
      items: cart.items.map((item) => ({
        type: item.type, title: item.title, quantity: item.quantity, unitPrice: item.unitPrice,
        ...(item.workId ? { workId: item.workId } : {}),
        ...(item.image ? { src: item.image } : {}),
        ...(item.design ? { design: item.design } : {}),
      })),
      cartSnapshot: {
        cartId: cart.cartId,
        items: cart.items.map((item) => ({ id: item.id, updatedAt: item.updatedAt })),
      },
    };
  } else {
    if (!C.price) return json({ error: "قیمت هنوز تنظیم نشده، بعداً امتحان کن." }, 503);
    const pattern = cleanPattern(body.pattern);
    if (!pattern) return json({ error: "الگو معتبر نیست. دوباره توی استودیو بازش کن." }, 400);
    listPriceToman = Math.round(C.base + pattern.total * C.price);
    priceToman = globalThis.CARA_WORK_PRICING.sale.final(listPriceToman);
    siteDiscountToman = listPriceToman - priceToman;
    extra = { kind: "pattern", pattern };
  }

  /* کد تخفیف بازی (۱۰٪)؛ قیمت نهایی همیشه سمت سرور حساب می‌شه */
  let dc = null;
  if (body.discountCode) {
    /* جلوی حدس زدن کدها از این مسیر (همون سهمیه‌ی /api/game/code) */
    if (!(await rateLimit(env, "code:" + clientIp(request), 30, 60 * 1000)))
      return json({ error: "تعداد تلاش‌ها زیاده؛ یه دقیقه بعد دوباره امتحان کن." }, 429);
    dc = await checkCode(env, body.discountCode);
    if (!dc) return json({ error: "کد تخفیف نامعتبر یا قبلاً استفاده شده." }, 400);
    priceToman = Math.round(priceToman * (1 - ((await codeDiscount(env, dc)) || DISCOUNT)));
  }

  /* هزینه‌ی ارسال بعد از تخفیف کالا اضافه می‌شه و خودِ سرور مبلغ درگاه را می‌سازد. */
  const shippingToman = C.shipping;
  priceToman += shippingToman;

  const provider = body.provider === "digipay" ? "digipay" : "zibal";
  if (provider === "digipay") {
    if (!digipayConfigured(env)) return json({ error: "درگاه دیجی‌پی روی Worker تنظیم نشده." }, 503);
  } else {
    if (!C.merchant) return json({ error: "کد درگاه (ZIBAL_MERCHANT) روی Worker تنظیم نشده." }, 503);
    if (!C.relaySecret) return json({ error: "RELAY_SECRET روی Worker تنظیم نشده." }, 503);
  }
  if (!(priceToman * 10 >= 10000)) return json({ error: "مبلغ کمتر از حداقل مجاز درگاه است." }, 400);

  const order = {
    id: crypto.randomUUID(),
    status: "pending",
    fulfillment: "new",
    createdAt: new Date().toISOString(),
    sandbox: (provider === "digipay" ? /uat\.|\.info/i.test(String(env.DIGIPAY_BASE || "")) : C.sandbox) || !!(extra.work && extra.work.id === TEST_WORK.id),
    provider,
    priceToman,
    ...(shippingToman > 0 ? { shippingToman } : {}),
    ...(siteDiscountToman > 0 ? { listPriceToman, siteDiscountToman } : {}),
    customer,
    ...(account ? { userId: account.id } : {}),
    ...(dc ? { discountCode: dc } : {}),
    ...(gift ? { gift } : {}),
    ...extra,
  };
  /* رزرو اتمیک کد قبل از ساختن سفارش؛ اگه هم‌زمان یکی دیگه گرفتتش، این سفارش ساخته نمی‌شه */
  if (dc && !(await reserveCode(env, dc, order.id))) return json({ error: "کد تخفیف نامعتبر یا قبلاً استفاده شده." }, 400);
  await saveOrder(env, order);
  /* Best-effort public tracking token; a D1 outage must never block checkout. */
  const trackToken = await issueOrderToken(env, order.id);

  /* اعلان ثبت سفارش بعد از آماده شدن لینک پرداخت ارسال می‌شه؛ پرداخت‌نشدن مانع اعلان نیست. */
  const announceCreated = () => ctx ? ctx.waitUntil(notifyCreated(C, env, order)) : notifyCreated(C, env, order);

  /* دیجی‌پی: تیکت مستقیم از Worker ساخته می‌شه و مشتری به redirectUrl می‌ره */
  if (provider === "digipay") {
    const t = await digipayCreateTicket(env, {
      amountRial: priceToman * 10, phone: customer.phone, providerId: order.id, callbackUrl: `${C.site}/api/digipay-callback`,
    });
    if (!t.ok) {
      order.status = "failed"; order.error = "digipay ticket: " + String(t.message || "").slice(0, 120);
      await saveOrder(env, order);
      if (dc) await releaseCode(env, dc, order.id);
      return json({ error: "وصل شدن به دیجی‌پی نشد؛ دوباره امتحان کن یا با درگاه دیگه پرداخت کن." }, 502);
    }
    order.digipayTicket = t.ticket;
    await saveOrder(env, order);
    announceCreated();
    return json({ paymentUrl: t.redirectUrl, orderId: order.id, trackToken });
  }

  /* Worker دیگه خودش با زیبال حرف نمی‌زنه (فایروال هاست آی‌پی Cloudflare رو می‌بنده).
     یه بلیت امضاشده می‌سازیم؛ مرورگر مشتری (آی‌پی ایرانی) با اون می‌ره pay.php روی هاست و اون درخواست رو به زیبال می‌ده. */
  const d = b64u(JSON.stringify({
    o: order.id,
    a: priceToman * 10 /* زیبال ریال می‌گیره */,
    m: customer.phone,
    x: `cara order ${order.id.slice(0, 8)}`,
    e: Math.floor(Date.now() / 1000) + 900,
  }));
  const paymentUrl = `${C.payUrl}?d=${d}&sig=${await hmac(C.relaySecret, d)}`;
  announceCreated();
  return json({ paymentUrl, orderId: order.id, trackToken });
}

/* تأیید پرداخت با زیبال. هم از بازگشت مشتری از درگاه صدا زده می‌شه، هم از دکمه‌ی «بررسی وضعیت» توی admin.html.
   markFailed=false یعنی اگه پرداخت پیدا نشد، وضعیت سفارش رو خراب نکن. */
async function settle(C, env, order, markFailed, ctx, pre) {
  const later = (p) => (ctx ? ctx.waitUntil(p) : p); /* اعلان نباید مشتری رو معطل کنه */
  const v = pre || (order.provider === "digipay"
    ? await digipayVerify(env, { trackingCode: order.trackId, providerId: order.id, type: order.digipayType })
    : await zibal(C, "verify", { trackId: Number(order.trackId) })); /* pre = نتیجه‌ی تأییدی که callback.php روی هاست ایرانی گرفته و امضا کرده */
  const fresh = await getOrder(env, order.id);
  if (fresh && fresh.status === "paid") {
    if (fresh.cartSnapshot) {
      try { await clearPurchasedCartItems(env, fresh.cartSnapshot); }
      catch (error) { console.error("paid order cart cleanup retry failed", fresh.id, String(error).slice(0, 160)); }
    }
    return fresh; /* کال‌بک هم‌زمان قبلاً تأییدش کرده */
  }
  order.verify = v;
  const paid = v && (v.result === 100 || v.result === 201); /* ۲۰۱ = قبلاً تأیید شده */
  const rial = order.priceToman * 10;
  if (paid && !verifiedAmountMatches(v, rial)) {
    order.status = "review"; /* مبلغ غایب یا متفاوت؛ هرگز paid نشود */
    order.error = `amount missing or mismatch: ${v && v.amount} != ${rial}`;
    await saveOrder(env, order);
    console.error("payment amount mismatch", order.id, v && v.amount, rial);
    await later(telegram(env, `⚠️ پرداخت با مبلغ نامطابق یا بدون مبلغ، نیاز به بررسی دستی\n#${order.id.slice(0, 8)}\nمبلغ سفارش: ${rial} ریال، مبلغ دریافتی: ${v && v.amount} ریال\n${C.site}/admin.html`));
    return order;
  }
  if (paid) {
    order.status = "paid";
    order.paidAt = new Date().toISOString();
    order.refNumber = v.refNumber != null ? String(v.refNumber) : null;
    order.cardNumber = v.cardNumber || null;
    await saveOrder(env, order);
    if (order.discountCode) await useCode(env, order.discountCode, order.id);
    if (order.cartSnapshot) {
      try { await clearPurchasedCartItems(env, order.cartSnapshot); }
      catch (error) { console.error("paid order cart cleanup failed", order.id, String(error).slice(0, 160)); }
    }
    await later(notifyPaid(C, env, order));
    await later(notifyCustomer(env, order, "paid", C));
    return order;
  }
  if (markFailed) order.status = "failed";
  await saveOrder(env, order);
  if (markFailed && order.discountCode) await releaseCode(env, order.discountCode, order.id);
  console.error("zibal verify not paid", JSON.stringify(v));
  return order;
}

/* زیبال مشتری رو با GET برمی‌گردونه این‌جا: ?success=1&status=2&trackId=...&orderId=... */
async function paymentCallback(request, env, url, ctx) {
  const C = cfg(env);
  const back = (result, order) =>
    Response.redirect(`${C.site}/checkout.html?result=${result}${order ? "&order=" + order.id : ""}`, 302);
  try {
    let body = {};
    if (request.method === "POST") {
      const raw = await request.text();
      try { body = raw.trim().startsWith("{") ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw)); } catch {}
    }
    const g = (k) => String(url.searchParams.get(k) || body[k] || "");
    const trackId = g("trackId"), orderId = g("orderId"), success = g("success"), status = g("status");

    /* نتیجه‌ی امضاشده از callback.php (هاست ایرانی پرداخت رو با زیبال verify کرده) */
    const dd = g("d"), sig = g("sig");
    if (dd && sig) {
      if (!C.relaySecret || !same(sig, await hmac(C.relaySecret, dd))) { console.error("bad relay signature"); return back("failed"); }
      let t;
      try { t = JSON.parse(unb64u(dd)); } catch { return back("failed"); }
      if (!t || !t.o || !(t.e > Math.floor(Date.now() / 1000))) return back("failed");
      const o2 = await getOrder(env, String(t.o));
      if (!o2) { console.error("signed callback for unknown order", t.o); return back("failed"); }
      if (o2.status === "paid") return back("success", o2);
      if (!o2.trackId && t.t) o2.trackId = String(t.t);
      const o3 = await settle(C, env, o2, true, ctx, { result: 100, amount: t.a, refNumber: t.r, cardNumber: t.c });
      return back(o3.status === "paid" ? "success" : "failed", o3);
    }
    /* بدون امضا هیچ سفارشی تغییر نمی‌کنه (قبلاً این مسیر می‌تونست سفارش رو «ناموفق» کنه و کد تخفیف رو آزاد کنه) */
    if (/^[0-9a-f-]{36}$/i.test(orderId)) {
      const known = await getOrder(env, orderId);
      if (known && known.status === "paid") return back("success", known);
    }
    console.error("unsigned callback ignored", url.search);
    return back("failed");
  } catch (e) {
    console.error(e);
    return back("failed");
  }
}

/* برگشت مشتری از دیجی‌پی (POST یا GET): result, trackingCode, providerId (= id سفارش), type, amount.
   هیچ چیزی از callback باور نمی‌شه؛ پرداخت فقط با verify سمت سرور قبول می‌شه. */
async function digipayCallback(request, env, url, ctx) {
  const C = cfg(env);
  const back = (result, order) =>
    Response.redirect(`${C.site}/checkout.html?result=${result}${order ? "&order=" + order.id : ""}`, 303);
  try {
    if (!(await rateLimit(env, "dpcb:" + clientIp(request), 30, 60 * 1000))) return back("failed");
    let body = {};
    if (request.method === "POST") {
      const raw = await request.text();
      try { body = raw.trim().startsWith("{") ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw)); } catch {}
    }
    const g = (k) => String(url.searchParams.get(k) || body[k] || "");
    const orderId = g("providerId"), trackingCode = g("trackingCode"), result = g("result").toUpperCase();
    const parsedType = Number(g("type")), type = Number.isInteger(parsedType) && parsedType >= 0 ? parsedType : 11;
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) return back("failed");
    const order = await getOrder(env, orderId);
    if (!order || order.provider !== "digipay") return back("failed");
    if (order.status === "paid") return back("success", order);
    if (result !== "SUCCESS" || !trackingCode) {
      /* callback فقط اطلاع اولیه است؛ وضعیت سفارش و کد تخفیف را بر اساس ورودی تأییدنشده تغییر نمی‌دهیم. */
      return back("failed");
    }
    order.trackId = trackingCode;
    order.digipayType = type;
    const o = await settle(C, env, order, true, ctx);
    return back(o.status === "paid" || o.status === "review" ? "success" : "failed", o);
  } catch (e) {
    console.error(e);
    return back("failed");
  }
}

/* مقایسه‌ی رمز بدون لو دادن طول تطابق */
function same(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

const authed = (request, env) => {
  const t = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  return !!env.ADMIN_TOKEN && same(t, env.ADMIN_TOKEN);
};

async function allOrders(env) {
  const keys = [];
  let cursor;
  do {
    const l = await env.ORDERS.list({ prefix: "order:", cursor });
    keys.push(...l.keys);
    cursor = l.list_complete ? undefined : l.cursor;
  } while (cursor && keys.length < 2000);
  const out = [];
  for (let i = 0; i < keys.length; i += 25) {
    const part = await Promise.all(keys.slice(i, i + 25).map((k) => env.ORDERS.get(k.name)));
    for (const t of part) { try { const o = JSON.parse(t); if (o && o.id) out.push(o); } catch {} }
  }
  return out;
}

/* خلاصه‌ی یه سفارش برای لیست (الگوی کامل فقط توی ?id= می‌آد) */
function row(o) {
  const pt = o.pattern;
  return {
    id: o.id, code: o.id.slice(0, 8), status: o.status, fulfillment: o.fulfillment || "new",
    createdAt: o.createdAt, paidAt: o.paidAt || null, sandbox: !!o.sandbox, priceToman: o.priceToman,
    name: `${o.customer.firstName} ${o.customer.lastName}`, phone: o.customer.phone, address: o.customer.address,
    provider: o.provider || "zibal", kind: o.kind || "pattern", work: o.work || null,
    items: Array.isArray(o.items) ? o.items.map((item) => ({ title: item.title || "", quantity: item.quantity || 1, type: item.type || "" })) : [],
    size: pt ? `${pt.width}x${pt.height}` : "", beads: pt ? pt.total : 0, colors: pt ? pt.counts : null,
    tracking: o.tracking || "", note: o.note || "",
    trackId: o.trackId || null, refNumber: o.refNumber || null, cardNumber: o.cardNumber || null, error: o.error || null,
    gift: o.gift || null,
  };
}

/* ===== اعلان تلگرام ===== */
const tgEsc = (s) => String(s == null ? "" : s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
async function telegram(env, text) {
  const token = String(env.TELEGRAM_BOT_TOKEN || "").trim(), chat = String(env.TELEGRAM_CHAT_ID || "").trim();
  if (!token || !chat) return { ok: false, description: "TELEGRAM_BOT_TOKEN یا TELEGRAM_CHAT_ID تنظیم نشده" };
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10000),
    });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) console.error("telegram failed", r.status, JSON.stringify(j));
    return { ok: !!j.ok, description: j.description || "" };
  } catch (e) {
    console.error("telegram error", String(e).slice(0, 150));
    return { ok: false, description: String(e).slice(0, 150) };
  }
}
function orderText(C, o) {
  const c = o.customer || {}, pt = o.pattern;
  const what = o.kind === "cart" ? (o.items || []).map((item) => `• ${tgEsc(item.title)} × ${item.quantity} — ${Number(item.unitPrice * item.quantity).toLocaleString("fa-IR")} تومان`).join("\n") : o.kind === "work" ? `دستبند گالری: ${tgEsc(o.work && (o.work.title || o.work.id))}` : pt ? `الگوی دلخواه ${pt.width}×${pt.height} · ${pt.total} منجوق` : "";
  return [
    `${o.sandbox ? "🧪 سفارش آزمایشی" : "🛍 سفارش جدید (پرداخت شد)"} #${o.id.slice(0, 8)}`,
    `💰 ${Number(o.priceToman).toLocaleString("fa-IR")} تومان`,
    what,
    `👤 ${tgEsc(c.firstName)} ${tgEsc(c.lastName)}`,
    `📞 ${tgEsc(c.phone)}`,
    `📍 ${tgEsc(c.address)}`,
    o.refNumber ? `🧾 مرجع بانکی: ${tgEsc(o.refNumber)}` : "",
    o.gift ? `🎁 هدیه${o.gift.wrap ? " · بسته‌بندی هدیه" : ""}${o.gift.hidePrice ? " · بدون قیمت" : ""}${o.gift.message ? `\n💌 ${tgEsc(o.gift.message)}` : ""}` : "",
    `${C.site}/admin.html`,
  ].filter(Boolean).join("\n");
}
async function notifyPaid(C, env, o) {
  if (o.notified) return;
  const r = await telegram(env, orderText(C, o));
  if (r.ok) { const f = await getOrder(env, o.id); if (f) { f.notified = true; await saveOrder(env, f); } }
}

/* Direct messages to the customer's Telegram chat, when they signed in with Telegram.
   The bot can only message a user who has started it; failures are logged, never surfaced. */
async function telegramTo(env, chatId, text) {
  const token = String(env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!token || !chatId) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: String(chatId), text, parse_mode: "HTML", disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10000),
    });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) console.error("customer telegram failed", r.status, String(j.description || "").slice(0, 120));
    return !!j.ok;
  } catch (e) {
    console.error("customer telegram error", String(e).slice(0, 120));
    return false;
  }
}

async function notifyCustomer(env, order, event, C) {
  if (!order || !order.userId || !env.ACCOUNTS_DB || !env.TELEGRAM_BOT_TOKEN) return false;
  if (order.customerNotified && order.customerNotified[event]) return false;
  let chatId = "";
  try {
    const row = await env.ACCOUNTS_DB.prepare(
      "SELECT provider_subject FROM identity_links WHERE user_id = ? AND provider = 'telegram' LIMIT 1",
    ).bind(String(order.userId)).first();
    chatId = row ? String(row.provider_subject || "") : "";
  } catch (error) {
    console.error("customer chat lookup failed", String(error).slice(0, 120));
    return false;
  }
  if (!chatId) return false;
  const code = String(order.id).slice(0, 8);
  const lines = {
    paid: `✅ پرداخت سفارش <b>#${code}</b> تأیید شد.\nمبلغ: ${Number(order.priceToman).toLocaleString("fa-IR")} تومان\nبه‌زودی بافت سفارشت شروع می‌شه.`,
    weaving: `🧵 سفارش <b>#${code}</b> وارد مرحله‌ی بافت شد.\nوقتی آماده شد، کد رهگیری پست رو برات می‌فرستیم.`,
    shipped: `📦 سفارش <b>#${code}</b> ارسال شد.${order.tracking ? `\nکد رهگیری پست: <b>${tgEsc(order.tracking)}</b>` : ""}\nممنون که کارا رو انتخاب کردی.`,
  }[event];
  if (!lines) return false;
  const ok = await telegramTo(env, chatId, `${lines}\n\n${C.site}`);
  if (ok) {
    const stamp = new Date().toISOString();
    order.customerNotified = { ...(order.customerNotified || {}), [event]: stamp };
    const fresh = await getOrder(env, order.id);
    if (fresh) {
      fresh.customerNotified = { ...(fresh.customerNotified || {}), [event]: stamp };
      await saveOrder(env, fresh);
    }
  }
  return ok;
}
async function notifyCreated(C, env, o) {
  if (o.createdNotified) return;
  const c = o.customer || {}, pt = o.pattern;
  const what = o.kind === "cart" ? (o.items || []).map((item) => `• ${tgEsc(item.title)} × ${item.quantity} — ${Number(item.unitPrice * item.quantity).toLocaleString("fa-IR")} تومان`).join("\n") : o.kind === "work" ? `دستبند گالری: ${tgEsc(o.work && (o.work.title || o.work.id))}` : pt ? `الگوی دلخواه ${pt.width}×${pt.height} · ${pt.total} منجوق` : "";
  const message = [
    `🆕 سفارش جدید — در انتظار پرداخت #${o.id.slice(0, 8)}`,
    `💰 ${Number(o.priceToman).toLocaleString("fa-IR")} تومان`,
    `🏦 درگاه: ${o.provider === "digipay" ? "دیجی‌پی" : "زیبال"}`,
    what,
    `👤 ${tgEsc(c.firstName)} ${tgEsc(c.lastName)}`,
    `📞 ${tgEsc(c.phone)}`,
    `📍 ${tgEsc(c.address)}`,
    o.gift ? `🎁 هدیه${o.gift.wrap ? " · بسته‌بندی هدیه" : ""}${o.gift.hidePrice ? " · بدون قیمت" : ""}${o.gift.message ? `\n💌 ${tgEsc(o.gift.message)}` : ""}` : "",
    `${C.site}/admin.html`,
  ].filter(Boolean).join("\n");
  const r = await telegram(env, message);
  if (r.ok) { const f = await getOrder(env, o.id); if (f) { f.createdNotified = true; await saveOrder(env, f); } }
}

/* دیدن و مدیریت سفارش‌ها (توکن فقط توی هدر Authorization: Bearer ...). صفحه‌ی admin.html همین رو صدا می‌زنه.
   GET  /api/admin/orders              → سفارش‌های پرداخت‌شده (با ?status=all همه‌ی سفارش‌ها)
   GET  /api/admin/orders?id=<کد کامل> → جزئیات کامل یه سفارش (با الگو)
   POST /api/admin/orders {id, fulfillment:"new|weaving|shipped"}  → تغییر وضعیت ارسال
   POST /api/admin/orders {id, action:"recheck"}                   → دوباره از زیبال بپرس پرداخت شده یا نه
   POST /api/admin/orders {id, action:"delete", confirm}           → حذف یه سفارش (برای پرداخت‌شده‌ی واقعی confirm = ۸ حرف اول کد سفارش)
   POST /api/admin/orders {action:"purge", scope:"sandbox|unpaid"} → حذف گروهی آزمایشی‌ها / ناموفق‌های قدیمی
   POST /api/admin/orders {id, tracking, note}                     → کد رهگیری پست و یادداشت */
/* سقف درخواست قبل از بررسی رمز، تا حدس زدن رمز عملاً ممکن نباشه */
async function adminGate(request, env) {
  const ip = clientIp(request);
  return (await rateLimit(env, "adm:" + ip, 120, 10 * 60 * 1000)) ? null : json({ error: "تعداد درخواست زیاده؛ چند دقیقه بعد دوباره امتحان کن." }, 429);
}
async function adminCustomers(request, env) {
  const gate = await adminGate(request, env); if (gate) return gate;
  if (!authed(request, env)) return json({ error: "unauthorized" }, 401);
  if (request.method !== "GET") return json({ error: "method not allowed" }, 405);
  if (!env.ACCOUNTS_DB) return json({ error: "پایگاه داده‌ی حساب‌ها در دسترس نیست." }, 503);
  const result = await env.ACCOUNTS_DB.prepare(
    `SELECT u.id, u.created_at, p.display_name, p.username, p.phone, p.phone_verified_at,
            p.marketing_sms_consent, p.marketing_sms_consent_at, p.marketing_sms_revoked_at,
            t.provider_subject AS telegram_id
     FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
     LEFT JOIN identity_links t ON t.user_id = u.id AND t.provider = 'telegram'
     WHERE u.status = 'active' ORDER BY u.created_at DESC LIMIT 5000`
  ).all();
  return json((result.results || []).map((row) => ({
    id: row.id,
    telegramId: row.telegram_id || null,
    displayName: row.display_name || "",
    username: row.username || null,
    phone: row.phone || "",
    phoneVerified: !!row.phone_verified_at,
    marketingSmsConsent: !!row.marketing_sms_consent,
    marketingSmsConsentAt: row.marketing_sms_consent_at || null,
    marketingSmsRevokedAt: row.marketing_sms_revoked_at || null,
    createdAt: row.created_at,
    marketingEligible: !!(row.phone && row.phone_verified_at && row.marketing_sms_consent),
  })));
}
/* وضعیت سامانه برای پنل ادمین: نسخه‌ی Worker، bindingها، مایگریشن‌ها و شمارش‌ها. */
async function adminSystem(request, env) {
  const gate = await adminGate(request, env); if (gate) return gate;
  if (!authed(request, env)) return json({ error: "unauthorized" }, 401);
  if (request.method !== "GET") return json({ error: "method not allowed" }, 405);
  const meta = env.CF_VERSION_METADATA || {};
  const out = {
    version: meta.id || null,
    tag: meta.tag || null,
    now: new Date().toISOString(),
    bindings: {
      orders: !!env.ORDERS,
      accounts: !!env.ACCOUNTS_DB,
      game: !!env.GAME,
      telegram: !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
      customerTelegram: !!env.TELEGRAM_BOT_TOKEN,
      digipay: digipayConfigured(env),
      admin: !!env.ADMIN_TOKEN,
      site: cfg(env).site,
    },
    migrations: [],
    counts: {},
  };
  if (env.ACCOUNTS_DB) {
    try {
      const m = await env.ACCOUNTS_DB.prepare("SELECT name FROM d1_migrations ORDER BY id").all();
      out.migrations = (m.results || []).map((row) => row.name);
    } catch (error) {
      out.migrationsError = String(error).slice(0, 160);
    }
    for (const [name, sql] of [
      ["users", "SELECT COUNT(*) AS n FROM users"],
      ["orders", "SELECT COUNT(*) AS n FROM orders"],
      ["challenges", "SELECT COUNT(*) AS n FROM challenges"],
      ["reviews", "SELECT COUNT(*) AS n FROM reviews"],
      ["tokens", "SELECT COUNT(*) AS n FROM order_access_tokens"],
    ]) {
      try {
        const row = await env.ACCOUNTS_DB.prepare(sql).first();
        out.counts[name] = row ? Number(row.n) || 0 : 0;
      } catch {
        out.counts[name] = null;
      }
    }
  }
  return json(out);
}

/* همگام‌سازی KV → D1: GET = مقایسه، POST {cursor} = یک قدم کپی سفارش‌های قدیمی (تا done:true تکرار کن) */
async function adminOrdersSync(request, env) {
  const gate = await adminGate(request, env); if (gate) return gate;
  if (!authed(request, env)) return json({ error: "unauthorized" }, 401);
  if (request.method === "GET") return json(await compareOrders(env));
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  let b = {};
  try { b = await request.json(); } catch {}
  return json(await backfillOrders(env, { cursor: b && b.cursor ? String(b.cursor) : undefined }));
}
async function admin(request, env, url, ctx) {
  const gate = await adminGate(request, env); if (gate) return gate;
  if (!authed(request, env)) return json({ error: "unauthorized" }, 401);
  if (!env.ORDERS) return json({ error: "KV وصل نیست." }, 500);
  if (request.method === "POST") {
    let b;
    try { b = await request.json(); } catch { return json({ error: "bad request" }, 400); }
    /* پاک‌سازی گروهی: scope = "sandbox" (آزمایشی‌ها) یا "unpaid" (ناموفق/در انتظارِ قدیمی‌تر از ۲ ساعت) */
    if (b.action === "purge") {
      const scope = String(b.scope || "");
      const cutoff = Date.now() - 2 * 3600 * 1000;
      let n = 0;
      for (const x of await allOrders(env)) {
        const hit = scope === "sandbox" ? !!x.sandbox
          : scope === "unpaid" ? (x.status === "pending" || x.status === "failed") && Date.parse(x.createdAt) < cutoff
          : false;
        if (hit) { await removeOrder(env, x); n++; }
      }
      return json({ deleted: n });
    }
    const o = await getOrder(env, String(b.id || ""));
    if (!o) return json({ error: "not found" }, 404);
    if (b.action === "delete") {
      const real = (o.status === "paid" || o.status === "review") && !o.sandbox;
      if (real && String(b.confirm || "") !== o.id.slice(0, 8))
        return json({ error: "برای حذف سفارش پرداخت‌شده باید کد سفارش رو تایپ کنی." }, 400);
      await removeOrder(env, o);
      return json({ deleted: 1, id: o.id });
    }
    if (b.action === "recheck") {
      if (o.status === "paid") return json(row(o));
      if (!o.trackId) return json({ error: "این سفارش شماره‌ی پیگیری درگاه نداره (درخواست پرداختش ساخته نشده)." }, 400);
      return json(row(await settle(cfg(env), env, o, false, ctx)));
    }
    if (typeof b.tracking === "string" || typeof b.note === "string") {
      if (typeof b.tracking === "string") o.tracking = b.tracking.trim().slice(0, 60); /* کد رهگیری پست */
      if (typeof b.note === "string") o.note = b.note.trim().slice(0, 500); /* یادداشت داخلی */
      await saveOrder(env, o);
      if (o.tracking && o.fulfillment === "shipped") {
        const C = cfg(env);
        if (ctx) ctx.waitUntil(notifyCustomer(env, o, "shipped", C)); else await notifyCustomer(env, o, "shipped", C);
      }
    }
    if (FULFIL.includes(b.fulfillment)) {
      const changed = (o.fulfillment || "new") !== b.fulfillment;
      o.fulfillment = b.fulfillment;
      await saveOrder(env, o);
      if (changed && (b.fulfillment === "weaving" || b.fulfillment === "shipped")) {
        const C = cfg(env);
        if (ctx) ctx.waitUntil(notifyCustomer(env, o, b.fulfillment, C)); else await notifyCustomer(env, o, b.fulfillment, C);
      }
    }
    return json(row(o));
  }
  const id = url.searchParams.get("id");
  if (id) { const o = await getOrder(env, id); return o ? json({ ...o, fulfillment: o.fulfillment || "new" }) : json({ error: "not found" }, 404); }
  const all = url.searchParams.get("status") === "all";
  const rows = (await allOrders(env))
    .filter((o) => all || o.status === "paid" || o.status === "review")
    .map(row);
  rows.sort((a, b) => String(b.paidAt || b.createdAt).localeCompare(String(a.paidAt || a.createdAt)));
  return json(rows);
}

/* عیب‌یابی (فقط با ADMIN_TOKEN):
   curl.exe -H "Authorization: Bearer ADMIN_TOKEN" "https://caraw.ir/api/admin/debug?zibal=1"
   با ?zibal=1 یه درخواست آزمایشی ۱۰٬۰۰۰ ریالی به زیبال می‌فرسته و جواب خامش رو نشون می‌ده (فقط یه تراکنش در انتظار می‌سازه) */
async function debug(request, env, url) {
  const gate = await adminGate(request, env); if (gate) return gate;
  if (!authed(request, env)) return json({ error: "unauthorized" }, 401);
  const C = cfg(env), raw = String(env.ZIBAL_MERCHANT || "");
  const out = { sandbox: C.sandbox, hasMerchant: !!C.merchant, merchant: { length: raw.length, cleanLength: C.merchant.length, masked: C.merchant.slice(0, 2) + "…" + C.merchant.slice(-2) },
    telegram: !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID), api: C.api, viaRelay: !!C.relayKey, kv: !!env.ORDERS, site: C.site, pricePerBead: C.price, baseFee: C.base, shippingToman: C.shipping, callback: callbackOf(C), digipay: digipayConfigured(env) };
  try {
    const r = await fetch(`${C.site}/js/works.js`);
    const txt = await r.text();
    out.works = { status: r.status, length: txt.length, head: txt.slice(0, 120) };
    try { const a = extractArray(txt); out.works.arrayFound = !!a; out.works.count = a ? parseLoose(a).length : 0; }
    catch (e) { out.works.parseError = String(e).slice(0, 200); }
  } catch (e) { out.works = { error: String(e) }; }
  if (url.searchParams.get("zibal"))
    out.zibal = await zibal(C, "request", { amount: 10000, callbackUrl: callbackOf(C), orderId: "debug-" + Date.now(), description: "debug" });
  if (url.searchParams.get("telegram")) out.telegramTest = await telegram(env, "✅ اتصال تلگرام cara برقراره");
  return json(out);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    try {
      const cartResponse = await handleCartRequest(request, env, url, {
        rateLimit, cleanPattern, getWork: cartWorkResolver(env),
        pricePerBead: cfg(env).price, baseFee: cfg(env).base,
      });
      if (cartResponse) return cartResponse;
      const challengeResponse = await handleChallengeRequest(request, env, url, {
        rateLimit, cleanPattern, mintCode, isValidColor: (c) => VALID.has(c),
        adminGuard: async (req) => {
          const gate = await adminGate(req, env); if (gate) return gate;
          return authed(req, env) ? null : json({ error: "unauthorized" }, 401);
        },
      });
      if (challengeResponse) return challengeResponse;
      const accountResponse = await handleAccountRequest(request, env, url, rateLimit, cleanPattern);
      if (accountResponse) return accountResponse;
      const adminOnly = async (req) => {
        const gate = await adminGate(req, env);
        if (gate) return gate;
        return authed(req, env) ? null : json({ error: "unauthorized" }, 401);
      };
      const trackResponse = await handleTrackRequest(request, env, url, { rateLimit, getOrder, adminGuard: adminOnly });
      if (trackResponse) return trackResponse;
      const reviewResponse = await handleReviewRequest(request, env, url, { rateLimit, getAccountUser, adminGuard: adminOnly });
      if (reviewResponse) return reviewResponse;
      if (p === "/api/version" && request.method === "GET") {
        const meta = env.CF_VERSION_METADATA || {};
        return json({ version: meta.id || null, tag: meta.tag || null, now: new Date().toISOString() });
      }
      if (p === "/api/config" && request.method === "GET") {
        const C = cfg(env);
        return json({
          pricePerBead: C.price,
          baseFee: C.base,
          shippingToman: C.shipping,
          digipay: digipayConfigured(env),
          promo: globalThis.CARA_WORK_PRICING.sale.info(),
        });
      }
      if (p === "/api/works" && request.method === "GET") return await worksInfo(env);
      if (p === "/api/work" && request.method === "GET") return await workInfo(env, url);
      if (p === "/api/assistant" && request.method === "POST") return await handleAssistantRequest(request, env, url, { rateLimit, clientIp, pricedWorks });
      if (p === "/api/order-status" && request.method === "GET") {
        const id = String(url.searchParams.get("id") || "");
        if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "not found" }, 404);
        const order = await getOrder(env, id);
        if (!order) return json({ error: "not found" }, 404);
        return json({
          status: String(order.status || "pending"),
          fulfillment: String(order.fulfillment || "new"),
          tracking: typeof order.tracking === "string" ? order.tracking : null,
        });
      }
      if (p === "/api/create-payment" && request.method === "POST") return await createPayment(request, env, ctx);
      if (p === "/api/payment-callback") return await paymentCallback(request, env, url, ctx);
      if (p === "/api/digipay-callback") return await digipayCallback(request, env, url, ctx);
      if (p === "/api/admin/debug") return await debug(request, env, url);
      if (p === "/api/admin/customers") return await adminCustomers(request, env);
      if (p === "/api/admin/system") return await adminSystem(request, env);
      if (p === "/api/admin/orders-sync") return await adminOrdersSync(request, env);
      if (p === "/api/admin/orders") return await admin(request, env, url, ctx);
      const gameRes = await handleGame(request, env, url);
      if (gameRes) return gameRes;
      if (p.startsWith("/api/")) return json({ error: "not found" }, 404);
      /* مسیر غیر از /api: فقط روی دامنه‌ی خود سایت به GitHub Pages پاس داده می‌شه (روی api.caraw.ir مبدأیی نیست و ۵۲۲ می‌شد) */
      const siteHost = new URL(cfg(env).site).hostname;
      if (url.hostname === siteHost || url.hostname === "www." + siteHost) return fetch(request);
      return json({ error: "not found" }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: "یه مشکل پیش اومد، دوباره امتحان کن." }, 500);
    }
  },
};
