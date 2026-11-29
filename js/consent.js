/* نوار رضایت کوکی — فقط یک‌بار نشان داده می‌شود و انتخاب در مرورگر می‌ماند. */
(() => {
  const KEY = "cara-consent";
  try { if (localStorage.getItem(KEY)) return; } catch { return; }
  const bar = document.createElement("div");
  bar.className = "cookie-bar";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "رضایت کوکی");
  bar.innerHTML =
    '<p>برای بهتر شدن تجربه، از کوکی تحلیلی استفاده می‌کنیم. <a href="/faq.html">بیشتر بخون</a></p>' +
    '<button type="button">باشه، مشکلی نیست</button>';
  const close = () => {
    try { localStorage.setItem(KEY, "1"); } catch {}
    bar.remove();
  };
  bar.querySelector("button").addEventListener("click", close);
  document.body.appendChild(bar);
})();
