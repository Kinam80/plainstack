# Plainstack — v1.2 (Dark Minimal UI)

A static, no-build directory of verified MCP servers and AI skills for non-developers.

**Live site:** https://plainstack.pages.dev/

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html` | Directory showcase (search, filters, tool detail, listing / sponsor application forms) |
| `categories/*.html` | Five static SEO collection pages |
| `tools/*.html` | 64 static per-tool SEO pages — served at the clean URL `/tools/<id>` (unique title/meta/OG, logo, facts, official links, badge copy code, Setup & config JSON for verified remote MCP endpoints) |
| `data/tools.json` | The tool directory data (52 entries) |
| `app.js`, `page.js`, `utm.js` | Client-side directory UI, static-page helpers, outbound UTM tagging (no cookies, no requests) |
| `tools.js` | Static tool page helpers — setup tabs + Copy config / Copy badge (no network) |
| `config.js` | Runtime configuration — site URL, live checkout URLs, contact email, prices, analytics |
| `logos/*.svg` | 36px vector monogram marks for every listing (`/logos/<id>.svg`, static, no CDN) |
| `styles.css`, `favicon.svg`, `og-image-v1.2.png` | Styling and share assets (OG/Twitter card is `og-image-v1.2.png`; `og-image.png` is kept for rollback) |
| `404.html`, `robots.txt`, `sitemap.xml`, `.nojekyll` | GitHub Pages plumbing |

## Checkout

`config.js` holds live Gumroad checkout links for the two paid placements:

- Featured Spot ($49/mo launch · regular $99/mo): `https://hancum.gumroad.com/l/plainstack-featured?tier=featured` (the `tier` custom field is pre-filled)
- Site Sponsor ($299/mo launch · regular $499/mo): `https://hancum.gumroad.com/l/plainstack-sponsor?tier=sponsor` (the `tier` custom field is pre-filled)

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

## QA patch 2027-01-01 (developer-level audit fixes)

- **Contact + legal pages:** `about.html`, `privacy.html`, `terms.html`, `contact.html` (static, linked from every footer and
  added to `sitemap.xml`). `config.js` `CONTACT_EMAIL` is `hancum2080@gmail.com`; the same address is the only contact shown
  site-wide (the old `hancum2@gmail.com` address is gone from the site and from both Gumroad products).
- **Featured placement is real now:** an active `kind: "featured"` record from `placements.json` is pinned at the top of its
  own workflow category grid (and of the All view) inside `#toolGrid` — larger card (`grid-column: span 2` on desktop), a
  **Featured** badge, a direct `rel="sponsored"` link, and *"N featured placements pinned on top"* in the results bar. It hides
  when a different category, a search term, or a difficulty/pricing/client facet is active.
- **Sponsor placement on every collection page:** `page.js` loads the same `placements.json` and renders the active
  `kind: "sponsor"` banner above the grid on the home page **and** on all five static collection pages. When no sponsor is
  active the home page shows a slim neutral “Open sponsor slot — 1 spot above this directory · $299/mo →” line (no blank
  hole, no “No sponsors yet” copy, and no “Sponsored” label without a sponsor). Paid copy on the site and on Gumroad now lists only what is actually delivered: no logo upload,
  no click/UTM report, no newsletter.
- **No guessed facts on extra tools:** `normalizeExtraTool` no longer invents `Freemium` / `No-Code` / `~5 min`. Missing
  pricing, difficulty, setup time, author, license or clients become empty → chips are hidden on cards and the detail modal
  shows `Not specified`; the *Compatible clients* and *Workflow tags* headings are hidden when empty. When a listing has no
  maker tagline, the card shows the full description (no 119-character cut) and the detail modal shows it once.
- **Copy + casing:** `~N minutes` (no “(estimate)”), `Describe what the tool helps users finish…`, `Short description — what
  a non-developer can get done`, accurate MCP wording (“POST `initialize` + `tools/list`”, GET 405 is normal), and
  “How listings get checked” explains curated (four checks) vs community (auto filters, published right away, human review
  within 24h). Tags render acronyms/brands properly (`MCP`, `AEO`, `GA4`, `SQL`, `UI`, `No-Code`, `CI/CD`, `MBTI Quiz`,
  `TikTok`, `CMS`, `Microsoft 365`).
- **Numbers and dates follow the data:** hero stats, collection tiles (`#colCountKorea/NoCode/Free/Claude/Finance`),
  `#statLinkChecks`, free-collection page (50 → 59: it now lists the 9 free-tier extra tools), JSON-LD `numberOfItems` 64 /
  `dateModified` 2027-01-01, `sitemap.xml` `lastmod` 2027-01-01, 404 copy, footer dates, `og:image:type`. `data/tools.json`
  `last_verified` was refreshed to 2027-01-01 after re-checking all 52 links (web HTTP 200, MCP 7/7 initialize + tools/list).
- **Loading:** `EXTRA_TOOLS_TIMEOUT_MS` 9000 and `PLACEMENTS_TIMEOUT_MS` 8000; extra tools arriving on the unfiltered view are
  appended in place (`.card-enter` fade-in) instead of re-rendering the grid, so the 52 → 64 merge no longer flashes.

## v16 upgrade 2027-01-01 (QA residuals + UI benchmark Top 5)

- **Static collection pages rebuilt** (5 pages, generated from `data/tools.json` + the live `extra-tools.json`):
  the exact same tag dictionary as the home page (`UI`, `PDF`, `OCR`, `GA4`, `SQL`, `DNS`, `No-Code`, `CI/CD`,
  `MBTI Quiz`, `To-Do`, `TikTok`, …) — no `Pdf`/`Ocr`/`ui`/`no Code`/`ci cd`/`to do` leftovers; Live Showcase MCP
  cards now say *“MCP endpoint answered initialize + tools/list over POST (HTTP 200) on 2027-01-01”* instead of the old
  “Official link returned HTTP 200” tooltip; 36px logos; unified header (`Sponsor`, `v1.2`, `+ Submit free`).
- **Featured pins on collection pages:** `page.js` reads the same `placements.json`; an active `kind: "featured"` record
  is pinned at the top of a collection page when its `category` matches a category collection (Korea, Finance) or when
  its link matches one of the tools listed on that page. `Sponsor` banner behaviour unchanged.
- **Home empty Sponsor state:** neutral *“Open sponsor slot — 1 spot above this directory · $299/mo →”* button; the
  `Sponsored` label only ever appears with a real active sponsor.
- **About / fallback / header cleanup:** `about.html` “Who runs it” names the plain editorial team + contact inbox;
  static hero fallback `#statTools` is `64`; the 4 info pages share the home header (same height, nav links incl.
  `Sponsor` → `/#sponsor`, `v1.2` badge, theme toggle, `+ Submit free` → `/#submit-free`).
- **U1 — hero search + ⌘K:** a search box sits in the first fold under the hero lede (`#heroQ`, placeholder shows the
  live tool count). First keystroke glides to the directory and hands typing to the sticky toolbar search; `Ctrl+K` /
  `⌘K` focuses the hero box when it is on screen, otherwise the toolbar search. The Live Showcase section moved below
  the directory grid and collapses to 3 cards with a “Show all 7 servers ↓” toggle.
- **U2 — setup & config block in the detail modal:** verified remote MCP endpoints (`mcp_endpoint` — the 7 Live
  Showcase servers) get `Cursor` / `Claude Desktop` (`npx -y mcp-remote <url>`) / `Generic MCP` JSON tabs and one-click
  **Copy config**. Every other tool shows a single honest **View official setup** tab (no invented commands) with the
  vendor link and a **Copy setup link** button. Every modal also offers a one-click config for Plainstack's own remote
  MCP (`https://api.hancum.com/api/plainstack/mcp`, 4 read-only tools — `PLAINSTACK_MCP` in `config.js`).
- **U3 — 36px logos:** `logos/<id>.svg` (64 vector monogram marks, static, CSP `'self'`-safe) on every card, collection
  card and detail modal header; a missing file falls back to the letter monogram (no broken image icon). `/logos/*`
  gets a 1-day cache header.
- **U4 — sort + list view:** sort options now include `Featured first`, `Newest`, `Recently verified` (driven by
  `added_at` / `verified_at` / `created_at` on live extra tools, stable original order for tools without a date);
  `Name (A–Z)`, `Fastest`, `Easiest`, `Free first` kept. A card/list toggle (`#viewGrid` / `#viewList`) switches the
  grid to a compact one-line-per-tool list and is remembered in `localStorage` (`plainstack-view`).
- **U5 — mobile & contrast:** ≤760px `.pill` 40px, `.icon-btn` 44px, `.btn-sm` 40px, search/sort 44px, install tabs and
  modal close 40px; the toolbar stays sticky below the header while scrolling and filter rows scroll horizontally.
  Tokens raised to WCAG AA: dark `--ink-3 #8b8b95` (5.25:1+), light `--ink-3 #6b6b74` (4.8:1+), light `--accent
  #047857` (4.99:1+), light `--accent-2 #065f46`.

## v17 — traffic push 2027-01-01 (Glama connector link, 64 static tool pages, sitemap 10 → 74)
- **Glama connector backlink:** the home footer, `about.html` (body + footer) and every static page footer now link to
  `https://glama.ai/mcp/connectors/io.github.Kinam80/plainstack` with the text `Glama connector` (`target="_blank" rel="noopener"`),
  the requirement for the `punkpeye/awesome-remote-mcp-servers` PR.
- **U2 expanded 7 → 9:** `exa-mcp` (`https://mcp.exa.ai/mcp`, 2 tools) and `firecrawl-mcp` (`https://mcp.firecrawl.dev/v2/mcp`,
  3 tools) were re-probed on 2027-01-01 — `initialize` + `tools/list` answered HTTP 200 with no auth — and now carry
  `mcp_endpoint` + `server_info_name` / `server_version` / `tool_count` / `tools_listed` / `verification_note`, so the
  detail modal and their tool pages show real Setup & config JSON (Cursor / Claude Desktop / Generic MCP).
- **64 static tool pages (`/tools/<id>`):** generated from `data/tools.json` (52) + live `extra-tools.json` (12) by
  `gen_tool_pages_v17.py`. Each page: unique `<title>`, `<meta name="description">`, OG/Twitter tags, canonical clean URL,
  JSON-LD (`SoftwareApplication` + `BreadcrumbList`), logo, description, "At a glance" facts, workflow tags, clients,
  official/repo/homepage links, "Listed on Plainstack" badge preview with Markdown + HTML copy code, MCP `Setup & config`
  tabs + server facts when a verified `mcp_endpoint` exists, related tools, and links to home / `+ Submit free` /
  `Featured ($49/mo)` (`/#featured` opens the Featured tab). Collection card titles now link to their tool page, and the
  detail modal has a **Tool page** button (`#detailPage`).
- **sitemap.xml:** 74 clean URLs (no `.html` redirect paths) — home, 5 categories, about/contact/privacy/terms, 64 tools.
- **Headers:** `/tools/*` revalidate, `/tools.js` 1-day cache.

## v18 — paid checkout close-out 2027-01-01 (expiry window on collection pages, `?tier=` prefill, billing terms)
- **`page.js` (5 collection pages) now matches the home page's placement rules:** a paid Featured pin or Sponsor banner is
  shown only when the record is active **and** now sits inside `starts_at..ends_at` (same field aliases as `app.js`), and
  name / tagline / category are clipped to the home-page limits (Sponsor 40/90, Featured 44/120, category 40). An expired
  slot can no longer stay on a collection page for free, and a long name cannot break the layout there.
- **Checkout prefill:** `CHECKOUT_URL_FEATURED` → `?tier=featured`, `CHECKOUT_URL_SPONSOR` → `?tier=sponsor` (Gumroad
  custom-field URL parameter, Help Center article 270; label `tier` per `GUMROAD_CUSTOM_FIELDS.md`).
- **Sponsor modal copy:** "Manual review: working link, no trademark conflict" → "Instant listing after checkout —
  reviewed within 24 hours"; section label "Apply for the sponsor slot" → "Sponsor details (draft for email)" plus a hint
  that checkout (new tab) is where the banner details are entered and the form is only for the email draft.
- **Terms §3 / §4 and Contact:** added the 24-hour post-review paragraph (taken down immediately + current month refunded
  in full), a billing/receipts paragraph (Gumroad is the merchant of record and collects tax/VAT, receipts come from
  Gumroad, Korean tax invoices are not available) and a refund/dispute removal line in §4. Single contact email
  `hancum2080@gmail.com`.

## v19 — usage counting + close-out patch 2027-01-02 (cookieless first-party analytics, `/llms.txt`)
- **Cookieless first-party counting (`analytics.js`, new):** switched on by `ANALYTICS: {enabled, endpoint, site}` in
  `config.js` (set it to `null` to turn every request off). One tiny JSON beacon per counted event goes to
  `https://api.hancum.com/api/analytics/event` — the same self-hosted endpoint the hancum family sites use. Counted:
  `page_view` (path only, including `#tool/<id>` deep links), `search` (query up to 60 chars + `result_count`, sent after
  typing settles), `detail_open`, `tool_click`, `config_copy` (verified setup config on the home modal and `/tools/<id>`),
  `submit_open`, `submit_done`. Never used or stored: cookies, IP addresses, third-party scripts, ad pixels. Searches that
  look like an email address, URL, API key or other secret are sent with an empty label (only the fact of the search is
  counted). Every send is wrapped, so a blocked or failing endpoint changes nothing on screen. QA/opt-out: `?qa=1`
  excludes this browser from all counts (`?qa=0` clears); automation browsers are excluded by default.
- **`utm.js`** forwards the events it already tracked (`outbound_click`→`tool_click`, `free_submit_open`→`submit_open`,
  `free_submit_listed`→`submit_done`) to `PlainstackAnalytics`; its local event log and UTM handling are unchanged.
- **privacy.html tells the truth again:** the "no tracking cookies / analytics switched off" wording is replaced by a
  section that lists exactly what is counted, what stays in the browser (`plainstack_sid` daily id, `hancum_qa`),
  that no IP is stored, and how to opt out.
- **Close-out patch (v17+v18 QA residuals):** canonical/`og:url` on all 9 static pages are clean URLs (no `.html` 308 hop);
  every internal link is clean (`/about`, `/privacy`, `/terms`, `/contact`, `/categories/<slug>`, `/#tool/<id>`);
  `styles.css?v=19` everywhere (`_headers` rule `/styles.css*`); tool page `<title>`/`meta description` no longer end in a
  mid-sentence `…` (whole tagline when it fits, otherwise a clean clause cut); workflow tags that only repeat the
  difficulty/pricing chip (`no-code`, `low-code`) are no longer printed twice; footer claim is now "cookieless counting,
  no ad trackers".
- **`/llms.txt` (new):** machine-readable guide for AI agents and crawlers — what Plainstack is, the remote MCP endpoint
  (`https://api.hancum.com/api/plainstack/mcp`, four read-only tools, protocol, server card, registry name, example call),
  the public JSON data files, collections, how listings are checked, the free submit route, privacy, and the info pages.
- **Directory regenerated from live data:** 52 built-in + 17 live extras (7 community listings among them) = **69 tools** →
  69 tool pages, 69 logos, 5 collection pages (7 / 27 / 59 / 25 / 5) and a 79-URL `sitemap.xml` (`lastmod` 2027-01-02).
  Home JSON-LD `numberOfItems` 69, static fallback counts 69.
- **Backend (office-server-v2 `d6797c2`):** `GET /api/plainstack/stats` returns the aggregate usage summary — remote MCP
  calls per tool / search term (+ zero-result searches) / listing id / client name, and the web events above — as public
  totals (no PIN, no IP, no cookie, no session id). Cost stays $0.

## v20 — directory rebuild 2027-01-02 (69 → 74 tools, 5 official MCP servers)
- **Five official MCP servers arrived through the automated intake** at 09:42 KST: `paypal-mcp` (PayPal MCP),
  `klaviyo-mcp` (Klaviyo MCP), `amplitude-mcp` (Amplitude MCP), `make-mcp` (Make MCP), `box-mcp` (Box MCP).
  `extra-tools.json` grew 17 → 22, so the directory is **52 built-in + 22 live extras = 74 tools**.
- **Directory regenerated from live data:** 74 tool pages (`/tools/<id>`, 5 new: `paypal-mcp`, `klaviyo-mcp`,
  `amplitude-mcp`, `make-mcp`, `box-mcp`), 74 logos, 5 collection pages (7 / 27 / 64 / 25 / 6) and an
  84-URL `sitemap.xml` (10 pages + 74 tools, `lastmod` 2027-01-02). Home JSON-LD `numberOfItems` 74 (5 items
  appended, positions renumbered), static fallback counts 74, `/llms.txt` "74 listings as of 2027-01-02".
- **No change to v19 behaviour:** `analytics.js` cookieless counting, `/llms.txt`, Glama backlink, `privacy.html`,
  `styles.css?v=19`, canonical clean URLs and the chip dedupe are untouched.
- **Link check 2027-01-02:** all 74 listing links checked — 67 web pages answer HTTP 2xx/3xx, the 7 Plainstack
  remote MCP endpoints are POST-only (GET → 405; they answer `initialize` + `tools/list` over POST). The date shown on
  the site (`app.js` `LAST_CHECKED`, per-listing `last_verified`) stays 2027-01-01, the date the curated facts were checked.

## v21 — AI-first pivot 2027-01-02 (verification cards + measured comparisons + waitlist)
- **Verification card on every listing (home cards + detail modal + `/tools/<id>`):** backend
  `office-server-v2` `6597e8c`→`650cc1c` adds `GET /api/plainstack/verification.json` (public, CORS `*`) and the
  remote MCP `search_tools` / `get_tool` responses now carry the card: `verification_status`
  (`verified` curated · `auto_probed` intake/community · `pending`), `last_probe_at` (KST), `probe`
  (`kind`, `http_status`, `latency_ms`, `protocol_version`), `tool_count` (MCP `tools/list`), `tools_schema_sha256`,
  `auth` (`none`/`oauth`/`header`/`unknown`), `namespace_verified` (official MCP Registry match),
  `desc_score` (0–100, **Plainstack's own** 6-axis score — not a third-party rating) and `source`.
  `search_tools` orders verification-passed and most recently probed first within the same relevance.
- **Measured 2027-01-02 (KST):** 74 cards — web 60 HTTP 200 · MCP handshake 13 (`initialize` + `tools/list`,
  protocol 2025-06-18) · 1 MCP reachable with OAuth required (`cliptalk-mcp`) · `verified` 52 · `auto_probed` 22 ·
  `pending` 0 · `namespace_verified` 7. Values that could not be measured stay `null` (N/A / Not measured).
- **New `/compare/<slug>` pages (clean URLs, in `sitemap.xml` → 87 URLs, each with JSON-LD + JSON summary):**
  `/compare/best-free-mcp-servers-claude-desktop` (23) · `/compare/korean-playmcp-servers` (7) ·
  `/compare/no-code-mcp-servers` (27), plus `/compare/<slug>.json`. Every page links `/llms.txt` and
  `verification.json` inside the body and says `tested 2027-01-02`.
- **`/llms.txt` fixes (report 7.1):** lists all three protocol versions the server card advertises
  (`2025-06-18`, `2025-03-26`, `2024-11-05`), 74 listings, the verification-card fields, and the three comparison pages.
- **Waitlist (free · no payment):** hero, detail modal, footer and tool-page aside carry
  “Want 24/7 health check & verified badge? Join the waitlist” → `POST /api/plainstack/waitlist`
  (`{email, tool_url?, reason?}`, honeypot, IP-hash rate limit; no card, no account). Public stats expose only
  `waitlist_count` (one number). Withdraw deletes the record (`/api/plainstack/waitlist/withdraw`).
- **Paid placements demoted:** the header `Sponsor` link is gone; `$49 Featured` / `$299 Sponsor` buttons and
  Gumroad checkout links are kept only in the footer and the free-submit success note. Nothing was deleted.
- **Submit funnel (backend):** new `+ Submit free` submissions are saved as `pending` (hidden from public listing)
  and listed as Verified (auto-probed) only when the live probe passes; failures stay private and are re-probed
  later. Tracking query parameters (`?src=`, `utm_*`) are stripped from public URLs.
- **CSS/JS:** `styles.css?v=24` across every page; `app.js` loads `VERIFICATION_API` and wires the waitlist modal
  (`__plainstackVerification`, `__plainstackWaitlist` test hooks); `_headers` revalidates `/compare/*`.
- **No change to v19 behaviour:** cookieless `analytics.js` counting, clean URLs, chip dedupe and the Glama backlink.
