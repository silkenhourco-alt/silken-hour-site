/* Silken Hour — shared page behaviour.
   Reads site-config.js and applies it: launch date, logo, veil, social links,
   portfolio and footer year. Also fits the wordmark flourishes to the type.
   You shouldn't need to edit this file; change site-config.js instead. */
(function () {
  "use strict";

  var cfg = window.SILKEN_HOUR_CONFIG || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text) node.textContent = text;
    return node;
  }

  function isSafeUrl(url) {
    return typeof url === "string" && /^(https?:\/\/|\/)/i.test(url.trim());
  }

  /* ---- Launch date ---- */
  function applyLaunchDate() {
    var line = $("p[data-launch-date]");
    var ld = cfg.launchDate || {};
    if (!line) return;
    if (ld.show !== true) { line.hidden = true; return; }
    if (typeof ld.text === "string" && ld.text.trim()) line.textContent = ld.text.trim();
    line.hidden = false;
  }

  /* ---- Logo file (optional) ---- */
  function applyLogo() {
    var logo = cfg.logo || {};
    if (!logo.src || !isSafeUrl(logo.src)) {
      document.documentElement.removeAttribute("data-logo");
      return;
    }
    $$('[data-wordmark="hero"]').forEach(function (holder) {
      var img = el("img", { src: logo.src, alt: "", class: "wordmark__logo", decoding: "async" });
      holder.replaceChildren(img);
    });
    $$('[data-wordmark="small"]').forEach(function (link) {
      var img = el("img", { src: logo.src, alt: logo.alt || "silken hour" });
      link.replaceChildren(img);
    });
  }

  /* ---- Veil image ---- */
  function applyVeil() {
    var holder = $("[data-veil]");
    var veil = cfg.veil || {};
    if (!holder) return;
    var img = $("img", holder);
    if (veil.src && isSafeUrl(veil.src) && img && img.getAttribute("src") !== veil.src) img.setAttribute("src", veil.src);
    if (veil.fit === "cover") holder.setAttribute("data-fit", "cover");
    if (veil.show === false) holder.hidden = true;
  }

  /* ---- Social links ---- */
  function applySocial() {
    var lists = $$("[data-social]");
    var links = (Array.isArray(cfg.social) ? cfg.social : []).filter(function (s) {
      return s && s.label && isSafeUrl(s.url) && /^https?:/i.test(s.url);
    });
    lists.forEach(function (list) {
      list.replaceChildren();
      links.forEach(function (s) {
        var li = el("li");
        li.appendChild(el("a", { href: s.url.trim(), rel: "me noopener", target: "_blank" }, s.label));
        list.appendChild(li);
      });
      list.hidden = links.length === 0;
    });
  }

  /* ---- Portfolio ---- */
  function applyPortfolio() {
    var section = $("[data-portfolio]");
    var p = cfg.portfolio || {};
    var items = (Array.isArray(p.items) ? p.items : []).filter(function (i) { return i && isSafeUrl(i.image); });
    if (!section) return;
    if (p.show !== true || items.length === 0) { section.hidden = true; return; }
    var heading = $("[data-portfolio-heading]", section);
    if (heading && p.heading) heading.textContent = p.heading;
    var grid = $("[data-portfolio-grid]", section);
    grid.replaceChildren();
    items.forEach(function (item) {
      var fig = el("figure", { class: "portfolio__item" });
      fig.appendChild(el("img", { src: item.image, alt: item.alt || "", loading: "lazy", decoding: "async" }));
      if (item.caption) fig.appendChild(el("figcaption", {}, item.caption));
      grid.appendChild(fig);
    });
    section.hidden = false;
  }

  /* ---- Footer year ---- */
  function applyYear() {
    $$("[data-year]").forEach(function (n) { n.textContent = String(new Date().getFullYear()); });
  }

  /* ---- Wordmark: fit the flourishes to the real width of the type ----
     The flourishes are drawn for a word ~820 units wide. Once the web font has
     loaded we measure the text and move/scale each flourish to its ends, then
     tighten the viewBox so the lockup stays optically centred. */
  var DESIGN_WIDTH = 820;
  function fitWordmark() {
    $$(".wordmark__svg").forEach(function (svg) {
      var text = $(".wordmark__text", svg);
      var left = $('[data-flourish="left"]', svg);
      var right = $('[data-flourish="right"]', svg);
      if (!text || !left || !right || !text.getComputedTextLength) return;
      var w = text.getComputedTextLength();
      if (!w || !isFinite(w)) return;
      var k = Math.min(1.25, Math.max(0.8, w / DESIGN_WIDTH));
      var start = 500 - w / 2, end = 500 + w / 2;
      left.setAttribute("transform", "translate(" + start.toFixed(1) + " 200) scale(" + k.toFixed(3) + ")");
      right.setAttribute("transform", "translate(" + end.toFixed(1) + " 200) scale(" + k.toFixed(3) + ")");
      var half = Math.max(500 - (start - 106 * k), end + 74 * k - 500) + 6;
      var bottom = 200 + 74 * k;
      svg.setAttribute("viewBox", (500 - half).toFixed(1) + " 36 " + (2 * half).toFixed(1) + " " + (bottom - 36).toFixed(1));
    });
  }

  function init() {
    applyLaunchDate();
    applyLogo();
    applyVeil();
    applySocial();
    applyPortfolio();
    applyYear();
    fitWordmark();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitWordmark);
      document.fonts.addEventListener && document.fonts.addEventListener("loadingdone", fitWordmark);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
