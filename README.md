# Plainstack — v1.1 Showcase

A static, no-build directory of verified MCP servers and AI skills for non-developers.

**Live site:** https://kinam80.github.io/plainstack/

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html` | Directory showcase (search, filters, tool detail, listing / sponsor application forms) |
| `categories/*.html` | Five static SEO collection pages |
| `data/tools.json` | The tool directory data (52 entries) |
| `app.js`, `page.js`, `utm.js` | Client-side directory UI, static-page helpers, outbound UTM tagging (no cookies, no requests) |
| `config.js` | Runtime configuration — checkout URLs, contact email, prices, analytics |
| `styles.css`, `favicon.svg`, `og-image.png` | Styling and share assets |
| `404.html`, `robots.txt`, `sitemap.xml`, `.nojekyll` | GitHub Pages plumbing |

## Checkout mode

`CHECKOUT_URL_FEATURED`, `CHECKOUT_URL_SPONSOR` and `CONTACT_EMAIL` in `config.js` are intentionally empty:
paid buttons run in **checkout pending** mode — they validate the form, copy an application draft and show a
"checkout pending" status. Nothing charges anyone.

To switch on real checkout later, paste the two hosted checkout URLs (e.g. Polar) into `config.js` and deploy again.

## Hosting

Hosted for free with GitHub Pages from the `main` branch root (`/`).
`_headers` is kept for a future Cloudflare Pages move; GitHub Pages ignores it.
