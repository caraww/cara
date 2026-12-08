/* دستیار «کارا» روی Workers AI.
   مدل GLM-4.7-Flash روی پلن Free هم قابل استفاده است و سهمیهٔ روزانهٔ ۱۰٬۰۰۰ نورون را
   با سقف درخواست پایین نگه می‌داریم تا هزینه‌ای ایجاد نشود. */
export const ASSISTANT_MODEL = "@cf/zai-org/glm-4.7-flash";
const FALLBACK_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const DAILY_CAP = 60;
const HOURLY_IP_CAP = 12;
const MAX_MESSAGE = 700;
const MAX_HISTORY = 6;

const PAGE_LABELS = {
  "/": "صفحهٔ اصلی",
  "/gallery.html": "گالری دستبندها",
  "/builder.html": "استودیوی طراحی دستبند",
  "/upload.html": "عکس به الگو",
  "/cart.html": "سبد خرید",
  "/checkout.html": "پرداخت و تکمیل سفارش",
  "/faq.html": "پرسش‌های پرتکرار",
  "/size.html": "راهنمای اندازهٔ مچ",
  "/track.html": "پیگیری سفارش",
  "/sale.html": "حراج بلک فرایدی",
  "/starter.html": "دستبندهای خوش‌قیمت",
  "/colors/": "رنگ‌های منجوق",
  "/about.html": "دربارهٔ کارا",
  "/blog/": "بلاگ کارا",
};

const fa = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return "";
  try { return new Intl.NumberFormat("fa-IR").format(num); } catch { return String(num); }
};
const price = (n) => (fa(n) ? `${fa(n)} تومان` : "قیمت در گالری");

function json(obj, code = 200) {
  return new Response(JSON.stringify(obj), {
    status: code,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return request.headers.get("Sec-Fetch-Site") === "same-origin";
  try {
    const received = new URL(origin).origin;
    const allowed = [env.BASE_URL || "https://caraw.ir", request.url].map((u) => new URL(u).origin);
    return allowed.includes(received);
  } catch { return false; }
}

export function buildSystemPrompt(products = [], prices = {}, page = "/") {
  const items = products
    .filter((w) => w && !w.noOrder)
    .map((w) => `- ${w.title || w.id} | ${price(prices[String(w.id)])} | ${(w.tags || []).join("، ")}`)
    .join("\n");
  return `تو «کارا» هستی؛ دستیار خرید سایت کارا (caraw.ir) که دستبند منجوقی دست‌باف می‌فروشد.
لحن: خودمانی، کوتاه، صادق و مطمئن. فقط فارسی و با نیم‌فاصله بنویس. حداکثر ۴ جمله.
قواعد سخت:
- فقط از اطلاعات همین پیام جواب بده. قیمت، موجودی، تخفیف یا زمان تحویل از خودت نساز.
- اگر جواب در اطلاعات نبود، صادقانه بگو و کاربر را به صفحهٔ مرتبط یا پشتیبانی ارجاع بده.
- هیچ‌وقت اطلاعات کارت بانکی یا رمز نخواه. اگر کاربر اطلاعات حساس فرستاد، بگو آن را در چت نفرستد.
- اگر سؤال بی‌ربط بود، بگو فقط دربارهٔ کارا و خرید دستبند می‌توانی کمک کنی.
- لینک‌ها را فقط به شکل [متن](/path) بنویس. HTML یا مارک‌داون اضافه ننویس.

اطلاعات ثابت:
- ارسال با پست؛ آماده‌سازی حداکثر ۷ روز؛ هزینهٔ ارسال ۱۰۰٬۰۰۰ تومان و در خلاصهٔ سفارش نمایش داده می‌شود.
- پرداخت آنلاین با درگاه امن زیبال یا کیف پول دیجی‌پی؛ اطلاعات کارت روی سایت ذخیره نمی‌شود.
- مرجوعی: تا ۷ روز اگر با طرح تأییدشده فرق داشت؛ ضمانت بافت ۳۰ روز؛ سفارشی به‌خاطر تغییر سلیقه مرجوع نمی‌شود.
- سایز: راهنمای اندازهٔ مچ در /size.html؛ گره دستبند قابل تنظیم است.
- سفارش: گالری → افزودن به سبد → سبد → پرداخت. سفارشی: /builder.html یا /upload.html.
- پیگیری: /track.html با کد سفارش.
- حراج: ۳۰٪ تا ۱۳ آذر؛ قیمت صفحه و درگاه یکی است.
- پشتیبانی: اینستاگرام @_.caraw یا ۰۹۳۵۲۵۲۸۲۰۱.
- صفحهٔ فعلی کاربر: ${PAGE_LABELS[page] || "صفحهٔ سایت"}

محصولات قابل سفارش (عنوان | قیمت | برچسب):
${items || "- فهرست محصولات فعلاً در دسترس نیست؛ قیمت از خودت نساز."}`;
}

function replyText(out) {
  const value = out?.response ?? out?.result?.response ?? out?.choices?.[0]?.message?.content ?? out?.choices?.[0]?.text ?? out?.result?.choices?.[0]?.message?.content;
  if (Array.isArray(value)) return value.map((part) => (typeof part === "string" ? part : part?.text || part?.content || "")).join("");
  if (value && typeof value === "object") return value.text || value.content || "";
  return value;
}

function cleanReply(value) {
  return String(value || "")
    .replace(/<think[\s\S]*?<\/think>/gi, "")
    .replace(/\r/g, "\n")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\*\*|__/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/`/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 1200);
}

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

function readHistory(body) {
  if (!Array.isArray(body.history)) return [];
  return body.history
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 600) }))
    .filter((m) => m.content);
}

export async function handleAssistantRequest(request, env, url, deps) {
  if (url.pathname !== "/api/assistant") return null;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (env.TEST_MODE !== "1" && !allowedOrigin(request, env)) return json({ error: "forbidden" }, 403);
  if (!env.AI) return json({ error: "assistant_unavailable" }, 503);

  if (env.GAME) {
    if (!(await deps.rateLimit(env, "assistant:20261202:day", DAILY_CAP, 24 * 60 * 60 * 1000)))
      return json({ error: "assistant_busy" }, 429);
    if (!(await deps.rateLimit(env, "assistant:20261202:ip:" + deps.clientIp(request), HOURLY_IP_CAP, 60 * 60 * 1000)))
      return json({ error: "assistant_busy" }, 429);
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "bad_request" }, 400); }
  const message = String(body.message || "").trim().slice(0, MAX_MESSAGE);
  if (message.length < 2) return json({ error: "empty_message" }, 400);
  const plainMessage = message.replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
  if (/(?:\d[\s-]?){10,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(plainMessage))
    return json({ error: "sensitive_message" }, 400);

  let products = [], prices = {};
  try {
    const catalog = await deps.pricedWorks(env);
    products = catalog.list || [];
    prices = catalog.prices || {};
  } catch {}

  const page = Object.prototype.hasOwnProperty.call(PAGE_LABELS, body.page) ? body.page : "/";
  const messages = [
    { role: "system", content: buildSystemPrompt(products, prices, page) },
    ...readHistory(body),
    { role: "user", content: message },
  ];

  const base = { messages, max_tokens: 320, temperature: 0.35 };
  const attempts = [
    {
      model: ASSISTANT_MODEL,
      // GLM-4.7-Flash is a reasoning model. Keep the answer short and skip the
      // hidden thinking pass so the reply budget is not spent before visible text.
      options: { ...base, chat_template_kwargs: { enable_thinking: false, clear_thinking: true } },
    },
    { model: ASSISTANT_MODEL, options: base },
    { model: FALLBACK_MODEL, options: base },
  ];

  for (const attempt of attempts) {
    try {
      const out = await withTimeout(env.AI.run(attempt.model, attempt.options), 25000, "ai_timeout");
      const reply = cleanReply(replyText(out));
      if (!reply) throw new Error("empty_reply");
      return json({ reply, model: attempt.model, ai: true });
    } catch (e) {
      console.error("assistant ai attempt failed:", attempt.model, e?.stack || String(e));
    }
  }
  return json({ error: "assistant_unavailable" }, 503);
}
