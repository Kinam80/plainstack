/* Plainstack — runtime configuration (v1.2)
   ---------------------------------------------------------------------------
   Hosted at https://kinam80.github.io/plainstack/ (GitHub Pages, main / root).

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
  SITE_URL: "https://kinam80.github.io/plainstack",

  /* Live Gumroad checkout URLs (leave empty = application-draft fallback) */
  CHECKOUT_URL_FEATURED: "https://hancum.gumroad.com/l/plainstack-featured",
  CHECKOUT_URL_SPONSOR: "https://hancum.gumroad.com/l/plainstack-sponsor",

  /* Optional: a real inbox for "Open in email app". Empty = opens your mail app with a blank recipient. */
  CONTACT_EMAIL: "",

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

  /* null (off) | "plausible" | "cloudflare" — the snippet itself stays commented out in index.html until you enable it. */
  ANALYTICS: null
};
