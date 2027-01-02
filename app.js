/* Plainstack — v1.2 dark minimal static directory
   No dependencies, no build step. Data comes from ./data/tools.json
   Runtime settings (checkout URLs, contact email, prices) live in the runtime config. */
(function () {
  "use strict";

  var CFG = window.PLAINSTACK_CONFIG || {};
  var UTM = window.PlainstackUTM || null;

  var DIFF_ORDER = { "No-Code": 0, "Low-Code": 1, "Developer": 2 };
  var PRICE_ORDER = { "Free": 0, "Open Source": 1, "Freemium": 2, "Paid": 3 };
  var DIFF_CLASS = { "No-Code": "chip-nocode", "Low-Code": "chip-lowcode", "Developer": "chip-developer" };
  var PRICE_CLASS = { "Free": "chip-free", "Open Source": "chip-opensource", "Freemium": "chip-freemium", "Paid": "chip-paid" };

  var state = {
    q: "",
    categories: new Set(),
    difficulty: new Set(),
    pricing: new Set(),
    clients: new Set(),
    showcase: new Set(),
    sort: "recommended",
    view: "grid",
    lastCount: 0   /* results shown by the last render() — sent with the search event */
  };

  var tools = [];
  var toolsLoaded = false;
  var LAST_CHECKED = "2027-01-01";
  var byId = {};
  var clientList = [];
  var lastFocus = null;
  var activeModal = null;
  var currentDetail = null;
  var currentPlan = "free";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  /* Tag labels: acronyms and brand names keep their real casing (MCP, AEO, GA4, TikTok, No-Code…). */
  var TAG_PHRASES = {
    "no-code": "No-Code", "low-code": "Low-Code", "no-code-database": "No-Code Database",
    "ci-cd": "CI/CD", "mbti-quiz": "MBTI Quiz", "ai-visibility": "AI Visibility", "ai visibility": "AI Visibility",
    "to-do": "To-Do", "to do": "To-Do"
  };
  var TAG_WORDS = {
    ai: "AI", aeo: "AEO", api: "API", cd: "CD", ci: "CI", cms: "CMS", crm: "CRM", css: "CSS", dns: "DNS",
    ga4: "GA4", html: "HTML", json: "JSON", kpi: "KPI", llm: "LLM", mbti: "MBTI", mcp: "MCP", ocr: "OCR",
    oauth: "OAuth", pdf: "PDF", saas: "SaaS", sdk: "SDK", seo: "SEO", sms: "SMS", sql: "SQL", ui: "UI",
    utm: "UTM", vpn: "VPN", cdn: "CDN", ssl: "SSL", gpu: "GPU", eu: "EU", uk: "UK", us: "US"
  };
  var TAG_BRANDS = {
    tiktok: "TikTok", youtube: "YouTube", github: "GitHub", shopify: "Shopify", excel: "Excel", wordpress: "WordPress",
    javascript: "JavaScript", typescript: "TypeScript", whatsapp: "WhatsApp", linkedin: "LinkedIn", paypal: "PayPal",
    openai: "OpenAI", macos: "macOS", ios: "iOS", microsoft: "Microsoft", google: "Google", notion: "Notion",
    slack: "Slack", zapier: "Zapier", airtable: "Airtable", figma: "Figma", stripe: "Stripe", discord: "Discord",
    reddit: "Reddit", twitter: "Twitter", instagram: "Instagram"
  };
  function titleCase(tag) {
    var raw = String(tag == null ? "" : tag).trim();
    if (!raw) return "";
    var whole = TAG_PHRASES[raw.toLowerCase()];
    if (whole) return whole;
    return raw.split(/[-\s]+/).filter(Boolean).map(function (w) {
      var lw = w.toLowerCase();
      if (TAG_WORDS[lw]) return TAG_WORDS[lw];
      if (TAG_BRANDS[lw]) return TAG_BRANDS[lw];
      if (w.length > 2) return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      return lw;
    }).join(" ");
  }
  function monogram(name) {
    var m = String(name).replace(/^Anthropic\s+/i, "").match(/[A-Za-z0-9]/);
    return m ? m[0].toUpperCase() : "?";
  }
  function track(name, props) {
    if (UTM && UTM.track) UTM.track(name, props);
  }
  /* Search counting (v19): waits until typing settles (600 ms) after the 90 ms result debounce,
     then sends the query + how many tools matched. Identical repeats are sent once. */
  var searchLog = { timer: 0, last: "" };
  function queueSearchEvent(q, count) {
    clearTimeout(searchLog.timer);
    var query = String(q == null ? "" : q).replace(/\s+/g, " ").trim();
    if (query.length < 2) { searchLog.last = ""; return; }
    var n = typeof count === "number" ? count : 0;
    searchLog.timer = setTimeout(function () {
      var key = query.toLowerCase() + "|" + n;
      if (searchLog.last === key) return;
      searchLog.last = key;
      track("search", { q: query, n: n });
    }, 600);
  }
  window.__plainstackSearchLog = searchLog;
  function isConfigured(url) {
    return typeof url === "string" && /^https?:\/\/\S+/.test(url) && url.indexOf("REPLACE") === -1 && url.indexOf("YOUR-") === -1;
  }
  function checkoutUrlFor(plan) {
    return plan === "sponsor" ? CFG.CHECKOUT_URL_SPONSOR : CFG.CHECKOUT_URL_FEATURED;
  }
  function outboundTag(href, content) {
    if (CFG.ATTACH_UTM_TO_OUTBOUND === false || !UTM) return href;
    return UTM.toOutbound(href, content);
  }

  var ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var ICON_EXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7M21 3l-9 9M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></svg>';

  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ---------------- Filtering & sorting ---------------- */
  function haystack(t) {
    return [
      t.name, t.tagline, t.description, t.category, t.author, t.pricing, t.difficulty,
      (t.workflow_tags || []).join(" "), (t.workflow_tags || []).map(titleCase).join(" "),
      (t.compatible_clients || []).join(" "), t.price_detail || "",
      t.locale_note || "", t.showcase_badge || "",
      (t.tools_listed || []).join(" ")
    ].join(" ").toLowerCase();
  }

  function matches(t) {
    if (state.categories.size && !state.categories.has(t.category)) return false;
    if (state.difficulty.size && !state.difficulty.has(t.difficulty)) return false;
    if (state.pricing.size && !state.pricing.has(t.pricing)) return false;
    if (state.showcase.size && !t.case_study) return false;
    if (state.clients.size) {
      var ok = (t.compatible_clients || []).some(function (c) { return state.clients.has(c); });
      if (!ok) return false;
    }
    if (state.q) {
      var hay = haystack(t);
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) === -1) return false;
    }
    return true;
  }

  function knownMin(m) { return (typeof m === "number" && isFinite(m) && m > 0) ? m : 9999; }
  function knownRank(order, v) { return Object.prototype.hasOwnProperty.call(order, v) ? order[v] : 99; }

  function dateMs(v) {
    if (v == null || v === "") return 0;
    var t = typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : Date.parse(String(v));
    return isFinite(t) ? t : 0;
  }
  /* Newest = tools that carry an explicit added/submitted date (live intake listings) first. */
  function addedRank(t) {
    if (t._added_ms) return t._added_ms;
    if (t._extra) return dateMs(t.submitted_at) || dateMs(t.last_verified);
    return 0;
  }
  function verifiedRank(t) {
    if (t._verified_ms) return t._verified_ms;
    return dateMs(t.last_verified);
  }

  function sortList(list) {
    var arr = list.slice();
    if (state.sort === "name") {
      arr.sort(function (a, b) { return a.name.localeCompare(b.name); });
    } else if (state.sort === "fastest") {
      arr.sort(function (a, b) { return (knownMin(a.setup_minutes) - knownMin(b.setup_minutes)) || a.name.localeCompare(b.name); });
    } else if (state.sort === "easiest") {
      arr.sort(function (a, b) {
        return (knownRank(DIFF_ORDER, a.difficulty) - knownRank(DIFF_ORDER, b.difficulty)) || (knownMin(a.setup_minutes) - knownMin(b.setup_minutes)) || a.name.localeCompare(b.name);
      });
    } else if (state.sort === "freefirst") {
      arr.sort(function (a, b) {
        return (knownRank(PRICE_ORDER, a.pricing) - knownRank(PRICE_ORDER, b.pricing)) || a.name.localeCompare(b.name);
      });
    } else if (state.sort === "featured") {
      arr.sort(function (a, b) { return ((b.featured ? 1 : 0) - (a.featured ? 1 : 0)) || (a._idx - b._idx); });
    } else if (state.sort === "newest") {
      arr.sort(function (a, b) {
        var da = addedRank(a), db = addedRank(b);
        if (!!da !== !!db) return db ? 1 : -1;
        if (da && db && db !== da) return db - da;
        return a._idx - b._idx;
      });
    } else if (state.sort === "verified") {
      arr.sort(function (a, b) {
        var da = verifiedRank(a), db = verifiedRank(b);
        if (db !== da) return db - da;
        return a._idx - b._idx;
      });
    } else {
      arr.sort(function (a, b) { return ((b.featured ? 1 : 0) - (a.featured ? 1 : 0)) || (a._idx - b._idx); });
    }
    return arr;
  }

  function filterCounts(key) {
    var out = {};
    tools.forEach(function (t) { var k = t[key]; out[k] = (out[k] || 0) + 1; });
    return out;
  }

  /* ---------------- Render controls ---------------- */
  function renderCategoryChips() {
    var counts = filterCounts("category");
    var cats = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); });
    var html = '<button class="pill" type="button" data-cat="__all" aria-pressed="' + (state.categories.size === 0) + '">All <span class="count">' + tools.length + '</span></button>';
    cats.forEach(function (c) {
      html += '<button class="pill" type="button" data-cat="' + esc(c) + '" aria-pressed="' + state.categories.has(c) + '">' + esc(c) + ' <span class="count">' + counts[c] + '</span></button>';
    });
    $("#categoryChips").innerHTML = html;
  }

  function renderClientOptions() {
    var counts = {};
    tools.forEach(function (t) {
      (t.compatible_clients || []).forEach(function (c) { counts[c] = (counts[c] || 0) + 1; });
    });
    clientList = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); });
    $("#clientOptions").innerHTML = clientList.map(function (c) {
      return '<label><input type="checkbox" value="' + esc(c) + '"' + (state.clients.has(c) ? " checked" : "") + '> <span>' + esc(c) + '</span> <span style="margin-left:auto;color:var(--ink-3);font-size:11.5px">' + counts[c] + '</span></label>';
    }).join("");
    updateClientTrigger();
  }

  function updateClientTrigger() {
    var n = state.clients.size;
    var label = n === 0 ? "Any client" : (n === 1 ? Array.from(state.clients)[0] : n + " clients");
    $("#clientTriggerLabel").textContent = label;
    $("#clientTrigger").setAttribute("aria-pressed", n ? "true" : "false");
  }

  function renderActiveBar() {
    var chips = [];
    state.showcase.forEach(function () { chips.push(["showcase", "1", "★ Live Showcase"]); });
    state.categories.forEach(function (v) { chips.push(["category", v, v]); });
    state.difficulty.forEach(function (v) { chips.push(["difficulty", v, v]); });
    state.pricing.forEach(function (v) { chips.push(["pricing", v, v]); });
    state.clients.forEach(function (v) { chips.push(["client", v, "Client: " + v]); });
    var bar = $("#activeBar");
    if (!chips.length && !state.q) { bar.hidden = true; bar.innerHTML = ""; return; }
    var html = '';
    if (state.q) html += '<span class="active-chip">Search: “' + esc(state.q) + '”<button type="button" data-clear="q" aria-label="Clear search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></span>';
    chips.forEach(function (c) {
      html += '<span class="active-chip">' + esc(c[2]) + '<button type="button" data-clear="' + c[0] + '" data-value="' + esc(c[1]) + '" aria-label="Remove filter ' + esc(c[2]) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></span>';
    });
    html += '<button class="link-btn" type="button" id="clearAllBtn" style="margin-left:4px">Clear all</button>';
    bar.innerHTML = html;
    bar.hidden = false;
  }

  /* ---------------- Cards ---------------- */
  function showcaseToolsHTML(t) {
    if (!t.tool_count || !t.tools_listed) return "";
    var names = t.tools_listed.slice(0, 4).map(function (n) { return "<code>" + esc(n) + "</code>"; }).join(" ");
    var more = t.tools_listed.length > 4 ? " <span>+" + (t.tools_listed.length - 4) + " more</span>" : "";
    return '<div class="showcase-tools"><span class="showcase-tools-count">' + esc(t.tool_count) + ' MCP tools listed live</span><span class="showcase-tools-names">' + names + more + '</span></div>';
  }

  function logoHTML(t) {
    return '<span class="card-logo"><img src="logos/' + encodeURIComponent(t.id) + '.svg" alt="" width="36" height="36" loading="lazy" decoding="async" data-logo="' + esc(t.id) + '"><span class="logo-letter" aria-hidden="true">' + esc(monogram(t.name)) + '</span></span>';
  }

  /* ---------------- v21 verification card (live probe by Plainstack) ----------------
     Loaded from CFG.VERIFICATION_API (public, no personal data). Every entry shows:
     verification_status, last_probe_at, probe {http_status, latency_ms, protocol_version},
     tool_count, tools_schema_sha256, auth, namespace_verified, desc_score (Plainstack's
     own 0-100 score), source. Missing values stay missing (never guessed). */
  var verificationMap = {};
  var verificationState = { configured: false, status: "off", count: 0, error: null, generated_at: "" };
  var V_STATUS_LABEL = { verified: "Verified", auto_probed: "Verified (auto-probed)", pending: "Pending re-check" };

  function vShortTime(iso) {
    var m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(String(iso || ""));
    return m ? m[1] + " " + m[2] + " KST" : String(iso || "Not measured");
  }
  function vCardFor(t) { return t && t.verification && typeof t.verification === "object" ? t.verification : null; }
  function vStatusLabel(status) { return V_STATUS_LABEL[status] || String(status || "pending"); }
  function vChipHTML(v) {
    if (!v) return "";
    var status = v.verification_status || "pending";
    var probe = v.probe || {};
    var ok = status === "verified" || status === "auto_probed";
    var label = (ok ? ICON_CHECK + vStatusLabel(status) : vStatusLabel(status)) + " · probed " + esc(vShortTime(v.last_probe_at).split(" ")[0]);
    var tip = "Live probe " + vShortTime(v.last_probe_at) + " · " + (probe.kind || "web") + " · HTTP " + (probe.http_status == null ? "N/A" : probe.http_status) + " · " + (probe.latency_ms == null ? "N/A" : probe.latency_ms + " ms");
    return '<span class="chip ' + (ok ? "chip-verified" : "chip-time") + '" title="' + esc(tip) + '">' + label + '</span>';
  }
  function vLineHTML(v) {
    if (!v) return "";
    var probe = v.probe || {};
    var bits = [];
    if (probe.http_status != null) bits.push("HTTP " + esc(probe.http_status));
    if (probe.latency_ms != null) bits.push(esc(probe.latency_ms) + " ms");
    if (v.tool_count != null) bits.push(esc(v.tool_count) + " tools");
    if (v.desc_score != null) bits.push("desc " + esc(v.desc_score) + "/100");
    return '<div class="card-verify" title="Plainstack live probe — desc_score is Plainstack\'s own 0-100 score, not a third-party rating">' + bits.join(" · ") + '</div>';
  }
  function verificationRowsHTML(v) {
    if (!v) return "";
    var probe = v.probe || {};
    var rows = [];
    rows.push(["Verification status", vStatusLabel(v.verification_status) + " (" + esc(v.verification_status || "pending") + ")"]);
    rows.push(["Last probe", esc(vShortTime(v.last_probe_at)) + " — live, read-only"]);
    rows.push(["Probe", esc(probe.kind || "web") + " · HTTP " + (probe.http_status == null ? "N/A" : esc(probe.http_status)) + " · " + (probe.latency_ms == null ? "N/A" : esc(probe.latency_ms) + " ms") + (probe.protocol_version ? " · protocol " + esc(probe.protocol_version) : "")]);
    rows.push(["Tools in server (tools/list)", v.tool_count == null ? "Not measured" : esc(v.tool_count)]);
    rows.push(["Tools schema SHA-256", v.tools_schema_sha256 ? '<code title="' + esc(v.tools_schema_sha256) + '">' + esc(String(v.tools_schema_sha256).slice(0, 16)) + '…</code>' : "Not measured (web listing)"]);
    rows.push(["Auth", esc(v.auth || "unknown") + (v.auth === "unknown" ? " (not measured for a web page)" : "")]);
    rows.push(["Namespace verified (official MCP Registry)", v.namespace_verified ? "Yes" : "Not confirmed"]);
    rows.push(["Description score", (v.desc_score == null ? "N/A" : esc(v.desc_score) + "/100") + " — Plainstack's own 6-axis score, not a third-party rating"]);
    rows.push(["Source", esc(v.source || "")]);
    if (v.note) rows.push(["Verification note", esc(v.note)]);
    return rows.map(function (r) {
      var wide = /score|SHA-256|Probe|Namespace|note/.test(r[0]) ? ' style="grid-column:1/-1"' : "";
      return '<div class="fact"' + wide + '><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>';
    }).join("");
  }
  function attachVerification(tool) {
    var v = verificationMap[tool.id] || verificationMap[String(tool.id).toLowerCase()];
    if (v && typeof v === "object") tool.verification = v;
    return tool;
  }
  function fetchJsonWithTimeout(url, timeoutMs) {
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs);
    return fetch(url, { cache: "no-store", credentials: "omit", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) { var e = new Error("HTTP " + r.status); e.status = r.status; throw e; } return r.json(); })
      .then(function (j) { clearTimeout(timer); return j; }, function (e) { clearTimeout(timer); throw e; });
  }
  function loadVerification() {
    var api = (typeof CFG.VERIFICATION_API === "string") ? CFG.VERIFICATION_API.trim() : "";
    if (!isConfigured(api)) { verificationState.configured = false; verificationState.status = "off"; return Promise.resolve(verificationState); }
    verificationState.configured = true;
    var timeoutMs = Math.max(500, parseInt(CFG.VERIFICATION_TIMEOUT_MS, 10) || 6000);
    return fetchJsonWithTimeout(api, timeoutMs).then(function (j) {
      var map = (j && j.tools && typeof j.tools === "object") ? j.tools : {};
      verificationMap = map;
      var n = 0;
      tools.forEach(function (t) { attachVerification(t); var v = vCardFor(t); if (v) n++; });
      verificationState.status = "live"; verificationState.count = n; verificationState.generated_at = (j && j.generated_at) || ""; verificationState.error = null;
      if (toolsLoaded) { renderShowcase(); render(); }
      return verificationState;
    }).catch(function (err) {
      verificationState.status = "fallback"; verificationState.error = String((err && err.message) || err);
      console.warn("[Plainstack] verification.json unavailable — cards show listing facts only (" + verificationState.error + ")");
      return verificationState;
    });
  }

  function cardHTML(t, opts) {
    opts = opts || {};
    /* v19 — a workflow tag that only repeats the difficulty/pricing chip (no-code, low-code) is not shown twice */
    var chipDupes = {};
    if (t.difficulty) chipDupes[String(t.difficulty).trim().toLowerCase()] = 1;
    if (t.pricing) chipDupes[String(t.pricing).trim().toLowerCase()] = 1;
    var shownTags = [], seenTags = {};
    (t.workflow_tags || []).forEach(function (tag) {
      var key = String(tag == null ? "" : tag).replace(/\s+/g, " ").trim().toLowerCase();
      if (!key || chipDupes[key] || seenTags[key]) return;
      seenTags[key] = 1;
      shownTags.push(tag);
    });
    var tags = shownTags.slice(0, 3).map(function (tag) {
      return '<span class="tag">' + esc(titleCase(tag)) + '</span>';
    }).join("");
    var badges = t._extra
      ? '<span class="chip chip-new" title="' + esc(t.source === "community" ? "Community listing submitted by its maker through + Submit free on " + t.last_verified : "New listing added from the Plainstack intake on " + t.last_verified) + '">✦ New</span>'
      : '<span class="chip chip-verified" title="' + esc((t.mcp_endpoint ? "MCP endpoint answered initialize + tools/list over POST (HTTP " + t.verified_http_status + ")" : "Official link returned HTTP " + t.verified_http_status) + " on " + t.last_verified) + '">' + ICON_CHECK + 'Verified</span>';
    var vcard = vCardFor(t);
    if (vcard) badges += vChipHTML(vcard);
    if (t._extra && t.source === "community") badges += '<span class="chip chip-community" title="Submitted by its maker through + Submit free">Community</span>';
    if (t.showcase_badge) badges += '<span class="chip chip-showcase">★ ' + esc(t.showcase_badge) + '</span>';
    if (t.case_study) badges += '<span class="chip chip-casestudy">Case Study</span>';
    /* Only show chips for facts the listing actually states — never a guessed value. */
    var foot = '';
    if (t.featured) foot += '<span class="chip chip-featured">Featured</span>';
    if (t.difficulty) foot += '<span class="chip ' + (DIFF_CLASS[t.difficulty] || "") + '">' + esc(t.difficulty) + '</span>';
    if (t.pricing) foot += '<span class="chip ' + (PRICE_CLASS[t.pricing] || "") + '">' + esc(t.pricing) + '</span>';
    if (t.setup_minutes) foot += '<span class="chip chip-time">' + ICON_CLOCK + '~' + esc(t.setup_minutes) + ' min</span>';
    return '' +
      '<article class="card' + (t.case_study ? ' showcase-card' : '') + (opts.enter ? ' card-enter' : '') + '" role="button" tabindex="0" data-id="' + esc(t.id) + '" aria-label="Open details for ' + esc(t.name) + '">' +
        '<div class="card-top">' +
          logoHTML(t) +
          '<div class="card-heading">' +
            '<span class="card-cat">' + esc(t.category) + '</span>' +
            '<h3 class="card-title">' + esc(t.name) + '</h3>' +
          '</div>' +
          '<div class="card-badges">' + badges + '</div>' +
        '</div>' +
        '<p class="card-tagline">' + esc(t.tagline) + '</p>' +
        vLineHTML(vcard) +
        (opts.showcase ? showcaseToolsHTML(t) : '') +
        (tags ? '<div class="card-tags">' + tags + '</div>' : '') +
        (foot ? '<div class="card-foot">' + foot + '</div>' : '') +
      '</article>';
  }

  function renderShowcase() {
    var grid = $("#showcaseGrid");
    if (!grid) return;
    var list = tools.filter(function (t) { return t.case_study; });
    grid.innerHTML = list.map(function (t) { return cardHTML(t, { showcase: true }); }).join("");
    var count = $("#showcaseCount");
    if (count) count.textContent = list.length;
    var stat = $("#statShowcase");
    if (stat) stat.textContent = list.length;
    var sec = $("#showcase"), toggle = $("#showcaseToggle");
    if (sec && toggle && sec.classList.contains("is-collapsed")) toggle.textContent = "Show all " + list.length + " servers ↓";
  }

  /* ---------------- Featured placements pinned inside the directory grid ----------------
     Paid Featured placements come from placements.json (kind: "featured").
     Each one is pinned at the top of its own workflow category grid — and at the top of
     the "All" view — with a Featured badge and a larger card. It stays out of the way
     when the visitor narrows by a different category, searches, or uses a facet the
     placement has no value for. */
  function activeFeaturedPlacements() {
    return (placementState.featured || []).filter(function (p) { return p && p.status === "active"; });
  }
  function featuredPinsForView() {
    var feats = activeFeaturedPlacements();
    if (!feats.length) return [];
    if (state.difficulty.size || state.pricing.size || state.clients.size || state.showcase.size) return [];
    return feats.filter(function (p) {
      if (state.categories.size) {
        if (!p.category || !state.categories.has(p.category)) return false;
      }
      if (state.q) {
        var hay = [p.name, p.tagline, p.category].join(" ").toLowerCase();
        var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
        for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) === -1) return false;
      }
      return true;
    });
  }

  function render() {
    var list = sortList(tools.filter(matches));
    state.lastCount = list.length;
    var grid = $("#toolGrid");
    var pins = featuredPinsForView();
    var pinsHTML = pins.map(function (p) { return placementCardHTML(p); }).join("");
    if (!list.length && !pins.length) {
      grid.innerHTML = '<div class="empty">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
        '<h3>No tools match those filters</h3>' +
        '<p>Try a shorter search term or remove a filter to see more of the ' + tools.length + ' verified tools.</p>' +
        '<button class="btn btn-primary" type="button" id="emptyClear">Clear all filters</button></div>';
    } else {
      grid.innerHTML = pinsHTML + list.map(function (t) { return cardHTML(t); }).join("");
    }
    $("#resultsCount").innerHTML = 'Showing <strong>' + list.length + '</strong> of ' + tools.length + ' verified tools' +
      (pins.length ? ' · <strong>' + pins.length + '</strong> featured placement' + (pins.length > 1 ? 's' : '') + ' pinned on top' : '');
    renderActiveBar();
    syncURL();
  }

  function syncURL() {
    var p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    if (state.showcase.size) p.set("showcase", "1");
    if (state.categories.size) p.set("cat", Array.from(state.categories).join("|"));
    if (state.difficulty.size) p.set("diff", Array.from(state.difficulty).join("|"));
    if (state.pricing.size) p.set("price", Array.from(state.pricing).join("|"));
    if (state.clients.size) p.set("client", Array.from(state.clients).join("|"));
    if (state.sort !== "recommended") p.set("sort", state.sort);
    /* keep utm_* campaign params in the address bar so a reload or shared URL keeps attribution */
    try {
      var currentParams = new URLSearchParams(window.location.search);
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(function (k) {
        var v = currentParams.get(k);
        if (v && !p.get(k)) p.set(k, v);
      });
    } catch (e) {}
    var qs = p.toString();
    var keepHash = window.location.hash && window.location.hash.indexOf("#tool/") === 0 ? window.location.hash : "";
    var url = window.location.pathname + (qs ? "?" + qs : "") + keepHash;
    try { window.history.replaceState(null, "", url); } catch (e) {}
  }

  function readURL() {
    var p = new URLSearchParams(window.location.search);
    state.q = p.get("q") || "";
    if (p.get("showcase")) state.showcase.add("1");
    if (p.get("cat")) p.get("cat").split("|").forEach(function (v) { state.categories.add(v); });
    if (p.get("diff")) p.get("diff").split("|").forEach(function (v) { state.difficulty.add(v); });
    if (p.get("price")) p.get("price").split("|").forEach(function (v) { state.pricing.add(v); });
    if (p.get("client")) p.get("client").split("|").forEach(function (v) { state.clients.add(v); });
    var allowedSorts = ["recommended", "featured", "newest", "verified", "name", "fastest", "easiest", "freefirst"];
    state.sort = allowedSorts.indexOf(p.get("sort")) !== -1 ? p.get("sort") : "recommended";
    $("#searchInput").value = state.q;
    if ($("#heroQ")) $("#heroQ").value = state.q;
    $("#sortSelect").value = state.sort;
    $("#searchField").classList.toggle("has-value", !!state.q);
    if ($("#heroSearchForm")) $("#heroSearchForm").classList.toggle("has-value", !!state.q);
    $$("[data-facet]").forEach(function (b) {
      var set = state[b.getAttribute("data-facet")];
      b.setAttribute("aria-pressed", set.has(b.getAttribute("data-value")) ? "true" : "false");
    });
  }

  /* ---------------- Featured upsell links (free -> paid, same Gumroad URL from config.js) ---------------- */
  function wireUpsellLinks() {
    var url = (typeof CFG.CHECKOUT_URL_FEATURED === "string") ? CFG.CHECKOUT_URL_FEATURED.trim() : "";
    var on = isConfigured(url);
    var price = (CFG.PRICES && CFG.PRICES.FEATURED_LAUNCH) || 49;
    /* v21 — paid upsell is demoted to the footer; the detail modal now points at the free waitlist
       (#detailUpsell / [data-open-waitlist]). Only the free-submit success note keeps a small paid link. */
    [["#fsUpsell", "#fsUpsellLink", "free_success"]].forEach(function (pair) {
      var box = $(pair[0]), link = $(pair[1]);
      if (!box || !link) return;
      if (!on) { box.hidden = true; return; }
      link.setAttribute("href", url);
      link.textContent = "Feature your tool ($" + price + "/mo) →";
      box.hidden = false;
      link.addEventListener("click", function () { track("upsell_featured_click", { from: pair[2] }); });
    });
  }

  /* ---------------- Checkout availability (visitor-facing copy only) ---------------- */
  function refreshCheckoutUi() {
    var featuredOn = isConfigured(CFG.CHECKOUT_URL_FEATURED);
    var sponsorOn = isConfigured(CFG.CHECKOUT_URL_SPONSOR);
    var fNote = $("#checkoutNote"), sNote = $("#sponsorCheckoutNote");
    if (fNote) fNote.hidden = featuredOn;
    if (sNote) sNote.hidden = sponsorOn;
    function wireCheckoutLink(btn, url, on) {
      if (!btn) return;
      if (on) {
        btn.setAttribute("href", url);
        btn.setAttribute("target", "_blank");
        btn.setAttribute("rel", "noopener noreferrer");
        btn.setAttribute("data-checkout", "live");
      } else {
        btn.setAttribute("href", "#checkout-pending");
        btn.removeAttribute("target");
        btn.removeAttribute("rel");
        btn.setAttribute("data-checkout", "pending");
      }
    }
    wireCheckoutLink($("#featuredCheckout"), CFG.CHECKOUT_URL_FEATURED, featuredOn);
    wireCheckoutLink($("#sponsorCheckout"), CFG.CHECKOUT_URL_SPONSOR, sponsorOn);
    var fStatus = $("#featuredStatus"), sStatus = $("#sponsorStatus");
    if (fStatus) {
      fStatus.textContent = featuredOn ? "Secure checkout is open." : "Payments launching soon · checkout link by email";
      fStatus.classList.remove("is-pending");
    }
    if (sStatus) {
      sStatus.textContent = sponsorOn ? "Secure checkout is open." : "Payments launching soon · checkout link by email";
      sStatus.classList.remove("is-pending");
    }
  }

  /* ---------------- Modals ---------------- */
  function backdropFor(which) {
    if (which === "detail") return $("#detailBackdrop");
    if (which === "free") return $("#freeSubmitBackdrop");
    if (which === "submit") return $("#submitBackdrop");
    if (which === "sponsor") return $("#sponsorBackdrop");
    if (which === "waitlist") return $("#waitlistBackdrop");
    return null;
  }
  function modalFor(which) {
    if (which === "detail") return $("#detailModal");
    if (which === "free") return $("#freeSubmitModal");
    if (which === "submit") return $("#submitModal");
    if (which === "sponsor") return $("#sponsorModal");
    if (which === "waitlist") return $("#waitlistModal");
    return null;
  }
  function closeTargetFor(which) {
    if (which === "detail") return $("#detailClose");
    if (which === "free") return $("#freeSubmitClose");
    if (which === "submit") return $("#submitClose");
    if (which === "sponsor") return $("#sponsorClose");
    if (which === "waitlist") return $("#waitlistClose");
    return null;
  }

  function openModal(which) {
    lastFocus = document.activeElement;
    var backdrop = backdropFor(which);
    if (!backdrop) return;
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    activeModal = which;
    refreshCheckoutUi();
    var focusTarget = closeTargetFor(which);
    setTimeout(function () { if (focusTarget) focusTarget.focus(); }, 20);
  }

  function closeModal() {
    if (!activeModal) return;
    var which = activeModal;
    var backdrop = backdropFor(which);
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if ((which === "detail" || which === "sponsor" || which === "free" || which === "waitlist") && window.location.hash && (which === "detail" || window.location.hash === "#sponsor" || window.location.hash === "#submit-free" || window.location.hash === "#waitlist")) {
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) {}
    }
    activeModal = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function openDetail(id, pushHash) {
    var t = byId[id];
    if (!t) return;
    currentDetail = t;
    var dLogo = $("#detailMonogram"), dImg = $("#detailLogoImg"), dLetter = $("#detailLogoLetter");
    if (dLetter) dLetter.textContent = monogram(t.name);
    if (dLogo) dLogo.classList.add("is-letter");
    if (dImg) {
      dImg.hidden = false;
      dImg.style.display = "";
      dImg.onload = function () { dImg.style.display = ""; if (dLogo) dLogo.classList.remove("is-letter"); };
      dImg.onerror = function () { dImg.style.display = "none"; if (dLogo) dLogo.classList.add("is-letter"); };
      dImg.src = "logos/" + encodeURIComponent(t.id) + ".svg";
      dImg.alt = "";
    }
    $("#detailCategory").textContent = t.category;
    $("#detailTitle").textContent = t.name;
    var ownTagline = !t._taglineFromDescription && !!t.tagline && t.tagline !== t.description;
    var tagEl = $("#detailTagline");
    tagEl.textContent = ownTagline ? t.tagline : "";
    tagEl.hidden = !ownTagline;
    var descText = t.description || "";
    if (ownTagline && descText === t.tagline) descText = "";
    $("#detailDesc").textContent = descText;
    $("#detailDesc").hidden = !descText;
    $("#detailDifficulty").textContent = t.difficulty
      ? t.difficulty + (t.difficulty === "No-Code" ? " — sign in and go" : t.difficulty === "Low-Code" ? " — copy a config, add a key" : " — build or self-host")
      : "Not specified";
    $("#detailMinutes").textContent = t.setup_minutes ? "~" + t.setup_minutes + " minutes" : "Not specified";
    $("#detailPricing").textContent = t.pricing
      ? t.pricing + (t.price_detail ? " · " + t.price_detail : "")
      : (t.price_detail || "Not specified");
    $("#detailAuthor").textContent = t.author || "Not specified";
    $("#detailLicense").textContent = t.license || "Not specified";
    var clients = t.compatible_clients || [];
    $("#detailClients").innerHTML = clients.map(function (c) {
      return '<span class="client-chip">' + esc(c) + '</span>';
    }).join("");
    $("#detailClients").hidden = !clients.length;
    var clientsLabel = $("#detailClientsLabel");
    if (clientsLabel) clientsLabel.hidden = !clients.length;
    var detailTagList = t.workflow_tags || [];
    $("#detailTags").innerHTML = detailTagList.map(function (tag) {
      return '<span class="tag">' + esc(titleCase(tag)) + '</span>';
    }).join("");
    var tagsLabel = $("#detailTagsLabel");
    if (tagsLabel) tagsLabel.hidden = !detailTagList.length;

    var chips = (t.difficulty ? '<span class="chip ' + DIFF_CLASS[t.difficulty] + '">' + esc(t.difficulty) + '</span>' : '') +
      (t.pricing ? '<span class="chip ' + PRICE_CLASS[t.pricing] + '">' + esc(t.pricing) + '</span>' : '') +
      (t._extra
        ? '<span class="chip chip-new">✦ New · added ' + esc(t.last_verified) + '</span>'
        : '<span class="chip chip-verified">' + ICON_CHECK + 'Verified ' + esc(t.last_verified) + ' · HTTP ' + esc(t.verified_http_status) + '</span>');
    if (t._extra && t.source === "community") chips += '<span class="chip chip-community" title="Submitted by its maker through + Submit free">Community</span>';
    if (t.showcase_badge) chips += '<span class="chip chip-showcase">★ ' + esc(t.showcase_badge) + '</span>';
    if (t.case_study) chips += '<span class="chip chip-casestudy">Verified Case Study</span>';
    if (t.affiliate_url) chips += '<span class="chip chip-affiliate">Affiliate</span>';
    var detailV = vCardFor(t);
    if (detailV) chips += vChipHTML(detailV);
    $("#detailChips").innerHTML = chips;

    /* Verification card box (v21) — hidden when this listing has no card yet */
    var vBox = $("#detailVerificationCard");
    if (vBox) {
      if (detailV) {
        vBox.hidden = false;
        var vGrid = $("#detailVerificationGrid");
        if (vGrid) vGrid.innerHTML = verificationRowsHTML(detailV);
      } else {
        vBox.hidden = true;
      }
    }

    /* Live Showcase box (hidden for regular listings) */
    var box = $("#detailShowcase");
    if (t.case_study) {
      box.hidden = false;
      $("#detailServer").textContent = (t.server_info_name || "—") + (t.server_version ? " · v" + t.server_version : "");
      $("#detailProtocol").textContent = "MCP protocol " + (t.protocol_version || "—") + " · " + (t.tool_count || 0) + " tools · " + (t.published_platform || "Kakao PlayMCP");
      $("#detailTools").textContent = (t.tools_listed || []).join(", ");
      $("#detailVerification").textContent = t.verification_note || "Verified live: MCP initialize + tools/list HTTP 200 on " + t.last_verified + ".";
      } else {
      box.hidden = true;
    }

    var localeFact = $("#detailLocaleFact");
    if (t.locale_note) { localeFact.hidden = false; $("#detailLocale").textContent = t.locale_note; }
    else { localeFact.hidden = true; }

    var off = $("#detailOfficial");
    off.href = t.official_url;
    off.setAttribute("data-tool", t.id);
    off.setAttribute("data-outbound", "official");
    off.setAttribute("aria-label", (t.mcp_endpoint ? "Open MCP endpoint for " : "Open official page for ") + t.name);
    $("#detailOfficialLabel").textContent = t.mcp_endpoint ? "MCP endpoint" : "Official page";

    var home = $("#detailHomepage");
    if (t.homepage_url) { home.hidden = false; home.href = t.homepage_url; home.setAttribute("data-tool", t.id); home.setAttribute("data-outbound", "homepage"); }
    else { home.hidden = true; home.removeAttribute("href"); }

    var repo = $("#detailRepo");
    if (t.repo_url) { repo.hidden = false; repo.href = t.repo_url; repo.setAttribute("data-tool", t.id); repo.setAttribute("data-outbound", "repo"); }
    else { repo.hidden = true; repo.removeAttribute("href"); }

    /* Affiliate slot: only rendered when data has a real approved affiliate_url (all null today) */
    var aff = $("#detailAffiliate");
    var affNote = $("#detailAffiliateNote");
    if (t.affiliate_url) {
      aff.hidden = false;
      aff.href = t.affiliate_url;
      aff.setAttribute("rel", "sponsored noopener noreferrer");
      aff.setAttribute("data-tool", t.id);
      aff.setAttribute("data-outbound", "affiliate");
      affNote.hidden = false;
      affNote.textContent = "Disclosure: " + (CFG.AFFILIATE_DISCLOSURE || "Affiliate link — Plainstack may earn a commission at no extra cost to you.");
    } else {
      aff.hidden = true;
      aff.removeAttribute("href");
      affNote.hidden = true;
      affNote.textContent = "";
    }

    var note = t._extra
      ? (t.source === "community"
        ? 'Community listing — submitted by its maker via + Submit free on ' + esc(t.last_verified) + ' · Listing ID: <code id="detailId" style="font-family:var(--mono);font-size:11.5px">' + esc(t.id) + '</code>'
        : 'New listing added via the Plainstack intake on ' + esc(t.last_verified) + ' · Listing ID: <code id="detailId" style="font-family:var(--mono);font-size:11.5px">' + esc(t.id) + '</code>')
      : t.mcp_endpoint
      ? 'MCP endpoint verified: <strong>initialize + tools/list HTTP 200</strong> on ' + esc(t.last_verified) + ' · ' + esc(t.tool_count || 0) + ' tools listed · Listing ID: <code id="detailId" style="font-family:var(--mono);font-size:11.5px">' + esc(t.id) + '</code>'
      : 'Link verified HTTP 200 on ' + esc(t.last_verified) + ' · Listing ID: <code id="detailId" style="font-family:var(--mono);font-size:11.5px">' + esc(t.id) + '</code>';
    $("#detailNoteText").innerHTML = note;

    var pageLink = $("#detailPage");
    if (pageLink) { pageLink.href = "/tools/" + encodeURIComponent(t.id); pageLink.setAttribute("data-tool", t.id); }
    $("#detailCopy").onclick = function () { copyShareLink(t.id); };
    if (pushHash) {
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search + "#tool/" + t.id); } catch (e) {}
    }
    /* Listed on Plainstack badge — small copy / Share on X row below the actions */
    var badgeRow = $("#detailBadgeRow");
    if (badgeRow) {
      var badgeBase = (typeof CFG.BADGE_API === "string") ? CFG.BADGE_API.trim() : "";
      if (isConfigured(badgeBase) && t.id) {
        var badgeUrl = badgeBase.replace(/\/+$/, "") + "/" + encodeURIComponent(t.id) + ".svg";
        var siteBase = (CFG.SITE_URL ? String(CFG.SITE_URL) : window.location.origin).replace(/\/+$/, "");
        var badgeHref = siteBase + "/?utm_source=badge&utm_medium=referral&utm_campaign=tool_badge#tool/" + t.id;
        var badgeMd = "[![Listed on Plainstack](" + badgeUrl + ")](" + badgeHref + ")";
        var badgeHtmlSnip = '<a href="' + badgeHref + '" target="_blank" rel="noopener">\n  <img src="' + badgeUrl + '" alt="Listed on Plainstack — verified MCP servers &amp; AI skills directory" width="220" height="56" loading="lazy">\n</a>';
        $("#detailBadgeMd").onclick = function () { copyToClipboard(badgeMd, function () { toast("Markdown badge copied"); }); };
        $("#detailBadgeHtml").onclick = function () { copyToClipboard(badgeHtmlSnip, function () { toast("HTML badge copied"); }); };
        var shareText = "Just listed " + t.name + " on Plainstack — a no-jargon directory of MCP servers & AI skills. #AI #MCP";
        var shareHref = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(shareText) + "&url=" + encodeURIComponent(siteBase + "/?utm_source=x_share&utm_medium=social&utm_campaign=tool_badge#tool/" + t.id);
        $("#detailBadgeX").href = shareHref;
        badgeRow.hidden = false;
      } else {
        badgeRow.hidden = true;
      }
    }
    /* v21 — the paid upsell moved to the footer; the modal now points at the free waitlist */
    var detailUpsell = $("#detailUpsell");
    if (detailUpsell) {
      detailUpsell.hidden = !isConfigured(CFG.WAITLIST_API);
    }

    renderInstall(t);
    openModal("detail");
    track("detail_open", { tool: t.id, showcase: !!t.case_study });
  }

  /* ---------------- Setup & config block (detail modal) ----------------
     Only verified remote MCP endpoints get a ready-to-paste JSON snippet.
     Every other listing falls back to an honest "View official setup" tab —
     no install command is ever guessed. */
  var installState = { toolId: null, tab: "official", snippets: {}, docsUrl: "" };
  function plainstackMcpConfig() {
    var url = (CFG.PLAINSTACK_MCP && CFG.PLAINSTACK_MCP.url) ? String(CFG.PLAINSTACK_MCP.url) : "https://api.hancum.com/api/plainstack/mcp";
    var obj = { mcpServers: {} };
    obj.mcpServers.plainstack = { type: "http", url: url };
    return JSON.stringify(obj, null, 2);
  }
  function snippetFor(tab, key, url) {
    var obj = { mcpServers: {} };
    if (tab === "claude-desktop") obj.mcpServers[key] = { command: "npx", args: ["-y", "mcp-remote", url] };
    else if (tab === "cursor") obj.mcpServers[key] = { url: url };
    else obj.mcpServers[key] = { type: "http", url: url };
    return JSON.stringify(obj, null, 2);
  }
  function applyInstallTab(tabKey) {
    installState.tab = tabKey;
    var codeEl = $("#detailInstallCode");
    if (codeEl) codeEl.textContent = installState.snippets[tabKey] || "";
    $$("[data-install-tab]").forEach(function (b) {
      var on = b.getAttribute("data-install-tab") === tabKey;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }
  function renderInstall(t) {
    var section = $("#detailInstall");
    if (!section) return;
    var tabsEl = $("#detailInstallTabs"), noteEl = $("#detailInstallNote"), copyBtn = $("#detailInstallCopy"), docs = $("#detailInstallDocs"), badge = $("#detailInstallBadge");
    var url = (typeof t.mcp_endpoint === "string" && /^https:\/\/\S+$/i.test(t.mcp_endpoint.trim())) ? t.mcp_endpoint.trim() : "";
    var docsUrl = t.official_url || t.repo_url || "";
    installState = { toolId: t.id, tab: "official", snippets: {}, docsUrl: docsUrl };
    var tabs = [];
    if (url) {
      var key = String(t.id || "tool").replace(/[^A-Za-z0-9._-]/g, "") || "tool";
      installState.snippets["cursor"] = snippetFor("cursor", key, url);
      installState.snippets["claude-desktop"] = snippetFor("claude-desktop", key, url);
      installState.snippets["generic"] = snippetFor("generic", key, url);
      installState.tab = "cursor";
      installState.docsUrl = t.official_url || url;
      tabs = [["cursor", "Cursor"], ["claude-desktop", "Claude Desktop"], ["generic", "Generic MCP"]];
      if (badge) badge.hidden = false;
      if (noteEl) noteEl.textContent = "Remote endpoint verified live " + (t.last_verified || LAST_CHECKED) + " (initialize + tools/list). Inspect any command or URL before you connect.";
      if (copyBtn) { copyBtn.hidden = false; copyBtn.textContent = "Copy config"; }
      if (docs) { docs.hidden = false; docs.href = installState.docsUrl; docs.textContent = "View official setup ↗"; }
    } else {
      installState.snippets["official"] = "# Plainstack has not verified a ready-to-paste config for this tool yet.\n# Setup steps differ by client and account — follow the vendor's guide:\n# " + (docsUrl || "official page");
      tabs = [["official", "View official setup"]];
      installState.tab = "official";
      if (badge) badge.hidden = true;
      if (noteEl) noteEl.textContent = "No verified config snippet yet — the official setup guide has the current steps.";
      if (copyBtn) { copyBtn.hidden = false; copyBtn.textContent = "Copy setup link"; }
      if (docs) { docs.hidden = !docsUrl; if (docsUrl) docs.href = docsUrl; docs.textContent = "View official setup ↗"; }
    }
    if (tabsEl) {
      tabsEl.innerHTML = tabs.map(function (tb) {
        var active = tb[0] === installState.tab;
        return '<button class="install-tab' + (active ? " is-active" : "") + '" type="button" role="tab" data-install-tab="' + esc(tb[0]) + '" aria-selected="' + (active ? "true" : "false") + '">' + esc(tb[1]) + '</button>';
      }).join("");
    }
    applyInstallTab(installState.tab);
    section.hidden = false;
  }

  function copyToClipboard(text, done, fail) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done, fail); });
    } else { fallbackCopy(text, done, fail); }
  }
  function fallbackCopy(text, done, fail) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { if (fail) fail(); else toast("Copy failed — select the text manually"); }
    document.body.removeChild(ta);
  }
  function copyShareLink(id) {
    var url = window.location.origin + window.location.pathname + "#tool/" + id;
    copyToClipboard(url, function () { toast("Share link copied"); });
  }

  /* ---------------- Campaign line used in drafts ---------------- */
  function campaignLine() {
    var u = (UTM && UTM.get) ? UTM.get() : {};
    var keys = Object.keys(u).filter(function (k) { return /^utm_/.test(k) && u[k]; });
    if (!keys.length) return "";
    return "Campaign: " + keys.map(function (k) { return k + "=" + u[k]; }).join(", ") + "\n";
  }
  function mailtoHref(subject, body) {
    var to = CFG.CONTACT_EMAIL && String(CFG.CONTACT_EMAIL).indexOf("@") > 0 ? CFG.CONTACT_EMAIL : "";
    return "mailto:" + encodeURIComponent(to) + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  }
  function showMailto(linkEl, subject, body) {
    linkEl.hidden = false;
    linkEl.href = mailtoHref(subject, body);
  }

  /* ---------------- Validation helpers ---------------- */
  function setFieldError(errId, inputEl, msg) {
    var err = $("#" + errId);
    if (err) { err.textContent = msg || ""; err.classList.toggle("show", !!msg); }
    if (inputEl) {
      if (msg) inputEl.setAttribute("aria-invalid", "true"); else inputEl.removeAttribute("aria-invalid");
    }
  }
  function validUrl(v) {
    try { var u = new URL(v); return u.protocol === "http:" || u.protocol === "https:"; } catch (e) { return false; }
  }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }

  function validateSubmit() {
    var ok = true; var first = null;
    var name = $("#subName"), url = $("#subUrl"), desc = $("#subDesc"), email = $("#subEmail"), agree = $("#subAgree");
    if (name.value.trim().length < 2) { setFieldError("errName", name, "Enter the tool name (at least 2 characters)."); ok = false; first = first || name; }
    else setFieldError("errName", name, "");
    if (!validUrl(url.value.trim())) { setFieldError("errUrl", url, "Enter a full http:// or https:// URL."); ok = false; first = first || url; }
    else setFieldError("errUrl", url, "");
    if (desc.value.trim().length < 20) { setFieldError("errDesc", desc, "Describe the workflow in at least 20 characters."); ok = false; first = first || desc; }
    else setFieldError("errDesc", desc, "");
    if (!validEmail(email.value.trim())) { setFieldError("errEmail", email, "Enter a valid email address so we can send the payment link."); ok = false; first = first || email; }
    else setFieldError("errEmail", email, "");
    if (!agree.checked) { setFieldError("errAgree", agree, "Please confirm this is your tool or you are authorized to submit it."); ok = false; first = first || agree; }
    else setFieldError("errAgree", agree, "");
    if (first) { try { first.focus(); } catch (e) {} }
    return ok;
  }

  function validateSponsor() {
    var ok = true; var first = null;
    var name = $("#spName"), url = $("#spUrl"), text = $("#spText"), email = $("#spEmail"), agree = $("#spAgree");
    if (name.value.trim().length < 2) { setFieldError("errSpName", name, "Enter the brand or tool name."); ok = false; first = first || name; }
    else setFieldError("errSpName", name, "");
    if (!validUrl(url.value.trim())) { setFieldError("errSpUrl", url, "Enter a full http:// or https:// URL."); ok = false; first = first || url; }
    else setFieldError("errSpUrl", url, "");
    if (text.value.trim().length < 10) { setFieldError("errSpText", text, "Write a banner line of at least 10 characters (max 90)."); ok = false; first = first || text; }
    else setFieldError("errSpText", text, "");
    if (!validEmail(email.value.trim())) { setFieldError("errSpEmail", email, "Enter a valid contact email address."); ok = false; first = first || email; }
    else setFieldError("errSpEmail", email, "");
    if (!agree.checked) { setFieldError("errSpAgree", agree, "Please confirm you understand this is a paid sponsor slot ($299/mo launch price)."); ok = false; first = first || agree; }
    else setFieldError("errSpAgree", agree, "");
    if (first) { try { first.focus(); } catch (e) {} }
    return ok;
  }

  /* ---------------- Submit / Get Featured modal ---------------- */
  function selectTab(which) {
    var free = which !== "featured";
    currentPlan = free ? "free" : "featured";
    $("#tabFree").setAttribute("aria-selected", free ? "true" : "false");
    $("#tabFeatured").setAttribute("aria-selected", free ? "false" : "true");
    $("#panelFree").hidden = !free;
    $("#panelFeatured").hidden = free;
    var label = $("#submitFormLabel");
    if (label) label.textContent = free
      ? "Draft your submission — Free Listing ($0)"
      : "Draft your Featured Spot application — $49/mo (regular $99/mo)";
    var btn = $("#submitDraftBtn");
    if (btn) btn.textContent = free ? "Copy submission draft" : "Copy Featured application draft";
    var hint = $("#submitHint");
    if (hint) hint.textContent = free
      ? "Free Listing is $0 — no account and no payment needed."
      : (isConfigured(CFG.CHECKOUT_URL_FEATURED)
          ? "Featured Spot is a paid placement ($49/mo launch price). Secure checkout opens in a new tab."
          : "Featured Spot is a paid placement ($49/mo launch price). No card is charged today.");
    refreshCheckoutUi();
  }

  function buildSubmitDraft() {
    var name = $("#subName").value.trim();
    var url = $("#subUrl").value.trim();
    var cat = $("#subCategory").value;
    var pricing = $("#subPricing").value;
    var desc = $("#subDesc").value.trim();
    var email = $("#subEmail").value.trim();
    var featured = currentPlan === "featured";
    var p = CFG.PRICES || {};
    var fl = p.FEATURED_LAUNCH || 49, fr = p.FEATURED_REGULAR || 99;
    var head = featured
      ? "Plainstack — Featured Spot application ($" + fl + "/mo launch price, regular $" + fr + "/mo)"
      : "Plainstack — Free Listing submission ($0)";
    return head + "\n\n" +
      "Plan: " + (featured ? "Featured Spot — $" + fl + "/mo" : "Free Listing — $0") + "\n" +
      "Tool name: " + name + "\n" +
      "Official URL: " + url + "\n" +
      "Category: " + cat + "\n" +
      "Pricing model: " + pricing + "\n" +
      "Description: " + desc + "\n" +
      "Contact email: " + email + "\n" +
      campaignLine() +
      "\nI confirm the link above is live and is the official site or repository, and that I am authorized to submit this tool.\n" +
      (featured ? "\nPayment link: please email me a secure checkout link for the Featured Spot ($" + fl + "/mo).\n" : "");
  }

  function pendingCheckout(plan, draft, statusEl, mailtoEl, toastPrefix) {
    var p = CFG.PRICES || {};
    var fl = p.FEATURED_LAUNCH || 49, sl = p.SPONSOR_LAUNCH || 299;
    copyToClipboard(draft, function () { toast(toastPrefix + " — application draft copied"); }, function () { toast(toastPrefix + " — copy the draft below"); });
    if (mailtoEl) showMailto(mailtoEl, plan === "sponsor" ? "Plainstack Sponsor Slot application — $" + sl + "/mo" : "Plainstack Featured Spot application — $" + fl + "/mo", draft);
    if (statusEl) {
      statusEl.textContent = "Payments launching soon — your draft is copied and ready to email.";
      statusEl.classList.add("is-pending");
    }
    var store = plan === "sponsor" ? "pending_sponsor" : "pending_featured";
    try { window.sessionStorage.setItem("plainstack-" + store, draft); } catch (e) {}
    track("checkout_pending_click", { plan: plan });
  }

  function openLiveCheckout(url, plan, statusEl) {
    var tagged = url;
    try { tagged = UTM && UTM.toSite ? UTM.toSite(url) : url; } catch (e) {}
    if (statusEl) { statusEl.textContent = "Opening secure checkout…"; statusEl.classList.remove("is-pending"); }
    track("checkout_redirect", { plan: plan });
    window.open(tagged, "_blank", "noopener");
  }

  function runConfiguredCheckout(plan, draft, statusEl, mailtoEl, toastPrefix) {
    var url = checkoutUrlFor(plan);
    if (isConfigured(url)) {
      openLiveCheckout(url, plan, statusEl);
      return;
    }
    pendingCheckout(plan, draft, statusEl, mailtoEl, toastPrefix);
  }

  /* ---------------- Sponsorship modal ---------------- */
  function buildSponsorDraft() {
    var p = CFG.PRICES || {};
    var sl = p.SPONSOR_LAUNCH || 299, sr = p.SPONSOR_REGULAR || 499;
    return "Plainstack — Sponsor Slot application (top banner)\n\n" +
      "Plan: Site Sponsor — Top banner — $" + sl + "/mo launch price (regular $" + sr + "/mo)\n" +
      "Placement: banner above the directory grid on the home page and all static collection pages\n" +
      "Slots at launch: 1\n" +
      "Brand / tool name: " + $("#spName").value.trim() + "\n" +
      "Destination URL: " + $("#spUrl").value.trim() + "\n" +
      "Banner line: " + $("#spText").value.trim() + "\n" +
      "Contact email: " + $("#spEmail").value.trim() + "\n" +
      campaignLine() +
      "\nI understand this is a paid sponsorship slot ($" + sl + "/mo launch price) and placements are limited to 1 slot.\n" +
      "\nPayment link: please email me a secure payment link for the Sponsor Slot ($" + sl + "/mo).\n";
  }

  /* ---------------- Free self-submit — 3-minute listing ($0) ---------------- */
  var freeSubmit = { submitting: false, last: null };

  function fsUpdateCount() {
    var desc = $("#fsDesc"), count = $("#fsDescCount");
    if (!desc || !count) return;
    var n = desc.value.length;
    count.textContent = n + " / 300";
    count.classList.toggle("over", n > 300);
  }

  function parseFreeTags(raw) {
    return String(raw || "").split(/[,\n]/).map(function (t) { return t.trim().replace(/^[#.]+/, "").toLowerCase(); }).filter(Boolean);
  }

  function fsShowError(msg) {
    var box = $("#fsError");
    if (!box) return;
    box.textContent = msg || "";
    box.classList.toggle("show", !!msg);
  }

  function clearFreeForm() {
    ["fsName", "fsUrl", "fsTags", "fsDesc", "fsHp"].forEach(function (id) { var el = $("#" + id); if (el) el.value = ""; });
    var cat = $("#fsCategory"); if (cat) cat.value = "";
    [["errFsName", "fsName"], ["errFsUrl", "fsUrl"], ["errFsCategory", "fsCategory"], ["errFsDesc", "fsDesc"], ["errFsTags", "fsTags"]].forEach(function (pair) { setFieldError(pair[0], $("#" + pair[1]), ""); });
    fsShowError("");
    fsUpdateCount();
  }

  function resetFreeSubmitForm(clearValues) {
    var form = $("#freeSubmitForm"), success = $("#freeSubmitSuccess");
    if (!form || !success) return;
    form.hidden = false;
    success.hidden = true;
    freeSubmit.submitting = false;
    var btn = $("#freeSubmitBtn");
    if (btn) { btn.disabled = false; btn.textContent = "Submit free — $0"; }
    if (clearValues) { freeSubmit.last = null; clearFreeForm(); }
    fsShowError("");
  }

  function openFreeSubmit() {
    if (activeModal && activeModal !== "free") closeModal();
    resetFreeSubmitForm(true);
    openModal("free");
    track("submit_open", {});
    var name = $("#fsName");
    if (name) setTimeout(function () { try { name.focus(); } catch (e) {} }, 30);
  }

  function validateFreeSubmit() {
    var ok = true, first = null;
    var name = $("#fsName"), url = $("#fsUrl"), cat = $("#fsCategory"), desc = $("#fsDesc"), tags = $("#fsTags");
    var nameVal = name.value.trim();
    if (nameVal.length < 2 || nameVal.length > 80) { setFieldError("errFsName", name, "Enter the tool name (2–80 characters)."); ok = false; first = first || name; }
    else setFieldError("errFsName", name, "");
    var urlVal = url.value.trim();
    var urlOk = false;
    try { var u = new URL(urlVal); urlOk = u.protocol === "https:" && !!u.hostname; } catch (e) { urlOk = false; }
    if (!urlVal) { setFieldError("errFsUrl", url, "Enter the tool's official website or repo URL."); ok = false; first = first || url; }
    else if (!/^https:\/\//i.test(urlVal) || !urlOk) { setFieldError("errFsUrl", url, "Use a full https:// URL (plain http is not accepted)."); ok = false; first = first || url; }
    else setFieldError("errFsUrl", url, "");
    if (!cat.value) { setFieldError("errFsCategory", cat, "Choose the best-fit category."); ok = false; first = first || cat; }
    else setFieldError("errFsCategory", cat, "");
    var descVal = desc.value.trim();
    if (descVal.length < 20) { setFieldError("errFsDesc", desc, "Describe what the tool helps users finish (at least 20 characters)."); ok = false; first = first || desc; }
    else if (descVal.length > 300) { setFieldError("errFsDesc", desc, "Keep the description to 300 characters or fewer."); ok = false; first = first || desc; }
    else setFieldError("errFsDesc", desc, "");
    var tagList = parseFreeTags(tags.value);
    if (tagList.length > 8) { setFieldError("errFsTags", tags, "Add up to 8 tags."); ok = false; first = first || tags; }
    else if (tagList.some(function (t) { return t.length > 30; })) { setFieldError("errFsTags", tags, "Each tag must be 30 characters or fewer."); ok = false; first = first || tags; }
    else setFieldError("errFsTags", tags, "");
    if (first) { try { first.focus(); } catch (e) {} }
    return ok;
  }

  function freeSubmitPayload() {
    return {
      name: $("#fsName").value.trim(),
      url: $("#fsUrl").value.trim(),
      category: $("#fsCategory").value,
      description: $("#fsDesc").value.trim(),
      tags: parseFreeTags($("#fsTags").value),
      hp_field: $("#fsHp") ? $("#fsHp").value : ""
    };
  }

  function submitFreeForm(e) {
    if (e) e.preventDefault();
    if (freeSubmit.submitting) return;
    fsShowError("");
    if (!validateFreeSubmit()) { toast("Fix the highlighted fields first"); return; }
    var api = (typeof CFG.SUBMIT_API === "string") ? CFG.SUBMIT_API.trim() : "";
    if (!isConfigured(api)) { fsShowError("Free submit is not switched on right now. Please try again later."); return; }
    var btn = $("#freeSubmitBtn");
    var payload = freeSubmitPayload();
    freeSubmit.submitting = true;
    if (btn) { btn.disabled = true; btn.textContent = "Listing…"; }
    track("free_submit_attempt", {});
    var timeoutMs = Math.max(2000, parseInt(CFG.SUBMIT_TIMEOUT_MS, 10) || 15000);
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs);
    fetch(api, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "omit",
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.text().then(function (text) {
        var body = null;
        try { body = JSON.parse(text); } catch (err) { body = null; }
        return { status: r.status, body: body };
      });
    }).then(function (res) {
      clearTimeout(timer);
      freeSubmit.submitting = false;
      if (btn) { btn.disabled = false; btn.textContent = "Submit free — $0"; }
      var body = res.body || {};
      if (res.status === 200 && body.ok && body.tool_id) { showFreeSuccess(body); return; }
      if (res.status === 200 && body.ok) { showFreeSuccess({ name: payload.name }); return; }
      var msg = body.message || ("Submission failed (HTTP " + res.status + "). Please try again.");
      var fieldMap = { name: ["errFsName", "fsName"], url: ["errFsUrl", "fsUrl"], category: ["errFsCategory", "fsCategory"], description: ["errFsDesc", "fsDesc"], tags: ["errFsTags", "fsTags"] };
      if (body.field && fieldMap[body.field]) {
        var f = fieldMap[body.field];
        setFieldError(f[0], $("#" + f[1]), msg);
        try { $("#" + f[1]).focus(); } catch (err2) {}
        toast("Check the highlighted field");
      } else {
        fsShowError(msg);
      }
      track("free_submit_error", { status: res.status, error: body.error || "", reason: body.reason || "" });
    }).catch(function (err) {
      clearTimeout(timer);
      freeSubmit.submitting = false;
      if (btn) { btn.disabled = false; btn.textContent = "Submit free — $0"; }
      var aborted = err && err.name === "AbortError";
      fsShowError(aborted ? "The request timed out. Please try again." : "Could not reach the Plainstack API. Check your connection and try again.");
      track("free_submit_error", { status: 0, error: aborted ? "timeout" : "network", reason: "" });
    });
  }

  function showFreeSuccess(data) {
    freeSubmit.last = data;
    var form = $("#freeSubmitForm"), success = $("#freeSubmitSuccess");
    form.hidden = true;
    success.hidden = false;
    var name = (data.name || ($("#fsName") ? $("#fsName").value.trim() : "")) || "Your tool";
    $("#fsSuccessTitle").textContent = name + " is listed on Plainstack";
    var hasTool = !!(data.tool_id && data.badge_svg_url);
    var img = $("#fsBadgeImg");
    if (hasTool) { img.src = data.badge_svg_url; img.alt = "Listed on Plainstack — " + name; }
    $("#fsBadgeMd").textContent = data.badge_markdown || "";
    $("#fsBadgeHtml").textContent = data.badge_html || "";
    var share = $("#fsShareX");
    if (data.x_share_url) { share.href = data.x_share_url; share.hidden = false; } else { share.hidden = true; }
    $("#fsListingUrl").textContent = data.listing_url || window.location.href;
    var viewBtn = $("#fsViewListing");
    viewBtn.hidden = !hasTool;
    viewBtn.onclick = function () { closeModal(); openMyListing(data.tool_id); };
    track("submit_done", { tool: data.tool_id || "" });
    if (hasTool) {
      try { loadExtraTools(); } catch (e) {}
    }
  }

  function openMyListing(id) {
    if (!id) return;
    if (byId[id]) { openDetail(id, true); return; }
    loadExtraTools().then(function () {
      if (byId[id]) openDetail(id, true);
      else toast("Your listing is saved — refresh to see it in the directory");
    });
  }

  /* ---------------- Wiring ---------------- */
  /* ================================================================
     v21 — Verification & monitoring waitlist (free, no payment)
     POST CFG.WAITLIST_API {email, tool_url?, reason?} → data/plainstack_waitlist.json
     The public API never returns other people's data; only the total shows in stats.
     ================================================================ */
  var waitlist = { submitting: false, last: null };
  function wlShowError(msg) { var el = $("#wlError"); if (el) { el.textContent = msg || ""; el.classList.toggle("show", !!msg); } }
  function waitlistReady() {
    var api = (typeof CFG.WAITLIST_API === "string") ? CFG.WAITLIST_API.trim() : "";
    return isConfigured(api) ? api : "";
  }
  function openWaitlist() {
    var form = $("#waitlistForm"), success = $("#waitlistSuccess");
    if (!form || !waitlistReady()) { toast("The waitlist is not available right now"); return; }
    /* v21 — opened from the detail modal: close that first so Escape/close always leaves a clean page */
    if (activeModal && activeModal !== "waitlist") closeModal();
    form.hidden = false; success.hidden = true;
    wlShowError("");
    openModal("waitlist");
    track("waitlist_open", {});
    setTimeout(function () { try { $("#wlEmail").focus(); } catch (e) {} }, 40);
  }
  function submitWaitlistForm(e) {
    e.preventDefault();
    if (waitlist.submitting) return;
    var api = waitlistReady();
    if (!api) return;
    var email = ($("#wlEmail").value || "").trim();
    var toolUrl = ($("#wlToolUrl").value || "").trim();
    var reason = ($("#wlReason").value || "").trim();
    var hp = ($("#wlHp").value || "").trim();
    wlShowError("");
    if (!validEmail(email)) { wlShowError("Enter a valid email address."); try { $("#wlEmail").focus(); } catch (err) {} return; }
    if (toolUrl && !/^https:\/\/\S+$/i.test(toolUrl)) { wlShowError("The tool URL must start with https://"); try { $("#wlToolUrl").focus(); } catch (err) {} return; }
    var btn = $("#waitlistBtn");
    waitlist.submitting = true;
    if (btn) { btn.disabled = true; btn.textContent = "Joining…"; }
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, Math.max(1000, parseInt(CFG.WAITLIST_TIMEOUT_MS, 10) || 10000));
    fetch(api, {
      method: "POST", credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, tool_url: toolUrl, reason: reason, hp_field: hp }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
    }).then(function (res) {
      clearTimeout(timer);
      waitlist.submitting = false;
      if (btn) { btn.disabled = false; btn.textContent = "Join the waitlist — free"; }
      if (!res.ok || !res.body || res.body.ok !== true) {
        wlShowError((res.body && res.body.message) || "Something went wrong. Please try again in a moment.");
        return;
      }
      waitlist.last = res.body;
      var form = $("#waitlistForm"), success = $("#waitlistSuccess");
      form.hidden = true; success.hidden = false;
      var title = $("#wlSuccessTitle"), lede = $("#wlSuccessLede");
      if (res.body.status === "already_joined") {
        if (title) title.textContent = "You are already on the list";
        if (lede) lede.textContent = "This email is already on the waitlist. No payment was taken — nothing else to do.";
      } else {
        if (title) title.textContent = "You are on the waitlist";
        if (lede) lede.textContent = res.body.message || "No payment was taken — we will email you when the 24/7 health check and verified badge open.";
      }
      track("waitlist_done", { status: res.body.status || "joined" });
    }).catch(function (err) {
      clearTimeout(timer);
      waitlist.submitting = false;
      if (btn) { btn.disabled = false; btn.textContent = "Join the waitlist — free"; }
      wlShowError("Could not reach the waitlist right now. Please try again in a moment.");
      console.warn("[Plainstack] waitlist failed (" + ((err && err.message) || err) + ")");
    });
  }

  function wire() {
    // Search
    var search = $("#searchInput");
    var heroForm = $("#heroSearchForm");
    var heroQ = $("#heroQ");
    var debounce;
    function syncSearchInputs(q) {
      state.q = q || "";
      if (search.value !== state.q) search.value = state.q;
      if (heroQ && heroQ.value !== state.q) heroQ.value = state.q;
      $("#searchField").classList.toggle("has-value", !!state.q);
      if (heroForm) heroForm.classList.toggle("has-value", !!state.q);
      if (!state.q) state._heroJumped = false;
    }
    function scrollBrowseIntoView() {
      var b = $("#browse");
      if (b && b.scrollIntoView) b.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function focusToolbarSearch() {
      try { search.focus({ preventScroll: true }); } catch (e) { try { search.focus(); } catch (e2) {} }
      try { var n = search.value.length; search.setSelectionRange(n, n); } catch (e) {}
    }
    search.addEventListener("input", function () {
      clearTimeout(debounce);
      if (heroQ) heroQ.value = search.value;
      if (heroForm) heroForm.classList.toggle("has-value", !!search.value);
      $("#searchField").classList.toggle("has-value", !!search.value);
      debounce = setTimeout(function () { state.q = search.value.trim(); render(); queueSearchEvent(state.q, state.lastCount); }, 90);
    });
    $("#searchClear").addEventListener("click", function () {
      clearTimeout(debounce); syncSearchInputs(""); render(); search.focus();
    });
    if (heroQ && heroForm) {
      var heroDebounce;
      heroQ.addEventListener("input", function () {
        clearTimeout(heroDebounce);
        heroForm.classList.toggle("has-value", !!heroQ.value);
        heroDebounce = setTimeout(function () {
          var q = heroQ.value.trim();
          var was = state.q;
          syncSearchInputs(q);
          render();
          queueSearchEvent(state.q, state.lastCount);
          /* First keystroke in the hero box: glide down to the directory and hand typing over to the sticky toolbar search. */
          if (q && !was && !state._heroJumped) {
            state._heroJumped = true;
            scrollBrowseIntoView();
            focusToolbarSearch();
          }
        }, 90);
      });
      heroForm.addEventListener("submit", function (e) {
        e.preventDefault();
        clearTimeout(heroDebounce);
        syncSearchInputs(heroQ.value.trim());
        render();
        queueSearchEvent(state.q, state.lastCount);
        scrollBrowseIntoView();
        focusToolbarSearch();
      });
    }
    $("#sortSelect").addEventListener("change", function (e) { state.sort = e.target.value; render(); });

    /* Layout toggle: card grid <-> compact list (remembered in localStorage) */
    var viewGridBtn = $("#viewGrid"), viewListBtn = $("#viewList");
    function applyView(v) {
      state.view = v === "list" ? "list" : "grid";
      var grid = $("#toolGrid");
      if (grid) grid.classList.toggle("is-list", state.view === "list");
      if (viewGridBtn) viewGridBtn.setAttribute("aria-pressed", state.view === "grid" ? "true" : "false");
      if (viewListBtn) viewListBtn.setAttribute("aria-pressed", state.view === "list" ? "true" : "false");
      try { localStorage.setItem("plainstack-view", state.view); } catch (e) {}
    }
    if (viewGridBtn) viewGridBtn.addEventListener("click", function () { applyView("grid"); track("view_toggle", { view: "grid" }); });
    if (viewListBtn) viewListBtn.addEventListener("click", function () { applyView("list"); track("view_toggle", { view: "list" }); });
    var storedView = null;
    try { storedView = localStorage.getItem("plainstack-view"); } catch (e) {}
    applyView(storedView === "list" ? "list" : "grid");

    /* Showcase: collapsed to 3 cards by default, expandable */
    var showcaseToggle = $("#showcaseToggle");
    if (showcaseToggle) {
      showcaseToggle.addEventListener("click", function () {
        var sec = $("#showcase");
        if (!sec) return;
        var collapsed = sec.classList.toggle("is-collapsed");
        showcaseToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
        var n = sec.querySelectorAll("#showcaseGrid .card").length || 7;
        showcaseToggle.textContent = collapsed ? "Show all " + n + " servers ↓" : "Show fewer ↑";
      });
    }

    /* Logo fallback: if a static logo file is missing, show the letter monogram instead (no broken image icon) */
    document.addEventListener("error", function (e) {
      var img = e.target;
      if (img && img.tagName === "IMG" && img.closest) {
        var box = img.closest(".card-logo");
        if (box) { box.classList.add("is-letter"); img.style.display = "none"; }
      }
    }, true);

    // Delegated clicks
    document.addEventListener("click", function (e) {
      var out = e.target.closest("[data-outbound]");
      if (out) {
        var href = out.getAttribute("href");
        if (href && href !== "#") {
          var toolId = out.getAttribute("data-tool") || "";
          var kind = out.getAttribute("data-outbound");
          track("tool_click", { tool: toolId, kind: kind });
          var tagged = outboundTag(href, toolId);
          if (tagged !== href) {
            e.preventDefault();
            try { window.open(tagged, "_blank", "noopener"); } catch (err) {}
          }
        }
        return;
      }
      var pill = e.target.closest("[data-facet]");
      if (pill) {
        var facet = pill.getAttribute("data-facet");
        var val = pill.getAttribute("data-value");
        var set = state[facet];
        if (!set) return;
        if (set.has(val)) set.delete(val); else set.add(val);
        pill.setAttribute("aria-pressed", set.has(val) ? "true" : "false");
        track("filter_toggle", { facet: facet, value: val, on: set.has(val) });
        render();
        return;
      }
      var cat = e.target.closest("[data-cat]");
      if (cat) {
        var c = cat.getAttribute("data-cat");
        if (c === "__all") state.categories.clear();
        else if (state.categories.has(c)) state.categories.delete(c); else state.categories.add(c);
        renderCategoryChips();
        render();
        return;
      }
      var clear = e.target.closest("[data-clear]");
      if (clear) {
        var kind2 = clear.getAttribute("data-clear");
        if (kind2 === "q") { state.q = ""; search.value = ""; $("#searchField").classList.remove("has-value"); if ($("#heroQ")) $("#heroQ").value = ""; if ($("#heroSearchForm")) $("#heroSearchForm").classList.remove("has-value"); state._heroJumped = false; }
        else if (kind2 === "category") { state.categories.delete(clear.getAttribute("data-value")); renderCategoryChips(); }
        else if (kind2 === "difficulty" || kind2 === "pricing" || kind2 === "showcase") {
          var f = kind2; var v = clear.getAttribute("data-value"); state[f].delete(v);
          $$("[data-facet='" + f + "']").forEach(function (b) { if (b.getAttribute("data-value") === v) b.setAttribute("aria-pressed", "false"); });
        } else if (kind2 === "client") {
          state.clients.delete(clear.getAttribute("data-value")); renderClientOptions();
        }
        render();
        return;
      }
      if (e.target.id === "clearAllBtn" || e.target.id === "emptyClear") { clearAll(); return; }
      var card = e.target.closest(".card");
      if (card) { openDetail(card.getAttribute("data-id"), true); return; }
      var sponsorOpener = e.target.closest("[data-open-sponsor]");
      if (sponsorOpener) { openModal("sponsor"); track("sponsor_modal_open", {}); return; }
      var freeOpener = e.target.closest("[data-open-free-submit]");
      if (freeOpener) { openFreeSubmit(); return; }
      var wlOpener = e.target.closest("[data-open-waitlist]");
      if (wlOpener) { e.preventDefault(); openWaitlist(); return; }
      var opener = e.target.closest("[data-open-submit]");
      if (opener) {
        if (opener.getAttribute("data-open-submit") === "featured") {
          selectTab("featured");
          openModal("submit");
        } else {
          openFreeSubmit();
        }
        return;
      }
      var scrollTop = e.target.closest("[data-scroll-top]");
      if (scrollTop) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    });

    // Keyboard on cards + global shortcuts
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if ($("#clientPopover").classList.contains("open")) { closeClients(); return; }
        if (activeModal) { closeModal(); return; }
      }
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !activeModal && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        var hq = $("#heroQ"), hqVisible = false;
        if (hq && hq.offsetParent !== null) {
          var hr = hq.getBoundingClientRect();
          hqVisible = hr.top < window.innerHeight - 60 && hr.bottom > 70;
        }
        var kTarget = hqVisible ? hq : search;
        if (kTarget === search) {
          var sr = search.getBoundingClientRect();
          if (sr.top < 0 || sr.bottom > window.innerHeight) scrollBrowseIntoView();
        }
        try { kTarget.focus({ preventScroll: hqVisible }); } catch (err) { kTarget.focus(); }
        kTarget.select();
        return;
      }
      if (e.key === "/" && !activeModal) {
        var tag = (document.activeElement && document.activeElement.tagName) || "";
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") { e.preventDefault(); search.focus(); search.select(); }
      }
      if ((e.key === "Enter" || e.key === " ") && document.activeElement && document.activeElement.classList.contains("card")) {
        e.preventDefault(); openDetail(document.activeElement.getAttribute("data-id"), true);
      }
      if (e.key === "Tab" && activeModal) {
        var modal = modalFor(activeModal);
        var focusables = $$("a[href], button:not([disabled]), input, select, textarea", modal).filter(function (el) { return el.offsetParent !== null; });
        if (!focusables.length) return;
        var first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    // Client dropdown
    $("#clientTrigger").addEventListener("click", function (e) {
      e.stopPropagation();
      var pop = $("#clientPopover");
      var open = !pop.classList.contains("open");
      pop.classList.toggle("open", open);
      $("#clientTrigger").setAttribute("aria-expanded", open ? "true" : "false");
    });
    $("#clientPopover").addEventListener("click", function (e) { e.stopPropagation(); });
    $("#clientPopover").addEventListener("change", function (e) {
      if (e.target.type !== "checkbox") return;
      var v = e.target.value;
      if (e.target.checked) state.clients.add(v); else state.clients.delete(v);
      updateClientTrigger();
      render();
    });
    $("#clientClear").addEventListener("click", function () {
      state.clients.clear(); renderClientOptions(); render();
    });
    function closeClients() {
      $("#clientPopover").classList.remove("open");
      $("#clientTrigger").setAttribute("aria-expanded", "false");
    }
    document.addEventListener("click", function () { closeClients(); });

    // Detail modal: setup/config tabs + copy buttons
    $("#detailInstallTabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-install-tab]");
      if (b) applyInstallTab(b.getAttribute("data-install-tab"));
    });
    $("#detailInstallCopy").addEventListener("click", function () {
      if (!installState.toolId) return;
      if (installState.tab === "official") { copyToClipboard(installState.docsUrl || "", function () { toast("Setup link copied"); }); return; }
      var copiedTool = installState.toolId, copiedTab = installState.tab;
      copyToClipboard(installState.snippets[copiedTab] || "", function () { toast("Config copied"); track("config_copy", { tool: copiedTool, tab: copiedTab }); });
    });
    $("#detailPlainCopy").addEventListener("click", function () {
      copyToClipboard(plainstackMcpConfig(), function () { toast("Plainstack config copied"); track("config_copy", { tool: "plainstack", tab: "plainstack" }); });
    });

    // Modal close buttons & backdrops
    $("#detailClose").addEventListener("click", closeModal);
    $("#freeSubmitClose").addEventListener("click", closeModal);
    $("#submitClose").addEventListener("click", closeModal);
    $("#sponsorClose").addEventListener("click", closeModal);
    if ($("#waitlistClose")) $("#waitlistClose").addEventListener("click", closeModal);
    if ($("#wlDoneBtn")) $("#wlDoneBtn").addEventListener("click", closeModal);
    if ($("#waitlistForm")) $("#waitlistForm").addEventListener("submit", submitWaitlistForm);
    $$("[data-close-waitlist]").forEach(function (b) { b.addEventListener("click", closeModal); });
    $$(".modal-backdrop").forEach(function (b) {
      b.addEventListener("mousedown", function (e) { if (e.target === b) closeModal(); });
    });

    // Free self-submit modal ($0 · no account)
    $("#freeSubmitForm").addEventListener("submit", submitFreeForm);
    $("#fsDesc").addEventListener("input", fsUpdateCount);
    /* typing in a field clears its own error (and the form-level error box) right away */
    [["fsName", "errFsName"], ["fsUrl", "errFsUrl"], ["fsCategory", "errFsCategory"], ["fsDesc", "errFsDesc"], ["fsTags", "errFsTags"]].forEach(function (pair) {
      var el = $("#" + pair[0]);
      if (!el) return;
      var clearOne = function () { setFieldError(pair[1], el, ""); fsShowError(""); };
      el.addEventListener("input", clearOne);
      el.addEventListener("change", clearOne);
    });
    $("#fsCopyMd").addEventListener("click", function () { if (freeSubmit.last && freeSubmit.last.badge_markdown) copyToClipboard(freeSubmit.last.badge_markdown, function () { toast("Markdown badge copied"); }); });
    $("#fsCopyHtml").addEventListener("click", function () { if (freeSubmit.last && freeSubmit.last.badge_html) copyToClipboard(freeSubmit.last.badge_html, function () { toast("HTML badge copied"); }); });
    $("#fsShareX").addEventListener("click", function () { track("free_submit_share_x", {}); });
    $("#fsAnother").addEventListener("click", function () { resetFreeSubmitForm(true); try { $("#fsName").focus(); } catch (e) {} });

    // Submit tabs & form
    $("#tabFree").addEventListener("click", function () { openFreeSubmit(); });
    $("#tabFeatured").addEventListener("click", function () { selectTab("featured"); });
    $("#submitForm").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validateSubmit()) { toast("Fix the highlighted fields first"); return; }
      var draft = buildSubmitDraft();
      copyToClipboard(draft, function () { toast(currentPlan === "featured" ? "Featured application draft copied" : "Submission draft copied"); });
      showMailto($("#mailtoLink"), (currentPlan === "featured" ? "Plainstack Featured Spot application: " : "Plainstack submission: ") + $("#subName").value.trim(), draft);
      track("submit_draft_copied", { plan: currentPlan });
    });
    $("#featuredCheckout").addEventListener("click", function (e) {
      e.preventDefault();
      selectTab("featured");
      if (isConfigured(CFG.CHECKOUT_URL_FEATURED)) {
        openLiveCheckout(CFG.CHECKOUT_URL_FEATURED, "featured", $("#featuredStatus"));
        return;
      }
      if (!validateSubmit()) { toast("Fix the highlighted fields first"); return; }
      var draft = buildSubmitDraft();
      runConfiguredCheckout("featured", draft, $("#featuredStatus"), $("#mailtoLink"), "Payments launching soon");
    });
    // Sponsor form
    $("#sponsorForm").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validateSponsor()) { toast("Fix the highlighted fields first"); return; }
      var draft = buildSponsorDraft();
      copyToClipboard(draft, function () { toast("Sponsor application draft copied"); });
      showMailto($("#sponsorMailto"), "Plainstack Sponsor Slot application: " + $("#spName").value.trim(), draft);
      track("sponsor_draft_copied", {});
    });
    $("#sponsorCheckout").addEventListener("click", function (e) {
      e.preventDefault();
      refreshCheckoutUi();
      if (isConfigured(CFG.CHECKOUT_URL_SPONSOR)) {
        openLiveCheckout(CFG.CHECKOUT_URL_SPONSOR, "sponsor", $("#sponsorStatus"));
        return;
      }
      if (!validateSponsor()) { toast("Fix the highlighted fields first"); return; }
      var draft = buildSponsorDraft();
      runConfiguredCheckout("sponsor", draft, $("#sponsorStatus"), $("#sponsorMailto"), "Payments launching soon");
    });

    // Theme toggle
    var root = document.documentElement;
    var stored = null;
    try { stored = localStorage.getItem("plainstack-theme"); } catch (e) {}
    if (stored === "light" || stored === "dark") root.setAttribute("data-theme", stored);
    else root.setAttribute("data-theme", "dark");
    $("#themeToggle").addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("plainstack-theme", next); } catch (e) {}
    });

    // Deep link hash on load / change
    window.addEventListener("hashchange", function () {
      if (window.location.hash.indexOf("#tool/") === 0) {
        var id = window.location.hash.slice(6);
        if (byId[id] && activeModal !== "detail") openDetail(id, false);
      } else if (activeModal === "detail") {
        closeModal();
      }
    });
  }

  function clearAll() {
    state.q = ""; state.categories.clear(); state.difficulty.clear(); state.pricing.clear(); state.clients.clear(); state.showcase.clear();
    $("#searchInput").value = ""; $("#searchField").classList.remove("has-value");
    if ($("#heroQ")) $("#heroQ").value = "";
    if ($("#heroSearchForm")) $("#heroSearchForm").classList.remove("has-value");
    state._heroJumped = false;
    $$("[data-facet]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
    renderCategoryChips(); renderClientOptions(); render();
  }

  /* ================================================================
     Live placements — opt-in Featured cards + Sponsor banner
     Contract: API_CONTRACT.md (GET placements.json).
     · Off unless config.js PLACEMENTS_API is set (default "").
     · Tolerant parser: wrapper keys, featured/sponsor arrays or
       placements[], field aliases, string dates, active window check.
     · Any failure (network / timeout / bad JSON / bad schema) leaves
       the static page untouched and only logs a console warning.
     · Only whitelisted, escaped fields are rendered. Destination URLs
       must be https:// — anything else is skipped.
     ================================================================ */
  var placementState = {
    configured: false, status: "off", source: null, count: 0,
    featured: [], sponsor: null, error: null, updatedAt: null, attempts: 0
  };
  var PLACEMENT_WRAPPERS = ["data", "result", "payload", "body", "response", "ads", "placements_data"];

  function placementUrl(v) {
    if (typeof v !== "string") return null;
    var t = v.trim();
    if (!/^https:\/\/\S+$/i.test(t)) return null;
    try {
      var u = new URL(t);
      return (u.protocol === "https:" && u.hostname) ? u.toString() : null;
    } catch (e) { return null; }
  }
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
  function safeHex(v) {
    var s = String(v == null ? "" : v).trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s : "";
  }
  function hashString(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return h || 1;
  }

  function normalizePlacementRecord(raw, kindHint) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    function pick() {
      for (var i = 0; i < arguments.length; i++) {
        var v = raw[arguments[i]];
        if (typeof v === "string" && v.trim()) return v.trim();
        if (typeof v === "number" && isFinite(v)) return String(v);
      }
      return "";
    }
    var kindText = (pick("kind", "type", "placement_type", "tier", "plan") + " " + (kindHint || "")).toLowerCase();
    var kind = /sponsor/.test(kindText) ? "sponsor" : (/featured/.test(kindText) ? "featured" : "");
    if (!kind) return null;

    var name = clipText(pick("name", "brand", "title", "tool_name", "brand_name"), kind === "sponsor" ? 40 : 44);
    var tagline = clipText(pick("tagline", "line", "message", "banner_line", "description", "text"), kind === "sponsor" ? 90 : 120);
    var url = placementUrl(pick("url", "link", "destination_url", "href", "website"));
    if (!name || !url) return null;

    var statusRaw = pick("status", "state", "placement_status").toLowerCase();
    var status = "active";
    if (raw.active === false || raw.enabled === false) status = "paused";
    else if (statusRaw) {
      if (/^(active|enabled|live|on|paid|published|approved|running)$/.test(statusRaw)) status = "active";
      else status = "paused";
    }
    var now = Date.now();
    var startsRaw = pick("starts_at", "start_at", "starts", "start", "start_date");
    var endsRaw = pick("ends_at", "end_at", "ends", "end", "end_date");
    var sMs = parsePlacementDate(startsRaw), eMs = parsePlacementDate(endsRaw);
    if (sMs != null && now < sMs) status = "paused";
    if (eMs != null && now >= eMs) status = "paused";

    var posRaw = raw.position != null ? raw.position : (raw.sort != null ? raw.sort : (raw.order != null ? raw.order : null));
    var position = (typeof posRaw === "number" && isFinite(posRaw)) ? posRaw : (parseInt(posRaw, 10) || (posRaw == null ? 9999 : 0));
    var idRaw = pick("id", "placement_id", "slot_id", "slug");
    var id = idRaw ? idRaw.replace(/[^A-Za-z0-9._-]/g, "").slice(0, 48) : "";
    if (!id) id = kind + "-" + Math.abs(hashString(name + "|" + url)).toString(36);

    return {
      id: id, kind: kind, status: status, name: name, tagline: tagline, url: url,
      category: clipText(pick("category", "cat", "workflow_category"), 40),
      position: position, starts_at: startsRaw || null, ends_at: endsRaw || null,
      color: safeHex(raw.color != null ? raw.color : raw.accent)
    };
  }

  function unwrapPlacementsPayload(raw) {
    var visited = [];
    function usable(x) { return Array.isArray(x) || (x && typeof x === "object"); }
    function find(node, depth) {
      if (!node || typeof node !== "object" || depth > 4 || visited.indexOf(node) !== -1) return null;
      visited.push(node);
      if (Array.isArray(node)) return { list: node };
      var listKeys = ["placements", "items", "results", "placements_list"];
      for (var i = 0; i < listKeys.length; i++) {
        var v = node[listKeys[i]];
        if (Array.isArray(v)) return { list: v };
        if (v && typeof v === "object") {
          var vals = Object.keys(v).map(function (k) { return v[k]; });
          if (vals.length && vals.every(function (x) { return x && typeof x === "object" && !Array.isArray(x); })) return { list: vals };
          var nested = find(v, depth + 1);
          if (nested) return nested;
        }
      }
      if (usable(node.featured) || usable(node.sponsor) || usable(node.sponsors)) return { kindMap: node };
      for (var j = 0; j < PLACEMENT_WRAPPERS.length; j++) {
        var w = node[PLACEMENT_WRAPPERS[j]];
        if (w && typeof w === "object") { var r = find(w, depth + 1); if (r) return r; }
      }
      return null;
    }
    return find(raw, 0);
  }

  function collectPlacementRecords(found) {
    var out = [];
    if (!found) return null;
    if (found.list) {
      found.list.forEach(function (r) {
        if (!r || typeof r !== "object") return;
        if (!r.name && !r.brand && !r.title && Array.isArray(r.placements)) {
          r.placements.forEach(function (x) { out.push(normalizePlacementRecord(x, "")); });
        } else {
          out.push(normalizePlacementRecord(r, ""));
        }
      });
      return out;
    }
    if (found.kindMap) {
      var km = found.kindMap;
      function pushMore(v, hint) {
        if (Array.isArray(v)) v.forEach(function (x) { out.push(normalizePlacementRecord(x, hint)); });
        else if (v && typeof v === "object") out.push(normalizePlacementRecord(v, hint));
      }
      pushMore(km.featured, "featured");
      pushMore(km.sponsor, "sponsor");
      pushMore(km.sponsors, "sponsor");
      return out;
    }
    return null;
  }

  function parsePlacementsPayload(raw) {
    if (!raw || typeof raw !== "object") throw new Error("response is not a JSON object");
    var found = unwrapPlacementsPayload(raw);
    if (!found) throw new Error("missing placements array (expected placements[] or featured/sponsor)");
    var records = collectPlacementRecords(found) || [];
    var valid = records.filter(Boolean);
    var dropped = records.length - valid.length;
    if (dropped > 0) console.warn("[Plainstack] placements.json: skipped " + dropped + " incomplete entry(ies) (need kind, name and https url).");
    valid.forEach(function (p, i) { p._i = i; });
    valid.sort(function (a, b) {
      return (a.position - b.position) || ((parsePlacementDate(a.starts_at) || 0) - (parsePlacementDate(b.starts_at) || 0)) || (a._i - b._i);
    });
    var updated = raw.updated_at || raw.updated;
    if (!updated && raw.data && typeof raw.data === "object") updated = raw.data.updated_at || raw.data.updated;
    return { version: raw.version != null ? raw.version : null, updated_at: typeof updated === "string" ? updated : null, placements: valid };
  }

  function placementCardHTML(p) {
    var href = outboundTag(p.url, "placement_" + p.id);
    return '<a class="placement-card featured-pin" href="' + esc(href) + '" target="_blank" rel="sponsored noopener noreferrer" data-placement="' + esc(p.id) + '" data-outbound="placement" data-placement-category="' + esc(p.category || "") + '" aria-label="Featured placement: ' + esc(p.name) + '">' +
      '<div class="card-top">' +
        '<span class="card-logo is-letter" aria-hidden="true"><span class="logo-letter">' + esc(monogram(p.name)) + '</span></span>' +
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

  function sponsorBannerHTML(p) {
    var href = outboundTag(p.url, "placement_" + p.id);
    var markStyle = p.color ? ' style="color:' + esc(p.color) + ';border-color:' + esc(p.color) + '"' : '';
    return '<a class="sponsor-banner" href="' + esc(href) + '" target="_blank" rel="sponsored noopener noreferrer" data-placement="' + esc(p.id) + '" data-outbound="placement">' +
      '<span class="placement-label">Sponsored</span>' +
      '<span class="placement-mark"' + markStyle + ' aria-hidden="true">' + esc(monogram(p.name)) + '</span>' +
      '<span class="placement-copy"><span class="placement-name">' + esc(p.name) + '</span>' +
        (p.tagline ? '<span class="placement-line">' + esc(p.tagline) + '</span>' : '') + '</span>' +
      '<span class="placement-cta">Visit ' + esc(p.name) + ' →</span>' +
    '</a>';
  }

  function sponsorOpenSlotHTML() {
    /* Empty sponsor state: no “No sponsors yet” hole — a slim, intentional line that
       says the single slot is open and opens the Sponsor details modal. */
    return '<button class="sponsor-open-slot" type="button" data-open-sponsor>' +
      '<span class="sponsor-open-copy"><strong>Open sponsor slot</strong> — 1 spot above this directory</span>' +
      '<span class="sponsor-open-cta">$299/mo →</span>' +
    '</button>';
  }

  function renderPlacements(data) {
    var zone = $("#placementZone");
    if (!zone) return;
    var all = (data && data.placements) || [];
    var active = all.filter(function (p) { return p.status === "active"; });
    var featured = active.filter(function (p) { return p.kind === "featured"; });
    var sponsors = active.filter(function (p) { return p.kind === "sponsor"; });
    var maxSp = Math.max(1, parseInt(CFG.PLACEMENTS_MAX_SPONSORS, 10) || 1);
    if (sponsors.length > maxSp) {
      console.warn("[Plainstack] placements.json: " + sponsors.length + " active sponsors returned; showing first " + maxSp + " (PLACEMENTS_MAX_SPONSORS).");
      sponsors = sponsors.slice(0, maxSp);
    }
    var sponsorEl = $("#sponsorPlacement");
    if (sponsorEl) {
      sponsorEl.innerHTML = sponsors.length ? sponsors.map(sponsorBannerHTML).join("") : sponsorOpenSlotHTML();
      sponsorEl.hidden = false;
    }
    zone.hidden = false;
    placementState.featured = featured;
    placementState.sponsor = sponsors[0] || null;
    placementState.count = sponsors.length + featured.length;
    /* Featured placements live inside the directory grid (pinned on top of their category) */
    if (toolsLoaded) render();
  }

  function fetchPlacementsJson(url, timeoutMs) {
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs);
    return fetch(url, { cache: "no-store", credentials: "omit", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) { var e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .then(function (j) { clearTimeout(timer); return j; }, function (e) { clearTimeout(timer); throw e; });
  }

  function loadPlacements() {
    var api = (typeof CFG.PLACEMENTS_API === "string") ? CFG.PLACEMENTS_API.trim() : "";
    if (!isConfigured(api)) {
      placementState.configured = false; placementState.status = "off";
      return Promise.resolve(placementState);
    }
    placementState.configured = true;
    var timeoutMs = Math.max(500, parseInt(CFG.PLACEMENTS_TIMEOUT_MS, 10) || 4000);
    var attempts = 0;
    function attempt() {
      attempts++; placementState.attempts = attempts;
      return fetchPlacementsJson(api, timeoutMs).catch(function (err) {
        var retryable = !err || !err.status || err.status >= 500 || err.name === "AbortError";
        if (attempts < 2 && retryable) return attempt();
        throw err;
      });
    }
    return attempt().then(function (raw) {
      var data = parsePlacementsPayload(raw);
      placementState.status = "live"; placementState.source = api; placementState.error = null;
      placementState.updatedAt = data.updated_at;
      renderPlacements(data);
      track("placements_loaded", { count: placementState.count });
      return placementState;
    }).catch(function (err) {
      placementState.status = "fallback"; placementState.source = null;
      placementState.error = String((err && err.message) || err);
      placementState.count = 0; placementState.featured = []; placementState.sponsor = null;
      console.warn("[Plainstack] placements.json unavailable — static page shown without live placements (" + placementState.error + ")");
      placementState.featured = []; placementState.sponsor = null; placementState.count = 0;
      var zone = $("#placementZone"); if (zone) zone.hidden = true;
      if (toolsLoaded) render();
      return placementState;
    });
  }

  window.__plainstackPlacements = {
    state: function () { return Object.assign({}, placementState, { featured: placementState.featured.slice(), sponsor: placementState.sponsor }); },
    load: loadPlacements,
    parse: parsePlacementsPayload
  };

  /* ================================================================
     Live extra tools — intake submissions merged into the directory
     Contract: GET https://api.hancum.com/api/plainstack/extra-tools.json
     (top-level JSON array, whitelisted public fields only).
     · Off unless config.js EXTRA_TOOLS_API is set (default "").
     · Loaded AFTER the built-in directory paints, so a slow, empty or
       failing API never blocks or breaks the 52 curated built-in tools.
     · Every field is normalized and whitelisted; text is escaped on
       render, URLs must be http:// or https://. Records that duplicate a
       built-in tool (id / url / name) or another extra are skipped.
     · Any failure logs one console warning and leaves the page as-is.
     ================================================================ */
  var extraToolsState = {
    configured: false, status: "off", source: null, count: 0, added: 0, skipped: 0, error: null, attempts: 0
  };
  var EXTRA_PRICING = ["Free", "Open Source", "Freemium", "Paid"];
  var EXTRA_DIFFICULTY = ["No-Code", "Low-Code", "Developer"];

  function extraHttpUrl(v) {
    if (typeof v !== "string") return null;
    var t = v.trim();
    if (!/^https?:\/\/\S+$/i.test(t)) return null;
    try {
      var u = new URL(t);
      if ((u.protocol !== "https:" && u.protocol !== "http:") || !u.hostname) return null;
      return u.toString();
    } catch (e) { return null; }
  }
  function extraText(v, max) {
    if (typeof v !== "string" && typeof v !== "number") return "";
    var s = String(v).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
    if (max && s.length > max) s = s.slice(0, max).trim();
    return s;
  }
  function extraUrlKey(v) {
    var u = extraHttpUrl(v);
    if (!u) return "";
    try {
      var p = new URL(u);
      return (p.hostname.toLowerCase() + p.pathname.replace(/\/+$/, "") + p.search).toLowerCase();
    } catch (e) { return ""; }
  }
  function extraPricing(v) {
    var s = extraText(v, 30).toLowerCase();
    if (!s) return "";
    for (var i = 0; i < EXTRA_PRICING.length; i++) if (EXTRA_PRICING[i].toLowerCase() === s) return EXTRA_PRICING[i];
    if (/open[\s-]?source/.test(s)) return "Open Source";
    if (/freemium/.test(s)) return "Freemium";
    if (/free/.test(s)) return "Free";
    if (/paid/.test(s)) return "Paid";
    return "";
  }
  function extraDifficulty(v) {
    var s = extraText(v, 30).toLowerCase();
    for (var i = 0; i < EXTRA_DIFFICULTY.length; i++) if (EXTRA_DIFFICULTY[i].toLowerCase() === s) return EXTRA_DIFFICULTY[i];
    return "";
  }
  function extraDate(v) {
    if (v == null || v === "") return "";
    var t = typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : Date.parse(String(v));
    if (!isFinite(t)) return "";
    var d = new Date(t);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function extraStringList(v, maxItems, maxLen) {
    if (!Array.isArray(v)) return [];
    var out = [];
    for (var i = 0; i < v.length && out.length < maxItems; i++) {
      var s = extraText(v[i], maxLen);
      if (s) out.push(s);
    }
    return out;
  }

  function normalizeExtraTool(raw, taken) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    taken = taken || { id: {}, url: {}, name: {} };
    var name = extraText(raw.name, 80);
    if (name.length < 2) return null;
    var url = extraHttpUrl(raw.url);
    if (!url) return null;
    var id = extraText(raw.id, 60).replace(/[^A-Za-z0-9._-]/g, "").slice(0, 60);
    if (!id) id = "extra-" + Math.abs(hashString(name + "|" + url)).toString(36);
    var nameKey = name.toLowerCase(), urlKey = extraUrlKey(url);
    if (taken.id[id.toLowerCase()] || taken.name[nameKey] || (urlKey && taken.url[urlKey])) return null;

    var description = extraText(raw.description, 600);
    var ownTagline = extraText(raw.tagline, 140);
    /* No maker tagline (community submissions) → show the full description on the card,
       never a 119-character cut that ends mid-sentence. */
    var tagline = ownTagline || description;
    /* Missing facts stay missing — pricing / difficulty / setup time are never guessed here.
       The card and detail modal simply leave out what the submission did not state. */
    var pricing = extraPricing(raw.pricing);
    var difficulty = extraDifficulty(raw.difficulty);
    var parsedMins = parseInt(raw.setup_minutes, 10);
    var mins = (parsedMins >= 1 && parsedMins <= 240) ? parsedMins : null;
    var addedDate = extraDate(raw.added_at);

    return {
      id: id,
      name: name,
      tagline: tagline,
      description: description,
      _taglineFromDescription: !ownTagline,
      category: extraText(raw.category, 40) || "Other",
      workflow_tags: extraStringList(raw.workflow_tags, 8, 30),
      difficulty: difficulty,
      pricing: pricing,
      price_detail: extraText(raw.price_detail, 200),
      setup_minutes: mins,
      compatible_clients: extraStringList(raw.compatible_clients, 8, 40),
      official_url: url,
      repo_url: extraHttpUrl(raw.repo_url) || "",
      homepage_url: "",
      author: extraText(raw.author, 60),
      license: extraText(raw.license, 40),
      last_verified: addedDate,
      verified_http_status: null,
      featured: false,
      affiliate_url: null,
      case_study: false,
      source: extraText(raw.source, 20),
      submitted_at: extraText(raw.submitted_at, 40),
      mcp_endpoint: extraHttpUrl(raw.mcp_endpoint) || "",
      _added_ms: dateMs(raw.added_at) || dateMs(raw.created_at) || dateMs(raw.submitted_at),
      _verified_ms: dateMs(raw.verified_at) || dateMs(raw.last_verified) || dateMs(raw.added_at) || dateMs(raw.created_at),
      _extra: true
    };
  }

  function parseExtraToolsPayload(raw) {
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === "object") {
      var keys = ["tools", "items", "data", "results", "extra_tools"];
      for (var i = 0; i < keys.length; i++) if (Array.isArray(raw[keys[i]])) return raw[keys[i]];
    }
    throw new Error("response is not a JSON array");
  }

  function mergeExtraTools(records) {
    var list = Array.isArray(records) ? records : [];
    var taken = { id: {}, url: {}, name: {} };
    function take(t) {
      if (t.id) taken.id[String(t.id).toLowerCase()] = true;
      if (t.name) taken.name[String(t.name).trim().toLowerCase()] = true;
      [t.official_url, t.homepage_url].forEach(function (u) { var k = extraUrlKey(u); if (k) taken.url[k] = true; });
    }
    tools.forEach(take);
    var accepted = [];
    var skipped = 0;
    list.forEach(function (raw) {
      var t = normalizeExtraTool(raw, taken);
      if (!t) { skipped++; return; }
      take(t);
      accepted.push(t);
    });
    extraToolsState.count = list.length;
    extraToolsState.skipped = skipped;
    extraToolsState.added = accepted.length;
    if (!accepted.length) return 0;

    var base = tools.length;
    accepted.forEach(function (t, i) {
      t._idx = base + i;
      tools.push(t);
      byId[t.id] = t;
    });
    /* refresh everything that derives from the tools array: stats, collection tiles, chips, cards */
    updateStats();
    updateCollectionCounts();
    renderCategoryChips();
    renderClientOptions();
    /* Smooth merge: on the plain unfiltered view the new cards are appended in place (fade-in)
       instead of re-rendering the whole grid, so nothing already on screen flashes or moves.
       Any search, filter or non-default sort falls back to a full render. */
    if (canAppendExtras()) {
      var grid = $("#toolGrid");
      if (grid) grid.insertAdjacentHTML("beforeend", accepted.map(function (t) { return cardHTML(t, { enter: true }); }).join(""));
      var rc = $("#resultsCount");
      if (rc) rc.innerHTML = "Showing <strong>" + tools.length + "</strong> of " + tools.length + " verified tools";
    } else {
      render();
    }
    return accepted.length;
  }

  function canAppendExtras() {
    return toolsLoaded && !state.q && !state.categories.size && !state.difficulty.size && !state.pricing.size && !state.clients.size && !state.showcase.size && state.sort === "recommended" && !activeFeaturedPlacements().length;
  }

  function updateStats() {
    if (!tools.length) return;
    var st = $("#statTools"); if (st) st.textContent = tools.length;
    var sc = $("#statCategories"); if (sc) sc.textContent = new Set(tools.map(function (t) { return t.category; })).size;
    var sn = $("#statNoCode"); if (sn) sn.textContent = tools.filter(function (t) { return t.difficulty === "No-Code"; }).length;
    var sl = $("#statLinkChecks"); if (sl) sl.textContent = "broken links · " + tools.length + " links checked " + LAST_CHECKED;
    var hq = $("#heroQ"); if (hq) hq.placeholder = "Search " + tools.length + " tools — e.g. Notion, email, invoice";
  }

  /* Home collection tiles: counts follow the merged directory (built-in + live extra tools)
     and match what each static collection page lists. */
  function updateCollectionCounts() {
    if (!tools.length) return;
    function set(id, n) { var el = document.getElementById(id); if (el) el.textContent = n + " tool" + (n === 1 ? "" : "s"); }
    set("colCountKorea", tools.filter(function (t) { return t.category === "Korea & Local Life"; }).length);
    set("colCountNoCode", tools.filter(function (t) { return t.difficulty === "No-Code"; }).length);
    set("colCountFree", tools.filter(function (t) { return t.pricing === "Free" || t.pricing === "Open Source" || t.pricing === "Freemium"; }).length);
    set("colCountClaude", tools.filter(function (t) { return (t.compatible_clients || []).indexOf("Claude Desktop") !== -1; }).length);
    set("colCountFinance", tools.filter(function (t) { return t.category === "Finance & Payments"; }).length);
  }

  function fetchExtraToolsJson(url, timeoutMs) {
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs);
    return fetch(url, { cache: "no-store", credentials: "omit", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) { var e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .then(function (j) { clearTimeout(timer); return j; }, function (e) { clearTimeout(timer); throw e; });
  }

  function loadExtraTools() {
    var api = (typeof CFG.EXTRA_TOOLS_API === "string") ? CFG.EXTRA_TOOLS_API.trim() : "";
    if (!isConfigured(api)) {
      extraToolsState.configured = false; extraToolsState.status = "off";
      return Promise.resolve(extraToolsState);
    }
    extraToolsState.configured = true;
    var timeoutMs = Math.max(500, parseInt(CFG.EXTRA_TOOLS_TIMEOUT_MS, 10) || 4000);
    var attempts = 0;
    function attempt() {
      attempts++; extraToolsState.attempts = attempts;
      return fetchExtraToolsJson(api, timeoutMs).catch(function (err) {
        var retryable = !err || !err.status || err.status >= 500 || err.name === "AbortError";
        if (attempts < 2 && retryable) return attempt();
        throw err;
      });
    }
    return attempt().then(function (raw) {
      var records = parseExtraToolsPayload(raw);
      var added = mergeExtraTools(records);
      extraToolsState.status = "live"; extraToolsState.source = api; extraToolsState.error = null;
      track("extra_tools_loaded", { count: added });
      if (added && window.location.hash.indexOf("#tool/") === 0 && activeModal !== "detail") {
        var hid = window.location.hash.slice(6);
        if (byId[hid]) openDetail(hid, false);
      }
      return extraToolsState;
    }).catch(function (err) {
      extraToolsState.status = "fallback"; extraToolsState.source = null;
      extraToolsState.error = String((err && err.message) || err);
      extraToolsState.added = 0; extraToolsState.count = 0; extraToolsState.skipped = 0;
      console.warn("[Plainstack] extra-tools.json unavailable — showing the built-in directory only (" + extraToolsState.error + ")");
      return extraToolsState;
    });
  }

  window.__plainstackExtraTools = {
    state: function () { return Object.assign({}, extraToolsState); },
    load: loadExtraTools,
    parse: parseExtraToolsPayload,
    merge: mergeExtraTools,
    normalize: normalizeExtraTool
  };
  window.__plainstackVerification = {
    state: function () { return Object.assign({}, verificationState); },
    load: loadVerification,
    cards: function () { return verificationMap; }
  };
  window.__plainstackWaitlist = {
    open: openWaitlist,
    state: function () { return Object.assign({}, waitlist); }
  };

  function init() {
    wire();
    wireUpsellLinks();
    selectTab("free");
    if (window.location.hash === "#sponsor") { openModal("sponsor"); track("sponsor_modal_open", {}); }
    else if (window.location.hash === "#submit-free") openFreeSubmit();
    else if (window.location.hash === "#featured") { selectTab("featured"); openModal("submit"); }
    else if (window.location.hash === "#waitlist") openWaitlist();
    loadPlacements();
    fetch("data/tools.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        tools = data.map(function (t, i) { t._idx = i; byId[t.id] = t; return t; });
        toolsLoaded = true;
        updateStats();
        updateCollectionCounts();
        readURL();
        renderShowcase();
        renderCategoryChips();
        renderClientOptions();
        render();
        track("page_view", { page: "home", tools: tools.length });
        if (window.location.hash.indexOf("#tool/") === 0) {
          var id = window.location.hash.slice(6);
          if (byId[id]) openDetail(id, false);
        }
        /* extras load after the static directory is on screen — never blocks or breaks it;
           v21 verification cards load right after and re-render with the live probe facts */
        try {
          loadExtraTools().then(function () { return loadVerification(); }).catch(function () {});
        }
        catch (e) { console.warn("[Plainstack] extra-tools loader skipped (" + e + ")"); }
      })
      .catch(function () {
        $("#resultsCount").textContent = "Could not load the directory data";
        $("#toolGrid").innerHTML = '<div class="empty"><h3>Directory data could not be loaded</h3><p>Please refresh the page or try again in a moment.</p></div>';
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
