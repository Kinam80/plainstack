/* Plainstack — tiny script for the static collection pages (site/categories/*.html).
   Same theme toggle + outbound UTM tagging + local event log as app.js,
   plus live Sponsor banner + Featured pin (placements.json) and logo fallback.
   No directory UI — the cards themselves are static HTML.
   v19: counts page_view (path) and tool_click for every static page through analytics.js. */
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
  /* Date-window + length rules — identical to app.js (home) so a paid placement is shown
     and clipped the same way on the collection pages as it is on the home page. */
  function parsePlacementDate(v) {
    if (v == null || v === "") return null;
    var t = typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : Date.parse(String(v));
    return isFinite(t) ? t : null;
  }
  function clipText(s, n) {
    s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
    if (s.length <= n) return s;
    return s.slice(0, n - 1).trimEnd() + "…";
  }
  function pickField(p, keys) {
    for (var i = 0; i < keys.length; i++) {
      var v = p[keys[i]];
      if (typeof v === "string" && v.trim()) return v.trim();
      if (typeof v === "number" && isFinite(v)) return String(v);
    }
    return "";
  }
  /* API_CONTRACT.md §1 — the front end hides a paid slot that is outside starts_at..ends_at
     even when the record still says status:"active" (same rule as app.js on the home page,
     plus the contract's field aliases). */
  function placementIsLive(p, now) {
    if (!p || typeof p !== "object") return false;
    if (p.active === false || p.enabled === false) return false;
    var activeStates = ["active", "enabled", "live", "on", "paid", "published", "approved", "running"];
    var status = String(p.status || "active").toLowerCase();
    if (status && activeStates.indexOf(status) === -1) return false;
    if (!/^https:\/\/\S+$/i.test(String(p.url || "").trim())) return false;
    if (!String(p.name || "").trim()) return false;
    var sMs = parsePlacementDate(pickField(p, ["starts_at", "start_at", "starts", "start", "start_date"]));
    var eMs = parsePlacementDate(pickField(p, ["ends_at", "end_at", "ends", "end", "end_date"]));
    if (sMs != null && now < sMs) return false;
    if (eMs != null && now >= eMs) return false;
    return true;
  }
  function outbound(href, content) {
    if (CFG.ATTACH_UTM_TO_OUTBOUND !== false && UTM && UTM.toOutbound) {
      try { return UTM.toOutbound(href, content); } catch (e) { return href; }
    }
    return href;
  }
  function sponsorBannerHTML(p) {
    var href = outbound(p.url, "placement_" + (p.id || ""));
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
  /* Same card markup as the home page's placementCardHTML (app.js) so a paid Featured
     placement looks identical in the directory grid and on a static collection page. */
  function placementCardHTML(p) {
    var href = outbound(p.url, "placement_" + (p.id || ""));
    return '<a class="placement-card featured-pin" href="' + esc(href) + '" target="_blank" rel="sponsored noopener noreferrer" data-placement="' + esc(p.id || "") + '" data-outbound="placement" data-placement-category="' + esc(p.category || "") + '" aria-label="Featured placement: ' + esc(p.name) + '">' +
      '<div class="card-top">' +
        '<span class="card-logo is-letter" aria-hidden="true"><span class="logo-letter">' + esc(firstChar(p.name)) + '</span></span>' +
        '<div class="card-heading">' +
          '<span class="card-cat">' + esc(p.category || "Featured tool") + '</span>' +
          '<h3 class="card-title">' + esc(p.name) + '</h3>' +
        '</div>' +
        '<div class="card-badges"><span class="chip chip-featured">Featured</span></div>' +
      '</div>' +
      (p.tagline ? '<p class="card-tagline">' + esc(p.tagline) + '</p>' : '') +
      '<div class="card-foot"><span class="chip chip-featured">Featured placement</span><span class="chip chip-time">Paid placement · opens in new tab</span></div>' +
    '</a>';
  }

  function urlKey(v) {
    try {
      var u = new URL(String(v).trim(), window.location.href);
      return (u.hostname.toLowerCase() + u.pathname.replace(/\/+$/, "") + u.search).toLowerCase();
    } catch (e) { return ""; }
  }

  /* A featured placement belongs on this collection page when
     (a) the page is a workflow-category collection and the placement's category matches, or
     (b) the placement's link is one of the tools already listed on this page. */
  function featuredForPage(list, page) {
    var now = Date.now();
    var pageUrls = {};
    Array.prototype.forEach.call(document.querySelectorAll('.collection-grid a[data-outbound="official"]'), function (a) {
      var k = urlKey(a.getAttribute("href") || "");
      if (k) pageUrls[k] = true;
    });
    var kind = (document.body.getAttribute("data-collection-kind") || "").toLowerCase();
    var value = (document.body.getAttribute("data-collection-value") || "").trim().toLowerCase();
    function match(p) {
      if (kind === "category" && value && String(p.category || "").trim().toLowerCase() === value) return true;
      var k = urlKey(p.url || "");
      return !!(k && pageUrls[k]);
    }
    return list.filter(function (p) {
      var k = String((p && (p.kind || p.type || p.tier)) || "").toLowerCase();
      if (k.indexOf("featured") === -1) return false;
      if (!placementIsLive(p, now)) return false;
      return match(p);
    });
  }

  /* Live Sponsor banner + Featured pin — same placements.json as the home page, so the
     single Sponsor slot shows on the home page AND on every static collection page, and
     a paid Featured listing is pinned at the top of its collection just like on home.
     Off until an active record arrives; any failure leaves the page exactly as it was. */
  function wirePlacements() {
    var api = (typeof CFG.PLACEMENTS_API === "string") ? CFG.PLACEMENTS_API.trim() : "";
    if (!/^https:\/\/\S+/.test(api) || api.indexOf("REPLACE") !== -1) return;
    var zone = document.getElementById("placementZone");
    var slot = document.getElementById("sponsorPlacement");
    var timeoutMs = Math.max(500, parseInt(CFG.PLACEMENTS_TIMEOUT_MS, 10) || 8000);
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs);
    fetch(api, { cache: "no-store", credentials: "omit", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) { throw new Error("HTTP " + r.status); } return r.json(); })
      .then(function (raw) {
        clearTimeout(timer);
        var list = raw && Array.isArray(raw.placements) ? raw.placements : (Array.isArray(raw) ? raw : []);
        track("placements_loaded", { count: list.length, page: document.body.getAttribute("data-page") || "collection" });
        /* Sponsor */
        if (zone && slot) {
          var now = Date.now();
          var sponsors = list.filter(function (p) {
            if (!p || typeof p !== "object") return false;
            var kind = String(p.kind || p.type || p.tier || "").toLowerCase();
            if (kind.indexOf("sponsor") === -1) return false;
            return placementIsLive(p, now);
          }).slice(0, Math.max(1, parseInt(CFG.PLACEMENTS_MAX_SPONSORS, 10) || 1));
          if (sponsors.length) {
            slot.innerHTML = sponsors.map(function (p) {
              return sponsorBannerHTML({ id: p.id, name: clipText(p.name, 40), tagline: p.tagline ? clipText(p.tagline, 90) : "", url: String(p.url).trim(), color: p.color });
            }).join("");
            slot.hidden = false;
            zone.hidden = false;
          }
        }
        /* Featured pin */
        var grid = document.querySelector(".collection-grid");
        if (grid) {
          var pins = featuredForPage(list, document.body);
          if (pins.length) {
            grid.insertAdjacentHTML("afterbegin", pins.map(function (p) {
              return placementCardHTML({ id: p.id, name: clipText(p.name, 44), tagline: p.tagline ? clipText(p.tagline, 120) : "", url: String(p.url).trim(), category: p.category ? clipText(p.category, 40) : "" });
            }).join(""));
            var rc = document.querySelector(".results-count");
            if (rc) rc.insertAdjacentHTML("beforeend", ' · <strong>' + pins.length + '</strong> featured placement' + (pins.length > 1 ? 's' : '') + ' pinned on top');
          }
        }
      })
      .catch(function (e) {
        clearTimeout(timer);
        console.warn("[Plainstack] placements unavailable on this collection page (" + ((e && e.message) || e) + ")");
      });
  }

  function wireLogoFallback() {
    document.addEventListener("error", function (e) {
      var img = e.target;
      if (img && img.tagName === "IMG" && img.closest) {
        var box = img.closest(".card-logo");
        if (box) { box.classList.add("is-letter"); img.style.display = "none"; }
      }
    }, true);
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
      track("tool_click", { tool: toolId, kind: out.getAttribute("data-outbound"), page: document.body.getAttribute("data-page") || "" });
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
    wireLogoFallback();
    wireOutbound();
    wirePlacements();
    track("page_view", { page: document.body.getAttribute("data-page") || "collection" });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
