(() => {
  // Keep PWA/offline support, but do not inject an install button into the storefront.
  if ("serviceWorker" in navigator) {
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then((registration) => {
        registration.update().catch(() => {});
      }).catch((error) => {
        console.warn("cara offline support could not be registered:", error);
      });
    };
    // This file is also part of the delayed homepage bundle, so `load` may
    // already have fired by the time it runs.
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }

  /* Prefetch the next likely page. The site is often used on slow Iranian
     mobile connections, where a full navigation can take many seconds. */
  const NEXT_BY_PAGE = {
    "/": ["/gallery.html"],
    "/index.html": ["/gallery.html"],
    "/gallery.html": ["/checkout.html"],
    "/builder.html": ["/cart.html"],
    "/upload.html": ["/builder.html"],
    "/cart.html": ["/checkout.html"],
    "/checkout.html": ["/gallery.html"],
    "/faq.html": ["/gallery.html"]
  };
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType || ""))) return;

  const prefetched = new Set();
  const prefetch = (raw) => {
    let url;
    try { url = new URL(raw, location.href); } catch { return; }
    if (url.origin !== location.origin || url.hash || url.search.includes("download")) return;
    if (!/\.html?$/.test(url.pathname) && url.pathname !== "/") return;
    if (url.pathname === location.pathname) return;
    if (prefetched.has(url.pathname)) return;
    prefetched.add(url.pathname);
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.as = "document";
    link.href = url.href;
    document.head.appendChild(link);
  };

  const prefetchLink = (event) => {
    const link = event.target.closest && event.target.closest("a[href]");
    if (!link || link.target === "_blank" || link.hasAttribute("download") || link.dataset.noPrefetch !== undefined) return;
    prefetch(link.getAttribute("href"));
  };

  document.addEventListener("pointerover", prefetchLink, { passive: true });
  document.addEventListener("focusin", prefetchLink, { passive: true });
  document.addEventListener("touchstart", prefetchLink, { passive: true });

  const page = location.pathname === "/index.html" ? "/" : location.pathname;
  const next = NEXT_BY_PAGE[page] || [];
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1600));
  idle(() => next.forEach(prefetch), { timeout: 3500 });

  let navTimer;
  const showLoading = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest && event.target.closest("a[href]");
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
    let url;
    try { url = new URL(link.href, location.href); } catch { return; }
    if (url.origin !== location.origin || url.pathname === location.pathname) return;
    clearTimeout(navTimer);
    navTimer = setTimeout(() => document.documentElement.classList.add("is-navigating"), 300);
  };
  document.addEventListener("click", showLoading);
  window.addEventListener("pageshow", () => {
    clearTimeout(navTimer);
    document.documentElement.classList.remove("is-navigating");
  });
})();