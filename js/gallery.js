/* gallery.js — فقط صفحه‌ی گالری (gallery.html)
   ترتیب لود: palette.js ← works.js ← gallery.js ← decor.js
   داخلش:  ۱) گالری: کارت‌ها، فیلتر، علاقه‌مندی، اشتراک، لایت‌باکس
           ۲) قیمت و دکمه‌ی «سفارش این دستبند» + Product JSON-LD (قیمت‌ها از /api/works) */

/* ==================================================================
   ۱) گالری و لایت‌باکس (قبلاً gallery.js)
   ================================================================== */
try {
(() => {
  const $ = (id) => document.getElementById(id), fa = (n) => Number(n).toLocaleString("fa-IR");
  const esc = (t) => String(t).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]);
  const W = (window.CARA && CARA.works) || [];
  const FAV = "cara-fav-works";
  let favs = new Set(); try { favs = new Set(JSON.parse(localStorage.getItem(FAV)) || []); } catch {}
  const saveFav = () => { try { localStorage.setItem(FAV, JSON.stringify([...favs])); } catch {} };
  const syncFav = (id, on) => {
    fetch("/api/account/favorites", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workId: id, action: on ? "add" : "remove" }),
    }).catch(() => {});
  };
  async function mergeRemoteFavs() {
    try {
      const response = await fetch("/api/account/favorites", { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      const remote = new Set(data.favorites || []);
      if (!remote.size && favs.size) {
        favs.forEach((id) => syncFav(id, true));
        return;
      }
      let changed = false;
      remote.forEach((id) => { if (!favs.has(id)) { favs.add(id); changed = true; } });
      if (changed) { saveFav(); render(); }
    } catch {}
  }
  let tag = "همه", onlyFav = false, q = "", list = W.slice(), cur = -1;
  const grid = $("wkGrid"), lb = $("lb");
  const SHARE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';

  /* برچسب‌ها فقط وقتی هست که توی info.json نوشته باشی */
  const tags = [...new Set(W.flatMap((w) => w.tags || []))];
  $("tagbar").innerHTML = tags.length ? ["همه", ...tags].map((t) => `<button type="button" class="tool" data-tag="${esc(t)}" aria-pressed="${t === "همه"}">${esc(t)}</button>`).join("") : "";
  $("tagbar").hidden = !tags.length; $("tagSec").hidden = !tags.length;
  if (W.length < 6) $("q").hidden = true;
  if (!W.length) $("wkTools").hidden = true;

  function render() {
    list = W.filter((w) => (tag === "همه" || (w.tags || []).includes(tag)) && (!onlyFav || favs.has(w.id)) &&
      (!q || `${w.title} ${w.note} ${(w.tags || []).join(" ")}`.toLowerCase().includes(q)));
    grid.innerHTML = list.map((w, i) => {
      const ar = w.w && w.h ? ` style="--ar:${(w.w / w.h).toFixed(4)};--i:${i % 8}"` : ` style="--i:${i % 8}"`;
      const srcset = [w.thumb240 && `${esc(w.thumb240)} 240w`, w.thumb480 && `${esc(w.thumb480)} 480w`, `${esc(w.thumb)} 700w`].filter(Boolean).join(", ");
      return `<figure class="wk-card" data-id="${esc(w.id)}"${ar}>
        <button type="button" class="wk-open" aria-label="${esc(w.title)}"></button>
        <button class="wk-fav" aria-label="علاقه‌مندی" aria-pressed="${favs.has(w.id)}">♥</button>
        <button type="button" class="wk-share" aria-label="اشتراک‌گذاری ${esc(w.title)}">${SHARE_SVG}</button>
        <img src="${esc(w.thumb)}"${srcset ? ` srcset="${srcset}" sizes="(max-width:560px) 44vw, (max-width:900px) 30vw, 280px"` : ""} data-fb="${esc(w.src)}" alt="دستبند منجوقی ${esc(w.title)}"${w.w ? ` width="${w.w}" height="${w.h}"` : ""} loading="${i < 2 ? "eager" : "lazy"}"${i < 2 ? ' fetchpriority="high" class="in"' : ' decoding="async"'}>
        <figcaption><b>${esc(w.title)}</b>${w.note ? `<span>${esc(w.note)}</span>` : ""}</figcaption></figure>`;
    }).join("");
    grid.querySelectorAll("img").forEach((im) => { if (im.complete) im.classList.add("in"); });
    $("wkCount").textContent = W.length ? `${fa(list.length)} کار` : "";
    /* وضعیت دکمه‌های فیلتر و نشان تعداد فیلترهای فعال */
    document.querySelectorAll("[data-tag]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.tag === tag));
    $("favOnly").setAttribute("aria-pressed", onlyFav);
    const n = (tag !== "همه") + onlyFav;
    $("fltN").hidden = !n; $("fltN").textContent = fa(n); $("fltClear").hidden = !n; $("fltBtn").classList.toggle("has", n > 0);
    const empty = $("empty");
    empty.hidden = list.length > 0;
    empty.textContent = !W.length ? "به‌زودی عکس کارهام رو این‌جا می‌ذارم." : onlyFav ? "هنوز چیزی رو علاقه‌مندی نکردی." : "چیزی پیدا نشد. یه کلمه‌ی دیگه امتحان کن.";
  }
  grid.addEventListener("load", (e) => { if (e.target.tagName === "IMG") e.target.classList.add("in"); }, true);
  grid.addEventListener("error", (e) => {
    const im = e.target;
    if (im.tagName !== "IMG") return;
    if (im.dataset.fb && !im.dataset.tried) {
      im.dataset.tried = "1";
      im.src = im.dataset.fb;
      return;
    }
    const card = im.closest(".wk-card");
    if (card) card.classList.add("image-unavailable");
  }, true);

  /* منوی فیلتر: با کلیک باز و بسته می‌شه */
  const fb = $("fltBtn"), fp = $("fltPanel");
  const setPanel = (v) => { fp.hidden = !v; fb.setAttribute("aria-expanded", v); };
  fb.onclick = () => setPanel(fp.hidden);
  document.addEventListener("click", (e) => { if (!fp.hidden && !e.target.closest(".flt")) setPanel(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !fp.hidden) { setPanel(false); fb.focus(); } });
  $("fltClear").onclick = () => { tag = "همه"; onlyFav = false; render(); };

  /* اشتراک‌گذاری: توی موبایل منوی خودِ گوشی، توی دسکتاپ کپی لینک */
  const toast = document.createElement("div"); toast.className = "wk-toast"; toast.setAttribute("role", "status");
  let tt;
  const say = (msg) => {
    (lb.open ? lb : document.body).appendChild(toast); /* دیالوگ باز روی همه‌چیز می‌شینه، پس پیام باید داخلش باشه */
    toast.textContent = msg; toast.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove("on"), 1800);
  };
  const copyText = async (t) => {
    try { await navigator.clipboard.writeText(t); return true; } catch {}
    const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0";
    (lb.open ? lb : document.body).appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch {}
    ta.remove(); return ok;
  };
  async function share(w) {
    const slug = String(w.id).normalize("NFC").trim().replace(/[.،؛:!?؟]+/g, "").replace(/[\s\u200c]+/g, "-").replace(/[\/\\?#%]+/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "");
    const data = { title: `دستبند منجوقی ${w.title} | cara`, text: w.note || "یکی از دستبندهای دست‌باف cara", url: new URL("/bracelet/" + encodeURIComponent(slug) + ".html", location.origin).href };
    if (navigator.share) {
      try { await navigator.share(data); return; } catch (err) { if (err && err.name === "AbortError") return; }
    }
    say((await copyText(data.url)) ? "لینک کپی شد" : "کپی نشد؛ لینک رو از نوار آدرس بردار");
  }

  /* لایت‌باکس */
  function show(i) {
    if (!list.length) return;
    cur = (i + list.length) % list.length;
    const w = list[cur];
    const lbImg = $("lbImg");
    lbImg.classList.remove("in");
    delete lbImg.dataset.thumbTried;
    lbImg.src = w.src; lbImg.alt = "دستبند منجوقی " + w.title;
    if ($("lbImg").complete && $("lbImg").naturalWidth) $("lbImg").classList.add("in"); /* عکس کش‌شده: گاهی load دوباره نمیاد */
    $("lbTitle").textContent = w.title; $("lbNote").textContent = w.note; $("lbNote").hidden = !w.note;
    $("lbTags").innerHTML = (w.tags || []).map((t) => `<span>${esc(t)}</span>`).join("");
    const imgs = w.images && w.images.length > 1 ? w.images : [];
    $("lbThumbs").innerHTML = imgs.map((s, k) => `<button type="button" class="${k ? "" : "on"}" data-src="${esc(s)}" aria-label="عکس ${fa(k + 1)}" aria-pressed="${k === 0}"><img src="${esc(s)}" alt="" loading="lazy" decoding="async"></button>`).join("");
    $("lbThumbs").hidden = !imgs.length;
    $("lbNum").textContent = `${fa(cur + 1)} از ${fa(list.length)}`;
    $("lbFav").setAttribute("aria-pressed", favs.has(w.id));
    $("lbMake").href = "upload.html?src=" + encodeURIComponent(w.source || w.src);
    /* Do not preload neighboring full-resolution photos: several large decodes at once can exhaust mobile memory. */
    lbImg.decoding = "async";
    lbImg.loading = "eager";
    try { history.replaceState(null, "", "#" + encodeURIComponent(w.id)); } catch {}
  }
  function open(id) {
    const i = list.findIndex((w) => w.id === id);
    if (i < 0) return;
    show(i);
    if (!lb.open) lb.showModal ? lb.showModal() : lb.setAttribute("open", "");
    window.CARA && CARA.track && CARA.track("work_view", { work: id });
  }
  $("lbThumbs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-src]"); if (!b) return;
    $("lbThumbs").querySelectorAll("button").forEach((x) => { const active = x === b; x.classList.toggle("on", active); x.setAttribute("aria-pressed", String(active)); });
    const im = $("lbImg");
    im.classList.remove("in");
    delete im.dataset.thumbTried;
    im.src = b.dataset.src;
  });
  $("lbImg").addEventListener("load", (e) => e.target.classList.add("in"));
  $("lbImg").addEventListener("error", (e) => {
    const im = e.target;
    /* If a full-size derivative is missing, try this work's thumbnail before giving up. */
    const work = list[cur];
    if (work && work.thumb && !im.dataset.thumbTried && !im.src.endsWith(work.thumb.split("?")[0])) {
      im.dataset.thumbTried = "1";
      im.src = work.thumb;
      return;
    }
    im.classList.remove("in");
  });
  $("lbNext").onclick = () => show(cur + 1); $("lbPrev").onclick = () => show(cur - 1);
  $("lbClose").onclick = () => lb.close();
  lb.addEventListener("close", () => { try { history.replaceState(null, "", location.pathname + location.search); } catch {} });
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
  lb.addEventListener("keydown", (e) => { /* صفحه راست‌به‌چپه: چپ = بعدی، راست = قبلی */
    if (e.key === "ArrowLeft") { e.preventDefault(); show(cur + 1); } else if (e.key === "ArrowRight") { e.preventDefault(); show(cur - 1); }
  });
  let sx = null; /* کشیدن با انگشت روی موبایل */
  const stage = lb.querySelector(".wk-stage");
  stage.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; sx = e.clientX; });
  stage.addEventListener("pointerup", (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); });
  stage.addEventListener("pointercancel", () => { sx = null; });
  $("lbShare").onclick = () => { if (list[cur]) share(list[cur]); };
  $("lbFav").onclick = () => {
    const w = list[cur], on = !favs.has(w.id);
    on ? favs.add(w.id) : favs.delete(w.id);
    saveFav(); syncFav(w.id, on);
    $("lbFav").setAttribute("aria-pressed", favs.has(w.id));
    const b = grid.querySelector(`[data-id="${CSS.escape(w.id)}"] .wk-fav`); if (b) b.setAttribute("aria-pressed", favs.has(w.id));
  };

  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".wk-card"); if (!card) return;
    if (e.target.closest(".wk-share")) { const w = W.find((x) => x.id === card.dataset.id); if (w) share(w); return; }
    if (e.target.closest(".wk-fav")) {
      const id = card.dataset.id, on = !favs.has(id);
      on ? favs.add(id) : favs.delete(id); saveFav(); syncFav(id, on);
      e.target.closest(".wk-fav").setAttribute("aria-pressed", favs.has(id)); if (onlyFav) render(); return;
    }
    open(card.dataset.id);
  });
  grid.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("wk-card")) { e.preventDefault(); open(e.target.dataset.id); } });
  $("tagbar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tag]"); if (!b) return; tag = b.dataset.tag;
    document.querySelectorAll("[data-tag]").forEach((x) => x.setAttribute("aria-pressed", x === b)); render();
  });
  $("favOnly").onclick = (e) => { onlyFav = !onlyFav; e.currentTarget.setAttribute("aria-pressed", onlyFav); render(); };
  let searchTimer;
  $("q").addEventListener("input", (e) => {
    q = e.target.value.trim().toLowerCase();
    render();
    clearTimeout(searchTimer);
    const term = e.target.value.trim();
    if (term.length < 2) return;
    searchTimer = setTimeout(() => {
      window.CARA && CARA.ecom && CARA.ecom("search", { search_term: term });
    }, 900);
  });
  $("surprise").onclick = () => { setPanel(false); if (W.length) { tag = "همه"; q = ""; onlyFav = false; render(); open(W[Math.floor(Math.random() * W.length)].id); } };

  render();
  mergeRemoteFavs();
  const fromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id) open(id); };
  fromHash(); addEventListener("hashchange", () => { if (!lb.open) fromHash(); });
})();
} catch (e) { console.error('gallery:main', e); }

/* ==================================================================
   ۲) قیمت و سفارش (قبلاً gallery-order.js)
   ================================================================== */
try {
/* قیمت دستبندها توی گالری + دکمه‌ی «سفارش این دستبند» → checkout.html?work=<id>
   بعد از gallery.js لود می‌شه. قیمت‌ها از /api/works (Worker) می‌آن.
   تغییرها: کاری که قیمت نداره (مثل «آلبوم») دکمه‌ی سفارش نداره؛ Product JSON-LD برای گوگل. */
(() => {
  const $ = (id) => document.getElementById(id);
  const fa = (n) => Number(n).toLocaleString("fa-IR");
  const prices = {};
  const listPrices = {};   /* قیمت بدون تخفیف، برای خط‌خوردن قیمت قبلی توی حراج */
  let loaded = false;

  function cards() {
    document.querySelectorAll("#wkGrid .wk-card").forEach((c) => {
      const p = prices[c.dataset.id], cap = c.querySelector("figcaption");
      if (!p || !cap || cap.querySelector(".wk-price")) return;
      const s = document.createElement("span");
      s.className = "wk-price";
      const sale = window.CARA_SALE;
      const before = Number(listPrices[String(c.dataset.id).trim()]) || p;
      s.innerHTML = sale && sale.active() && before > p
        ? sale.priceHTML(before)
        : fa(p) + " تومان";
      cap.appendChild(s);
    });
  }
  let trackedId = "";
  function lightbox() {
    let id = "";
    try { id = decodeURIComponent(location.hash.slice(1)); } catch {}
    const p = prices[id], o = $("lbOrder"), add = $("lbAddCart");
    if (id && p && trackedId !== id && window.CARA && CARA.ecom) {
      trackedId = id;
      const w = ((window.CARA && CARA.works) || []).find((x) => String(x.id).trim() === id) || {};
      const before = Number(listPrices[id]) || p;
      CARA.ecom("view_item", {
        currency: "IRT",
        value: p,
        items: [
          {
            item_id: id,
            item_name: w.title || id,
            item_category: "دستبند منجوقی",
            price: p,
            discount: Math.max(0, before - p),
            quantity: 1,
          },
        ],
      });
    }
    const sale = window.CARA_SALE, before = Number(listPrices[id]) || p;
    $("lbPrice").innerHTML = !p ? "" : sale && sale.active() && before > p ? sale.priceHTML(before) : fa(p) + " تومان";
    o.href = id ? "checkout.html?work=" + encodeURIComponent(id) : "checkout.html";
    add.href = id ? "/cart.html?add=work&id=" + encodeURIComponent(id) : "/cart.html";
    add.style.display = loaded && !p ? "none" : "";
    /* وقتی قیمت‌ها اومدن و این کار قیمت نداره، دکمه‌ی سفارش مستقیم معنی نداره (سرور هم ردش می‌کنه) */
    o.style.display = loaded && !p ? "none" : "";
  }
  function jsonLd() {
    const W = (window.CARA && CARA.works) || [];
    const items = W.filter((w) => prices[String(w.id).trim()]).map((w) => ({
      "@type": "Product",
      name: w.title,
      description: w.note || w.title,
      image: new URL(w.src, location.href).href,
      url: location.origin + "/gallery.html#" + encodeURIComponent(w.id),
      brand: { "@type": "Brand", name: "cara" },
      offers: { "@type": "Offer", priceCurrency: "IRR", price: String(prices[String(w.id).trim()] * 10), availability: "https://schema.org/MadeToOrder" },
    }));
    if (!items.length || $("ld-works")) return;
    const s = document.createElement("script");
    s.type = "application/ld+json"; s.id = "ld-works";
    s.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": items });
    document.head.appendChild(s);
  }

  const opts = { childList: true, characterData: true, subtree: true };
  new MutationObserver(cards).observe($("wkGrid"), { childList: true });
  new MutationObserver(lightbox).observe($("lbNum"), opts);
  new MutationObserver(lightbox).observe($("lbTitle"), opts);

  fetch("/api/works")
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((list) => {
      list.forEach((w) => { prices[String(w.id).trim()] = w.price; });
      /* قیمت پایه از کاتالوگ محلی و با همان قاعده‌ی سرور حساب می‌شه */
      try {
        const P = window.CARA_WORK_PRICING, local = (window.CARA && CARA.works) || [];
        if (P && P.baseMap && local.length) {
          const base = P.baseMap(local);
          for (const id in base) listPrices[String(id).trim()] = base[id];
        }
      } catch (e) { /* بدون قیمت پایه هم قیمت روز نشون داده می‌شه */ }
      loaded = true;
      cards(); lightbox();
      if (window.CARA && CARA.ecom) {
        const items = Object.keys(prices)
          .map((id) => {
            const w = ((window.CARA && CARA.works) || []).find((x) => String(x.id).trim() === id) || {};
            return { item_id: id, item_name: w.title || id, price: prices[id], quantity: 1 };
          })
          .filter((x) => x.price);
        if (items.length) {
          CARA.ecom("view_item_list", {
            item_list_id: "gallery",
            item_list_name: "گالری دستبندها",
            items,
          });
        }
      } /* JSON-LD محصول‌ها ثابت توی gallery.html و صفحه‌ی هر محصوله؛ نسخه‌ی پویا دوبار تعریفشون می‌کرد */
    })
    .catch(() => {}); /* اگه Worker جواب نداد، گالری بدون قیمت کار می‌کنه */
})();
} catch (e) { console.error('gallery:order', e); }
