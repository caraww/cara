# cara — ساختار پروژه

فروشگاه استاتیک دستبند منجوقی cara (caraw.ir): HTML/CSS/JS ساده روی GitHub Pages،
و فقط مسیر `/api/*` روی Cloudflare Worker. رابط سایت فارسی و راست‌به‌چپ است.

```
.
├─ *.html                     صفحه‌های اصلی سایت
├─ bracelet/ colors/ category/ blog/   صفحه‌های ساخته‌شده با tools/build-pages.js
├─ css/                       استایل‌ها (css/README.md)
├─ js/                        اسکریپت‌های مرورگر
├─ img/ media/ fonts/         تصویر، ویدئو و فونت خودمیزبان
├─ data/works.json            کاتالوگ مشترک کارها (خروجی build-works)
├─ lib/                       ماژول‌های مشترک Worker و ابزارها (قیمت، هدر/فوتر، پرداخت)
├─ tools/                     ابزارهای خط فرمان
├─ index.js game-worker.js wrangler.jsonc   Worker پرداخت/سفارش و بازی
├─ server.js                  سرور Node قدیمی؛ برای پیش‌نمایش محلی
├─ test/                      تست‌های Node
└─ robots.txt sitemap.xml .nojekyll package.json
```

## صفحه‌ها

| صفحه | کار |
|---|---|
| `index.html` | صفحه‌ی اصلی؛ هیرو، قیمت شروع، حراج، نمونه‌کارها، مسیرهای خرید |
| `gallery.html` | گالری دستبندها با فیلتر، جستجو و JSON-LD محصولات |
| `builder.html` | استودیوی طراحی؛ کشیدن الگو، متن به الگو، سبد خرید |
| `upload.html` | تبدیل عکس به الگوی منجوقی با برش و تنظیمات پیشرفته |
| `cart.html` | سبد خرید و رفتن به پرداخت |
| `checkout.html` | فرم تحویل، خلاصه‌ی قیمت و پرداخت |
| `faq.html` | پرسش‌های پرتکرار، قوانین خرید و مرجوعی |
| `about.html` `size.html` `starter.html` `name-bracelet.html` `sale.html` | صفحه‌های محتوایی و فروش |
| `game.html` `challenge.html` `quiz.html` | بازی و چالش طراحی |
| `track.html` `account.html` | پیگیری سفارش و حساب کاربری |
| `bracelet/*.html` `colors/*.html` `category/*.html` `blog/*.html` | صفحه‌های SEO؛ دستی ویرایش نکن |

## CSS

- `css/home.bundle.css` تنها استایل صفحه‌ی اصلی است و با
  `node tools/build-home-css.js` از فهرست `SOURCES` همان ابزار ساخته می‌شود.
  برای افزودن لایه‌ی جدید، فایل را به `SOURCES` اضافه کن و ابزار را اجرا کن.
- `css/site-nav.css`، `css/site-footer.css`، `css/theme.css` و
  `css/accessibility.css` بین صفحه‌ها مشترک‌اند.
- استایل هر صفحه در فایل خودش است: `builder.css`، `builder-studio.css`،
  `builder-app.css`، `upload.css`، `gallery.css`، `cart.css`، `checkout` از
  `content-blocks.css`، `game.css` و …
- `css/studio.css` پایه‌ی مشترک استودیو است؛ `css/tokens.css` متغیرهای طراحی.
- `css/cara-visual-refresh.css` سیستم طراحی مشترک صفحات عمومی است: رنگ‌های معنایی، مقیاس فونت فارسی، فاصله‌ها، کنترل‌ها و تم روشن/تیره.
- استایل‌های تکراری قدیمی (hero/nav/polish/fixes/recovery) در باندل صفحه‌ی
  اصلی ادغام شده‌اند؛ فایل‌های منبع هنوز برای صفحه‌های دیگر استفاده می‌شوند.

بعد از هر تغییر CSS یا JS مقدار `?v=` همان فایل را در HTML عوض کن. بررسی:
`node tools/asset-versions.js check --no-git`.

## JS

| فایل | کار |
|---|---|
| `palette.js` | رنگ‌ها و ابزار مشترک؛ Worker و ابزارها هم می‌خوانند |
| `works.js` `beads.js` | خودکار؛ دستی ویرایش نکن |
| `builder.js` `builder-studio.js` `builder-extras.js` | استودیوی طراحی |
| `upload.js` | عکس به الگو |
| `gallery.js` `product-preview.js` `reviews.js` | گالری، پیش‌نمایش و نظرها |
| `cart.js` `checkout.js` | سبد و پرداخت (UI) |
| `nav-hero.js` `mobile-nav.js` | هدر، منوی موبایل، ESC و کلیک بیرون |
| `theme.js` | حالت روشن/تیره/خودکار با ذخیره در مرورگر |
| `analytics.js` `consent.js` | رویدادهای بی‌نام و نوار رضایت کوکی |
| `cara-assistant-loader.js` `cara-assistant.js` | دستیار «کارا»: چت گوشهٔ سایت، پاسخ از دانش سایت و پیشنهاد طرح؛ CSS جداگانه |
| `lib/assistant.mjs` | پل Workers AI برای سؤال‌های آزاد دستیار؛ مدل رایگان و سقف روزانه |
| `home.js` `decor.js` `hero-stage.js` | صفحه‌ی اصلی و جزئیات تصویری |
| `pwa.js` `offline.js` `sw.js` | نصب و کش آفلاین |


### دستیار «کارا» و Workers AI

دستیار برای سؤال‌های پرتکرار از موتور محلی و داده‌های خود سایت جواب می‌دهد.
برای سؤال‌های آزاد، درخواست به `/api/assistant` می‌رود و Worker با binding
`AI` از Workers AI استفاده می‌کند. مدل انتخاب‌شده `@cf/zai-org/glm-4.7-flash`
است که روی پلن Free هم اجرا می‌شود. برای اینکه مصرف از سهمیهٔ رایگان روزانه
بیرون نزند، `lib/assistant.mjs` سقف ۶۰ درخواست در روز و ۱۲ درخواست در ساعت
برای هر IP دارد؛ بعد از آن، پاسخ‌های محلی و راهنمای پشتیبانی جایگزین می‌شوند.
هیچ کلید یا secret جدیدی لازم نیست. اگر حساب Workers روی پلن Paid باشد،
عبور از ۱۰٬۰۰۰ نورون روزانه هزینه دارد؛ سقف پایین کد جلوی این حالت را می‌گیرد.

## ابزارها

| دستور | کار |
|---|---|
| `node tools/build-works.js` | ساخت `js/works.js`، `data/works.json` و تصاویر سبک |
| `node tools/studio-works.js` | یکسان‌سازی کادر، نور و رنگ کات‌اوت کارها (بدون تغییر الگو) |
| `node tools/build-beads.js` | ساخت `js/beads.js` از `img/beads` |
| `node tools/build-pages.js` | صفحه‌های دستبند/رنگ/دسته، JSON-LD، `sitemap.xml` |
| `node tools/build-home-css.js` | ساخت باندل CSS صفحه‌ی اصلی |
| `node tools/build-home-js.js` | ساخت باندل JS صفحه‌ی اصلی |
| `node tools/sync-header.js` | همسان‌کردن هدر همه‌ی صفحه‌ها |
| `node tools/sync-footer.js` | همسان‌کردن فوتر همه‌ی صفحه‌ها |
| `node tools/sync-theme.js` | همسان‌کردن اسکریپت تم |
| `node tools/sync-analytics.js` | همسان‌کردن GTM تأخیری |
| `node tools/sync-assistant.js` | افزودن لودر دستیار کارا به همهٔ صفحه‌های عمومی |
| `node tools/asset-versions.js bump <token> <files>` | به‌روزرسانی `?v=` |
| `node tools/sync-valid.js index.js --check` | بررسی هم‌خوانی رنگ‌ها با Worker |

بعد از تغییر `js/palette.js`: `node tools/sync-valid.js index.js` و سپس
`npx wrangler deploy`.

## ساخت و انتشار

```sh
npm ci
npm run build        # beads → works → pages
npm run check:palette
npm test
```

- خروجی استاتیک از GitHub Pages منتشر می‌شود. استقرار ایران علاوه بر
  `img/works-thumbs` و `img/works-view`، پوشه‌ی `img/works-cutouts` را هم
  آپلود می‌کند تا لینک «از روی این عکس الگو بساز» صفحه‌های محصول کار کند.
- Worker جداگانه با `npx wrangler deploy` منتشر می‌شود؛ تغییر `index.js`،
  `game-worker.js` یا `wrangler.jsonc` به‌تنهایی سایت را عوض نمی‌کند.
- `SHIPPING_TOMAN` (پیش‌فرض `100000`) هزینه‌ی ثابت ارسال است و Worker آن را
  بعد از تخفیف کالا به مبلغ درگاه اضافه می‌کند.
- هیچ secretای در مخزن نگذار. انتشار دستی Worker از Actions به
  `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID` نیاز دارد.

## PWA و آفلاین

`manifest.webmanifest`، `sw.js` و `js/pwa.js` نصب اپ و کش پوسته را فراهم می‌کنند.
درخواست‌های `/api/*` کش نمی‌شوند و پرداخت همیشه به اینترنت نیاز دارد.
برای به‌روزرسانی کش، `CACHE_NAME` در `sw.js` را بالا ببر.

## تست‌ها

`node --test test/*.test.js` قراردادهای هدر/فوتر، نسخه‌ی دارایی‌ها، قیمت‌گذاری،
JSON-LD، دسترس‌پذیری و صفحه‌های تولیدشده را بررسی می‌کند.
