# Plainstack — v1.2 (Dark Minimal UI)

A static, no-build directory of verified MCP servers and AI skills for non-developers.

**Live site:** https://plainstack.pages.dev/

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html` | Directory showcase (search, filters, tool detail, listing / sponsor application forms) |
| `categories/*.html` | Five static SEO collection pages |
| `data/tools.json` | The tool directory data (52 entries) |
| `app.js`, `page.js`, `utm.js` | Client-side directory UI, static-page helpers, outbound UTM tagging (no cookies, no requests) |
| `config.js` | Runtime configuration — site URL, live checkout URLs, contact email, prices, analytics |
| `styles.css`, `favicon.svg`, `og-image-v1.2.png` | Styling and share assets (OG/Twitter card is `og-image-v1.2.png`; `og-image.png` is kept for rollback) |
| `404.html`, `robots.txt`, `sitemap.xml`, `.nojekyll` | GitHub Pages plumbing |

## Checkout

`config.js` holds live Gumroad checkout links for the two paid placements:

- Featured Spot ($49/mo launch · regular $99/mo): `https://hancum.gumroad.com/l/plainstack-featured`
- Site Sponsor ($299/mo launch · regular $499/mo): `https://hancum.gumroad.com/l/plainstack-sponsor`

When a checkout URL is set, the matching button in the Submit / Sponsor modal opens Gumroad checkout in a new tab and the
"Payments launching soon" notice stays hidden. If a URL is emptied, that plan falls back to application-draft mode:
it validates the form, copies an application draft and shows a "launching soon" notice. Nothing charges anyone in that mode.

## Hosting

Hosted for free on Cloudflare Pages (Direct Upload of the static root `/`, no build step) at https://plainstack.pages.dev/.
`_headers` supplies the response headers and CSP on Cloudflare Pages. The repository `main` branch mirrors the deployed files.
The previous GitHub Pages URL (https://kinam80.github.io/plainstack/) is kept only as a legacy address until it is retired.

## Free self-submit + badge + Share on X (0-cost growth loop)

`+ Submit free` (header, hero, results bar, footer) opens a 3-minute modal — tool name, https URL, category, a
20–300 character description and optional tags. No account, no email, no payment, hidden honeypot field.

- `config.js`: `SUBMIT_API` → `https://api.hancum.com/api/plainstack/submit` (public POST, JSON), `BADGE_API` →
  `https://api.hancum.com/api/plainstack/badge` (used by the small badge row in the tool detail modal).
- On success the API answers with `tool_id`, `listing_url`, `badge_svg_url`, `badge_markdown`, `badge_html` and
  `x_share_url`; the modal shows the live badge preview, copy buttons for the Markdown/HTML embed code, the
  one-click `Share on X` intent link and a **View my listing** button (`#tool/<id>`).
- Listings are filtered server-side (honeypot, per-IP rate limits, https-only URLs, blocked keywords/secrets,
  duplicates) and appear in `extra-tools.json` (`source: "community"`) right away; a human review happens within 24h.
- `_headers` CSP allows `https://api.hancum.com` for `img-src` so the badge preview can load.

## Community listings + Featured upsell

- Extra tools merged live from `extra-tools.json` keep their `source` (`community` for self-submitted listings). Community
  cards and detail modals show a small **Community** chip next to `✦ New`; the detail note reads "Community listing —
  submitted by its maker via + Submit free".
- Hero stat and results bar totals are computed from the live merged array (static `data/tools.json` + extras), so the
  count stays accurate as tools are added. Static `<meta>` / `og:description` / `twitter:description` intentionally no
  longer carry a fixed tool count (the site says "a hand-verified directory of AI skills & MCP servers").
- A small upsell line — `Want top placement? Feature your tool ($49/mo) →` — appears on the free-submit success screen
  and under the badge row in the tool detail modal (hidden for already-Featured tools). Its `href` is set at runtime to
  `CHECKOUT_URL_FEATURED` from `config.js` (never a hard-coded or generated URL) and opens in a new tab; if that URL is
  emptied, the upsell is hidden.
