/* Silken Hour — shared page behaviour.
   Reads site-config.js and applies it: launch date, logo, veil, social links,
   portfolio and footer year.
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

  /* ---- Logo files ---- */
  function swapImages(selector, src) {
    if (!src || !isSafeUrl(src)) return;
    $$(selector).forEach(function (img) { if (img.getAttribute("src") !== src) img.setAttribute("src", src); });
  }
  function applyLogo() {
    var logo = cfg.logo || {};
    swapImages('[data-wordmark="hero"] img, [data-wordmark="small"] img', logo.src);
    swapImages('[data-wordmark="small-dark"] img', logo.srcOnDark);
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

  function init() {
    applyLaunchDate();
    applyLogo();
    applyVeil();
    applySocial();
    applyPortfolio();
    applyYear();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
