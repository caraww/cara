/* Loads the Cara assistant after the page is usable; the real launcher paints once. */
(() => {
  if (window.__caraAssistantLoading) return;
  window.__caraAssistantLoading = true;

  const CSS = "/css/cara-assistant.css?v=20261206-system2";
  const JS = "/js/cara-assistant.js?v=20261206-system2";

  function addStylesheet(href, marker) {
    if (document.querySelector(`link[${marker}]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.setAttribute(marker, "1");
    document.head.appendChild(link);
  }
  addStylesheet("/css/cara-visual-refresh.css?v=20261207-beauty18", "data-cara-visual");
  addStylesheet(CSS, "data-cara-ai");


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
