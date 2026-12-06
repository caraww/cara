/* Loads the Cara assistant after the page is usable, with an instant launcher placeholder. */
(() => {
  if (window.__caraAssistantLoading) return;
  window.__caraAssistantLoading = true;

  const CSS = "/css/cara-assistant.css?v=20261206-chatfix3";
  const JS = "/js/cara-assistant.js?v=20261206-chatboot";
  const builder = document.body.classList.contains("builder-page");
  let boot = null;

  if (!document.querySelector("link[data-cara-ai]")) {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = CSS;
    css.dataset.caraAi = "1";
    document.head.appendChild(css);
  }

  function removeBoot() {
    if (boot) {
      boot.remove();
      boot = null;
    }
  }

  function load() {
    if (document.querySelector("script[data-cara-ai]")) return;
    const js = document.createElement("script");
    js.src = JS;
    js.async = true;
    js.dataset.caraAi = "1";
    js.addEventListener("load", removeBoot, { once: true });
    document.body.appendChild(js);
  }

  if (!builder) {
    boot = document.createElement("div");
    boot.id = "cara-ai-boot";
    boot.setAttribute("role", "complementary");
    boot.setAttribute("aria-label", "دستیار خرید کارا");
    boot.style.cssText = "direction:rtl;font-family:Vazir,Tahoma,system-ui,sans-serif";
    if (!document.querySelector("style[data-cara-ai-boot]")) {
      const style = document.createElement("style");
      style.dataset.caraAiBoot = "1";
      style.textContent =
        "#cara-ai-boot{position:fixed;left:16px;right:auto;bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:90}" +
        "@media(max-width:760px){body:has(.m-cta.on) #cara-ai-boot,body:has(.pg-cta) #cara-ai-boot,body:has(.recovery) #cara-ai-boot{bottom:calc(88px + env(safe-area-inset-bottom,0px))}body:has(.cookie-bar) #cara-ai-boot{bottom:calc(232px + env(safe-area-inset-bottom,0px))}}" +
        "@media(max-width:640px){#cara-ai-boot{left:12px}}";
      document.head.appendChild(style);
    }
    boot.innerHTML =
      '<button type="button" style="display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 16px;border:1px solid #b8975a;border-radius:999px;background:linear-gradient(135deg,#241d31,#3b2650);color:#fff;box-shadow:0 12px 30px #241d313d;cursor:pointer;font:700 15px/1.2 Vazir,Tahoma,system-ui,sans-serif">' +
      '<span aria-hidden="true" style="display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#f3e8d3;color:#7d5f26;font-size:18px;font-weight:900">ک</span>' +
      '<span>از کارا بپرس<small style="display:block;margin-top:2px;color:#d9c9a9;font-size:11px;font-weight:400">راهنمای خرید</small></span>' +
      "</button>";
    document.body.appendChild(boot);
    boot.querySelector("button").addEventListener("click", () => {
      window.__caraAiOpenRequested = true;
      const label = boot && boot.querySelector("span:last-child");
      if (label) label.firstChild.textContent = "در حال باز کردن…";
      load();
    });
  }

  /* The placeholder paints immediately; the real widget starts loading right away. */
  setTimeout(load, builder ? 0 : 200);
})();
