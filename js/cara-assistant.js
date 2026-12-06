/* دستیار «کارا» — چت سبک، بدون وابستگی خارجی.
   دانش از صفحه‌های سایت، data/works.json و /api/works می‌آید. */
(() => {
  "use strict";
  if (window.CARA_AI_READY) return;
  window.CARA_AI_READY = true;

  const PATHS = {
    gallery: "/gallery.html", builder: "/builder.html", upload: "/upload.html",
    cart: "/cart.html", checkout: "/checkout.html", faq: "/faq.html",
    size: "/size.html", track: "/track.html", sale: "/sale.html",
    starter: "/starter.html", quiz: "/quiz.html", colors: "/colors/",
    account: "/account.html", game: "/game.html", challenge: "/challenge.html",
    instagram: "https://instagram.com/_.caraw", phone: "tel:+989352528201",
  };
  const CONTACT = "اینستاگرام [@_.caraw](https://instagram.com/_.caraw) یا شمارهٔ [۰۹۳۵۲۵۲۸۲۰۱](tel:+989352528201)";
  const page = (() => {
    const p = location.pathname.replace(/\/index\.html$/, "/");
    if (p.startsWith("/bracelet/")) return "product";
    if (p.startsWith("/colors/")) return "colors";
    if (p.startsWith("/blog/")) return "blog";
    return p;
  })();
  const state = { open: false, busy: false, greeted: false, products: [], productsPromise: null, history: [] };

  const faNum = (n) => {
    const num = Number(n);
    if (!Number.isFinite(num) || num <= 0) return "";
    try { return new Intl.NumberFormat("fa-IR").format(num); } catch { return String(num); }
  };
  const priceText = (n) => (faNum(n) ? `${faNum(n)} تومان` : "");
  const norm = (s) => String(s || "").toLowerCase()
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .replace(/[\u200c\u200f\u200e]/g, " ")
    .replace(/[؟?!.,،:؛()«»"']/g, " ")
    .replace(/\s+/g, " ").trim();
  const has = (s, words) => words.some((w) => s.includes(norm(w)));
  const digits = (s) => String(s || "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const track = (event, data = {}) => { try { (window.dataLayer = window.dataLayer || []).push({ event, ...data }); } catch {} };

  function pageChips() {
    if (page === "product") return ["سایز مچم رو نمی‌دونم", "هزینه ارسال چنده؟", "چند روزه آماده می‌شه؟"];
    if (page === "/builder.html") return ["متن به الگو چیه؟", "قیمت طراحی چطور حساب می‌شه؟", "می‌تونم سفارش بدم؟"];
    if (page === "/upload.html") return ["چه عکسی مناسبه؟", "بعد از آپلود چی می‌شه؟", "قیمت عکس به الگو چنده؟"];
    if (page === "/gallery.html") return ["برای هدیه چی پیشنهاد می‌دی؟", "ارزان‌ترین طرح‌ها", "هزینه ارسال چنده؟"];
    if (page === "/checkout.html") return ["هزینه ارسال چنده؟", "پرداخت امنه؟", "شرایط مرجوعی چیه؟"];
    if (page === "/cart.html") return ["چطور پرداخت کنم؟", "هزینه ارسال چنده؟", "کد تخفیف دارم"];
    if (page === "/size.html") return ["سایز مناسبم چیه؟", "گره دستبند تنظیم می‌شه؟", "راهنمای اندازه رو ببین"];
    if (page === "/faq.html") return ["چند روزه آماده می‌شه؟", "مرجوعی چطوره؟", "پرداخت امنه؟"];
    return ["قیمت‌ها از چنده؟", "چطور سفارش بدم؟", "برای هدیه چی پیشنهاد می‌دی؟"];
  }
  function hintFor() {
    if (page === "product") return "این طرح رو می‌تونی مستقیم سفارش بدی. اگه سایز مچت رو نمی‌دونی، بپرس تا راهنمایی‌ت کنم.";
    if (page === "/gallery.html") return "دنبال یه سبک خاصی؟ بگو «رنگی»، «مینیمال» یا بودجه‌ات رو؛ چند طرح مناسب پیشنهاد می‌دم.";
    if (page === "/builder.html") return "تب «متن به الگو» رو دیدی؟ می‌تونی اسم یا جمله‌ات رو مستقیم تبدیل به الگو کنی.";
    if (page === "/upload.html") return "یه عکس واضح از روبه‌رو انتخاب کن؛ بعد از ساخت الگو، قبل از سفارش می‌تونی برش و کیفیتش رو تنظیم کنی.";
    if (page === "/checkout.html") return "قبل از پرداخت، جمع کل و هزینه ارسال رو یه بار چک کن. اگه سؤالی داری همین‌جام.";
    if (page === "/cart.html") return "سبدت آماده‌ست؟ توی مرحله بعد آدرس و مشخصاتت رو وارد می‌کنی و بعد می‌ری درگاه امن.";
    if (page === "/size.html") return "اگه بین دو سایز مرددی، دور مچ واقعی‌ت رو وارد کن؛ گره دستبند هم قابل تنظیمه.";
    if (page === "/faq.html") return "دربارهٔ ارسال، مرجوعی، ضمانت بافت یا پرداخت سؤالی داری؟ بپرس، خلاصه جوابش رو می‌گم.";
    if (page === "blog") return "خلاصهٔ این نوشته یا پیشنهاد دستبند مرتبط رو می‌خوای؟ بپرس.";
    if (page === "colors") return "دنبال یه رنگ خاصی؟ بگو کدوم حس‌وحال رو دوست داری تا از گالری پیشنهاد بدم.";
    return "دنبال یه دستبند برای خودت یا هدیه‌ای؟ بگو سبک یا بودجه‌ات رو تا چند طرح مناسب نشونت بدم.";
  }

  function loadProducts() {
    if (state.products.length) return Promise.resolve(state.products);
    if (state.productsPromise) return state.productsPromise;
    state.productsPromise = (async () => {
      let list = Array.isArray(window.CARA?.works) ? window.CARA.works.slice() : [];
      if (!list.length) {
        try { const r = await fetch("/data/works.json", { cache: "force-cache" }); if (r.ok) list = await r.json(); } catch {}
      }
      try {
        const r = await fetch("/api/works", { headers: { Accept: "application/json" } });
        if (r.ok) {
          const prices = await r.json();
          const byId = new Map((Array.isArray(prices) ? prices : []).map((p) => [String(p.id), p]));
          list = list.map((w) => {
            const p = byId.get(String(w.id));
            return p ? { ...w, price: p.price || w.price, listPrice: p.listPrice || w.listPrice } : w;
          });
        }
      } catch {}
      state.products = list.filter((w) => w && w.id);
      return state.products;
    })();
    return state.productsPromise;
  }
  const productSlug = (id) => String(id).trim().replace(/[\s\u200c]+/g, "-").replace(/[\/\\?#%.]+/g, "");
  const productHref = (w) => `/bracelet/${encodeURIComponent(productSlug(w.id))}.html`;
  const productImage = (w) => {
    const src = String(w.thumb || w.src || "").trim();
    return !src ? "" : src.startsWith("/") || /^https?:/i.test(src) ? src : `/${src}`;
  };
  const priceOf = (w) => Number(w?.price) || 0;
  function productAnswer(w) {
    const lines = [];
    if (w.note) lines.push(String(w.note).trim());
    lines.push(priceOf(w) ? `قیمت: ${priceText(priceOf(w))}` : "قیمت این طرح توی صفحهٔ گالری به‌روز نشون داده می‌شه.");
    lines.push("می‌تونی صفحه‌ش رو ببینی؛ اگه سایز یا ارسال برات مهمه، بپرس.");
    return {
      text: lines.join("\n"), products: [w],
      links: [{ label: "دیدن و سفارش این طرح", href: productHref(w) }],
      chips: ["هزینه ارسال چنده؟", "سایز مچم رو نمی‌دونم", "چند روزه آماده می‌شه؟"], intent: "product",
    };
  }
  function findProducts(text) {
    const q = norm(text);
    if (!q) return [];
    const qWords = new Set(q.split(" "));
    const exact = state.products.filter((w) => {
      const title = norm(w.title || w.id);
      if (title.length < 3) return false;
      if (q === title || qWords.has(title)) return true;
      return title.split(" ").some((part) => part.length > 3 && qWords.has(part));
    });
    if (exact.length) return exact.slice(0, 3);
    const stop = new Set(["دستبند", "دستبندها", "برام", "برای", "یه", "یک", "می", "میخوام", "میخواستم", "چی", "چیه", "چطور", "چه", "کدام", "کدوم", "هست", "است", "با", "از", "تو", "توی", "رو", "را", "که", "و", "یا", "هم", "به", "این", "اون", "خیلی", "قشنگ", "خوب", "دارید", "دارین", "داری", "شما", "من", "می‌خوام"]);
    const tokens = q.split(" ").filter((t) => t.length > 2 && !stop.has(t));
    if (!tokens.length) return [];
    return state.products.map((w) => {
      const title = norm(w.title || w.id), tags = norm((w.tags || []).join(" ")), note = norm(w.note || "");
      let score = 0;
      for (const t of tokens) {
        if (title.includes(t)) score += 4;
        if (tags.includes(t)) score += 2;
        if (note.includes(t)) score += 1;
      }
      return { w, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.w);
  }
  function budgetFrom(text) {
    const words = { یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9, ده: 10, صد: 100, دویست: 200, سیصد: 300, چهارصد: 400, پانصد: 500, ششصد: 600, هفتصد: 700, هشتصد: 800, نهصد: 900 };
    let q = digits(norm(text)).replace(/,/g, "");
    q = q.replace(/([0-9]+(?:\.[0-9]+)?|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|صد|دویست|سیصد|چهارصد|پانصد|ششصد|هفتصد|هشتصد|نهصد)\s*(میلیون|هزار)/g, (m, n, unit) => `${words[n] || n} ${unit}`);
    const m = q.match(/(?:زیر|کمتر از|تا|بودجه|حدود|حوالی)\s*([0-9]+(?:\.[0-9]+)?)\s*(میلیون|هزار|تومان|تومن)?/);
    if (!m) return 0;
    let n = Number(m[1]);
    if (!Number.isFinite(n)) return 0;
    if (m[2] === "میلیون") n *= 1000000;
    else if (m[2] === "هزار") n *= 1000;
    else if (n < 10000) n *= 1000;
    return Math.round(n);
  }
  function recommend(text) {
    const q = norm(text);
    const budget = budgetFrom(text);
    let list = state.products.slice();
    if (has(q, ["ارزان", "اقتصادی", "خوش قیمت", "کمتر", "بودجه"])) list.sort((a, b) => (priceOf(a) || 1e12) - (priceOf(b) || 1e12));
    if (has(q, ["گران", "لوکس", "خاص‌ترین"])) list.sort((a, b) => (priceOf(b) || 0) - (priceOf(a) || 0));
    if (budget) list = list.filter((w) => priceOf(w) && priceOf(w) <= budget);
    const styles = [
      [["رنگی", "شاد", "پرانرژی"], ["رنگارنگ", "شاد", "پرانرژی"]],
      [["مینیمال", "ساده"], ["مینیمال", "ساده"]],
      [["ایرانی", "سنتی", "فرش"], ["ایرانی", "سنتی", "فرش"]],
      [["عاشقانه", "قلب", "هدیه"], ["عاشقانه", "هدیه"]],
      [["حیوان", "گربه", "سگ", "حیوانات"], ["حیوانات", "گربه"]],
      [["کارتونی", "انیمه", "گیمر", "بازی"], ["کارتونی", "طرفداری", "گیمر"]],
      [["مشکی", "جسور"], ["مشکی", "جسور"]],
      [["معنوی", "مذهبی", "آیه"], ["معنوی", "هدیه"]],
    ];
    for (const [needles, tags] of styles) {
      if (has(q, needles)) {
        const tagged = list.filter((w) => (w.tags || []).some((t) => tags.includes(norm(t))));
        if (tagged.length) list = tagged;
        break;
      }
    }
    if (!list.length) {
      return {
        text: budget ? `توی بودجهٔ ${priceText(budget)} طرح دقیقی پیدا نکردم. ارزان‌ترین‌ها رو ببین؛ شاید یکی به دلت بشینه.` : "با این توضیح طرح دقیقی پیدا نکردم. یه سبک یا بودجه بگو تا بهتر پیشنهاد بدم.",
        products: state.products.slice().sort((a, b) => (priceOf(a) || 1e12) - (priceOf(b) || 1e12)).slice(0, 3),
        chips: ["ارزان‌ترین طرح‌ها", "برای هدیه", "همهٔ گالری"], intent: "recommend",
      };
    }
    const intro = budget ? `این‌ها توی بودجهٔ حدود ${priceText(budget)} جا می‌شن:`
      : has(q, ["ارزان", "اقتصادی", "خوش قیمت"]) ? "این‌ها ارزان‌ترین طرح‌های گالری‌ان:"
      : has(q, ["هدیه", "عاشقانه", "تولد"]) ? "برای هدیه، این‌ها انتخاب‌های امنی‌ان:"
      : "این‌ها رو پیشنهاد می‌کنم:";
    return { text: intro, products: list.slice(0, 3), chips: ["ارزان‌ترین طرح‌ها", "برای هدیه چی پیشنهاد می‌دی؟", "همهٔ گالری"], intent: "products" };
  }

  function looksSensitive(text) {
    const plain = String(text || "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
    return /(?:\d[\s-]?){10,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(plain);
  }

  async function askAI(text) {
    if (!navigator.onLine || looksSensitive(text)) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ message: text, history: state.history.slice(-6), page }),
        signal: ctrl.signal,
      });
      if (!r.ok) return null;
      const data = await r.json();
      if (!data || !data.reply) return null;
      track("cara_ai_reply", { page });
      return { text: data.reply, chips: pageChips(), intent: "ai", ai: true };
    } catch { return null; }
    finally { clearTimeout(timer); }
  }

  async function respond(raw) {
    const text = String(raw || "").trim();
    const q = norm(text);
    if (!q) return { text: "یه چیزی بنویس تا کمکت کنم." };
    if (/^(سلام|درود|هی|hi|hello|وقت بخیر|صبح بخیر|شب بخیر)/.test(q))
      return { text: "سلام! خوش اومدی. دنبال چه سبکی هستی؛ رنگی و شاد، مینیمال، یا یه هدیهٔ خاص؟", chips: pageChips(), intent: "greeting" };
    if (has(q, ["ممنون", "مرسی", "دمت گرم", "قربونت", "تشکر"]))
      return { text: "قربونت! اگه سؤال دیگه‌ای داشتی، همین‌جام.", chips: pageChips(), intent: "thanks" };
    if (has(q, ["اسمت چیه", "کی هستی", "تو کی", "چیکار می‌کنی", "چه کاری"]))
      return { text: "من کارا هستم؛ راهنمای خرید سایت. دربارهٔ طرح‌ها، قیمت، سایز، ارسال، سفارش و پیگیری کمکت می‌کنم.", chips: pageChips(), intent: "identity" };

    const products = await loadProducts();
    const exact = findProducts(text);
    const qWords = new Set(q.split(" "));
    const named = exact.find((w) => {
      const title = norm(w.title || w.id);
      return q === title || qWords.has(title) || title.split(" ").some((part) => part.length > 3 && qWords.has(part));
    });
    if (named) return productAnswer(named);

    if (has(q, ["کد تخفیف", "کد دارم", "کد بازی", "کد حراج", "کوپن"]))
      return {
        text: "کد تخفیف رو توی مرحلهٔ پرداخت، توی فیلد «کد تخفیف» وارد کن. قبل از رفتن به درگاه اعتبار و درصدش چک می‌شه؛ کدهای بازی هم همون‌جا قابل استفاده‌ان.",
        links: [{ label: "رفتن به پرداخت", href: PATHS.checkout }, { label: "بازی و کد تخفیف", href: PATHS.game }],
        chips: ["هزینه ارسال چنده؟", "پرداخت امنه؟", "شرایط مرجوعی چیه؟"], intent: "coupon",
      };
    if (has(q, ["درباره", "کی بافت", "کارا کیه", "داستان کارا", "چند ساله"]))
      return {
        text: "کارا یه برند کوچیک دست‌بافیه؛ دستبندها با منجوق دلیکای میوکی ژاپنی، دونه‌به‌دونه بافته می‌شن. طرح و رنگ رو تو انتخاب می‌کنی و من همون رو می‌بافم.",
        links: [{ label: "دربارهٔ کارا", href: "/about.html" }, { label: "گالری", href: PATHS.gallery }],
        chips: ["قیمت‌ها از چنده؟", "چند روزه آماده می‌شه؟", "برای هدیه چی پیشنهاد می‌دی؟"], intent: "about",
      };
    if (has(q, ["حراج", "تخفیف", "بلک فرایدی", "بلک‌فرایدی", "آف"]))
      return {
        text: "الان حراج بلک فرایدی فعاله: ۳۰٪ تخفیف روی دستبندهای گالری تا ۱۳ آذر. قیمت نهایی همون چیزیه که توی صفحه و درگاه می‌بینی.",
        links: [{ label: "دیدن طرح‌های تخفیف‌دار", href: PATHS.sale }, { label: "همهٔ گالری", href: PATHS.gallery }],
        chips: ["ارزان‌ترین طرح‌ها", "برای هدیه چی پیشنهاد می‌دی؟", "هزینه ارسال چنده؟"], intent: "sale",
      };
    if (has(q, ["ارسال", "پست", "پیک", "هزینه ارسال", "چند روزه", "کی می‌رسه", "کی میرسه", "تحویل", "مرسوله"]))
      return {
        text: "سفارش‌ها با پست فرستاده می‌شن. بافت و آماده‌سازی حداکثر ۷ روز طول می‌کشه و بعدش کد رهگیری می‌گیری.\nهزینهٔ ارسال توی خلاصهٔ سفارش و مرحلهٔ پرداخت حساب می‌شه؛ الان ۱۰۰٬۰۰۰ تومانه. زمان رسیدن به مقصد به پست بستگی داره.",
        links: [{ label: "پیگیری سفارش", href: PATHS.track }, { label: "سؤال‌های ارسال", href: PATHS.faq }],
        chips: ["مرجوعی چطوره؟", "پرداخت امنه؟", "سفارش چطور ثبت می‌شه؟"], intent: "shipping",
      };
    if (has(q, ["مرجوع", "تعویض", "ضمانت", "خراب", "ایراد", "باز شد", "گارانتی"]))
      return {
        text: "اگر دستبند با طرح تأییدشده فرق داشت، تا ۷ روز بعد از دریافت عکس بفرست تا بررسی و تعمیر یا تعویض بشه. ضمانت بافت هم ۳۰ روزه؛ به‌جز آسیب ناشی از کشیدن یا شست‌وشوی نامناسب.\nدستبند سفارشی به‌خاطر تغییر سلیقه مرجوع نمی‌شه، ولی ایراد فنی حتماً بررسی می‌شه.",
        links: [{ label: "قوانین مرجوعی و ضمانت", href: PATHS.faq }],
        chips: ["پرداخت امنه؟", "سایز مچم رو نمی‌دونم", "با پشتیبانی تماس بگیرم"], intent: "returns",
      };
    if (has(q, ["سایز", "اندازه", "مچ", "دور مچ", "تنظیم"]))
      return {
        text: "برای سایز، دور مچت رو با متر خیاطی یا نوار کاغذی اندازه بگیر (نه خیلی سفت). اگر بین دو اندازه مرددی، عدد واقعی دور مچت رو وارد کن؛ گرهٔ دستبند هم قابل تنظیمه.\nراهنمای تصویری و جدول سایز توی صفحهٔ اندازهٔ مچ هست.",
        links: [{ label: "راهنمای اندازهٔ مچ", href: PATHS.size }],
        chips: ["گره دستبند تنظیم می‌شه؟", "چند روزه آماده می‌شه؟", "سفارش چطور ثبت می‌شه؟"], intent: "size",
      };
    if (has(q, ["عکس", "آپلود", "تبدیل عکس", "عکس به الگو", "کات", "برش", "کیفیت"]))
      return {
        text: "توی «عکس به الگو» یه عکس واضح از روبه‌رو انتخاب می‌کنی، بعد برش و کیفیت رو تنظیم می‌کنی و الگوی منجوقی ساخته می‌شه. تا وقتی الگو ساخته نشده، دکمهٔ ادامه سفارش فعال نمی‌شه.\nبرای نتیجهٔ بهتر: نور یکدست، پس‌زمینهٔ ساده و سوژهٔ بزرگ‌تر.",
        links: [{ label: "رفتن به عکس به الگو", href: PATHS.upload }],
        chips: ["قیمت عکس به الگو چنده؟", "بعد از آپلود چی می‌شه؟", "چه عکسی مناسبه؟"], intent: "upload",
      };
    if (has(q, ["طراحی", "استودیو", "دستبند خودم", "طرح خودم", "متن به الگو", "اسم", "اسمم", "شخصی"]))
      return {
        text: "توی استودیوی طراحی می‌تونی خانه‌به‌خانه طرح بچینی یا از تب «متن به الگو» اسم و جمله‌ات رو تبدیل کنی. قیمت بر اساس تعداد منجوق و زمان بافت حساب می‌شه و قبل از بافت نهایی یه بار بررسی می‌شه.",
        links: [{ label: "استودیوی طراحی", href: PATHS.builder }, { label: "دستبند اسم", href: "/name-bracelet.html" }],
        chips: ["متن به الگو چیه؟", "قیمت طراحی چطور حساب می‌شه؟", "می‌تونم سفارش بدم؟"], intent: "builder",
      };
    if (has(q, ["پرداخت", "درگاه", "زیبال", "دیجی‌پی", "امن", "کارت", "تراکنش"]))
      return {
        text: "پرداخت آنلاین از درگاه امن زیبال انجام می‌شه و اگر دیجی‌پی فعال باشه، با کیف پول دیجی‌پی هم می‌تونی پرداخت کنی. اطلاعات کارت بانکی روی سایت کارا ذخیره نمی‌شه.\nاگر پول کم شد و سفارش ثبت نشد، کد سفارش یا رسید رو برام بفرست.",
        links: [{ label: "رفتن به سبد خرید", href: PATHS.cart }, { label: "سؤال‌های پرداخت", href: PATHS.faq }],
        chips: ["هزینه ارسال چنده؟", "شرایط مرجوعی چیه؟", "با پشتیبانی تماس بگیرم"], intent: "payment",
      };
    if (has(q, ["پیگیری", "رهگیری", "کد سفارش", "سفارشم کجاست", "وضعیت سفارش", "track"]))
      return {
        text: "از صفحهٔ پیگیری سفارش، کد سفارش رو وارد کن تا وضعیت پرداخت، بافت و ارسال رو ببینی. اگر کدت رو گم کردی، با شمارهٔ پشتیبانی یا اینستاگرام هماهنگ کن.",
        links: [{ label: "پیگیری سفارش", href: PATHS.track }],
        chips: ["چند روزه آماده می‌شه؟", "با پشتیبانی تماس بگیرم", "پرداخت امنه؟"], intent: "track",
      };
    if (has(q, ["نگهداری", "مراقبت", "بشورم", "آب", "خراب می‌شه", "تمیز"]))
      return {
        text: "دستبند رو با آب داغ نشور، مواد شویندهٔ قوی نزن و نخ رو یهو نکش. جای خشک و دور از آفتاب مستقیم نگهش دار. راهنمای کامل مراقبت توی بلاگ هست.",
        links: [{ label: "راهنمای مراقبت", href: "/blog/bracelet-care.html" }],
        chips: ["ضمانت بافت چطوره؟", "سایز مچم رو نمی‌دونم", "همهٔ گالری"], intent: "care",
      };
    if (has(q, ["هدیه", "تولد", "سالگرد", "ولنتاین", "کادو", "پیشنهاد"])) {
      const rec = recommend(text);
      if (rec) return rec;
    }
    if (has(q, ["رنگ", "رنگ‌ها", "پالت", "کد رنگ", "منجوق"]))
      return {
        text: "همهٔ رنگ‌های منجوق دلیکای میوکی با کد و پیش‌نمایش توی صفحهٔ رنگ‌ها هستن. اگر بگی چه حسی می‌خوای (شاد، آرام، لوکس، سنتی)، از گالری هم پیشنهاد می‌دم.",
        links: [{ label: "دیدن رنگ‌ها", href: PATHS.colors }, { label: "گالری", href: PATHS.gallery }],
        chips: ["رنگی و شاد", "مینیمال", "برای هدیه"], intent: "colors",
      };
    if (has(q, ["تماس", "پشتیبانی", "اینستاگرام", "شماره", "تلفن", "پیام بدم"]))
      return {
        text: `برای هماهنگی مستقیم می‌تونی از ${CONTACT} پیام بدی. اگر سؤالت دربارهٔ سفارشه، کد سفارش رو هم بفرست تا سریع‌تر بررسی بشه.`,
        links: [{ label: "اینستاگرام کارا", href: PATHS.instagram }, { label: "تماس تلفنی", href: PATHS.phone }],
        chips: ["سفارش چطور ثبت می‌شه؟", "هزینه ارسال چنده؟", "پیگیری سفارش"], intent: "contact",
      };
    if (has(q, ["حساب", "ورود", "ثبت نام", "پروفایل"]))
      return {
        text: "می‌تونی با حساب کاربری سفارش‌ها و طرح‌هات رو نگه داری. برای خرید هم لازم نیست حتماً حساب بسازی؛ مهمون هم می‌تونه سفارش بده.",
        links: [{ label: "حساب کاربری", href: PATHS.account }],
        chips: ["سفارش چطور ثبت می‌شه؟", "پرداخت امنه؟", "همهٔ گالری"], intent: "account",
      };
    if (has(q, ["بازی", "چالش", "کوییز", "جایزه", "امتیاز"]))
      return {
        text: "توی بخش بازی و چالش می‌تونی طرح بسازی و امتیاز بگیری؛ کوییز انتخاب دستبند هم برای پیدا کردن سبک مناسب خوبه.",
        links: [{ label: "بازی", href: PATHS.game }, { label: "چالش", href: PATHS.challenge }, { label: "کوییز", href: PATHS.quiz }],
        chips: ["برای هدیه چی پیشنهاد می‌دی؟", "همهٔ گالری", "قیمت‌ها از چنده؟"], intent: "game",
      };
    if (has(q, ["سفارش", "چطور بخرم", "خرید", "سبد", "پرداخت کنم", "مراحل"]))
      return {
        text: "مسیر خرید ساده‌ست: از گالری طرح رو انتخاب کن و «افزودن به سبد» رو بزن، بعد توی سبد «ادامهٔ سفارش» رو بزن، مشخصات و آدرس رو وارد کن و پرداخت رو کامل کن. اگر طرح سفارشی می‌خوای، از استودیو یا عکس به الگو شروع کن.",
        links: [{ label: "گالری", href: PATHS.gallery }, { label: "سبد خرید", href: PATHS.cart }],
        chips: ["هزینه ارسال چنده؟", "پرداخت امنه؟", "سایز مچم رو نمی‌دونم"], intent: "order",
      };
    if (has(q, ["قیمت", "چنده", "چقدر", "هزینه", "تومان", "بودجه", "ارزان"])) {
      if (has(q, ["ارزان", "اقتصادی", "خوش قیمت", "بودجه", "زیر", "کمتر"])) {
        const rec = recommend(text);
        if (rec) return rec;
      }
      const prices = products.map(priceOf).filter(Boolean);
      const min = prices.length ? Math.min(...prices) : 0;
      return {
        text: min ? `قیمت دستبندها از ${priceText(min)} شروع می‌شه و به تعداد منجوق و پیچیدگی طرح بستگی داره. حراج فعلی هم ۳۰٪ تخفیفه؛ قیمت نهایی توی صفحهٔ هر طرح و درگاه یکیه.` : "قیمت هر طرح توی صفحهٔ همون طرح نوشته شده؛ چون قیمت‌ها به تعداد منجوق و طرح بستگی دارن.",
        links: [{ label: "دیدن قیمت‌ها در گالری", href: PATHS.gallery }, { label: "طرح‌های تخفیف‌دار", href: PATHS.sale }],
        chips: ["ارزان‌ترین طرح‌ها", "برای هدیه چی پیشنهاد می‌دی؟", "هزینه ارسال چنده؟"], intent: "price",
      };
    }
    if (has(q, ["گالری", "طرح‌ها", "نمونه کار", "دستبندها", "همه طرح"]))
      return {
        text: "توی گالری می‌تونی همهٔ طرح‌ها رو با فیلتر و جستجو ببینی؛ روی هر کار بزنی صفحهٔ سفارش و جزئیاتش باز می‌شه.",
        links: [{ label: "رفتن به گالری", href: PATHS.gallery }],
        chips: ["ارزان‌ترین طرح‌ها", "برای هدیه چی پیشنهاد می‌دی؟", "قیمت‌ها از چنده؟"], intent: "gallery",
      };
    if (has(q, ["راهنما", "کمک", "چیکار", "بلد نیستم", "سردرگم"]))
      return { text: "می‌تونم توی انتخاب طرح، قیمت، سایز، ارسال، سفارش و پیگیری کمکت کنم. فقط بگو دنبال چی هستی؛ مثلاً «برای هدیه زیر یک میلیون» یا «سایز مچم رو نمی‌دونم».", chips: pageChips(), intent: "help" };
    if (has(q, ["رنگی", "مینیمال", "ایرانی", "سنتی", "حیوان", "گربه", "کارتونی", "مشکی", "عاشقانه", "معنوی"])) {
      const rec = recommend(text);
      if (rec) return rec;
    }
    const ai = await askAI(text);
    if (ai) return ai;

    return {
      text: "این رو با اطلاعات سایت پیدا نکردم. می‌تونی واضح‌تر بپرسی یا مستقیم از پشتیبانی کمک بگیری. برای شروع، این گزینه‌ها رو دارم:",
      links: [{ label: "اینستاگرام", href: PATHS.instagram }, { label: "تماس", href: PATHS.phone }, { label: "سؤال‌های پرتکرار", href: PATHS.faq }],
      chips: pageChips(), intent: "unknown",
    };
  }

  /* ---------- رابط ---------- */
  const icon = `
    <svg class="cara-ai__icon" viewBox="0 0 72 72" fill="none" aria-hidden="true" focusable="false">
      <circle cx="36" cy="36" r="31" fill="#fffdf9" stroke="#b8975a" stroke-opacity=".55" stroke-width="1.2"/>
      <g class="cara-ai__beads">
        <circle cx="36" cy="6" r="4" fill="#343b64"/>
        <circle cx="57.2" cy="14.8" r="4" fill="#9b8fc1"/>
        <circle cx="66" cy="36" r="4" fill="#b8975a"/>
        <circle cx="57.2" cy="57.2" r="4" fill="#b9647a"/>
        <circle cx="36" cy="66" r="4" fill="#343b64"/>
        <circle cx="14.8" cy="57.2" r="4" fill="#9b8fc1"/>
        <circle cx="6" cy="36" r="4" fill="#b8975a"/>
        <circle cx="14.8" cy="14.8" r="4" fill="#b9647a"/>
      </g>
      <path d="M18 27c0-4.4 3.6-8 8-8h20c4.4 0 8 3.6 8 8v10c0 4.4-3.6 8-8 8h-9l-7 7v-7h-4c-4.4 0-8-3.6-8-8V27Z" fill="#3b2650"/>
      <circle cx="28" cy="32" r="2.6" fill="#e9d4a8"/>
      <circle cx="36" cy="32" r="2.6" fill="#e9d4a8"/>
      <circle cx="44" cy="32" r="2.6" fill="#e9d4a8"/>
    </svg>`;
  const root = document.createElement("div");
  root.id = "cara-ai";
  root.innerHTML = `
    <div class="cara-ai__hint" id="cara-ai-hint" role="status" hidden>
      <b>یه نکته از کارا</b>
      <span id="cara-ai-hint-text"></span>
      <button type="button" aria-label="بستن نکته">×</button>
    </div>
    <button class="cara-ai__launcher" type="button" aria-expanded="false" aria-haspopup="dialog" aria-controls="cara-ai-panel" aria-label="گفتگو با کارا، راهنمای خرید">
      <span class="cara-ai__mark" aria-hidden="true">${icon}</span>
      <span class="cara-ai__label">از کارا بپرس<small>راهنمای خرید</small></span>
    </button>
    <section class="cara-ai__panel" id="cara-ai-panel" role="dialog" aria-label="گفتگو با کارا" hidden>
      <header class="cara-ai__head">
        <span class="cara-ai__mark" aria-hidden="true">${icon}</span>
        <div class="cara-ai__title">کارا<small>راهنمای خرید دستبند</small></div>
        <span class="cara-ai__status">آنلاین</span>
        <button class="cara-ai__close" type="button" aria-label="بستن گفتگو">×</button>
      </header>
      <div class="cara-ai__log" role="log" aria-live="polite" aria-label="پیام‌های گفتگو"></div>
      <div class="cara-ai__chips" aria-label="پیشنهادهای سریع"></div>
      <div class="cara-ai__compose">
        <label class="cara-ai__sr" for="cara-ai-input">سؤالت برای کارا</label>
        <textarea class="cara-ai__input" id="cara-ai-input" rows="1" placeholder="سؤالت رو بنویس…" autocomplete="off" enterkeyhint="send"></textarea>
        <button class="cara-ai__send" type="button" aria-label="ارسال پیام" disabled>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10.5 13.5M21 3l-6.6 18-3.9-7.5L3 9.6 21 3Z"/></svg>
        </button>
        <span class="cara-ai__note">پاسخ‌های آزاد با هوش مصنوعی Cloudflare؛ اطلاعات حساس (شماره، آدرس، کارت) نفرست.</span>
      </div>
    </section>`;
  document.body.appendChild(root);

  const builderBar = document.querySelector(".builder-page #mbBar");
  const builderHeader = document.querySelector(".builder-page .sh__in");
  if (builderBar && builderHeader) {
    const desktop = window.matchMedia("(min-width: 761px)");
    const dockAssistant = () => {
      root.classList.remove("cara-ai--docked", "cara-ai--header");
      if (desktop.matches) {
        builderBar.prepend(root);
        root.classList.add("cara-ai--docked");
      } else {
        builderHeader.appendChild(root);
        root.classList.add("cara-ai--header");
      }
    };
    dockAssistant();
    desktop.addEventListener?.("change", dockAssistant);
  }

  const launcher = root.querySelector(".cara-ai__launcher");
  const panel = root.querySelector(".cara-ai__panel");
  const log = root.querySelector(".cara-ai__log");
  const chipsBox = root.querySelector(".cara-ai__chips");
  const input = root.querySelector(".cara-ai__input");
  const sendBtn = root.querySelector(".cara-ai__send");
  const closeBtn = root.querySelector(".cara-ai__close");
  const hint = root.querySelector(".cara-ai__hint");
  const hintText = root.querySelector("#cara-ai-hint-text");

  const scrollLog = () => { log.scrollTop = log.scrollHeight; };

  function safeHref(value) {
    const href = String(value || "").trim();
    if (/^\/(?!\/)/.test(href)) return href;
    if (/^tel:\+?[0-9]{7,15}$/i.test(href)) return href;
    try {
      const u = new URL(href, location.origin);
      if (u.protocol === "https:" && ["caraw.ir", "www.caraw.ir", "instagram.com", "www.instagram.com"].includes(u.hostname)) return u.href;
    } catch {}
    return "";
  }

  function appendRich(parent, text) {
    const re = /\[([^\]]+)\]\(([^)]+)\)/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      const href = safeHref(m[2]);
      if (href) {
        const a = document.createElement("a");
        a.href = href;
        a.textContent = m[1];
        if (/^https?:/i.test(href) && new URL(href, location.origin).origin !== location.origin) { a.target = "_blank"; a.rel = "noopener"; }
        parent.appendChild(a);
      } else {
        parent.appendChild(document.createTextNode(m[1]));
      }
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }

  function addBubble(role, payload) {
    const row = document.createElement("div");
    row.className = `cara-ai__msg${role === "me" ? " cara-ai__msg--me" : ""}`;
    const bubble = document.createElement("div");
    bubble.className = "cara-ai__bubble";
    const body = typeof payload === "string" ? payload : payload.text || "";
    for (const line of String(body).split("\n")) {
      if (!line.trim()) continue;
      const p = document.createElement("p");
      appendRich(p, line);
      bubble.appendChild(p);
    }
    if (payload && Array.isArray(payload.products) && payload.products.length) {
      const list = document.createElement("div");
      list.className = "cara-ai__products";
      for (const w of payload.products) {
        const a = document.createElement("a");
        a.className = "cara-ai__product";
        a.href = productHref(w);
        const copy = document.createElement("span");
        const image = productImage(w);
        if (image) {
          const img = document.createElement("img");
          img.src = image;
          img.alt = "";
          img.loading = "lazy";
          img.decoding = "async";
          a.appendChild(img);
        }
        const b = document.createElement("b");
        b.textContent = w.title || w.id;
        const small = document.createElement("small");
        small.textContent = priceOf(w) ? priceText(priceOf(w)) : "قیمت در گالری";
        copy.append(b, small);
        a.appendChild(copy);
        list.appendChild(a);
      }
      bubble.appendChild(list);
    }
    if (payload && Array.isArray(payload.links) && payload.links.length) {
      const p = document.createElement("p");
      payload.links.forEach((l, i) => {
        if (i) p.appendChild(document.createTextNode(" · "));
        const a = document.createElement("a");
        a.href = l.href;
        a.textContent = l.label;
        if (/^https?:/i.test(l.href)) { a.target = "_blank"; a.rel = "noopener"; }
        p.appendChild(a);
      });
      bubble.appendChild(p);
    }
    row.appendChild(bubble);
    log.appendChild(row);
    scrollLog();
    return row;
  }

  function setChips(chips) {
    chipsBox.textContent = "";
    const list = Array.isArray(chips) ? chips.slice(0, 4) : pageChips();
    for (const label of list) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cara-ai__chip";
      b.textContent = label;
      b.addEventListener("click", () => send(label));
      chipsBox.appendChild(b);
    }
  }

  function addAssistant(payload) {
    addBubble("assistant", payload);
    if (payload && payload.chips) setChips(payload.chips);
  }

  function greet() {
    if (state.greeted) return;
    state.greeted = true;
    addAssistant({
      text: "سلام! من کارا هستم؛ کنارتم تا توی انتخاب دستبند، سایز، ارسال و سفارش کمکت کنم.\nدنبال چه سبکی هستی؟",
      chips: pageChips(),
    });
  }

  function openChat(source = "launcher") {
    if (state.open) return;
    state.open = true;
    hint.hidden = true;
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    document.body.classList.add("cara-ai-open");
    greet();
    track("cara_ai_open", { source, page });
    setTimeout(() => input.focus({ preventScroll: true }), 80);
  }

  function closeChat() {
    if (!state.open) return;
    state.open = false;
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    document.body.classList.remove("cara-ai-open");
    track("cara_ai_close", { page });
    launcher.focus({ preventScroll: true });
  }

  function typing() {
    const row = document.createElement("div");
    row.className = "cara-ai__msg";
    row.dataset.typing = "1";
    row.innerHTML = '<div class="cara-ai__bubble"><span class="cara-ai__typing" aria-label="کارا داره تایپ می‌کنه"><i></i><i></i><i></i></span></div>';
    log.appendChild(row);
    scrollLog();
    return row;
  }

  async function send(raw) {
    const text = String(raw || "").trim();
    if (!text || state.busy) return;
    state.busy = true;
    sendBtn.disabled = true;
    input.value = "";
    input.style.height = "auto";
    addBubble("me", text);
    setChips([]);
    const dots = typing();
    track("cara_ai_message", { page, chars: text.length });
    let payload;
    try { payload = await respond(text); }
    catch { payload = { text: "یه لحظه مشکل پیش اومد. دوباره بپرس یا از اینستاگرام پیام بده.", chips: pageChips() }; }
    await new Promise((r) => setTimeout(r, 220));
    dots.remove();
    addAssistant(payload);
    state.history.push({ role: "user", content: text });
    if (payload && payload.text) state.history.push({ role: "assistant", content: String(payload.text) });
    state.history = state.history.slice(-8);
    state.busy = false;
    sendBtn.disabled = !input.value.trim();
    input.focus({ preventScroll: true });
  }

  launcher.addEventListener("click", () => (state.open ? closeChat() : openChat("launcher")));
  closeBtn.addEventListener("click", closeChat);
  input.addEventListener("input", () => {
    sendBtn.disabled = !input.value.trim() || state.busy;
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 110) + "px";
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input.value); }
  });
  sendBtn.addEventListener("click", () => send(input.value));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.open) { e.stopPropagation(); closeChat(); }
  });
  document.addEventListener("pointerdown", (e) => {
    if (state.open && !root.contains(e.target)) closeChat();
  });
  hint.querySelector("button").addEventListener("click", (e) => {
    e.stopPropagation();
    hint.hidden = true;
    store("cara-ai-hint-off", String(Date.now() + 7 * 24 * 60 * 60 * 1000));
  });
  hint.addEventListener("click", () => openChat("hint"));

  function scheduleHint() {
    const off = Number(read("cara-ai-hint-off") || 0);
    if (off > Date.now()) return;
    const key = "cara-ai-hint:" + page;
    const seen = Number(read(key) || 0);
    if (seen && Date.now() - seen < 24 * 60 * 60 * 1000) return;
    setTimeout(() => {
      if (state.open || document.visibilityState !== "visible") return;
      hintText.textContent = hintFor();
      hint.hidden = false;
      store(key, String(Date.now()));
      track("cara_ai_hint", { page });
    }, 9000);
  }

  scheduleHint();

  if (window.__caraAiOpenRequested) {
    window.__caraAiOpenRequested = false;
    openChat("launcher");
  }
})();
