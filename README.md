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
