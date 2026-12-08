/* checkout.js — فقط صفحه‌ی سفارش (checkout.html)
   ترتیب لود: palette.js ← checkout.js ← decor.js
   داخلش (به همین ترتیب اجرا می‌شن):
     ۰) ابزارهای مشترک (تبدیل ارقام فارسی، اصلاح شماره موبایل)
     ۱) کد تخفیف: پر شدن خودکار از بازی + بررسی زنده
     ۲) سفارش مستقیم یه دستبند از گالری (checkout.html?work=...)
     ۳) سفارش الگوی خودت از استودیو + برگشت از درگاه */

/* ==================================================================
   ابزارهای مشترک سفارش (قبلاً دو بار توی checkout-work و checkout نوشته شده بود)
   ================================================================== */
const digits = (s) => s.replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const phoneFix = (s) => { s = digits(String(s)).replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff().-]/g, ""); s = s.replace(/^(?:\+98|0098|98)0?(?=9\d{9}$)/, "0"); return /^9\d{9}$/.test(s) ? "0" + s : s; }; /* فرمت‌های محلی و +98/0098 با رقم فارسی یا عربی */
const giftOf = (f) => {
  const wrap = !!f.giftWrap, hidePrice = !!f.hidePrice;
  const message = String(f.giftMessage || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
  return wrap || hidePrice || message ? { wrap, hidePrice, message } : null;
};
const saleHTML = (original, current) => {
  const S = window.CARA_SALE, before = Number(original) || Number(current) || 0;
  return S && before > Number(current) ? S.priceHTML(before) : Number(current).toLocaleString("fa-IR") + " تومان";
};
let shippingToman = 100000;
const shippingText = () => Number(shippingToman).toLocaleString("fa-IR") + " تومان";
fetch("/api/config", { cache: "no-store" }).then((r) => r.json()).then((cfg) => {
  const value = Number(cfg && cfg.shippingToman);
  if (Number.isFinite(value) && value >= 0) shippingToman = value;
}).catch(() => {});


/* ==================================================================
   انتخاب درگاه: دکمه‌ی «پرداخت با کیف پول دیجی‌پی» کنار دکمه‌ی اصلی (زیبال).
   مقدار window.CARA_GATEWAY توی درخواست /api/create-payment به‌عنوان provider می‌ره.
   ================================================================== */
try {
(() => {
  window.CARA_GATEWAY = "zibal";
  const pay = document.getElementById("pay");
  if (!pay || new URLSearchParams(location.search).has("result")) return;
  const picker = document.createElement("section");
  picker.className = "checkout-payment-picker";
  picker.setAttribute("aria-label", "انتخاب روش پرداخت");
  const intro = document.createElement("div");
  intro.className = "checkout-payment-picker__intro";
  const heading = document.createElement("h3");
  heading.textContent = "روش پرداخت رو انتخاب کن";
  const hint = document.createElement("p");
  hint.textContent = "یکی از دو درگاه رو بزن؛ بعد به صفحه‌ی پرداخت امن می‌ری.";
  intro.append(heading, hint);
  const actions = document.createElement("div");
  actions.className = "checkout-payment-actions";
  picker.append(intro, actions);
  pay.parentNode.insertBefore(picker, pay);
  actions.appendChild(pay);
  pay.classList.add("checkout-payment-choice", "checkout-payment-choice--zibal");
  const logo = (brand, src, width, height) => {
    const box = document.createElement("span");
    box.className = "checkout-payment-choice__logo";
    box.dataset.brand = brand;
    box.setAttribute("aria-hidden", "true");
    const img = new Image(width, height);
    img.src = src;
    img.alt = "";
    img.decoding = "async";
    box.append(img);
    return box;
  };
  const copy = (...parts) => {
    const box = document.createElement("span");
    box.className = "checkout-payment-choice__copy";
    box.append(...parts);
    return box;
  };
  const zibalTitle = document.createElement("span");
  zibalTitle.className = "checkout-payment-choice__title";
  zibalTitle.textContent = "پرداخت با زیبال";
  const zibalHint = document.createElement("span");
  zibalHint.className = "checkout-payment-choice__hint";
  zibalHint.textContent = "پرداخت آنلاین با کارت بانکی";
  pay.replaceChildren(logo("zibal", "/img/zibal-logo.svg", 94, 45), copy(zibalTitle, zibalHint));
  const dp = document.createElement("button");
  dp.type = "submit";
  dp.id = "payDigipay";
  dp.className = "checkout-payment-choice checkout-payment-choice--digipay";
  dp.setAttribute("form", "form");
  const dpTitle = document.createElement("span");
  dpTitle.className = "checkout-payment-choice__title";
  dpTitle.textContent = "پرداخت با دیجی‌پی";
  const dpHint = document.createElement("span");
  dpHint.className = "checkout-payment-choice__hint";
  dpHint.textContent = "با کیف پول یا اعتبار دیجی‌پی";
  dp.append(logo("digipay", "/img/digipay-logo.svg", 70, 15), copy(dpTitle, dpHint));
  actions.appendChild(dp);
  /* Hide the wallet option when the Worker has no DigiPay credentials. */
  fetch("/api/config", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((cfg) => { if (cfg && cfg.digipay === false) dp.remove(); })
    .catch(() => {});
  pay.addEventListener("click", () => { window.CARA_GATEWAY = "zibal"; });
  dp.addEventListener("click", () => { window.CARA_GATEWAY = "digipay"; });
  /* تا وقتی سفارش آماده نیست، انتخاب درگاه را پنهان نگه دار تا دکمه‌ی غیرفعال بی‌دلیل دیده نشود. */
  let settled = false, ready = false;
  const sync = () => {
    dp.disabled = pay.disabled;
    if (!pay.disabled) {
      picker.hidden = false;
      if (settled) ready = true;
    } else if (!ready) {
      picker.hidden = true;
    }
  };
  new MutationObserver(sync).observe(pay, { attributes: true, attributeFilter: ["disabled"] });
  sync();
  setTimeout(() => { settled = true; if (!pay.disabled) ready = true; sync(); }, 0);
})();
} catch (e) { console.error("checkout:gateway", e); }

/* Keep a broken external trust seal from leaving an empty white box. */
try {
  document.querySelectorAll(".sf__seal img").forEach((img) => {
    const box = img.closest(".sf__seal");
    const drop = () => { const link = img.closest("a"); if (link) link.remove(); };
    const show = () => {
      if (!box) return;
      box.hidden = false;
      box.removeAttribute("data-pending");
    };
    if (img.complete) return img.naturalWidth ? show() : drop();
    img.addEventListener("load", show, { once: true });
    img.addEventListener("error", drop, { once: true });
  });
} catch (e) { console.error("checkout:seal", e); }

/* ==================================================================
   ۱) کد تخفیف (قبلاً checkout-discount.js)
   ================================================================== */
try {
/* فیلد کد تخفیف صفحه‌ی سفارش: پر کردن خودکار از بازی، بررسی زنده‌ی کد. قبل از checkout.js لود بشه. */
(() => {
  const input = document.querySelector('input[name="discountCode"]'), note = document.getElementById("dcNote");
  if (!input || !note) return;
  /* پاک‌کردن کد تخفیف فقط پس از تأیید وضعیت paid از Worker انجام می‌شود. */
  if (new URLSearchParams(location.search).has("result")) return;
  try { const s = localStorage.getItem("cara-discount"); if (s && !input.value) input.value = s; } catch (e) {}
  let t, pct = 10;
  async function check() {
    const v = input.value.trim();
    if (!v) { note.textContent = ""; return; }
    try {
      const j = await (await fetch("/api/game/code?c=" + encodeURIComponent(v))).json();
      if (j.error) { note.textContent = j.error; note.style.color = ""; return; } /* مثلاً محدودیت تعداد درخواست */
      note.textContent = j.valid ? `✓ کد معتبره؛ ${Number(j.percent || pct).toLocaleString("fa-IR")}٪ تخفیف موقع رفتن به درگاه اعمال می‌شه.` : "این کد معتبر نیست، منقضی شده یا قبلاً استفاده شده.";
      note.style.color = j.valid ? "" : "#c93a2b";
    } catch (e) {}
  }
  input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(check, 400); });
  check();
  /* درصد تخفیف از سرور (همون DISCOUNT توی Worker) */
  fetch("/api/game/config").then((r) => r.json()).then((c) => { if (c.percent && c.percent !== pct) { pct = c.percent; check(); } }).catch(() => {});
})();
} catch (e) { console.error('checkout:discount', e); }

/* ==================================================================
   ۲) سفارش مستقیم از گالری (قبلاً checkout-work.js)
   ================================================================== */
try {
/* سفارش مستقیم یه دستبند از گالری: checkout.html?work=<id>
   بدون استودیو و پالت؛ فقط اطلاعات تحویل می‌گیره و با workId پرداخت می‌سازه.
   باید قبل از js/checkout.js لود بشه. */
(function () {
  const q = new URLSearchParams(location.search);
  const id = q.get("work");
  if (!id || q.get("result")) return; /* برگشت از درگاه رو خود checkout.js نشون می‌ده */

  const $ = (s) => document.querySelector(s);
  const form = $("#form"), err = $("#err"), pay = $("#pay");
  if (!form) return;
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const NUM = /^[\s0-9۰-۹.\-_)]+$/; /* عنوان‌های فقط‌عددی نشون داده نمی‌شن */
  const showErr = (m) => { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: "center", behavior: "smooth" }); };
  const fieldError = (fieldId, message) => {
    const el = document.getElementById(fieldId);
    if (!el) return;
    el.textContent = message || "";
    el.hidden = !message;
  };
  const deliveryAddress = (fd) => [
    String(fd.address || "").trim(),
    String(fd.city || "").trim(),
    String(fd.province || "").trim(),
    fd.postalCode ? "کدپستی " + digits(String(fd.postalCode)) : "",
  ].filter(Boolean).join("، ");
  let work = null;

  function render() {
    if (!work) return;
    const r = $("#result"); if (r) r.hidden = true;
    const fc = $("#formCard"), sc = $("#sumCard");
    if (fc) fc.hidden = false;
    if (sc) {
      sc.hidden = false;
      const h = sc.querySelector("h2"); if (h) h.textContent = "دستبند انتخابی";
      $("#sum").innerHTML =
        `<div style="display:flex;gap:18px;align-items:center;margin-bottom:12px">` +
        `<img src="/${esc(work.src)}" alt="" style="width:130px;height:130px;object-fit:contain;border-radius:14px;background:#ece6f2;padding:8px">` +
        `<div>${work.title && !NUM.test(work.title) ? `<b>${esc(work.title)}</b>` : ""}<div class="muted" style="font-size:16px">دقیقاً همین دستبند برات بافته می‌شه.</div></div></div>` +
        `<div class="stat"><span>قیمت کالا</span><strong>${saleHTML(work.listPrice, work.price)}</strong></div>` +
        `<div class="stat"><span>هزینه ارسال</span><strong style="font-size:15px">${shippingText()}</strong></div>` +
        `<div class="stat"><span>مبلغ قابل پرداخت</span><strong>${(Number(work.price) + Number(shippingToman)).toLocaleString("fa-IR")} تومان</strong></div>` +
        `<p class="ship-note">ارسال با پست به سراسر ایران؛ هزینه‌ی ارسال در مبلغ پرداخت لحاظ شده است.</p>`;
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    e.stopImmediatePropagation(); /* جلوی منطق الگوی checkout.js رو می‌گیره */
    err.hidden = true;
    const f = Object.fromEntries(new FormData(form));
    const customer = {};
    for (const k of ["firstName", "lastName", "phone", "province", "city", "postalCode"]) customer[k] = String(f[k] || "").trim();
    customer.phone = phoneFix(customer.phone);
    customer.postalCode = digits(customer.postalCode);
    customer.address = deliveryAddress(f);
    if (!customer.firstName || !customer.lastName || !String(f.address || "").trim()) return showErr("نام، نام خانوادگی و آدرس رو کامل وارد کن.");
    if (!/^09\d{9}$/.test(customer.phone)) {
      fieldError("phoneErr", "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع بشه.");
      return showErr("شماره موبایل باید شبیه 09123456789 باشه.");
    }
    fieldError("phoneErr", "");
    if (!customer.province || !customer.city) return showErr("استان و شهر رو کامل وارد کن.");
    if (!/^\d{10}$/.test(customer.postalCode)) {
      fieldError("postalErr", "کدپستی باید ۱۰ رقم باشه.");
      return showErr("کدپستی باید ۱۰ رقم باشه.");
    }
    fieldError("postalErr", "");
    if (pay) pay.disabled = true;
    window.CARA && CARA.track && CARA.track("checkout_start", { mode: "work", provider: window.CARA_GATEWAY });
    const workValue = Number(work && work.price) || 0;
    const workPayload = {
      currency: "IRT",
      value: workValue + Number(shippingToman),
      shipping: Number(shippingToman),
      items: workValue
        ? [{ item_id: String(id), item_name: (work && work.title) || id, item_category: "دستبند منجوقی", price: workValue, quantity: 1 }]
        : [],
    };
    window.CARA && CARA.ecom && CARA.ecom("begin_checkout", { ...workPayload, payment_type: window.CARA_GATEWAY });
    try {
      const r = await fetch("/api/create-payment", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: id, customer, discountCode: String(f.discountCode || "").trim(), provider: window.CARA_GATEWAY, gift: giftOf(f) }),
      });
      const j = await r.json().catch(() => ({}));
      if (j.paymentUrl) {
        if (j.orderId && j.trackToken) { try { localStorage.setItem("cara-track-" + j.orderId, j.trackToken); } catch {} }
        /* مبلغ سفارش برای رویداد purchase؛ order-status مبلغ برنمی‌گرداند */
        if (j.orderId) { try { sessionStorage.setItem("cara-order-" + j.orderId, JSON.stringify(workPayload)); } catch {} }
        window.CARA && CARA.track && CARA.track("payment_redirect", { mode: "work", provider: window.CARA_GATEWAY });
        return (location.href = j.paymentUrl);
      }
      showErr(j.error || `یه مشکل پیش اومد، دوباره امتحان کن. (کد ${r.status})`);
    } catch {
      showErr("اتصال برقرار نشد، دوباره امتحان کن.");
    }
    if (pay) pay.disabled = false;
  }, true);

  fetch("/api/work?id=" + encodeURIComponent(id))
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((w) => {
      work = w;
      if (document.readyState === "loading") addEventListener("DOMContentLoaded", render); else render();
    })
    .catch((s) => showErr("این دستبند پیدا نشد؛ از گالری دوباره انتخابش کن." + (s ? ` (کد ${s})` : "")));
})();
} catch (e) { console.error('checkout:work', e); }

/* ==================================================================
   ۳) سفارش الگو و برگشت از درگاه (قبلاً checkout.js)
   ================================================================== */
try {
(() => {
  const C = CARA, $ = (id) => document.getElementById(id), p = C.loadPattern(), q = new URLSearchParams(location.search);
  const showErr = (t) => { const e = $("err"); e.textContent = t; e.hidden = !t; if (t) e.scrollIntoView({ behavior: "smooth", block: "center" }); };
  const fieldError = (id, message) => { const el = $(id); if (!el) return; el.textContent = message || ""; el.hidden = !message; };
  const deliveryAddress = (fd) => [
    String(fd.address || "").trim(),
    String(fd.city || "").trim(),
    String(fd.province || "").trim(),
    fd.postalCode ? "کدپستی " + digits(String(fd.postalCode)) : "",
  ].filter(Boolean).join("، ");

  /* بارش مهره برای پرداخت موفق */
  function burst() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = document.createElement("canvas"); cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50";
    document.body.appendChild(cv);
    const g = cv.getContext("2d"), W = (cv.width = innerWidth), H = (cv.height = innerHeight);
    const ps = Array.from({ length: 90 }, () => ({ x: W / 2 + (Math.random() - 0.5) * 180, y: H * 0.35, vx: (Math.random() - 0.5) * 10, vy: -Math.random() * 11 - 3, c: C.palette[(Math.random() * C.palette.length) | 0].hex }));
    let t = 0;
    (function f() { g.clearRect(0, 0, W, H); ps.forEach((p) => { p.vy += 0.35; p.x += p.vx; p.y += p.vy; C.drawBead(g, p.x, p.y, 14, 11, p.c); }); if (++t < 170) requestAnimationFrame(f); else cv.remove(); })();
  }
  const res = q.get("result");
  const setCheckoutTitle = (text) => { const el = document.getElementById("checkoutTitle"); if (el) el.textContent = text; };
  if (res) {
    const main = document.querySelector("main");
    if (main) main.classList.add("is-checkout-result");
    if (res === "success") setCheckoutTitle("داریم پرداختت رو بررسی می‌کنیم…");
    /* شناسه‌ی سفارش را از نوار آدرس برمی‌داریم تا در گزارش‌های تحلیلی ثبت نشود؛
       برای رفرش همان شناسه در sessionStorage می‌ماند. */
    if (q.get("order")) {
      try { sessionStorage.setItem("cara-last-order", q.get("order")); } catch {}
      try { history.replaceState(null, "", location.pathname + "?result=" + encodeURIComponent(res)); } catch {}
    }
    const box = $("result");
    box.hidden = false;
    if (res === "success") {
      box.textContent = "دارم وضعیت پرداخت رو از سرور بررسی می‌کنم…";
      (async () => {
        let id = q.get("order") || "";
        if (!id) { try { id = sessionStorage.getItem("cara-last-order") || ""; } catch {} }
        try {
          const response = await fetch("/api/order-status?id=" + encodeURIComponent(id), { cache: "no-store" });
          const data = await response.json();
          if (!response.ok || data.status !== "paid") {
            const review = data.status === "review";
            setCheckoutTitle(review ? "پرداختت در حال بررسیه" : "پرداختت هنوز تأیید نشده");
            box.textContent = review
              ? "پرداختت دریافت شده، اما نیاز به بررسی دستی داره. نتیجه رو بعد از بررسی بهت اطلاع می‌دیم."
              : "هنوز تأیید نهایی پرداخت از سرور نرسیده. چند لحظه دیگه دوباره صفحه رو بررسی کن؛ الگوت محفوظ می‌مونه.";
            return;
          }
          const code = id.replace(/[^0-9a-f-]/gi, "").slice(0, 8);
          setCheckoutTitle("سفارش ثبت شد ✓");
          if (main) main.classList.add("is-checkout-success");
          box.replaceChildren();
          const paragraph = document.createElement("p");
          paragraph.className = "ok";
          paragraph.append(document.createTextNode("پرداختت تأیید شد ✓ سفارشت ثبت شد. کد پیگیریت: "));
          const strong = document.createElement("b");
          strong.dir = "ltr";
          strong.textContent = code;
          paragraph.append(strong);
          let trackToken = "";
          try { trackToken = localStorage.getItem("cara-track-" + id) || ""; } catch {}
          if (trackToken) {
            const link = document.createElement("a");
            link.className = "btn sm";
            link.href = "/track.html?t=" + encodeURIComponent(trackToken);
            link.textContent = "پیگیری سفارش";
            link.style.marginInlineStart = "10px";
            paragraph.append(" ", link);
          }
          box.append(paragraph);
          requestAnimationFrame(() => box.scrollIntoView({ behavior: "smooth", block: "center" }));
          window.CARA && CARA.track && CARA.track("purchase", { code });
          let snapshot = null;
          try { snapshot = JSON.parse(sessionStorage.getItem("cara-order-" + id) || "null"); } catch {}
          window.CARA && CARA.ecom && CARA.ecom("purchase", {
            transaction_id: id,
            currency: (snapshot && snapshot.currency) || "IRT",
            value: Number(snapshot && snapshot.value) || 0,
            tax: 0,
            shipping: Number(snapshot && snapshot.shipping) || 0,
            items: (snapshot && snapshot.items) || [],
          });
          try { sessionStorage.removeItem("cara-order-" + id); } catch {}
          $("formCard").hidden = true;
          $("sumCard").hidden = true;
          try {
            localStorage.removeItem("cara-pattern"); localStorage.removeItem("cara-cart-count");
            localStorage.removeItem("cara-discount");
          } catch {}
          burst();
        } catch {
          box.textContent = "فعلاً نتونستم وضعیت پرداخت رو بررسی کنم. الگوت محفوظ می‌مونه؛ چند لحظه دیگه دوباره امتحان کن.";
        }
      })();
    } else {
      box.textContent = (res === "canceled" ? "پرداخت لغو شد." : "پرداخت انجام نشد.") + " الگوت هنوز ذخیره‌ست، دوباره امتحان کن.";
    }
  }

  const cartMode = q.get("cart") === "1" && !res;
  const workMode = q.get("work") && !res; /* سفارش مستقیم از گالری: checkout-work.js مدیریتش می‌کنه */
  const patternMode = !!(p && p.data.flat().some(Boolean));
  if (!cartMode && !workMode && !patternMode && !res) $("formCard").hidden = true;
  let total = 0, cartReady = false, cartData = null, patternValue = 0;

  /* داده‌ی رویدادهای GA4: فقط شناسه، عنوان و مبلغ؛ هیچ اطلاعات هویتی مشتری. */
  function ecomPayload() {
    if (cartMode && cartData && Array.isArray(cartData.items)) {
      return {
        currency: "IRT",
        value: (Number(cartData.totalToman) || 0) + Number(shippingToman),
        shipping: Number(shippingToman),
        items: cartData.items.map((item) => ({
          item_id: String(item.workId || item.id),
          item_name: item.title || "دستبند",
          item_category: item.type === "design" ? "طرح سفارشی" : "دستبند منجوقی",
          price: Number(item.unitPrice) || 0,
          quantity: Number(item.quantity) || 1,
        })),
      };
    }
    const value = Number(patternValue) || 0;
    return {
      currency: "IRT",
      value: value + Number(shippingToman),
      shipping: Number(shippingToman),
      items: value
        ? [{ item_id: "custom-pattern", item_name: "دستبند با الگوی سفارشی", item_category: "طرح سفارشی", price: value, quantity: 1 }]
        : [],
    };
  }
  if (cartMode) {
    $("pay").disabled = true;
    $("sum").textContent = "در حال دریافت سبد خرید…";
    fetch("/api/cart", { credentials: "same-origin", cache: "no-store" }).then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "سبد خرید در دسترس نیست.");
      cartData = data;
      if (!data.items?.length) throw new Error("سبد خریدت خالیه؛ برگرد و اول یه دستبند انتخاب کن.");
      if (data.items.some((item) => !item.available)) throw new Error("یکی از کالاهای سبد قابل سفارش نیست؛ اول سبد رو اصلاح کن.");
      const wrap = document.createElement("div");
      const list = document.createElement("ul"); list.className = "checkout-cart-lines";
      data.items.forEach((item) => {
        const line = document.createElement("li");
        const name = document.createElement("span"); name.textContent = item.title + " — " + C.faNum(item.quantity) + " عدد";
        const price = document.createElement("strong");
        price.innerHTML = saleHTML(item.originalLineTotal, item.lineTotal);
        line.append(name, price); list.append(line);
      });
      const priceHTML = saleHTML(data.originalTotalToman, data.totalToman);
      const totals = document.createElement("dl"); totals.className = "checkout-totals";
      totals.innerHTML =
        `<div><dt>جمع کالا</dt><dd>${priceHTML}</dd></div>` +
        `<div><dt>هزینه ارسال</dt><dd>${shippingText()}</dd></div>` +
        `<div class="checkout-totals__grand"><dt>مبلغ قابل پرداخت</dt><dd>${(Number(data.totalToman) + Number(shippingToman)).toLocaleString("fa-IR")} تومان</dd></div>`;
      wrap.append(list, totals); $("sum").replaceChildren(wrap);
      cartReady = true; $("pay").disabled = false;
    }).catch((error) => {
      $("sum").textContent = error.message;
      $("pay").disabled = true;
    });
  } else if (workMode) {
    /* خلاصه‌ی سفارش رو checkout-work.js پر می‌کنه */
  } else if (p && p.data.flat().some(Boolean)) {
    total = p.data.flat().filter(Boolean).length;
    const cw = Math.max(4, Math.min(10, Math.floor(160 / p.width))), ch = Math.round(cw / C.L.BEAD_ASPECT);
    $("sum").innerHTML = `<canvas id="mini"></canvas><dl class="checkout-totals"><div><dt>ابعاد</dt><dd dir="ltr">${C.faNum(p.width)} × ${C.faNum(p.height)}</dd></div><div><dt>تعداد منجوق</dt><dd>${C.faNum(total)}</dd></div><div><dt>جمع کالا</dt><dd id="price">…</dd></div><div><dt>هزینه ارسال</dt><dd>${shippingText()}</dd></div><div class="checkout-totals__grand"><dt>مبلغ قابل پرداخت</dt><dd id="grand">…</dd></div></dl><p class="ship-note">ارسال با پست به سراسر ایران؛ هزینه‌ی ارسال در مبلغ پرداخت لحاظ شده است.</p>`;
    const mini = $("mini");
    const portrait = p.height > p.width;
    if (portrait) {
      /* الگوی عمودی رو افقی نشون می‌دیم تا مثل یه دستبند دیده بشه */
      const cell = Math.max(4, Math.min(8, Math.floor(320 / p.height)));
      mini.width = p.height * cell; mini.height = p.width * cell;
      mini.setAttribute("role", "img");
      mini.setAttribute("aria-label", "پیش‌نمایش الگوی دستبند");
      /* ردیف‌های الگو در محور طول و ستون‌ها در محور عرض می‌نشینند؛ ترانهاده، نه چرخش آینه‌ای. */
      const g = mini.getContext("2d");
      g.setTransform(0, 1, 1, 0, 0, 0);
      C.drawPattern(g, p.data, cell, cell);
    } else {
      mini.width = p.width * cw; mini.height = p.height * ch;
      C.drawPattern(mini.getContext("2d"), p.data, cw, ch);
    }
    fetch("/api/config").then((r) => r.json()).then((cfg) => {
      if (!cfg.pricePerBead) { $("price").textContent = "قیمت این طرح بعد از بررسی مشخص می‌شه."; return; }
      const ship = Number(cfg.shippingToman);
      if (Number.isFinite(ship) && ship >= 0) shippingToman = ship;
      const listPrice = Math.round(cfg.baseFee + total * cfg.pricePerBead);
      patternValue = window.CARA_SALE ? CARA_SALE.final(listPrice) : listPrice;
      $("price").innerHTML = saleHTML(listPrice, patternValue);
      const grand = $("grand"); if (grand) grand.textContent = (patternValue + Number(shippingToman)).toLocaleString("fa-IR") + " تومان";
    }).catch(() => { $("price").textContent = "—"; });
  } else {
    $("sum").innerHTML = `<div class="sum-empty"><div class="sum-empty__art" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p>هنوز الگویی برای سفارش نداری. می‌تونی از گالری دستبند انتخاب کنی یا طرح خودت رو در استودیو بسازی.</p><div class="sum-empty__actions"><a class="btn sm dark" href="builder.html">ساخت الگو</a><a class="btn sm line" href="gallery.html">دیدن گالری</a></div></div>`;
    $("pay").disabled = true;
  }

  const phoneField = document.querySelector('#form [name="phone"]');
  if (phoneField) phoneField.addEventListener("blur", () => {
    const ok = /^09\d{9}$/.test(phoneFix(phoneField.value));
    fieldError("phoneErr", ok ? "" : "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع بشه.");
  });
  const postalField = document.querySelector('#form [name="postalCode"]');
  if (postalField) postalField.addEventListener("blur", () => {
    const ok = /^\d{10}$/.test(digits(postalField.value));
    fieldError("postalErr", ok ? "" : "کدپستی باید ۱۰ رقم باشه.");
  });

  $("form").addEventListener("submit", async (e) => {
    e.preventDefault(); showErr("");
    if (workMode) return;
    const f = e.currentTarget, fd = Object.fromEntries(new FormData(f));
    fd.phone = phoneFix(fd.phone);
    if (cartMode && (!cartReady || !cartData?.items?.length)) return showErr("سبد خرید هنوز آماده نیست؛ دوباره بررسیش کن.");
    if (!cartMode && (!p || !total)) return showErr("اول یه الگو بساز و چندتا منجوق بچین.");
    if (!fd.firstName.trim() || !fd.lastName.trim() || !String(fd.address || "").trim()) return showErr("نام، نام خانوادگی و آدرس رو کامل وارد کن.");
    if (!/^09\d{9}$/.test(fd.phone)) {
      fieldError("phoneErr", "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع بشه.");
      const phone = f.querySelector('[name="phone"]');
      if (phone) phone.focus();
      return showErr("شماره موبایل باید شبیه 09123456789 باشه.");
    }
    fieldError("phoneErr", "");
    if (!String(fd.province || "").trim() || !String(fd.city || "").trim()) return showErr("استان و شهر رو کامل وارد کن.");
    fd.postalCode = digits(String(fd.postalCode || ""));
    if (!/^\d{10}$/.test(fd.postalCode)) {
      fieldError("postalErr", "کدپستی باید ۱۰ رقم باشه.");
      return showErr("کدپستی باید ۱۰ رقم باشه.");
    }
    fieldError("postalErr", "");
    const btn = $("pay"); btn.disabled = true; btn.textContent = "دارم می‌برمت به درگاه…";
    const mode = cartMode ? "cart" : "pattern";
    window.CARA && CARA.track && CARA.track("checkout_start", { mode, provider: window.CARA_GATEWAY });
    const snapshot = ecomPayload();
    window.CARA && CARA.ecom && CARA.ecom("begin_checkout", { ...snapshot, payment_type: window.CARA_GATEWAY });
    try {
      const r = await fetch("/api/create-payment", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cartMode
          ? { cart: true, customer: { ...fd, address: deliveryAddress(fd) }, discountCode: String(fd.discountCode || "").trim(), provider: window.CARA_GATEWAY, gift: giftOf(fd) }
          : { customer: { ...fd, address: deliveryAddress(fd) }, discountCode: String(fd.discountCode || "").trim(), provider: window.CARA_GATEWAY, gift: giftOf(fd), pattern: { width: p.width, height: p.height, data: p.data } }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.paymentUrl) {
        if (j.orderId && j.trackToken) { try { localStorage.setItem("cara-track-" + j.orderId, j.trackToken); } catch {} }
        if (j.orderId) { try { sessionStorage.setItem("cara-order-" + j.orderId, JSON.stringify(snapshot)); } catch {} }
        window.CARA && CARA.track && CARA.track("payment_redirect", { mode, provider: window.CARA_GATEWAY });
        return (location.href = j.paymentUrl);
      }
      showErr(j.error || "ارتباط با درگاه برقرار نشد؛ کمی بعد دوباره امتحان کن.");
    } catch { showErr("اتصال به سرور برقرار نشد؛ دوباره امتحان کن."); }
    btn.disabled = false; btn.textContent = "ادامه و پرداخت";
  });
})();
} catch (e) { console.error('checkout:main', e); }
