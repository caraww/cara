# کار جدید: دو گربه

## منبع

- فایل آپلودشدهٔ اولیه (پیش از تبدیل): `دو گربه .HEIC` (۳۰۲۴×۴۰۳۲).
- با `heif-convert` به PNG تبدیل شد، چون HEIC در مرورگر و خط تولید عکس سایت
  پشتیبانی نمی‌شود.
- نسخهٔ اصلی برای لینک «از روی این عکس الگو بساز» به JPEG با عرض ۱۵۰۰ پیکسل
  تبدیل شد: `img/works-cutouts/دو گربه.jpg` (۲۴۸KB).
- پس‌زمینه با همان ابزار بقیهٔ کارها حذف شد:
  `python tools/remove_gallery_backgrounds.py` با مدل `u2net` و alpha matting.
- خروجی دوربریده با ۱۴۰px حاشیهٔ شفاف: `img/works-cutouts-transparent/دو گربه.png`
  (۱۲۷۸×۱۸۳۶، RGBA).

## خروجی سایت

- `node tools/build-works.js` نسخه‌های ۷۰۰/۴۸۰/۲۴۰ و AVIF را ساخت:
  `img/works-thumbs/دو گربه{,-240,-480}.{webp,avif}` و
  `img/works-view/دو گربه.webp`.
- `node tools/build-pages.js` صفحهٔ محصول
  `bracelet/دو-گربه.html`، JSON-LD محصول با `offers` و ورودی sitemap را ساخت.
- قیمت دستی وارد نشد؛ همان سیاست قیمت‌گذاری خودکار موجود اعمال می‌شود.
- استقرار ایران حالا `img/works-cutouts` را هم آپلود می‌کند تا لینک
  «از روی این عکس الگو بساز» به فایل اصلی ۴۰۴ نخورد.

## اسکرین‌شات‌ها

- `cutout-before-after.webp` — عکس اصلی و کات‌اوت شفاف
- `gallery-{375,768,1280}.webp` — کارت «دو گربه» در گالری
- `product-375.webp` — صفحهٔ محصول در موبایل
