/* Plainstack — tiny script for the static collection pages (site/categories/*.html).
   Same theme toggle + outbound UTM tagging + local (no-network) event log as app.js,
   without the directory UI. */
(function () {
  "use strict";
  var CFG = window.PLAINSTACK_CONFIG || {};
  var UTM = window.PlainstackUTM || null;

  function track(name, props) { if (UTM && UTM.track) UTM.track(name, props); }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function firstChar(name) {
    var m = String(name || "").match(/[A-Za-z0-9]/);
    return m ? m[0].toUpperCase() : "?";
  }
  function safeHex(v) {
    var s = String(v == null ? "" : v).trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s : "";
  }
  function sponsorBannerHTML(p) {
    var href = p.url;
    if (CFG.ATTACH_UTM_TO_OUTBOUND !== false && UTM && UTM.toOutbound) {
      try { href = UTM.toOutbound(p.url, "placement_" + (p.id || "")); } catch (e) { href = p.url; }
    }
    var color = safeHex(p.color);
    var markStyle = color ? ' style="color:' + esc(color) + ';border-color:' + esc(color) + '"' : '';
    return '<a class="sponsor-banner" href="' + esc(href) + '" target="_blank" rel="sponsored noopener noreferrer" data-placement="' + esc(p.id || "") + '" data-outbound="placement">' +
      '<span class="placement-label">Sponsored</span>' +
      '<span class="placement-mark"' + markStyle + ' aria-hidden="true">' + esc(firstChar(p.name)) + '</span>' +
      '<span class="placement-copy"><span class="placement-name">' + esc(p.name) + '</span>' +
        (p.tagline ? '<span class="placement-line">' + esc(p.tagline) + '</span>' : '') + '</span>' +
      '<span class="placement-cta">Visit ' + esc(p.name) + ' →</span>' +
    '</a>';
  }

  /* Live Sponsor banner — same placements.json as the home page, so the single Sponsor
     slot shows on the home page AND on every static collection page. Off until an active
     sponsor record arrives; any failure leaves the page exactly as it was. */
  function wireSponsorPlacement() {
    var zone = document.getElementById("placementZone");
    var slot = document.getElementById("sponsorPlacement");
    if (!zone || !slot) return;
    var api = (typeof CFG.PLACEMENTS_API === "string") ? CFG.PLACEMENTS_API.trim() : "";
    if (!/^https:\/\/\S+/.test(api) || api.indexOf("REPLACE") !== -1) return;
    var timeoutMs = Math.max(500, parseInt(CFG.PLACEMENTS_TIMEOUT_MS, 10) || 8000);
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs);
    fetch(api, { cache: "no-store", credentials: "omit", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) { throw new Error("HTTP " + r.status); } return r.json(); })
      .then(function (raw) {
        clearTimeout(timer);
        var list = raw && Array.isArray(raw.placements) ? raw.placements : (Array.isArray(raw) ? raw : []);
        var activeStates = ["active", "enabled", "live", "on", "paid", "published", "approved", "running"];
        var sponsors = list.filter(function (p) {
          if (!p || typeof p !== "object") return false;
          var kind = String(p.kind || p.type || p.tier || "").toLowerCase();
          if (kind.indexOf("sponsor") === -1) return false;
          if (p.active === false || p.enabled === false) return false;
          var status = String(p.status || "active").toLowerCase();
          if (status && activeStates.indexOf(status) === -1) return false;
          if (!/^https:\/\/\S+$/i.test(String(p.url || "").trim())) return false;
          return !!String(p.name || "").trim();
        }).slice(0, Math.max(1, parseInt(CFG.PLACEMENTS_MAX_SPONSORS, 10) || 1));
        if (!sponsors.length) return;
        slot.innerHTML = sponsors.map(function (p) {
          return sponsorBannerHTML({ id: p.id, name: String(p.name).trim(), tagline: p.tagline ? String(p.tagline).trim() : "", url: String(p.url).trim(), color: p.color });
        }).join("");
        slot.hidden = false;
        zone.hidden = false;
        track("placements_loaded", { count: sponsors.length, page: document.body.getAttribute("data-page") || "collection" });
      })
      .catch(function (e) {
        clearTimeout(timer);
        console.warn("[Plainstack] sponsor placement unavailable (" + ((e && e.message) || e) + ")");
      });
  }

  function wireTheme() {
    var root = document.documentElement;
    var btn = document.getElementById("themeToggle");
    if (!btn) return;
    var stored = null;
    try { stored = localStorage.getItem("plainstack-theme"); } catch (e) {}
    if (stored === "light" || stored === "dark") root.setAttribute("data-theme", stored);
    else root.setAttribute("data-theme", "dark");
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
    wireSponsorPlacement();
    track("page_view", { page: document.body.getAttribute("data-page") || "collection" });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
