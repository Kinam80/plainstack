/* Plainstack — 0-cost, cookieless campaign attribution helper.
   Reads utm_* from the landing URL, keeps them for the browser tab in sessionStorage
   (never cookies) and exposes helpers used by app.js, page.js and the submit / sponsor / checkout drafts.
   track() keeps a local event list and, from v19, forwards counted events to analytics.js
   (first-party cookieless counting, switched on in config.js ANALYTICS → api.hancum.com).

   Public API (window.PlainstackUTM):
     get()                       -> { utm_source, utm_medium, utm_campaign, ... } stored for this tab
     capture()                   -> re-read the URL + sessionStorage
     toSite(url)                 -> carry the visitor's campaign onto another Plainstack URL
     toOutbound(url, content?)   -> tag an external link (utm_source=plainstack&utm_medium=referral&…)
     track(name, props?)         -> append to sessionStorage "plainstack-events" + forward to PlainstackAnalytics
     events()                    -> read the stored event list
     clear()                     -> forget stored campaign + events
*/
(function () {
  "use strict";
  var KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
  var STORE = "plainstack-utm";
  var EVENTS = "plainstack-events";
  var MAX_EVENTS = 60;

  function cfg() { return window.PLAINSTACK_CONFIG || {}; }
  function safeGet(key) { try { return window.sessionStorage.getItem(key); } catch (e) { return null; } }
  function safeSet(key, val) { try { window.sessionStorage.setItem(key, val); return true; } catch (e) { return false; } }

  function readURL() {
    var out = {};
    try {
      var p = new URLSearchParams(window.location.search);
      KEYS.forEach(function (k) { var v = p.get(k); if (v) out[k] = String(v).slice(0, 120); });
    } catch (e) {}
    return out;
  }

  function load() {
    var stored = {};
    try { stored = JSON.parse(safeGet(STORE) || "{}") || {}; } catch (e) {}
    if (typeof stored !== "object" || stored === null) stored = {};
    var fromURL = readURL();
    if (Object.keys(fromURL).length) {
      KEYS.forEach(function (k) { if (fromURL[k]) stored[k] = fromURL[k]; });
      safeSet(STORE, JSON.stringify(stored));
    }
    return stored;
  }

  var current = load();

  function get() {
    var out = {};
    Object.keys(current).forEach(function (k) { out[k] = current[k]; });
    return out;
  }
  function capture() { current = load(); return get(); }

  function toSite(url) {
    var utm = get();
    if (!Object.keys(utm).length) return url;
    var u;
    try { u = new URL(url, window.location.href); } catch (e) { return url; }
    KEYS.forEach(function (k) { if (utm[k] && !u.searchParams.get(k)) u.searchParams.set(k, utm[k]); });
    return u.toString();
  }

  function toOutbound(url, content) {
    var u;
    try { u = new URL(url, window.location.href); } catch (e) { return url; }
    var utm = get();
    var sets = {
      utm_source: "plainstack",
      utm_medium: "referral",
      utm_campaign: utm.utm_campaign || "directory"
    };
    Object.keys(sets).forEach(function (k) { if (!u.searchParams.get(k)) u.searchParams.set(k, sets[k]); });
    if (content && !u.searchParams.get("utm_content")) u.searchParams.set("utm_content", String(content).slice(0, 80));
    return u.toString();
  }

  function track(name, props) {
    var ev = { name: name, props: props || {}, at: new Date().toISOString(), path: window.location.pathname || "/" };
    var list = [];
    try { list = JSON.parse(safeGet(EVENTS) || "[]") || []; } catch (e) {}
    if (!Array.isArray(list)) list = [];
    list.push(ev);
    if (list.length > MAX_EVENTS) list = list.slice(-MAX_EVENTS);
    safeSet(EVENTS, JSON.stringify(list));
    /* v19 — first-party cookieless counting (analytics.js, switched on in config.js ANALYTICS).
       Silent no-op when analytics.js is absent or ANALYTICS is null; failures never reach the UI. */
    try { if (window.PlainstackAnalytics && window.PlainstackAnalytics.track) window.PlainstackAnalytics.track(name, ev.props); } catch (e) {}
    /* Optional third-party snippet (not used on this site) — kept for compatibility. */
    try { if (typeof window.plausible === "function") window.plausible(name, { props: ev.props }); } catch (e) {}
    return ev;
  }

  function events() {
    try { return JSON.parse(safeGet(EVENTS) || "[]") || []; } catch (e) { return []; }
  }
  function clear() {
    try { window.sessionStorage.removeItem(STORE); window.sessionStorage.removeItem(EVENTS); } catch (e) {}
    current = {};
  }

  /* Internal links marked [data-keep-utm] carry the visitor's campaign into static collection pages. */
  document.addEventListener("DOMContentLoaded", function () {
    var links = document.querySelectorAll("a[data-keep-utm]");
    Array.prototype.forEach.call(links, function (a) {
      var href = a.getAttribute("href");
      if (href) a.setAttribute("href", toSite(href));
    });
  });

  window.PlainstackUTM = {
    KEYS: KEYS,
    get: get,
    capture: capture,
    toSite: toSite,
    toOutbound: toOutbound,
    track: track,
    events: events,
    clear: clear
  };
})();
