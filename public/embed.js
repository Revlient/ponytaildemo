/*
 * OG Ponytail AI try-on: Shopify product-page embed.
 *
 *   <button type="button" data-og-tryon data-product="{{ product.handle }}">Try it on</button>
 *   <script src="https://<try-on app>/embed.js" data-after-add="cart" defer></script>
 *
 * Opens the try-on full screen in an iframe with that product preselected. When the customer
 * adds a look to the bag, this script posts it to the store's own /cart/add.js, so the theme
 * cart, discounts and apps all keep working. Try-on events go to the store's gtag / fbq.
 * data-after-add: "cart" (go to /cart, default) | "stay" (stay on the page; fires og-tryon:added).
 */
(function () {
  if (window.OGTryOn) return;
  var script = document.currentScript;
  var APP = new URL(script.src).origin;
  var afterAdd = (script.dataset && script.dataset.afterAdd) || "cart";
  var root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || "/";
  var overlay = null, iframe = null, lastFocus = null, prevOverflow = "";

  function open(handle) {
    if (overlay) return;
    lastFocus = document.activeElement;
    overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "AI ponytail try-on");
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;";
    iframe = document.createElement("iframe");
    iframe.title = "AI ponytail try-on";
    iframe.allow = "camera";
    iframe.src = APP + "/embed?product=" + encodeURIComponent(handle || "") + "&origin=" + encodeURIComponent(location.origin);
    var wide = window.matchMedia("(min-width: 900px)").matches;
    iframe.style.cssText = "border:0;background:#fff;width:" + (wide ? "min(1180px,94vw)" : "100%") + ";height:" + (wide ? "92vh" : "100%") + ";border-radius:" + (wide ? "16px" : "0") + ";box-shadow:0 20px 60px rgba(0,0,0,.35);";
    overlay.appendChild(iframe);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);
    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    iframe.focus();
  }

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = iframe = null;
    document.documentElement.style.overflow = prevOverflow;
    document.removeEventListener("keydown", onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKey(e) { if (e.key === "Escape") close(); }

  function reply(msg) {
    if (iframe && iframe.contentWindow) iframe.contentWindow.postMessage(Object.assign({ source: "og-tryon-host" }, msg), APP);
  }

  function add(msg) {
    fetch(root + "cart/add.js", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ items: [{ id: Number(msg.variantId), quantity: Number(msg.quantity) || 1, properties: { _source: "AI try-on" } }] }),
    })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (data) {
        reply({ type: "added", id: msg.id });
        document.dispatchEvent(new CustomEvent("og-tryon:added", { detail: data }));
        if (afterAdd === "cart") setTimeout(function () { location.href = root + "cart"; }, 700);
      })
      .catch(function () { reply({ type: "add-failed", id: msg.id }); });
  }

  // Mirrors lib/track.ts so events land in the store's own GA4 and Meta Pixel.
  function track(e) {
    try {
      var p = e.params || {};
      if (e.name === "add_to_cart") {
        if (window.gtag) window.gtag("event", "add_to_cart", { currency: p.currency, value: p.price, items: [{ item_id: p.variantId, item_name: p.itemName, item_variant: p.variant, price: p.price, quantity: 1 }], tryon: true });
        if (window.fbq) window.fbq("track", "AddToCart", { content_ids: [p.variantId], content_type: "product", value: p.price, currency: p.currency });
      } else {
        if (window.gtag) window.gtag("event", e.name, p);
        if (window.fbq) window.fbq("trackCustom", e.name === "tryon_started" ? "TryOnStarted" : "LooksGenerated", p);
      }
    } catch (_) {}
  }

  window.addEventListener("message", function (e) {
    if (e.origin !== APP || !e.data || e.data.source !== "og-tryon") return;
    if (e.data.type === "close") close();
    else if (e.data.type === "add") add(e.data);
    else if (e.data.type === "track" && e.data.event) track(e.data.event);
  });

  function bind() {
    var els = document.querySelectorAll("[data-og-tryon]");
    for (var i = 0; i < els.length; i++) {
      if (els[i].__ogTryon) continue;
      els[i].__ogTryon = true;
      els[i].addEventListener("click", function (ev) { ev.preventDefault(); open(this.getAttribute("data-product")); });
    }
  }

  bind();
  document.addEventListener("DOMContentLoaded", bind);
  document.addEventListener("shopify:section:load", bind); // theme editor
  window.OGTryOn = { open: open, close: close };
})();
