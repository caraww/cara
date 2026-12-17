/* نوار رضایت کوکی — فقط یک‌بار نشان داده می‌شود و انتخاب در مرورگر می‌ماند. */
(() => {
  const KEY = "cara-consent";
  try { if (localStorage.getItem(KEY)) return; } catch { return; }
  const bar = document.createElement("div");
  bar.className = "cookie-bar";
  bar.setAttribute("role", "dialog");
  bar.setAttribute("aria-labelledby", "cookieText");
  bar.innerHTML =
    '<p id="cookieText">از کوکی تحلیلی استفاده می‌کنیم تا تجربه‌ات بهتر بشه. <a href="/faq.html">بیشتر</a></p>' +
    '<button type="button" class="cookie-bar__accept">باشه</button>' +
    '<button type="button" class="cookie-bar__close" aria-label="بستن پیام کوکی">×</button>';
  const close = () => {
    try { localStorage.setItem(KEY, "1"); } catch {}
    document.removeEventListener("keydown", onKey);
    bar.remove();
  };
  const onKey = (event) => { if (event.key === "Escape") close(); };
  bar.addEventListener("click", (event) => {
    if (event.target.closest(".cookie-bar__accept, .cookie-bar__close")) close();
  });
  document.addEventListener("keydown", onKey);
  // در استودیو بنر داخل جریان صفحه می‌آید تا روی بوم و ابزارها نیفتد.
  const main = document.body.classList.contains("builder-page") && document.querySelector("main");
  if (main) { bar.classList.add("cookie-bar--inline"); main.before(bar); }
  else document.body.appendChild(bar);
})();
