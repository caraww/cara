# راهنمای CSS

| فایل | صفحه‌ها | نکته |
|---|---|---|
| `home.bundle.css` | index | ساخته‌شده با `tools/build-home-css.js`؛ دستی ویرایش نکن |
| `home.css` `weave.css` `decor.css` `home-blog-feed.css` `weaving.css` `page-frame.css` `polish.css` `nav-hero.css` `premium.css` | منبع باندل index | ترتیب داخل `index.html` بین `HOME-CSS-SOURCES` تعیین می‌شود |
| `site-nav.css` `site-footer.css` `theme.css` `accessibility.css` | مشترک | هدر، فوتر، تم روشن/تیره و دسترس‌پذیری |
| `cara-visual-refresh.css` | همه‌ی صفحه‌های عمومی | سیستم یکپارچه‌ی رنگ، تایپوگرافی فارسی، فاصله‌گذاری، کنترل‌ها و حالت روشن/تیره؛ بعد از CSS صفحه بارگذاری می‌شود |
| `tokens.css` | مشترک | متغیرهای رنگ و فاصله |
| `studio.css` | builder, upload, gallery, checkout, game | پایه‌ی استودیو |
| `builder.css` `builder-studio.css` `builder-app.css` | builder | چیدمان، پنل‌ها و حالت موبایل |
| `upload.css` | upload | برش و تنظیمات عکس |
| `gallery.css` | gallery | شبکه، فیلتر و نمایش بزرگ |
| `cart.css` `content-blocks.css` | cart, checkout | سبد، فرم و خلاصه‌ی سفارش |
| `game.css` `challenge.css` `daily.css` `quiz.css` | بازی و چالش | — |
| `name-bracelet.css` `bracelet-pages.css` `content-pages.css` `blog.css` | صفحه‌های محتوایی | — |
| `account.css` `trust.css` `reviews.css` `pattern-extras.css` `fixes.css` `recovery.css` `mobile-nav.css` | موردی | لایه‌های تکمیلی |
| `cara-assistant.css` | همه | ویجت گوشهٔ سایت؛ مستقل و سازگار با تم تیره |

- استایل‌های تکراری قدیمی (hero/nav/polish/fixes/recovery) در باندل صفحه‌ی اصلی
  ادغام شده‌اند. فایل‌های منبع برای صفحه‌های دیگر باقی مانده‌اند.
- بعد از تغییر هر فایل، `?v=` همان فایل را در HTML بالا ببر.
- بررسی یکدستی نسخه‌ها: `node tools/asset-versions.js check --no-git`.
