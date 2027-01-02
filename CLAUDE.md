# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

The marketing site for Sriparna Infotech, a local computer/laptop/CCTV/printer/mobile hardware service business in Barasat, West Bengal, India. It's a static site with no build step, deployed via GitHub Pages (Jekyll) to the custom domain in `CNAME` (sriparnainfotech.com).

## Commands

There is no build tool, package manager, linter, or test suite in this repo (no `package.json`). To preview locally:

```
bundle exec jekyll serve
```

(requires Jekyll/Bundler installed separately — there's no `Gemfile` checked in). Otherwise, just open the `.html` files directly in a browser, keeping in mind that `{% include %}` tags — used by every page, including `index.html`, `thank-you.html` and `info.html` — only render through Jekyll/GitHub Pages, not as raw files.

Changes go live by pushing to `main` — GitHub Pages rebuilds automatically. There is no CI/staging environment.

### Verifying a build before pushing

**`bundle exec jekyll serve` does not reproduce the real build.** GitHub Pages runs `github-pages build` (safe mode + the whitelisted plugin set), not plain `jekyll build`, and the two disagree in ways that pass locally and then fail to deploy. To run what Pages actually runs:

```bash
docker run --rm -v "$PWD:/src:ro" -e JEKYLL_ENV=production --entrypoint bash ghcr.io/actions/jekyll-build-pages:v1.0.13 -c 'cp -r /src /work && cd $BUNDLE_APP_CONFIG && $BUNDLE_APP_CONFIG/bin/github-pages build --source /work --destination /tmp/site'
```

The most important divergence: the Pages plugin set includes **`jekyll-optional-front-matter`**, which renders Markdown files *without* front matter as pages rather than copying them verbatim. Any `{% ... %}` or `{{ ... }}` written in prose in a committed `.md` file is therefore parsed as Liquid and will **fail the build**. `CLAUDE.md` is in `exclude` in `_config.yml` for exactly this reason — keep it there, and add any future `.md` files to `exclude` too (or wrap their Liquid examples in `{% raw %}`).

A failed Pages build is silent from the outside: the last good version keeps serving, so the site looks fine while changes never appear. Check the result at `https://api.github.com/repos/Raja2025-Tech/SRIPARNA-INFOTECH/actions/runs?per_page=5` (look for `pages build and deployment`) rather than assuming a push deployed.

## Architecture

Every public page shares **one** design system. There is no per-page styling left — do not reintroduce any.

**Shared files — change the design here, never in a page:**

| File | Role |
|---|---|
| `assets/css/theme.css` | The entire design system: tokens, components, responsive rules. Every page loads it. |
| `assets/js/site.js` | All shared behaviour. Every block is null-guarded so pages missing a component skip it. |
| `_includes/site-nav.html` | Fixed glass nav. |
| `_includes/site-footer.html` | Footer, legal links, OEM disclaimer, floating WhatsApp button. |
| `_includes/ambient.html` | The three drifting gradient orbs. |
| `_includes/technician.html` | Homepage hero art: the 3D technician character waving "Hello!" in front of an arched blue studio panel, with a 3D laptop, CCTV camera, smartphone and PC around him on one thin orbit. The devices turn with the pointer: `assets/js/3d/hero3d.js` plays sheets of 28 pre-rendered angles (`assets/img/3d/hero-*-turn.avif`, loaded a few seconds after `load` or at the first touch, never on 2G/3G; `hero-*.webp` is the still) (styles under "HERO ART" in `theme.css`). HTML loads a ~23 KB still (`assets/img/technician-poster.webp`, the loop's first frame); after `load` plus a quiet moment or the first touch (`settle()` in `site.js`), `site.js` swaps in `technician-wave.webm` (transparent VP9, ~510 KB, a 6.8 s idle → blink → wave → lower → idle loop made from the owner's own transparent clip of 2 Jan 2027, frames 1–100 then 63–2 backwards so it loops without a jump; on the way back the mouth of frames 37–52 is replaced by a steady smile, or he would seem to say "Hello" twice; the "Hello!" bubble is HTML and `site.js` shows it only while his hand is up) or, on Safari/iOS, `technician-wave.webp` (~1 MB, 490 px high, 12 fps, bubble always on) — never under reduced-motion/Save-Data. Don't serve the WebM to WebKit: it ignores the alpha channel and shows a black box. The hero is two-column from 981px (text left, art right, 4-tile stat strip spanning both); single centred column below. |
| `_includes/analytics.html` | GA4 — see Analytics below. gtag.js is fetched after load or at the first tap/scroll; earlier events wait in `dataLayer`. |
| `_includes/head-assets.html` | Everything every `<head>` shares: `.js` flag, icons/manifest, sitewide OG extras, font preloads, `theme.css`, the async `icons.css`, and the analytics include. Each page puts `{% include head-assets.html %}` right after the viewport meta and keeps only its own title/description/canonical/robots/OG/JSON-LD. |
| `_layouts/service.html` + `laptop-screen-replacement.html`, `laptop-not-turning-on.html`, `laptop-ssd-ram-upgrade.html`, `cctv-repair.html` | One-problem pages for what people actually search ("laptop screen replacement Barasat"). Front matter only; fields are listed at the top of the layout. Each must help on its own (signs, safe checks, FAQs); don't make near-copies per town. No prices or repair times until the owner gives them. Parent service pages, the homepage cards (`.c-sub`) and the footer link to them. |
| Call bar (`#callBar` in `_includes/site-footer.html`) | Phones only: fixed Call Now / WhatsApp bar on business pages, hidden while a page's own Call button is visible or a form field is focused. Not on tools or `/info`, which keep the round WhatsApp button. `_includes/call-cta.html` is the closing banner on service pages. |
| Titles | The public wording is "repair" (what customers type) in titles and H1s; URLs stay `*-service`. Descriptions end with the phone number. Keep title, description and their OG/Twitter copies in step. |
| `assets/css/icons.css`, `icons-tools.css` + `.github/scripts/build-icons.js` | **Generated** in two files: `icons.css` (business pages, every page loads it) and `icons-tools.css` (extra icons for the free tools, tech tips and articles only). Subset of Font Awesome Free 6.4.0 (only the icons the HTML uses) as SVG masks; markup is still `<i class="fa-solid fa-phone">`. There is no Font Awesome CDN any more: after adding a new icon class to a page, re-run the script (instructions in its header) or the icon will be blank. Icons take `currentColor`; for a gradient icon set `background-image` on the `<i>` (see `.stat-ico`). |
| `assets/fonts/` | Self-hosted Latin-subset variable fonts (Inter, Plus Jakarta Sans, JetBrains Mono 500), declared at the top of `theme.css`, the first two preloaded. No Google Fonts requests. |
| `service-areas.html` | Local-SEO page: one section per served area (ids `#barasat`, `#nabapally`, `#madhyamgram`, `#new-barrackpore`, `#north-kolkata`), linked from the homepage area chips and the footer. Only states what the business has confirmed; don't add landmarks, response times or charges the owner hasn't given. |
| `_data/reviews.yml` | **The** Google rating + review count. Rendered into page HTML, the JSON-LD `aggregateRating`, and `assets/js/reviews-config.js` (which now has front matter and is generated). Updated weekly by the review-sync workflow once the `GOOGLE_API_KEY` secret exists (see Automation); edit by hand only if that isn't set up. |
| `sitemap.xml` | **Generated by Liquid** from `site.pages` on every build: every `.html` page is listed (extensionless) unless its front matter has `sitemap: false` (404, offline, thank-you; redirect stubs set it themselves). Never hand-edit the URL list. A page's `last_modified_at` front matter becomes its `<lastmod>`; `auto-maintain.yml` sets it to the real edit date when a push changes the page (shared `_includes/` edits don't count). |
| `sw.js`, `manifest.webmanifest`, `offline.html` | PWA/offline. `sw.js` has front matter so its cache version changes on every build; pages **and CSS/JS** are network-first, other same-origin assets stale-while-revalidate, cross-origin requests untouched. CSS/JS URLs also carry a `?v=<build time>` cache-buster (in `head-assets.html` and each page's script tags) — keep both: serving a stale stylesheet with fresh HTML once broke the mobile hero. |

**Tokens** live in `:root` in `theme.css`: colours (`--bg-base`, `--bg-card`, accents `--sky`/`--vio`/`--em`/`--amb`, text ramp `--t100`→`--t700`), fonts (`--f-disp: Plus Jakarta Sans`, `--f-body: Inter`, `--f-mono: JetBrains Mono`), radii (`--r-s`→`--r-xl`) and easing (`--spring`, `--smooth`). Build new UI from these; never hard-code a hex, font or radius in a page.

**Core components:** `.glass` (card, with `.vio`/`.em`/`.amb` hover accents), `.btn` + `.btn-primary`/`.btn-whatsapp`/`.btn-ghost`, `.section` + `.section-alt`, `.section-header.centered`, `.section-title`, `.section-lede`, `.eyebrow`, `.c-tag`/`.c-icon`/`.c-title`/`.c-desc` for card internals, `.reveal` (+ `.d1`–`.d4` stagger) for scroll-in.

**Subpage components:** `.page-hero` (compact hero — the homepage's full-viewport `#hero` is homepage-only), `.prose` (long-form text on About and the legal pages), `.card-grid`, `.brand-badges`, `.highlight-box`, `.notice`, `.punchline-card`, `.timeline-list`, `.area-chips.static`, `.thanks-card`.

**Page-type notes:**

- **One logo everywhere: `_includes/logo.html`** (nav at every screen size, footer, `/info`). It is the business's original artwork, not a redrawing: the 3D "SI" mark and the "SRIPARNA / INFOTECH" lettering cut pixel-for-pixel from `sriparna_infotech_logo.webp` and placed side by side (`assets/img/logo-compact.webp` 782×129 + `-sm` half size). The artwork's two small lines ("Innovate · Integrate · Elevate", "(A unit of Shreya Trading)") are omitted there because at nav/footer size they rendered 2–5 px tall and the owner reported the logo as not visible; "A unit of Shreya Trading" is real text in the footer. The owner rejected a re-typeset wordmark and a different mobile logo: never substitute either. Only CSS height differs per place ("BRAND LOGO" in `theme.css`). The full artwork, with the small lines, is in `assets/img/brand/` for large uses; the schema `logo` points at `sriparna-infotech-logo.png` there.
- **`/info`** also offers a downloadable contact (`sriparna-infotech.vcf` at the root); keep it in step with the business identity constants below.
- **`index.html`** is the reference implementation and the only page with `#hero`, the bento grid, the marquee and the lead form. Its floating WhatsApp button stays hidden while the hero is on screen. Don't repeat a fact in several sections: the old "By the numbers" block and two review cards were removed (Dec 2026) because the hero strip and the review card already say the same.
- **Service pages + About + legal pages + `404` + `thank-you`** all use `page-hero` and the shared shell. They carry Jekyll front matter (`title`/`description` via `{{ page.title }}`).
- **FAQs are native `<details class="faq-item">` on every page, homepage included.** `site.js` only enforces one-open-at-a-time and logs a `faq_open` event. Keep the homepage's visible questions and its `FAQPage` JSON-LD word-for-word identical — Google requires the markup to match visible text. (The old JS accordion's Enter/Space handler blocked keyboard users from opening `<summary>` FAQs; don't reintroduce key handlers on `summary`.)
- **`info.html`** is a "digital business card" page — meant to be shared directly (QR code, WhatsApp, NFC), not browsed to via site navigation. It uses the shared `theme.css`/`site.js`/`site-footer.html` like every other page, but its own `<header>` comes from `_includes/info-nav.html`, not the shared `site-nav.html`: the real logo image plus direct links to the four service pages, since the shared nav's homepage-section anchors (`#services` etc.) wouldn't resolve to anything here. It is deliberately unreachable by internal links from any other page — no page links to it, on purpose — but it *is* `index, follow` and listed in `sitemap.xml`, so Google can still discover and index it. If you ever want it discoverable by browsing instead of only by direct link/QR, add it to `site-footer.html` and reconsider whether `info-nav.html` is still needed.

**`.reveal` sets `opacity:0` until JavaScript adds `.in`** — but only under `html.js` (set inline in `head-assets.html`), so if `site.js` fails the content is still visible. Never put it on an LCP element — no page hero uses it, deliberately.

### 3D layer (added Jan 2027)

| Piece | Role |
|---|---|
| `.story` section in `index.html` ("From First Call to Fixed") | Scroll-driven live 3D laptop: pinned for ~380vh (340vh on phones) while it opens, comes apart, shows the part that needs replacing, gets a new battery and closes with the logo on screen. The four step texts are real HTML and replaced the old process cards. Step 3 (quote) must stay before the battery moves: no work before approval. |
| `assets/js/3d/laptop.js`, `story.js` | The laptop model (built from shapes in code, no model file) and the scroll timeline, labels, drag-to-turn. Loaded by `site.js` with three.js (~135 KB gzip) only after `load` and when the section is within one screen, so page load is not affected. Stops when off screen; on slow phones it lowers the resolution, then draws only while scrolling. |
| `.story.is-flat` | Plain version (still picture + list) for reduced motion, Save-Data, no WebGL2, very low screens, or if loading fails. Keep it working. |
| `assets/img/3d/*.webp` | Transparent renders of our own models (`-s` = 300 px). Used in the hero, service cards (`.c-3d`) and service page heroes (`.page-hero.has-3d` + `.hero-3d`). Regenerate with `.github/scripts/3d/render.py`; models are in `devices.js` there. No brand logos on devices. |
| `.tilt` | Cards that lean towards the mouse (`site.js` sets `--rx/--ry`). Mouse only. |

`.reveal` tips its top edge *away* (positive rotateX); the other way widens the element and causes sideways scrolling.

### Digital Tools (`/digital-tools`, `tools/`)

Free browser tools that bring local search traffic and end in a call/WhatsApp CTA. Everything runs client-side; no file is ever uploaded and there is no backend.

| Piece | Role |
|---|---|
| Mobile rules | Phones are the main users. Use `SIT.openHtml()` for any print page (pop-ups are blocked on phones and in WhatsApp's browser), `SIT.today()` for dates (not `toISOString`), `SIT.loadImage()` (opens iPhone HEIC too) inside try/catch, cap canvases near 16 MP on touch devices, open PDFs for pdf-lib with `SIT.plainPdf()` (never `ignoreEncryption`, which silently broke pages of print-restricted PDFs), add `pointercancel` next to `pointerup`, and keep fields at 16px (iPhone zooms otherwise). The `Cropper` supports drag and pinch; set `crop.free = true` only where empty space is filled (passport photo). |
| `_data/tool_cats.yml` + `_layouts/tool-category.html` | Each category has a landing page at a root slug (`/free-pdf-tools` etc., files `free-*.html` with `layout: tool-category` and `cat:`). Title, description, H1, intro and FAQs live in tool_cats.yml. Tool pages link to their category in the breadcrumb (visible and JSON-LD) and the "More …" row. Root slugs avoid the `X.html` + `X/` clash on GitHub Pages. |
| `_data/tools.yml` | The catalogue (61 tools): slug, `cat` (hub section, a key of `_data/tool_cats.yml`), group (`solver` = unique problem solvers, shown with an "Only here" badge; `everyday` = common utilities), name, Bengali name, icon, accent, card text. Drives the hub cards, each page's "More Digital Tools" row and the hub's `ItemList` JSON-LD. Every entry must have `tools/<slug>.html` (the link checker enforces it). |
| `_data/tool_cats.yml` | Hub sections in display order (key, name, icon). The hub shows category chips and one section per category; the related row on a tool page uses the same `cat`. |
| `digital-tools.html` | The hub (CollectionPage + ItemList + FAQPage), with search (`hub.js`), a category bar that sticks under the header (`.t-catbar`, must stay a direct child of `<main>`), and "Recently used" (last 4 tools, from `si_recent` in localStorage, written by `common.js`; paths only). On phones each tool is a compact row (icon, name, Bengali name; badges shrink to icons) — 61 full cards made the page 22,800 px tall. Linked from the nav ("Tools") and the footer. Named `digital-tools`, not `tools`, because a `tools.html` next to the `tools/` folder would clash on GitHub Pages. |
| `_layouts/tool.html` | Layout for every tool page: head, `WebApplication` + `BreadcrumbList` + `FAQPage` JSON-LD, hero, CTA, FAQ (visible text and JSON-LD come from the same `faqs` front matter, so they always match), related tools, scripts. A tool page is front matter + the tool's markup only — see the comment at the top of the layout for the fields. |
| `_includes/tool-cta.html` | Call/WhatsApp banner under each tool (params `title`, `text`, `wa`). |
| `assets/css/tools.css` | Tool components (`.t-panel`, `.t-grid`, `.t-seg`, `.t-result`, `.t-stat`, `.t-tabs`, `.t-drop`, `.tools-grid`…), built from `theme.css` tokens. Loaded only by tool pages so other pages don't pay for it. |
| `assets/js/tools/common.js` | `window.SIT` helpers (WhatsApp links, download, copy, tabs, file drop, saving inputs to localStorage, share links that carry a form's inputs in `#s=` (buttons with `data-share="formId"` / `data-print` wire themselves), a no-dependency ZIP writer, Indian amount-in-words). Each tool has its own script, listed in its front matter `scripts`. Also `pdfjs()`, `pdflib()`, `qpdf()` (lazy library loaders) and `printDoc()` (clean printable A4 page in a new tab). Shared engines: `cctv-model.js` (CCTV bitrate/disk model), `image-engine.js` (cropper, size-targeted JPEG, signature clean-up), `pdf-open.js` (open a PDF with password prompt, page ranges, render), `docx.js` (tiny DOCX writer), `segment.js` (person cut-out: MediaPipe + plain-wall flood fill), `sign-pad.js` (signature pad, trim, text-to-PNG). Data files: `greeting-data.js` (wishes, 18 occasions × en/bn/hi), `letter-data.js` (letter templates en/bn), `problem-solver-data.js`. |
| `assets/js/tools/pdf-watermark-engine.js` | PDF Watermark Remover engine (`window.SIWM`, no UI, also runs in Node with pdf-lib for tests). It tokenises page and form content streams and finds watermarks as objects: Acrobat/Word `/Artifact /Watermark` blocks, watermark layers (OCG names), tilted/see-through/repeated text runs, repeated faded pictures and drawings, `/Watermark` and stamp annotations. Removal cuts only the drawing operators (inside watermark blocks colour/position changes are kept, so the rest of the page renders identically). Scanned pages are pixels: the page offers a separate light-mark cleaner that rasterises. Search keywords and synonyms for the hub live in `hub.js`. |
| `assets/vendor/` | Self-hosted libraries, loaded only by the tool that needs them; versions and licences in `assets/vendor/README.md` (qrcode, pdf-lib, pdf.js, qpdf-wasm, heic2any, MediaPipe selfie segmentation, JsBarcode). |

Rules: write icon classes in tool JS as full literal strings (`'fa-solid fa-check'`, never `'fa-solid fa-' + name`) so `build-icons.js` finds them; it also scans `_layouts/`, `tools/`, `assets/js/tools/` and the `icon:` fields of `_data/tools.yml` and `_data/tool_cats.yml`. SVG fills must use CSS classes, not `fill="var(--x)"` attributes (variables don't work in presentation attributes). In tool scripts, read form fields with `form.elements.namedItem(name)` when a name could clash with built-ins like `item` or `length`. The PDF unlock tool only removes a password the visitor types; never add password guessing. Don't put prices for Sriparna's own services in tools — the owner hasn't published any; the printer-cost tool's figures are labelled examples the visitor replaces. The exam-photo "bank exams" preset comes from IBPS-style bank recruitment notices (photo 200×230 px 20–50 KB, signature 140×60 px 10–20 KB, thumb 240×240 px 20–50 KB, declaration 800×400 px 50–100 KB); only add presets that can be checked against an official notice, and keep "paste the rule from your notice" as the main path. The internet check uses Cloudflare's public speed-test endpoints (`speed.cloudflare.com/__down`, `/__up`, `/meta`) and `api.ipify.org` from the visitor's browser; the password leak check uses the Have I Been Pwned range API (k-anonymity: only 5 hex characters of the SHA-1 are sent). Those are the only third-party requests the tools make. The GST tab "Bill / Quotation maker" (`gst-bill.js`) prints from a pop-up window, like the QR card and passport photo sheet. Editable row tables use `.t-items` and give each cell a `data-l` label so they stack into cards under 560 px.

### Local-lead pages (added Dec 2026)

| Piece | Role |
|---|---|
| `_includes/wa-url.html` | **Every** WhatsApp link (`href="{% raw %}{% include wa-url.html %}{% endraw %}"`). Pre-fills the page's `wa_msg` front matter (or a tool's `wa_text`, or `msg=` param) plus a "(From: sriparnainfotech.com/<page>)" line, so each chat shows which page brought the lead. Bengali pages (`lang: bn`) get Bengali text. Never hard-code a bare `https://wa.me/917003872122` again. |
| `website-design.html`, `amc-annual-maintenance.html` | Service pages for website design (example: Dreamer Swimming Foundation, same facts as `our-work.html`) and annual maintenance contracts. No prices, visit counts, response times or parts policy are stated: the owner hasn't given them — add them only when he does. |
| `bn/laptop-cctv-service-barasat.html` | Bengali landing page (`lang: bn`). Only claims the English pages already make (free diagnosis, doorstep diagnosis subject to availability, warranty confirmed with quote, hours, no remote support). Address stays in the exact English NAP wording. |
| `bn/tools/<slug>.html` | Bengali copies of the five most-used tools (image-compressor, passport-photo, exam-photo-signature, image-to-text, pdf-unlock). `layout: tool` + `lang: bn`; the layout then switches canonical, hreflang pairs (English page links back when its `_data/tools.yml` entry has `bn_page: true`), frame text and CTA to Bengali. The markup is a hand-translated copy of the English page — **when you change an English tool's markup, change its Bengali copy too**. Messages the shared scripts write at run time are translated by `assets/js/tools/bn-strings.js` (first entry in `scripts`): add any new user-facing English string there (exact text or a pattern). The link checker fails if `bn_page: true` has no file. |
| `tips/*.html` + `_layouts/article.html` + `tech-tips.html` | Bengali how-to articles (BlogPosting JSON-LD) and their hub. Field list at the top of the layout. Only general advice that is true everywhere; no prices or brand rankings. The hub and "more tips" list pick up new articles automatically. |
| Bengali typography | `html:lang(bn)` in `theme.css` adds Bengali system fonts to the font stacks and resets negative letter-spacing (it breaks joined letters). |

**SI Tools app (PWA).** Tool pages (layouts `tool`, `tool-category`, and pages with `app: tools`, i.e. the hub) link `tools.webmanifest` instead of `manifest.webmanifest`, so the tools install as their own app ("SI Tools", icons in `assets/img/app/`). The hub's "Use the tools like an app" card (`assets/js/tools/app.js`) shows the install prompt (or iPhone / browser-menu instructions) and "Save for offline use", which asks `sw.js` to fill the `si-tools` cache from `assets/js/tools/offline-files.json` (Liquid-generated: every tool page, category page, tool script and vendor library except the ~26 MB AI models). `si-tools` is the one cache a deploy doesn't clear; returning visitors who saved before get it refreshed quietly on the next hub visit. `online: true` in `_data/tools.yml` marks tools that always need internet (badge on the hub card).

### Lead form

The homepage contact form (`#leadForm` in `index.html`) submits via `fetch` (JSON POST `{name, phone, service, message}`) to a Cloudflare Worker at `https://sriparna-infotech-lead-form.thetechachiever.workers.dev`, not a Jekyll/GitHub-hosted endpoint. The worker itself is not part of this repo.

Client side (`site.js`): per-field validation with inline hints and `aria-invalid`; phone normalised to `+91XXXXXXXXXX` (accepts 0/91/+91 prefixes, must be a valid 6–9xxxxxxxxx mobile); honeypot field `#f-website` plus a 2.5 s minimum fill time drop bots without calling the worker; 12 s request timeout. On success it sets `sessionStorage.si_lead_sent` and redirects to `/thank-you` — `thank-you.html` fires the `generate_lead` conversion **only** when that flag is present, so reloads/direct visits don't inflate conversions. On failure it shows an error and reveals a "Send this on WhatsApp instead" button pre-filled with the form contents.

### Analytics

GA4 lives in **one place**: `_includes/analytics.html`. Every page, with no exceptions, pulls it into `<head>` with `{% include analytics.html %}`. Never paste the snippet inline as well; a second `function gtag()` definition re-binds the `dataLayer` push target and double-counts pageviews.

Pages also fire conversion events via inline `onclick="gtag('event', 'generate_lead', ...)"` on the Call and WhatsApp buttons. These depend on the include being present in `<head>`; without it they throw `ReferenceError: gtag is not defined` and silently record nothing. Any new page carrying those buttons must carry the include too.

The `*-repair` redirect stubs generated by `jekyll-redirect-from` deliberately have no tracking — they are `noindex` bounce pages that redirect before a pageview would be meaningful.

### SEO / structured data

The `LocalBusiness`/`Organization` entity (`@id` `https://sriparnainfotech.com/#business`) is defined **once**, in `_includes/schema-business.html`, and every page that needs it pulls it in with `{% include schema-business.html %}` (homepage also passes `with_rating=true` to add `aggregateRating` — kept on the homepage only, not duplicated site-wide). Never hand-write a second copy of this node; that's exactly the duplicate-entity problem this include exists to prevent. Extend it in one place if a field needs to change.

`_includes/schema-website.html` (the `WebSite` entity, `@id` `.../#website`) is emitted on the homepage only, via `{% include schema-website.html %}`. Other pages may reference it by `@id` (e.g. `"isPartOf": {"@id": "https://sriparnainfotech.com/#website"}`) without redeclaring it.

Everything else in each page's JSON-LD graph — `Service`, `FAQPage`, `BreadcrumbList`, `AboutPage`, `WebPage` — is page-specific and correctly hand-written per page, each with its own `@id` scoped to that page's URL (e.g. `.../cctv-installation#service`). Open Graph / Twitter meta tags are also still hand-duplicated per page, not generated. When copying a page as a template for a new one: swap in the shared includes rather than copying the business node inline, update the canonical URL, OG tags, and the page-specific JSON-LD `@id`/breadcrumb entries, and add the new URL to `sitemap.xml`.

### Renaming a page (redirects)

Never rename a page without leaving a redirect behind — the old URL is likely indexed. Add the old slug to the new page's `redirect_from:` front matter (extensionless, e.g. `- /printer-repair`); `jekyll-redirect-from` is enabled in `_config.yml` and is whitelisted on GitHub Pages, so no `Gemfile` is needed. One extensionless entry covers both `/slug` and `/slug.html`, because Pages serves `slug.html` at both.

`_config.yml` pins `url: "https://sriparnainfotech.com"`. Do not remove it — `jekyll-redirect-from` writes *absolute* targets, and without `url` it falls back to a `github.com/pages/...` address inferred by `jekyll-github-metadata`, which would bounce live visitors off the domain.

Note this is a **meta-refresh + `rel=canonical`** redirect, not an HTTP 301 — GitHub Pages serves static files and cannot emit a 3xx status. Google treats an instant meta refresh as a permanent redirect for indexing, so it consolidates ranking signals, but automated tools checking for a literal `301` will see `200`. A true 301 would require a proxy (e.g. Cloudflare) in front of the domain; DNS currently points straight at the Pages IPs.

The `/*-repair` -> `/*-service` rename is the existing example.

### Business identity constants

Reused verbatim across pages — keep consistent if changed. Everything except the two Google Business Profile links (address, phone, geo) originates in `_includes/schema-business.html`, so update it there and every page inherits the change automatically:
- Phone: `+917003872122` (displayed `+91 70038 72122`)
- WhatsApp: `https://wa.me/917003872122`
- Address: 05 No, Suryasenpally, Shastriji Road, Nabapally, Barasat, Kolkata-700126 (owner's exact wording, 13 Dec 2026; keep it identical on the Google Business Profile). Schema: streetAddress "05 No, Suryasenpally, Shastriji Road, Nabapally", Barasat, West Bengal 700126, IN
- Geo: `22.7253453, 88.4560981` — the real coordinates from the business's own Google Business Profile (resolved from the `hasMap` / footer `maps.app.goo.gl` link), not an approximation
- GA4 measurement ID: `G-LKGQF83WF9`
- Share image: `og-image.jpg` (1200×630, used by every page's `og:image`/`twitter:image` and the schema `image`). The old `hero-bg.webp` was portrait 800×1067 and WebP, which WhatsApp/Facebook previews crop badly or skip.
- Google review link (used for the homepage rating pill and footer social icon): `https://g.page/r/CV5im1gWlR9eEBM/review` — note this differs by path segment from the *bare* profile link used as `sameAs` in schema (`https://g.page/r/CV5im1gWlR9eEBM`, no `/review`); both are the same Business Profile and both are intentional, not a typo
- Legal entity: "Sriparna Infotech, a unit of Shreya Trading" (MSME Udyam registered)
- Service area: Barasat, Nabapally, Madhyamgram, New Barrackpore, North Kolkata — the business explicitly does **not** offer remote technical support (see disclaimer in `_includes/site-footer.html`) and is not affiliated with Microsoft/Apple/Dell/HP/Lenovo or other OEMs.

### Automation (GitHub Actions)

All free, in `.github/workflows/`, with logic in `.github/scripts/` (plain Node 20, no dependencies). Problems surface as GitHub issues assigned to the repo owner, so they arrive by email / the GitHub mobile app; nobody has to remember to check anything.

| Workflow | When | What it does |
|---|---|---|
| `site-health.yml` "Website Autopilot" | daily 07:07 IST, on every push to `main` (it first waits for that commit's Pages build to finish), Mondays 08:43 IST (weekly mode) | `site-health.mjs` reads the **live** sitemap and checks every page (200, title, description, canonical = sitemap URL, H1, phone present, valid JSON-LD, no raw Liquid), every same-origin CSS/JS/image/font, the custom 404, HTTPS cert expiry and the latest Pages build. Failures open one "🚨 Website problem detected" issue that updates itself and closes when fixed. Weekly mode adds PageSpeed (mobile + desktop) as a comment on the "📊 Weekly website report" issue, and re-enables the scheduled workflows (public repos lose schedules after 60 days without commits; don't remove this). Test locally with `SITE_URL=http://localhost:4000 node .github/scripts/site-health.mjs`. |
| `reviews-sync.yml` | daily 08:17 IST | `sync-reviews.mjs` reads rating + count from the Google Business Profile (Places API (New)) and commits `_data/reviews.yml` if changed, then requests a Pages build. Skips without the `GOOGLE_API_KEY` secret; optional repo variable `GOOGLE_PLACE_ID` pins the listing. Refuses implausible data or a drop of more than 5 reviews (fails the run instead). |
| `auto-maintain.yml` | every push that changes HTML | `stamp-lastmod.mjs` sets `last_modified_at` (IST date) on each page whose content the push changed (a diff touching only that line is ignored), regenerates `assets/css/icons.css` if a new icon class appeared, and commits both; fails loudly on an unknown icon name. |
| `link-check.yml` | push / PR touching HTML | internal link check (pre-existing). |
| `dependabot.yml` | monthly | PRs to bump action versions. |

Commits made by these workflows use `GITHUB_TOKEN`, which does not trigger other workflows, so they explicitly `POST /pages/builds` to redeploy. Secret `GOOGLE_API_KEY` (one Google Cloud key with **Places API (New)** and **PageSpeed Insights API** enabled) powers both review sync and reliable PageSpeed scores; everything else works without it.

### Live open/closed status

Any element with `data-open-status` gets an "Open now · until 10 PM" / "Closed now · opens tomorrow at 8 AM" pill, computed in IST (`Asia/Kolkata`) regardless of the visitor's timezone. Hours live in the `BUSINESS` constant at the top of `site.js` — keep them in step with `schema-business.html` if they change.

### Local preview without Ruby

If Jekyll isn't installed, any Liquid renderer that supports Jekyll-style `include` params and `site.data` will do for a smoke test; the authoritative check is still the `github-pages build` Docker command above.

### Caching

**There is no custom cache policy, and none can be set from this repo.** GitHub Pages serves everything — HTML, CSS, JS, images alike — with a fixed `Cache-Control: max-age=600` (10 minutes) and does not read any cache directive from `_config.yml`.

`_config.yml` previously carried a `defaults` block setting `cache_control: max-age=31536000` for `images`/`assets` scopes. It never did anything: `cache_control` is not a key Jekyll or Pages acts on, and those `type:` values only match Jekyll collections, which this site does not define. Verified against the live site — every asset returns `max-age=600`. Do not re-add it.

The practical upshot is the opposite of what that block implied: returning visitors pick up changed images within about 10 minutes, so **cache-busting renames are not needed**. If a long-lived asset cache is ever genuinely wanted, it requires a CDN/proxy in front of the domain (e.g. Cloudflare), not a Jekyll setting.
