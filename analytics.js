/*! Plainstack analytics — 0-cost, cookieless, first-party usage counting (v19).
   ---------------------------------------------------------------------------
   Reads config.js: PLAINSTACK_CONFIG.ANALYTICS = { enabled, endpoint, site }.
   When it is null (or enabled: false) this file does nothing at all.

   What leaves the browser: ONE tiny JSON beacon per counted event, sent to the
   hancum analytics endpoint (https://api.hancum.com/api/analytics/event) —
   page_view (path only) · search (query up to 60 chars + result count) ·
   detail_open · tool_click · config_copy · submit_open · submit_done ·
   free_submit_attempt / free_submit_error. Nothing else.

   What is never used: cookies, IP addresses (the server does not store them),
   third-party scripts, ad pixels, or any personal detail. The anonymous
   per-day id lives in localStorage only and resets every day. Emails, tokens
   and URLs typed into search are dropped before sending (empty label).

   Every send is wrapped: if the network or the endpoint is down, the site
   behaves exactly as before (no console noise, no UI change).

   QA / opt-out: open the site once with ?qa=1 → this browser is flagged
   qa:true and excluded from every count (kept in localStorage "hancum_qa");
   ?qa=0 clears it and (explicitly) lets this browser be counted. Automation
   browsers (webdriver / headless) are flagged qa:true unless ?qa=0 is given.

   Public API (window.PlainstackAnalytics):
     track(name, props)   forward an app event (uses props.tool as the label)
     search(query, count) count a search with its result count
     qa()                 is this browser excluded from counts?
     path()               the path that would be sent
*/
(function () {
  "use strict";
  var CFG = window.PLAINSTACK_CONFIG || {};
  var A = CFG.ANALYTICS;
  if (!A || typeof A !== "object" || A.enabled === false || !A.endpoint) return;

  var ENDPOINT = String(A.endpoint);
  var SITE = String(A.site || "plainstack.pages.dev");
  var QA_KEY = "hancum_qa";
  var SID_KEY = "plainstack_sid";
  var MAX_LABEL = 60;
  var MAX_PATH = 120;

  var w = window, d = document, l = w.location, n = w.navigator;

  function safe(fn, fallback) { try { return fn(); } catch (e) { return fallback; } }
  function str(v) { return String(v == null ? "" : v); }

  /* ---------------- QA / opt-out ---------------- */
  /* Returns true/false when the URL or localStorage decides it, or null when undecided. */
  function readQa() {
    return safe(function () {
      var flag = new URLSearchParams(l.search).get("qa");
      if (flag === "1") { safe(function () { localStorage.setItem(QA_KEY, "1"); }); return true; }
      if (flag === "0") { safe(function () { localStorage.removeItem(QA_KEY); }); return false; }
      if (localStorage.getItem(QA_KEY) === "1") return true;
      return null;
    }, null);
  }
  var decided = readQa();
  var qa = decided === true ? true : decided === false ? false : safe(function () {
    return n.webdriver === true || /headless|playwright|puppeteer|selenium|lighthouse/i.test(str(n.userAgent));
  }, false);

  /* ---------------- anonymous per-day id (localStorage only, no cookie) ---------------- */
  function kstDay() { return new Date(Date.now() + 324e5).toISOString().slice(0, 10); }
  function randId() { return ((Math.random() + "").slice(2) + Math.random().toString(36).slice(2)).slice(0, 18); }
  var sessionId = safe(function () {
    var parts = str(localStorage.getItem(SID_KEY)).split("|");
    if (parts[1] === kstDay() && parts[0].length > 5) return parts[0];
    var id = randId();
    localStorage.setItem(SID_KEY, id + "|" + kstDay());
    return id;
  }, "") || randId();

  var ua = str(n.userAgent);
  var device = /ipad|tablet/i.test(ua) ? "tablet" : /mobi|android|iphone/i.test(ua) ? "mobile" : "desktop";

  function cleanToken(v, max) { return str(v).toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, max || 24); }

  /* ---------------- referrer / campaign (same vocabulary as hancum-track.js) ---------------- */
  var ref = safe(function () {
    var utm = safe(function () {
      var direct = new URLSearchParams(l.search).get("utm_source");
      if (direct) return direct;
      var stored = JSON.parse(sessionStorage.getItem("plainstack-utm") || "{}") || {};
      return stored.utm_source || "";
    }, "");
    if (utm) return ("utm_" + cleanToken(utm, 18)).slice(0, 24);
    var host = "";
    safe(function () { host = new URL(d.referrer).hostname.replace(/^www\./, ""); });
    if (!host || host === l.hostname) return "direct";
    return ("ref_" + cleanToken(host, 20)).slice(0, 24);
  }, "direct");

  /* ---------------- sensitive strings never leave the browser ---------------- */
  var EMAIL = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/;
  var TOKEN = /(?:sk|pk|rk|ghp|gho|ghs|ghu|github_pat|xox[abpr]|glpat|AIza)[-_A-Za-z0-9]{8,}|\beyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}|\b[A-Fa-f0-9]{24,}\b|\b[A-Za-z0-9+/_\-]{28,}={0,2}|\b(?:api[_\- ]?key|access[_\- ]?token|token|secret|password|passwd|pwd)\s*[:=]\s*\S{4,}|\bbearer\s+\S{8,}/i;
  function looksSensitive(text) {
    if (!text) return true;
    return text.indexOf("://") >= 0 || /www\./i.test(text) || EMAIL.test(text) || TOKEN.test(text);
  }

  function currentPath() {
    var p = str(l.pathname || "/");
    var h = str(l.hash || "").split("?")[0];
    if (h.indexOf("#tool/") === 0) p += h;
    return p.slice(0, MAX_PATH) || "/";
  }

  function send(event, label, resultCount) {
    var body = {
      site: SITE,
      path: currentPath(),
      event: event,
      label: str(label).slice(0, MAX_LABEL),
      device: device,
      ref: ref,
      session_id: sessionId,
      qa: qa
    };
    if (typeof resultCount === "number" && isFinite(resultCount) && resultCount >= 0) {
      body.result_count = Math.min(Math.round(resultCount), 1000000);
    }
    var text = JSON.stringify(body);
    try { if (n.sendBeacon && n.sendBeacon(ENDPOINT, text)) return; } catch (e) { /* fall through */ }
    try {
      fetch(ENDPOINT, { method: "POST", keepalive: true, headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: text }).catch(function () {});
    } catch (e) { /* analytics must never break the page */ }
  }

  /* ---------------- event whitelist ---------------- */
  var FORWARDED = {
    page_view: 1, detail_open: 1, tool_click: 1, config_copy: 1,
    submit_open: 1, submit_done: 1, free_submit_attempt: 1, free_submit_error: 1
  };

  function toolLabel(props) {
    var tool = props && props.tool != null ? str(props.tool) : "";
    tool = cleanToken(tool, MAX_LABEL);
    return tool || "";
  }

  function search(query, count) {
    var q = str(query).replace(/\s+/g, " ").trim().slice(0, MAX_LABEL);
    if (!q) return false;
    var label = looksSensitive(q) ? "" : q.toLowerCase();
    send("search", label, typeof count === "number" ? count : undefined);
    return true;
  }

  function track(name, props) {
    var ev = str(name);
    if (!ev) return false;
    if (ev === "search") return search(props && props.q, props && props.n);
    if (!FORWARDED[ev]) return false;
    send(ev, toolLabel(props || {}));
    return true;
  }

  /* SPA deep link — opening a tool detail (#tool/<id>) counts as its own path view. */
  w.addEventListener("hashchange", function () {
    if (str(l.hash).indexOf("#tool/") === 0) send("page_view", "");
  });

  w.PlainstackAnalytics = {
    enabled: true,
    site: SITE,
    track: track,
    event: track,
    search: search,
    qa: function () { return qa; },
    path: currentPath,
    looksSensitive: looksSensitive
  };
})();
