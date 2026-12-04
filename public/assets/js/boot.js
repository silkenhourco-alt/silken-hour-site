/* Runs before the page paints: applies settings that change the layout,
   and switches on the opening animation for visitors who allow motion. */
(function (doc) {
  var html = doc.documentElement;
  var cfg = window.SILKEN_HOUR_CONFIG || {};
  html.classList.add("js");

  if (!cfg.launchDate || cfg.launchDate.show !== true) html.setAttribute("data-hide-launch-date", "");
  if (cfg.logo && cfg.logo.src) html.setAttribute("data-logo", "image");

  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (!reduce) html.classList.add("motion-ok");
})(document);
