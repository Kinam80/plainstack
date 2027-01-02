/* Plainstack — runtime configuration (v1.2)
   ---------------------------------------------------------------------------
   Hosted at https://plainstack.pages.dev/ (Cloudflare Pages, free tier, static root).

   LIVE CHECKOUT (Gumroad)
   The Featured ($49/mo launch, regular $99/mo) and Site Sponsor ($299/mo
   launch, regular $499/mo) checkout links below are live Gumroad product URLs.
   While both URLs are set, the paid buttons open secure Gumroad checkout in a
   new tab and the "Payments launching soon" notice stays hidden.

   If a URL is emptied (or still contains REPLACE), that plan falls back to
   application-draft mode: clicking a paid button validates the form, copies an
   application draft and shows a "launching soon" notice. Nothing else in
   app.js or index.html has to change.
   --------------------------------------------------------------------------- */
window.PLAINSTACK_CONFIG = {
  SITE_URL: "https://plainstack.pages.dev",

  /* Live Gumroad checkout URLs (leave empty = application-draft fallback).
     Each URL carries the fixed `tier` value as a checkout prefill (`?tier=featured` /
     `?tier=sponsor` — Gumroad URL parameter for a custom field, Help Center article 270).
     `tier` must match the product purchased; the prefill keeps buyers from retyping it. */
  CHECKOUT_URL_FEATURED: "https://hancum.gumroad.com/l/plainstack-featured?tier=featured",
  CHECKOUT_URL_SPONSOR: "https://hancum.gumroad.com/l/plainstack-sponsor?tier=sponsor",

  /* The site's public contact inbox for mailto links and the Contact page. */
  CONTACT_EMAIL: "hancum2080@gmail.com",

  /* Prices shown in drafts and the UI (must stay in sync with the plan cards and Gumroad products) */
  PRICES: {
    FEATURED_LAUNCH: 49,
    FEATURED_REGULAR: 99,
    SPONSOR_LAUNCH: 299,
    SPONSOR_REGULAR: 499
  },

  /* Affiliate slot policy: links with `affiliate_url` get rel="sponsored noopener noreferrer" + a disclosure. */
  AFFILIATE_DISCLOSURE: "Affiliate link — Plainstack may earn a commission at no extra cost to you.",

  /* Append utm_source=plainstack&utm_medium=referral&utm_campaign=… to outbound clicks (no cookies, no requests). */
  ATTACH_UTM_TO_OUTBOUND: true,

  /* First-party, cookieless usage counting (v19) — switches analytics.js on/off.
     analytics.js sends one tiny JSON beacon per counted event to the self-hosted hancum
     analytics endpoint: page_view (path only), search (query up to 60 chars + result count),
     detail_open, tool_click, config_copy, submit_open, submit_done. No cookies, no IP, no
     personal data, no third-party script. Emails / tokens / URLs typed into search are
     dropped before sending. Set ANALYTICS: null to switch every request off. */
  ANALYTICS: {
    enabled: true,
    endpoint: "https://api.hancum.com/api/analytics/event",
    site: "plainstack.pages.dev"
  },

  /* ---------------------------------------------------------------------------
     LIVE PLACEMENTS (opt-in)
     Leave PLACEMENTS_API empty (default) and the site stays 100% static:
     no request is made anywhere and nothing on screen changes.
     Put the public placements endpoint URL here to switch on live Featured /
     Sponsor placements. The response contract is in API_CONTRACT.md.
     --------------------------------------------------------------------------- */
  PLACEMENTS_API: "https://api.hancum.com/api/plainstack/placements.json",
  PLACEMENTS_TIMEOUT_MS: 8000,
  PLACEMENTS_MAX_SPONSORS: 1,

  /* ---------------------------------------------------------------------------
     LIVE EXTRA TOOLS (opt-in)
     New MCP tools submitted through the family intake API
     (https://api.hancum.com/api/intake/plainstack/tools) are published as a
     top-level JSON array at EXTRA_TOOLS_API. Put the URL here and the site
     merges them after the built-in tools (no duplicates), then re-renders
     cards, search, category counts and totals. Leave empty (default) and the
     site stays 100% static. Any failure leaves the built-in tools untouched.
     --------------------------------------------------------------------------- */
  EXTRA_TOOLS_API: "https://api.hancum.com/api/plainstack/extra-tools.json",
  EXTRA_TOOLS_TIMEOUT_MS: 9000,

  /* ---------------------------------------------------------------------------
     FREE SELF-SUBMIT + "Listed on Plainstack" BADGE (0-cost growth loop)
     The "+ Submit free" modal POSTs to SUBMIT_API (public, no token, no login).
     On success the API returns tool_id, listing_url, badge_svg_url,
     badge_markdown, badge_html and x_share_url — the modal shows them as-is.
     BADGE_API is the base used by the tool detail modal's small badge row
     (<BADGE_API>/<tool_id>.svg). Leave either empty to switch that part off.
     --------------------------------------------------------------------------- */
  SUBMIT_API: "https://api.hancum.com/api/plainstack/submit",
  SUBMIT_TIMEOUT_MS: 15000,
  BADGE_API: "https://api.hancum.com/api/plainstack/badge",

  /* ---------------------------------------------------------------------------
     PLAINSTACK'S OWN REMOTE MCP SERVER (read-only, no auth, 0 cost)
     Lets any MCP client search this directory from an assistant.
     Verified live 2027-01-01: initialize + tools/list HTTP 200, 4 tools.
     Shown in the detail modal's setup block ("Copy Plainstack config").
     --------------------------------------------------------------------------- */
  PLAINSTACK_MCP: {
    url: "https://api.hancum.com/api/plainstack/mcp",
    tools: ["search_tools", "list_categories", "get_tool", "get_submit_info"],
    verified_at: "2027-01-01"
  },

  /* ---------------------------------------------------------------------------
     v21 — AI-first pivot: verification cards + waitlist (0 cost, no payment)
     VERIFICATION_API: live probe card for every listing (verification_status,
       last_probe_at, probe http_status / latency_ms / protocol_version,
       tool_count, tools_schema_sha256, auth, namespace_verified, desc_score,
       source). Public, CORS *, no personal data.
     WAITLIST_API: free waitlist for "24/7 health check & verified badge".
       POST {email, tool_url?, reason?} — no payment, no account. Leave empty
       to hide the waitlist buttons.
     --------------------------------------------------------------------------- */
  VERIFICATION_API: "https://api.hancum.com/api/plainstack/verification.json",
  VERIFICATION_TIMEOUT_MS: 8000,
  WAITLIST_API: "https://api.hancum.com/api/plainstack/waitlist",
  WAITLIST_TIMEOUT_MS: 12000
};
