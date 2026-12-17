(() => {
  const $ = (id) => document.getElementById(id);
  const fa = (n) => Number(n || 0).toLocaleString("fa-IR");
  const money = (n) => fa(n) + " تومان";
  const saleHTML = (original, current) => {
    const S = window.CARA_SALE, before = Number(original) || Number(current) || 0;
    return S && before > Number(current) ? S.priceHTML(before) : money(current);
  };
  const message = (value) => { $("cartMessage").textContent = value || ""; };
  let busy = false, addError = "", lastCart = null;

  /* GA4 ecommerce payloads: only ids, titles and amounts — no customer data. */
  function ecomItems(items) {
    return (items || []).filter((i) => i.available).map((i) => ({
      item_id: String(i.workId || i.id),
      item_name: i.title || "دستبند",
      item_category: i.type === "design" ? "طرح سفارشی" : "دستبند منجوقی",
      price: Number(i.unitPrice) || 0,
      quantity: Number(i.quantity) || 1,
    }));
  }
  let shippingToman = 100000;
  let lastCartTotal = 0;
  const shippingText = () => Number(shippingToman).toLocaleString("fa-IR") + " تومان";
  function paintTotals() {
    const ship = $("cartShipping"), grand = $("cartGrand");
    if (ship) ship.textContent = shippingText();
    if (grand) grand.textContent = (lastCartTotal + Number(shippingToman)).toLocaleString("fa-IR") + " تومان";
  }
  fetch("/api/config", { cache: "no-store" }).then((r) => r.json()).then((cfg) => {
    const value = Number(cfg && cfg.shippingToman);
    if (Number.isFinite(value) && value >= 0) shippingToman = value;
    paintTotals();
  }).catch(() => {});

    function ecom(name, cart, items) {
    if (!window.CARA || !CARA.ecom) return;
    CARA.ecom(name, {
      currency: "IRT",
      value: Number(cart && cart.totalToman) || 0,
      items: items || ecomItems(cart && cart.items),
    });
  }
  $("checkoutButton").addEventListener("click", (event) => { if ($("checkoutButton").getAttribute("aria-disabled") === "true") event.preventDefault(); });

  function drawDesign(canvas, design) {
    const rows = design?.data;
    if (!Array.isArray(rows) || !rows.length || !Array.isArray(rows[0])) return;
    const width = rows[0].length, height = rows.length, cell = Math.max(4, Math.min(9, 88 / width));
    canvas.width = Math.ceil(width * cell); canvas.height = Math.ceil(height * cell);
    const ctx = canvas.getContext("2d");
    rows.forEach((row, y) => row.forEach((color, x) => {
      if (!color) return;
      ctx.fillStyle = window.CARA?.palette?.find((p) => p.code === color)?.hex || "#8b72a4";
      ctx.fillRect(x * cell, y * cell, Math.max(1, cell - 1), Math.max(1, cell - 1));
    }));
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin", cache: "no-store", ...options,
      headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "سبد خریدت فعلاً در دسترس نیست؛ چند لحظه دیگه دوباره امتحان کن.");
    return data;
  }

  function render(cart) {
    lastCart = cart;
    try { localStorage.setItem("cara-cart-count", String(cart.totalItems || 0)); } catch {}
    const root = $("cartItems");
    const active = document.activeElement;
    const activeCard = active && root.contains(active) && typeof active.closest === "function"
      ? active.closest(".cart-item") : null;
    const focusState = activeCard ? {
      itemId: activeCard.dataset.cartItemId,
      action: active.dataset.cartAction || "",
      index: Array.from(root.children).indexOf(activeCard),
    } : null;
    root.replaceChildren();
    $("cartSummary").hidden = !cart.items.length;
    $("cartEmpty").hidden = !!cart.items.length;
    if (!cart.items.length) {
      if (focusState) $("cartEmpty").querySelector("a")?.focus();
      return;
    }
    $("cartCount").textContent = fa(cart.totalItems);
    lastCartTotal = Number(cart.totalToman) || 0;
    $("cartTotal").innerHTML = saleHTML(cart.originalTotalToman, cart.totalToman);
    paintTotals();
    $("checkoutButton").href = cart.items.every((item) => item.available) ? "/checkout.html?cart=1" : "#";
    $("checkoutButton").setAttribute("aria-disabled", String(!cart.items.every((item) => item.available)));
    $("checkoutButton").style.opacity = cart.items.every((item) => item.available) ? "1" : ".45";

    cart.items.forEach((item) => {
      const card = document.createElement("article"); card.className = "cart-item";
      card.dataset.cartItemId = String(item.id);
      card.setAttribute("aria-disabled", String(!item.available));
      if (item.image) {
        const image = document.createElement("img"); image.src = item.image.startsWith("/") ? item.image : "/" + item.image;
        image.alt = item.title; image.loading = "lazy"; card.append(image);
      } else if (item.type === "design" && item.design) {
        const art = document.createElement("canvas"); art.className = "cart-art"; art.setAttribute("aria-label", "پیش‌نمایش طرح دستبند");
        drawDesign(art, item.design); card.append(art);
      } else {
        const art = document.createElement("div"); art.className = "cart-art"; art.textContent = "c."; card.append(art);
      }
      const info = document.createElement("div");
      const title = document.createElement("h2"); title.textContent = item.title;
      const detail = document.createElement("p");
      detail.textContent = item.type === "design" ? "طرح اختصاصی تو" : "دستبند از گالری cara";
      const price = document.createElement("strong"); price.className = item.available ? "cart-price" : "cart-price cart-unavailable";
      price.innerHTML = item.available ? saleHTML(item.originalUnitPrice, item.unitPrice) : "فعلاً قابل سفارش نیست";
      info.append(title, detail, price);
      if (item.available) {
        const line = document.createElement("small"); line.className = "cart-line-total";
        line.innerHTML = "جمع این ردیف: " + saleHTML(item.originalLineTotal, item.lineTotal);
        info.append(line);
      }
      card.append(info);
      const actions = document.createElement("div"); actions.className = "cart-item-end";
      const controls = document.createElement("div"); controls.className = "cart-actions";
      const minus = document.createElement("button"); minus.type = "button"; minus.textContent = "−";
      minus.dataset.cartAction = "decrease";
      minus.setAttribute("aria-label", "کم کردن تعداد " + item.title);
      minus.disabled = busy || item.quantity <= 1 || !item.available;
      minus.addEventListener("click", () => changeQuantity(item.id, item.quantity - 1));
      const qty = document.createElement("strong"); qty.textContent = fa(item.quantity);
      const plus = document.createElement("button"); plus.type = "button"; plus.textContent = "+";
      plus.dataset.cartAction = "increase";
      plus.setAttribute("aria-label", "زیاد کردن تعداد " + item.title);
      plus.disabled = busy || item.quantity >= 20 || !item.available;
      plus.addEventListener("click", () => changeQuantity(item.id, item.quantity + 1));
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "cart-remove"; remove.textContent = "حذف";
      remove.dataset.cartAction = "remove";
      remove.setAttribute("aria-label", "حذف " + item.title + " از سبد خرید");
      remove.disabled = busy; remove.addEventListener("click", () => removeItem(item.id));
      controls.append(minus, qty, plus, remove); actions.append(controls); card.append(actions); root.append(card);
    });

    if (focusState) {
      const cards = Array.from(root.children);
      const sameCard = cards.find((card) => card.dataset.cartItemId === focusState.itemId);
      let target = sameCard && focusState.action
        ? sameCard.querySelector('[data-cart-action="' + focusState.action + '"]')
        : null;
      if (target?.disabled) target = null;
      if (!target) {
        const fallbackCard = sameCard || cards[Math.min(Math.max(focusState.index, 0), cards.length - 1)];
        target = fallbackCard?.querySelector("button:not(:disabled)");
      }
      target?.focus();
    }
  }

  async function load() {
    try { const cart = await api("/api/cart"); render(cart); message(cart.items.length ? "" : addError); }
    catch (error) {
      $("cartEmpty").hidden = true;
      message(error.message);
      const retry = document.createElement("button");
      retry.type = "button"; retry.className = "btn"; retry.textContent = "تلاش دوباره";
      retry.addEventListener("click", () => { message("دارم سبدت رو میارم…"); load(); });
      $("cartMessage").append(" ", retry);
    }
  }

  async function changeQuantity(id, quantity) {
    if (busy) return;
    busy = true;
    message("دارم سبد رو به‌روزرسانی می‌کنم…");
    let updatedCart = null, failure = null;
    try { updatedCart = await api("/api/cart/items/" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify({ quantity }) }); }
    catch (error) { failure = error; }
    finally { busy = false; }
    if (updatedCart && Array.isArray(updatedCart.items)) {
      render(updatedCart);
      const updatedItem = updatedCart.items.find((item) => String(item.id) === String(id));
      message(updatedItem ? `تعداد ${updatedItem.title} به ${fa(updatedItem.quantity)} تغییر کرد.` : "سبد خرید به‌روزرسانی شد.");
      window.CARA && CARA.track && CARA.track("cart_quantity", { quantity });
    } else {
      await load();
      if (failure) message(failure.message);
    }
  }

  async function removeItem(id) {
    if (busy) return;
    busy = true;
    message("در حال حذف کالا…");
    let updatedCart = null, failure = null;
    try { updatedCart = await api("/api/cart/items/" + encodeURIComponent(id), { method: "DELETE" }); }
    catch (error) { failure = error; }
    finally { busy = false; }
    if (updatedCart && Array.isArray(updatedCart.items)) {
      const removed = lastCart ? (lastCart.items || []).find((item) => String(item.id) === String(id)) : null;
      render(updatedCart);
      message("کالا از سبد خرید حذف شد.");
      window.CARA && CARA.track && CARA.track("cart_remove");
      ecom("remove_from_cart", updatedCart, removed ? ecomItems([{ ...removed, quantity: 1 }]) : []);
    } else {
      await load();
      if (failure) message(failure.message);
    }
  }

  async function addFromLink() {
    const q = new URLSearchParams(location.search), type = q.get("add");
    if (!type) return false;
    history.replaceState(null, "", location.pathname);
    message("دارم به سبد خرید اضافه می‌کنم…");
    try {
      let updatedCart = null;
      if (type === "work") updatedCart = await api("/api/cart/items", { method: "POST", body: JSON.stringify({ type: "work", workId: q.get("id"), quantity: 1 }) });
      else if (type === "design") {
        let design;
        try { design = JSON.parse(localStorage.getItem("cara-pattern") || "null"); } catch {}
        if (!design) throw new Error("اول توی استودیو یه طرح بساز یا بازش کن.");
        updatedCart = await api("/api/cart/items", { method: "POST", body: JSON.stringify({ type: "design", title: "طرح من", design, quantity: 1 }) });
      } else throw new Error("نوع کالا معتبر نیست.");
      message("به سبد خرید اضافه شد.");
      window.CARA && CARA.track && CARA.track("cart_add", { type });
      ecom("add_to_cart", updatedCart);
      return true;
    } catch (error) { addError = "به سبد اضافه نشد: " + error.message; message(addError); return false; }
  }

  (async () => { await addFromLink(); await load(); })();
})();