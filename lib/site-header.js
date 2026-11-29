/* Single source of truth for the public site header.
   Order is the RTL display order: the first link sits closest to the logo. */
const LINKS = [
  { href: "/gallery.html", text: "گالری" },
  { href: "/builder.html", text: "طراحی دستبند" },
  { href: "/upload.html", text: "عکس به الگو" },
  { href: "/faq.html", text: "راهنما" },
  { href: "/cart.html", text: "سبد خرید" },
  { href: "/checkout.html", text: "سفارش", cta: true },
];

const normalize = (value) => String(value || "").replace(/\/index\.html$/, "/");

function headerHTML({ current = "", solid = true } = {}) {
  const here = normalize(current);
  const links = LINKS.map((link) => {
    const cls = link.cta ? ' class="sh__cta"' : "";
    const cur = here && normalize(link.href) === here ? ' aria-current="page"' : "";
    return `<a${cls} href="${link.href}"${cur}>${link.text}</a>`;
  }).join("");
  return `<header class="sh${solid ? " is-solid" : ""}" data-sh${solid ? '="solid"' : ""}>
  <div class="sh__in">
    <a href="/" class="sh__logo" aria-label="cara، صفحه‌ی اصلی"><img class="is-light" src="/img/cara-logo-light.webp?v=1" alt="cara" width="542" height="176"><img class="is-dark" aria-hidden="true" src="/img/cara-logo.webp?v=1" alt="" width="542" height="176"></a>
    <button class="sh__toggle" type="button" aria-controls="shNav" aria-expanded="false" aria-label="باز کردن منو"><span aria-hidden="true">☰</span></button>
    <nav class="sh__nav" id="shNav" aria-label="منوی اصلی">${links}</nav>
  </div>
</header>`;
}

module.exports = { headerHTML, LINKS };
