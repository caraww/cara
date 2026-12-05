/* Loads the Cara assistant after the page is usable. Keeps the widget out of the critical path. */
(() => {
  if (window.__caraAssistantLoading) return;
  window.__caraAssistantLoading = true;
  const load = () => {
    if (!document.querySelector('link[data-cara-ai]')) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "/css/cara-assistant.css?v=20261205-builderdock2";
      css.dataset.caraAi = "1";
      document.head.appendChild(css);
    }
    if (!document.querySelector('script[data-cara-ai]')) {
      const js = document.createElement("script");
      js.src = "/js/cara-assistant.js?v=20261205-builderdock2";
      js.defer = true;
      js.dataset.caraAi = "1";
      document.body.appendChild(js);
    }
  };
  if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 2200 });
  else setTimeout(load, 1200);
})();
