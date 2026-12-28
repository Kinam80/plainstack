/* Plainstack — tiny script for the static collection pages (site/categories/*.html).
   Same theme toggle + outbound UTM tagging + local (no-network) event log as app.js,
   without the directory UI. */
(function () {
  "use strict";
  var CFG = window.PLAINSTACK_CONFIG || {};
  var UTM = window.PlainstackUTM || null;

  function track(name, props) { if (UTM && UTM.track) UTM.track(name, props); }

  function wireTheme() {
    var root = document.documentElement;
    var btn = document.getElementById("themeToggle");
    if (!btn) return;
    var stored = null;
    try { stored = localStorage.getItem("plainstack-theme"); } catch (e) {}
    if (stored === "dark" || stored === "light") root.setAttribute("data-theme", stored);
    else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) root.setAttribute("data-theme", "dark");
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("plainstack-theme", next); } catch (e) {}
    });
  }

  function wireOutbound() {
    document.addEventListener("click", function (e) {
      var out = e.target.closest("[data-outbound]");
      if (!out) return;
      var href = out.getAttribute("href");
      if (!href || href === "#") return;
      var toolId = out.getAttribute("data-tool") || "";
      track("outbound_click", { tool: toolId, kind: out.getAttribute("data-outbound"), page: document.body.getAttribute("data-page") || "" });
      if (CFG.ATTACH_UTM_TO_OUTBOUND === false || !UTM) return;
      var tagged = UTM.toOutbound(href, toolId);
      if (tagged !== href) {
        e.preventDefault();
        try { window.open(tagged, "_blank", "noopener"); } catch (err) {}
      }
    });
  }

  function init() {
    wireTheme();
    wireOutbound();
    track("page_view", { page: document.body.getAttribute("data-page") || "collection" });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
