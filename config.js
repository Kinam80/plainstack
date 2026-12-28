/* Plainstack — runtime configuration (v1.1 Showcase)
   ---------------------------------------------------------------------------
   Everything a non-developer needs to switch on after a Merchant of Record
   account is approved (see MOR_COMPARISON.md · DEPLOY_CLOUDFLARE.md).

   HOW TO GO LIVE WITH REAL CHECKOUT
   1. Create the Featured ($49/mo) and Sponsor ($299/mo) products in your MoR
      dashboard (Polar recommended — see MOR_COMPARISON.md).
   2. Paste the two hosted checkout URLs below.
   3. Deploy. The buttons switch from "checkout pending" to a real checkout
      automatically; nothing else in app.js or index.html has to change.

   While a URL is empty (or still contains REPLACE), clicking a paid button
   never charges anyone: it validates the form, copies an application draft
   you can email, and shows a "checkout pending" status.
   --------------------------------------------------------------------------- */
window.PLAINSTACK_CONFIG = {
  SITE_URL: "https://kinam80.github.io/plainstack",

  /* REPLACE WITH YOUR HOSTED CHECKOUT URLS (leave empty = checkout pending mode) */
  CHECKOUT_URL_FEATURED: "",   // e.g. "https://buy.polar.sh/REPLACE-featured-49"
  CHECKOUT_URL_SPONSOR: "",    // e.g. "https://buy.polar.sh/REPLACE-sponsor-299"

  /* Optional: a real inbox for "Open in email app". Empty = opens your mail app with a blank recipient. */
  CONTACT_EMAIL: "",

  /* Prices shown in drafts and the UI (must stay in sync with the plan cards) */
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
