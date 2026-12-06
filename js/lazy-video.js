/* ویدئوهای صفحه‌ی اصلی فقط وقتی وارد دید می‌شوند بارگیری می‌شوند؛
   پوستر و کنترل‌های مرورگر تا آن لحظه دیده می‌شوند. */
(() => {
  const videos = Array.from(document.querySelectorAll("video[data-lazy-video]"));
  if (!videos.length) return;

  const load = (video) => {
    if (video.dataset.loaded) return;
    video.dataset.loaded = "1";
    video.querySelectorAll("source[data-src]").forEach((source) => {
      source.src = source.dataset.src;
      source.removeAttribute("data-src");
    });
    video.load();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    video.play().catch(() => {});
  };

  if (!("IntersectionObserver" in window)) {
    videos.forEach(load);
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        load(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: "200px 0px", threshold: 0.15 });

  videos.forEach((video) => observer.observe(video));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) videos.forEach((video) => video.pause());
  });
})();
