/* Loads the Cara assistant after the page is usable, with an instant launcher placeholder. */
(() => {
  if (window.__caraAssistantLoading) return;
  window.__caraAssistantLoading = true;

  const CSS = "/css/cara-assistant.css?v=20261207-gap1";
  const JS = "/js/cara-assistant.js?v=20261206-minimal3";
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
        "#cara-ai-boot{position:fixed;left:16px;right:auto;bottom:calc(22px + env(safe-area-inset-bottom,0px));z-index:90}" +
        "@media(max-width:760px){body:has(.m-cta.on) #cara-ai-boot,body:has(.pg-cta) #cara-ai-boot,body:has(.recovery) #cara-ai-boot{bottom:calc(88px + env(safe-area-inset-bottom,0px))}body:has(.cookie-bar) #cara-ai-boot{bottom:calc(232px + env(safe-area-inset-bottom,0px))}}" +
        "@media(max-width:640px){#cara-ai-boot{left:12px}}";
      document.head.appendChild(style);
    }
    boot.innerHTML =
      '<button type="button" style="display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 16px;border:1px solid #b8975a;border-radius:999px;background:linear-gradient(135deg,#241d31,#3b2650);color:#fff;box-shadow:0 12px 30px #241d313d;cursor:pointer;font:700 15px/1.2 Vazir,Tahoma,system-ui,sans-serif">' +
      '<span aria-hidden="true" style="display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:linear-gradient(145deg,#e9d4a8,#b8975a);box-shadow:inset 0 1px 0 #fff8"><svg viewBox="0 0 72 72" width="30" height="30" fill="none"><path d="M18 27c0-4.4 3.6-8 8-8h20c4.4 0 8 3.6 8 8v10c0 4.4-3.6 8-8 8h-9l-7 7v-7h-4c-4.4 0-8-3.6-8-8V27Z" fill="#3b2650"/><circle cx="28" cy="32" r="2.6" fill="#e9d4a8"/><circle cx="36" cy="32" r="2.6" fill="#e9d4a8"/><circle cx="44" cy="32" r="2.6" fill="#e9d4a8"/></svg></span>' +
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
