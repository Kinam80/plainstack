/* Plainstack — tiny script for the static tool pages (/tools/<id>).
   Setup & config tabs + "Copy config" / "Copy badge" buttons. No cookies.
   v19: a config copy is counted through utm.js → analytics.js as config_copy {tool: <id>}. */
(function () {
  "use strict";

  function track(name, props) {
    var U = window.PlainstackUTM;
    if (U && U.track) U.track(name, props);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); resolve(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  function wireTabs() {
    var tabs = document.querySelectorAll("[data-tool-tab]");
    if (!tabs.length) return;
    function select(key) {
      Array.prototype.forEach.call(tabs, function (b) {
        var on = b.getAttribute("data-tool-tab") === key;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-tool-pane]"), function (p) {
        p.hidden = p.getAttribute("data-tool-pane") !== key;
      });
    }
    Array.prototype.forEach.call(tabs, function (b) {
      b.addEventListener("click", function () { select(b.getAttribute("data-tool-tab")); });
    });
  }

  function wireCopy() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest("[data-copy], [data-copy-visible]") : null;
      if (!btn) return;
      var target = btn.getAttribute("data-copy") ? document.getElementById(btn.getAttribute("data-copy")) : document.querySelector("[data-tool-pane]:not([hidden]) code");
      if (!target) return;
      if (!btn.getAttribute("data-label")) btn.setAttribute("data-label", btn.textContent);
      var original = btn.getAttribute("data-label");
      /* "Copy config" (verified remote MCP snippet) is the button without a [data-copy] target;
         badge buttons carry data-copy="badge-md" / "badge-html" and are not counted as config copies. */
      var isConfigCopy = btn.hasAttribute("data-copy-visible");
      var toolId = (document.body && document.body.getAttribute("data-tool-id")) || "";
      copyText(target.textContent).then(function () {
        btn.textContent = "Copied ✓";
        setTimeout(function () { btn.textContent = original; }, 1600);
        if (isConfigCopy) track("config_copy", { tool: toolId, tab: "config" });
      }).catch(function () {
        btn.textContent = "Select the text and copy";
        setTimeout(function () { btn.textContent = original; }, 2200);
      });
    });
  }

  function init() { wireTabs(); wireCopy(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
