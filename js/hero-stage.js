/* صحنه‌ی دستبندهای هیرو: عکس‌های واقعی در یک دسته‌ی کارت که آرام می‌چرخد.
   فلش‌ها، نقطه‌ها، کلیدهای جهت و سوایپ؛ با prefers-reduced-motion چرخش خودکار قطع می‌شود. */
(() => {
  const stage = document.getElementById("heroStage");
  if (!stage) return;

  const workHref = (id) =>
    "/bracelet/" + encodeURIComponent(String(id).trim().replace(/\s+/g, "-")) + ".html";

  /* نوار بندانگشتی باید بتواند مستقل از سوایپ کارت‌ها افقی اسکرول شود. */
  stage.style.touchAction = "manipulation";
  stage.style.overscrollBehaviorX = "contain";

  /* همه‌ی دستبندهای کاتالوگ (js/works.js) به هیرو اضافه می‌شوند؛ سه کارت اول
     به‌صورت استاتیک در HTML هستند تا بدون جاوااسکریپت هم هیرو پر باشد. */
  const works = ((window.CARA && window.CARA.works) || []).filter((work) => !work.noOrder);
  const ring = stage.querySelector(".hx__ring");
  if (ring && works.length > 3) {
    /* ترتیب هیرو در هر بارگذاری قاطی می‌شود تا دستبند اول تصادفی باشد. */
    const shuffled = works.slice();
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    try {
      const last = sessionStorage.getItem("cara-hero-first");
      if (last && shuffled.length > 1 && shuffled[0].id === last) {
        const j = 1 + Math.floor(Math.random() * (shuffled.length - 1));
        [shuffled[0], shuffled[j]] = [shuffled[j], shuffled[0]];
      }
      sessionStorage.setItem("cara-hero-first", shuffled[0].id);
    } catch {}
    /* کارت اولِ استاتیک را نگه می‌داریم تا تصویر LCP از خود HTML کشف شود؛
       بقیه‌ی دستبندها بعد از آن اضافه می‌شوند. */
    const firstCard = ring.querySelector(".hx__card");
    const firstCaption = firstCard && firstCard.querySelector("figcaption");
    const firstId = firstCaption && firstCaption.firstChild ? firstCaption.firstChild.textContent.trim() : "";
    const frag = document.createDocumentFragment();
    shuffled.filter((work) => work.id !== firstId).forEach((work, i) => {
      const fig = document.createElement("figure");
      fig.className = "hx__card";
      const img = document.createElement("img");
      img.src = work.thumb || work.src;
      if (work.thumb240) {
        img.srcset = `${work.thumb240} 240w, ${work.thumb480} 480w, ${work.thumb} 700w`;
        img.sizes = "(max-width: 760px) 260px, 340px";
      }
      img.alt = "دستبند منجوقی دست‌باف " + work.id;
      img.width = 560;
      img.height = 560;
      img.loading = i < 3 ? "eager" : "lazy";
      img.fetchPriority = i === 0 ? "high" : "auto";
      img.decoding = "async";
      const picture = document.createElement("picture");
      if (work.thumbAvif) {
        const source = document.createElement("source");
        source.type = "image/avif";
        source.srcset = work.thumbAvif;
        picture.appendChild(source);
      }
      picture.appendChild(img);
      const cap = document.createElement("figcaption");
      cap.textContent = work.id;
      const sub = document.createElement("small");
      sub.textContent = "بافته‌شده با دست";
      cap.appendChild(sub);
      fig.append(picture, cap);
      const link = document.createElement("a");
      link.className = "hx-cardlink";
      link.href = workHref(work.id);
      link.setAttribute("aria-label", "دیدن دستبند " + work.id);
      fig.appendChild(link);
      frag.appendChild(fig);
    });
    ring.replaceChildren(...(firstCard ? [firstCard, frag] : [frag]));
  }

  const cards = Array.from(stage.querySelectorAll(".hx__card"));

  /* نقطه‌ها جای خود را به نوار بندانگشتی همه‌ی دستبندها می‌دهند */
  const dotsEl = stage.querySelector(".hx__dots");
  let thumbs = [];
  let strip = null;
  if (cards.length > 3) {
    strip = document.createElement("div");
    strip.className = "hx__thumbs";
    strip.style.touchAction = "pan-x pan-y";
    strip.setAttribute("role", "group");
    strip.setAttribute("aria-label", "همه‌ی دستبندهای کارا؛ برای دیدن بقیه کنار بکش");
    cards.forEach((card, i) => {
      const name = (card.querySelector("figcaption") || {}).firstChild;
      const label = name && name.textContent ? name.textContent.trim() : "دستبند " + (i + 1);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hx__thumb";
      btn.setAttribute("aria-label", "نمایش " + label);
      const src = card.querySelector("img");
      const im = document.createElement("img");
      im.src = src ? src.currentSrc || src.src : "";
      if (src && src.srcset) { im.srcset = src.srcset; im.sizes = "46px"; }
      im.alt = "";
      im.loading = "lazy";
      im.decoding = "async";
      btn.appendChild(im);
      strip.appendChild(btn);
      thumbs.push(btn);
    });
    if (dotsEl) dotsEl.replaceWith(strip);
    else stage.appendChild(strip);
  }

  /* شمارنده‌ی «۳ از ۱۷» بالای صحنه */
  let count = null;
  if (cards.length > 3) {
    count = document.createElement("p");
    count.className = "hx__count";
    count.setAttribute("aria-live", "polite");
    stage.appendChild(count);
  }
  const dots = Array.from(stage.querySelectorAll(".hx__dot"));
  const prev = stage.querySelector(".hx__arrow--prev");
  const next = stage.querySelector(".hx__arrow--next");
  if (cards.length < 2) return;

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wrap = (i) => ((i % cards.length) + cards.length) % cards.length;
  let active = 0;
  let paused = false;
  let stageVisible = true;
  let timer = 0;

  function render() {
    cards.forEach((card, i) => {
      card.classList.toggle("is-active", i === active);
      card.classList.toggle("is-next", i === wrap(active + 1));
      card.classList.toggle("is-prev", i === wrap(active - 1));
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === active);
      if (i === active) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
    if (count) count.textContent = (active + 1).toLocaleString("fa-IR") + " از " + cards.length.toLocaleString("fa-IR");
    thumbs.forEach((btn, i) => {
      btn.classList.toggle("is-active", i === active);
      if (i === active) {
        btn.setAttribute("aria-current", "true");
        centerThumb(btn);
      } else btn.removeAttribute("aria-current");
    });
  }

  /* نوار بندانگشتی را افقی می‌لغزاند و هیچ‌وقت صفحه را جابه‌جا نمی‌کند.
     scrollIntoView وقتی نوار بیرون از دید بود، کل صفحه را تا هیرو برمی‌گرداند. */
  function centerThumb(btn) {
    const strip = btn.parentElement;
    if (!strip) return;
    const box = strip.getBoundingClientRect();
    if (!box.width) return;
    const inView = box.top >= 0 && box.bottom <= window.innerHeight;
    if (!inView) return;
    const target = btn.getBoundingClientRect();
    const delta = target.left + target.width / 2 - (box.left + box.width / 2);
    if (Math.abs(delta) < 4) return;
    /* در RTL مقدار scrollLeft منفی است؛ جمع جبری delta در هر دو حالت جهتش درست است */
    const start = strip.scrollLeft;
    strip.scrollLeft = start + delta;
    if (Math.abs(strip.scrollLeft - start) < 1) strip.scrollLeft = start - delta;
  }

  function restart() {
    clearInterval(timer);
    if (calm.matches || paused || !stageVisible) return;
    timer = setInterval(() => {
      if (!paused && !document.hidden) {
        active = wrap(active + 1);
        render();
      }
    }, 5600);
  }

  function go(index) {
    active = wrap(index);
    render();
    restart();
  }

  if (next) next.addEventListener("click", () => go(active + 1));
  if (prev) prev.addEventListener("click", () => go(active - 1));
  dots.forEach((dot, i) => dot.addEventListener("click", () => go(i)));
  thumbs.forEach((btn, i) => btn.addEventListener("click", () => go(i)));

  stage.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(active + 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      go(active - 1);
    }
  });

  let startX = null;
  let swiped = false;
  stage.addEventListener("touchstart", (event) => {
    swiped = false;
    if (event.target.closest(".hx__thumbs")) return;
    startX = event.touches[0].clientX;
  }, { passive: true });
  stage.addEventListener("touchmove", (event) => {
    if (startX === null) return;
    if (Math.abs(event.touches[0].clientX - startX) > 10) swiped = true;
  }, { passive: true });
  stage.addEventListener("touchend", (event) => {
    if (event.target.closest(".hx__thumbs")) {
      startX = null;
      return;
    }
    if (startX === null) return;
    const dx = event.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(dx) < 40) {
      setTimeout(() => { swiped = false; }, 350);
      return;
    }
    go(dx < 0 ? active + 1 : active - 1);
    setTimeout(() => { swiped = false; }, 350);
  });
  stage.addEventListener("click", (event) => {
    if (!swiped || !event.target.closest(".hx-cardlink")) return;
    event.preventDefault();
    event.stopPropagation();
    swiped = false;
  }, true);

  /* کج شدن ملایم دسته‌ی کارت‌ها با حرکت موس (روی لمس و حالت کم‌تحرک غیرفعال) */
  const fine = window.matchMedia("(pointer: fine)");
  if (ring && fine.matches) {
    let raf = 0;
    let tiltX = 0;
    let tiltY = 0;
    const applyTilt = () => {
      raf = 0;
      ring.style.setProperty("--tilt-x", tiltX.toFixed(2) + "deg");
      ring.style.setProperty("--tilt-y", tiltY.toFixed(2) + "deg");
    };
    stage.addEventListener("pointermove", (event) => {
      if (calm.matches) return;
      const box = stage.getBoundingClientRect();
      if (!box.width || !box.height) return;
      tiltX = ((event.clientX - box.left) / box.width - 0.5) * 10;
      tiltY = -((event.clientY - box.top) / box.height - 0.5) * 8;
      if (!raf) raf = requestAnimationFrame(applyTilt);
    });
    stage.addEventListener("pointerleave", () => {
      tiltX = 0;
      tiltY = 0;
      if (raf) cancelAnimationFrame(raf);
      applyTilt();
    });
  }

  const hold = () => { paused = true; clearInterval(timer); };
  const release = () => { paused = false; restart(); };
  stage.addEventListener("pointerenter", hold);
  stage.addEventListener("pointerleave", release);
  stage.addEventListener("focusin", hold);
  stage.addEventListener("focusout", release);
  if (strip) {
    ["pointerdown", "touchstart", "wheel"].forEach((name) => {
      strip.addEventListener(name, hold, { passive: true });
    });
    ["pointerup", "pointercancel", "touchend", "touchcancel", "mouseleave"].forEach((name) => {
      strip.addEventListener(name, release);
    });
  }
  calm.addEventListener("change", restart);

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        stageVisible = entries[0].isIntersecting;
        if (stageVisible) restart();
        else clearInterval(timer);
      },
      { threshold: 0.12 },
    ).observe(stage);
  }

  render();
  restart();
  stage.classList.add("is-ready");
})();
