/* Loads the Cara assistant after the page is usable; the real launcher paints once. */
(() => {
  if (window.__caraAssistantLoading) return;
  window.__caraAssistantLoading = true;

  const CSS = "/css/cara-assistant.css?v=20261207-gap1";
  const JS = "/js/cara-assistant.js?v=20261206-minimal3";

  if (!document.querySelector("link[data-cara-ai]")) {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = CSS;
    css.dataset.caraAi = "1";
    document.head.appendChild(css);
  }


  function load() {
    if (document.querySelector("script[data-cara-ai]")) return;
    const js = document.createElement("script");
    js.src = JS;
    js.async = true;
    js.dataset.caraAi = "1";
    document.body.appendChild(js);
  }

  /* Load the real widget immediately; no placeholder means no old-logo flash. */
  setTimeout(load, 0);
})();
