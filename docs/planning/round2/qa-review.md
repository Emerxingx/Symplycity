# QA Lead and Reviewer, Round 2: symplycity.com

Prepared Sun Dec 13, 2026 (America/Vancouver). This file covers two roles. **Part A (QA Lead)** says how we prove the site works before and after Jan 4. **Part B (Reviewer)** plays devil's advocate against the round-1 plans. This is planning only: no code, no pushes, no deploys and no account changes.

**Inputs:** `context.md`, `brief.md`, `round2/conflicts.md`, and all five round-1 files (`researcher.md`, `architect.md`, `security.md`, `growth.md`, `seo.md`), each read in full. The ten fact checks in §6 were run on the web on Dec 13, 2026. Two of them could not be fully settled from primary sources (GitHub Pro's current price, and Calendly events from a plain iframe), and they are marked as such.

**Section references:** "Arch" = architect.md, "Sec" = security.md, "Growth" = growth.md, "SEO" = seo.md, "Res" = researcher.md, "C#" = a row in conflicts.md.

---

## 0. Decisions at a glance

| # | Decision | Why | Rejected | What would change it |
|---|---|---|---|---|
| Q1 | **One toolchain for every check: Node/TypeScript.** That means Vitest, Playwright, Lighthouse CI (LHCI) and small Node scripts. Security's Python checkers become Node scripts under renamed IDs (S0–S7; see X1). | Node is the one runtime that the VM, CI and agents already share. One test runner means every gate is tested the same way, with broken fixtures. | Two parallel implementations (TS policy gates in `src/policy/` plus Python security scripts) that check the same rules with different field names. | None. |
| Q2 | **One clock.** Every date-driven state reads a single `now()` helper. Non-production builds can override it with `SYMPLY_NOW` (ISO time with offset). **A production build fails if `SYMPLY_NOW` is set.** An ESLint rule bans `new Date()` / `Date.now()` outside the helper. | Lets us test the Jan 4 opening, the Feb 12 deadline, the Feb 13 switch, offer expiry and "last call" copy before they happen. | Testing date logic by waiting for the date, or by editing content. | None. |
| Q3 | **Form test flag.** Non-production builds name every form `<name>-qa`. E2E tests post `qa_test=1` from `qa+<run-id>@example.com`. Netlify notifications and the Zapier webhook are attached **only to production form names**, and the Zapier zap also filters out `qa_test`. | A `submission-created` function runs *after* Netlify has stored a submission. It cannot stop Netlify's own notifications or webhooks (see X35). Separate form names can. | Arch ADR-011's "function drops non-production submissions". | The Netlify setup task finds that forms from branch deploys don't register as separate forms. Then rely on the `qa_test` filter alone. |
| Q4 | **Visual regression: yes, but narrow.** Playwright screenshots, run in the pinned Playwright Linux container on GitHub Actions. At most 24 baselines: the brand components (BrandName, Seal, Tagline, PartnerLabel) and 6 key templates. Lane A PRs only. **Advisory until Mon Jan 18, blocking after.** Baselines are updated only by a labelled CI run, never on the VM. No SaaS. | Brand rules (the seven-Y rule, colourways, labels) are visual, and CSS drift between parallel agents is the risk the Senior Dev raised in Arch ADR-002. | No visual tests (drift lands unseen). Percy or Chromatic (cost, a third party, uploads of unpublished pages). Full-site snapshots (flaky, high upkeep). | More than 2 false failures a week: cut scope to the brand components only. |
| Q5 | **Browser and device matrix.** Automated: full E2E on Chromium; smoke on WebKit and Firefox. Manual, on real devices, for each Lane A release that changes templates: iPhone Safari, Android Chrome (plus Samsung Internet if a device is at hand), Windows Edge or Chrome. Support floor: Safari/iOS 16.4+, and the last two majors of Chrome, Edge, Firefox and Samsung Internet. | Most residents and owners arrive from a QR code or Instagram on a phone, and WebKit is the engine most likely to differ. | Testing every browser on every PR (slow); BrowserStack (a cost and a vendor). | Analytics after 8 weeks shows a browser above 5% of visits that isn't in the matrix. |
| Q6 | **No automated real bookings.** E2E simulates Calendly's `postMessage` from *inside* the real calendly.com frame. One real booking is made on launch day, and again after any change to the booking chain. | Automated bookings would fill Avi's calendar and send real emails. | Mocking the whole iframe (it would never test the origin check). | None. |
| Q7 | **QA sign-off owner: Moaziz**, with Avi as backup. The checklist in §3 is written for a non-developer, and the agent attaches the machine evidence. | It is the only independent check in a two-person team, because Avi already approves code PRs. | Avi signing off his own agents' work; a QA contractor (cost). | Avi names another QA owner in his answer to Arch ADR-021, question 3. |
| Q8 | **Unknown `/q/` codes return a real 404** with a helpful page (search, latest edition, nominate). | SEO T13 forbids soft 404s. A 200 hides broken print codes from monitoring. | Arch ADR-014's 200 + noindex page. | None. |
| R1 | **The Jan 4 scope is too heavy for the calendar.** §8 lists what to cut. The PM picks, by **Mon Dec 21**, between Growth's Jan 4 minimum set (Growth §2.4) and the fallback site in §9. | About 31.5 agent hours of platform work (Arch §8.2), plus Growth's Jan 4 list, over the holidays, with blockers B1–B6 still open. | Starting work and hoping. | Tasks 1–7 are done by Dec 23 and B1 is decided by Dec 21. |
| R2 | **Promotion: one manual, lane-aware `promote.yml`** instead of four workflows. In the founders' window, code releases run as **release trains (Tue and Thu)**, so pending code never blocks a seat flip (X19). | Growth requires board updates within one hour. Arch ADR-023 blocks every content promotion while any code commit waits for QA. | Arch's `content-autopromote` + `lane-label` + label-guard workflows. | More than 15 promotions a week, which would justify automation. |

---

# Part A: QA Lead

## 1. Test strategy

### 1.1 Layers, and where each one runs

Legend: **B** = blocks at this point, **R** = runs and reports only, blank = not run.

| Layer | Tools | VM: `npm run verify` | PR CI | Deploy Preview (after deploy) | `utwebqdev` release candidate | Production (after promote) | Scheduled |
|---|---|---|---|---|---|---|---|
| L1 Unit and gate fixtures | Vitest | B | B | | | | |
| L2 Build checks | `astro check`, `tsc`, ESLint, Stylelint, html-validate, gate runner (G1–G9), content lint, byte budgets, linkinator on `dist` | B | B | | | | Nightly rebuild (R) |
| L3 E2E | Playwright | Smoke on `astro preview`, then stopped (B) | | Smoke on changed templates, Chromium (B) | Full on Chromium + smoke on WebKit and Firefox (B) | Smoke (opens an incident) | |
| L4 Accessibility | `@axe-core/playwright`, keyboard specs, manual screen reader | | | axe on changed templates (B) | axe on all templates + keyboard paths (B) + manual (checklist) | axe on 3 key pages (R) | |
| L5 Performance | `check-budgets.mjs` (bytes), `@lhci/cli` | Bytes (B) | Bytes (B) | LHCI on changed templates (B on budgets, R on score) | LHCI on all templates, median of 3 (B) | LHCI on 3 pages (R) | Nightly LHCI on production (R) |
| L6 Visual | Playwright `toHaveScreenshot` in the Playwright container | | Lane A only (R until Jan 18, then B) | | | | |
| L7 Links and redirects | Register unit tests, `_redirects` generator tests, live redirect specs | Unit (B) | Unit (B) | Vanity paths and `/q/` (B) | Every register entry (B) | Every entry, plus host redirects that exist only in production (opens an incident) | External link check nightly; QR destination check weekly from March |
| L8 Security | Sec S0–S5 static, S6 probes, ZAP baseline | Static subset (B) | Full static (B) | S6.1–S6.7, S6.9, S6.10 (B) | All of S6, including S6.8 form abuse (B) | S6 with `--expect-public` (opens an incident) | ZAP nightly on `utwebqdev`, weekly on production |
| L9 Content QA | Content lint + human checklists | B | B | Editor's preview check | Sign-off checklist §3 | Spot-check | |

**Rules for all layers:**
- No test may be skipped without an issue number in the skip reason.
- One automatic retry in CI. A test that passes only on retry twice in a week is quarantined with an issue, and a release cannot rely on a quarantined test.
- Each run ends with `check:servers`. A leftover listener fails the run (Avi's step 5).
- Fixtures never contain real residents' names or photos (Sec §7, QA). A CI check fails if any fixture name matches a `display_name` in `src/content/profiles/`.

### 1.2 Unit tests: the policy gates G1–G9, with deliberately broken fixtures

**How it works.**
- Each gate is a pure function in `src/policy/`. A gate runner (`npm run gates`) loads the content collections and runs every gate. The Astro build calls the same runner, so the gates can't be skipped.
- Fixture trees live under `tests/fixtures/gates/<gate>/{broken,near-miss}/<case>/`. For each case, Vitest runs the runner on the tree. A **broken** case must fail and name the gate ID and the file. A **near-miss** case must pass, which proves the rule isn't too broad.
- **One full `astro build`** on a single broken fixture proves the build actually wires in the runner. It runs in CI whenever `src/policy/`, `content.config.ts` or `astro.config.mjs` changes, and nightly.
- **Severity by context** (resolves X2): every gate is an error on `main`, `utwebqdev` and production. In Deploy Previews, G1, G2, G4, G5 and G6 show as a banner (editors must be able to preview a draft before its release is signed). G3, G7, G8 and G9, and every security check, stay errors in previews too.

| Gate | Broken fixtures (must fail) | Near-miss fixtures (must pass) |
|---|---|---|
| **G1 Consent** | A featured Profile with `release.status: pending`. A release whose scope lacks `web`. A video guest whose scope lacks `video`. `minors_present: true` with guardian consent pending. A `withdrawn` release: the item must be **absent** from `dist`, and its URL must be on the generated 410 list. | Signed release, full scope. A Profile not featured anywhere, with release pending. |
| **G2 Paid label** | `paid.status: partner-content` outside `/partner/`. `kind: cover` with `partner-content`. Free-text label in the body instead of the component. A sponsor link without `rel="sponsored"`. A paid package with no disclosure line. A paid offer card or listing card without the label (see X14). | Unpaid story with an editorial link to a business (normal link). |
| **G3 No home address** | Profile quote "we live at 12345 Dewdney Trunk Road". Event text "meet at 22 Maple Cres". A BC postal code (e.g. `V2X 1A1`) in Profile or Event text. A listing with `address_public: false` whose address still renders. | A listing with `address_public: true` and a storefront address. A story mentioning "Lougheed Highway" with no house number. "Haney Place Mall". |
| **G4 Alt text** | Missing alt. `alt="IMG_4031.jpg"`. `alt="pic"` (under 5 characters). | Decorative image with `alt=""` and `decorative: true`. |
| **G5 Rates** | A published card with a price `confirmed: false` displayed as a number (it must render "Ask us"). **"[TO CONFIRM]" anywhere** in content or in `dist` HTML. Two cards with overlapping effective dates. A lead offer that doesn't equal the lowest confirmed price. | A draft card with unconfirmed prices (not rendered). |
| **G6 Offers** | An offer with no `confirmed_in_writing_on`. An offer whose `valid_to` is before `SYMPLY_NOW` and still renders. | An offer valid through Dec 31, 2027 rendered with `SYMPLY_NOW=2027-12-31T23:59-08:00`. |
| **G7 Link register** | A duplicate code. A code present in the production register but deleted. A reused retired code. An external host not on the allowlist. An `http://` destination. A destination taken from a query string (`?url=`). A code that doesn't match the format regex (X5). | Retiring a code with a `retired_to` destination. |
| **G8 Contrast** | A colourway text pair below 4.5:1. Accent #CF1F2E on navy #0E1B2E used for body-size text (about 3.2:1). A focus-ring colour below 3:1 against its background (WCAG 1.4.11; added). | The same accent on navy at ≥ 24 px, or ≥ 18.7 px bold. |
| **G9 Noindex guard** | A production build with `noindex` on a story template. A non-production build missing `noindex` on any page, or missing the `X-Robots-Tag` header rule. A sitemap emitted in a non-production build. **A production build with `SYMPLY_NOW` set** (Q2). | The production PDF header rule `X-Robots-Tag: noindex` (allowed by the allowlist). |

**Other unit tests (same layer):**
- **Derive helpers:** the seat counter ("N of X open") is computed from `ad-positions` and Advertisers, never typed (X16). Reach is the sum of zone homes. The delivery calendar has one zone per month for 12 months, and an Edition override wins.
- **Clock and time zone:** the boundaries in §4.3 are tested under both `TZ=UTC` and `TZ=America/Vancouver`. CI runs in UTC, and Feb 13 at 00:00 PT is 08:00 UTC.
- **UTM builder:** every value is lowercase ASCII with hyphens and comes from Growth §5.5's allowed lists. Internal links get no UTMs. There are no empty parameters.
- **Edge function `links.ts`** (when built): tested against a fake Blobs store. Keys are `scans/<yyyy-mm>/<code>/<id>`. No IP, no user agent. Codes are lowercased before lookup. The store name depends on the context, so `utwebqdev` and preview scans never reach the production counts (X36).
- **JSON-LD generators:** a snapshot plus the required properties per type from SEO §3.3. This replaces SEO T18's "Rich Results Test in CI", which has no API (see X13b). The Rich Results Test is run by hand on one URL per template at release (§3, item 16).

### 1.3 Build checks (L2)

One command, `npm run verify`, runs these in order. Each step prints one summary line, which gets pasted into the PR.

1. `astro check` + `tsc --noEmit`, ESLint (including `eslint-plugin-jsx-a11y`-style rules for Astro), and Stylelint with the token rule (Arch ADR-002).
2. **Gate runner** G1–G9, at the severity for the target context.
3. `astro build` + Pagefind (only once search ships; see §8).
4. **html-validate** on `dist`, recommended preset. Errors block (duplicate IDs, invalid nesting, missing form labels); warnings only report.
5. **Content lint** on `src/content` and `dist` (§1.10).
6. **Byte budgets** per page type (Arch ADR-027) and the third-party origin inventory (Sec G4.9).
7. **Forms check** on `dist`: each form has a hidden `form-name`, a honeypot, `method=post`, no `type=file`, no pre-checked consent box, and the notice text (Sec G4.11). It also checks the form-name suffix rule (Q3).
8. **Output hygiene:** no source maps, dotfiles, dev-server strings or secret values (Sec G4.1–G4.4), and no GPS in images (Sec G4.12).
9. **linkinator** on `dist`: internal links and anchors only. External links run nightly.
10. **Redirects generator test:** the `_redirects` file generated from the register is diffed against the expected rules. Order matters: forced (`!`) rules and host rules come first.
11. `check:servers` (Arch §7, step 3; Sec G5).

### 1.4 E2E with Playwright, per template and per form

**Shared fixture `pageAudit()`**, run on every route in `tests/fixtures/urls.json`:
- 200 status, exactly one `<h1>`, and `lang="en-CA"`.
- Title and description match SEO §5.4's template for the page type. The canonical is absolute and self-referencing on `https://www.symplycity.com/…/`, with a trailing slash.
- `noindex` is present on preview and `utwebqdev` pages, and only there.
- **Zero console errors and zero `securitypolicyviolation` events** (Sec §3.1). Console noise from inside the Calendly frame is allowlisted by frame URL only.
- **Network rule:** no request leaves for an origin outside the inventory, and **no request goes to `*.youtube.com`, `*.ytimg.com`, `*.google.com`, `*.googleapis.com`, `*.doubleclick.net` or any Meta domain before the user interacts.**
- The skip link moves focus to `<main>`.
- The header shows "Book a call" and the contact link in the same relative order on every page (WCAG 3.2.6 Consistent Help).
- The footer carries the publisher line, the independence disclaimer (Res row 23) and the privacy link.
- JSON-LD parses, and OG tags include `og:image:width` and `og:image:height`.

**Analytics in tests.** The `track()` helper pushes every event to `window.__scEvents` in non-production builds. Fathom loads only in production (Arch §6, env vars). E2E asserts on that array: `book_call_click` per CTA, `calculator_used` **once** per page view, and so on (Growth §5.4).

**Templates for Jan 4 (and later):**

| Template / route | Specific assertions |
|---|---|
| Home `/` | Stories lead, and the "For businesses" band comes after (Growth §1). The proof strip shows only figures with a source and an "as of" date. No frequency or copies-per-edition claim until B1. |
| City hub `/maple-meadows/` | The title says "Maple Ridge & Pitt Meadows" (SEO D4). The independence disclaimer is present. |
| Advertise `/maple-meadows/advertise/` (vanity `/founders`, `/advertise`) | The rates table matches the rate-card fixture cell by cell, the heading carries the effective date, and the footnote sits on the same screen as the "from" price. Mobile term switch: keyboard-operable, defaults to 12 months. Total-for-term rows. Calculator output matches a hand-computed case and is announced through `aria-live="polite"`. Board statuses come from data, and no name appears without opt-in. No countdown element. FAQ uses `<details>`. |
| Book `/book/` | The iframe `src` is the Settings event URL, with `embed_domain`, `embed_type=Inline` and the first-touch `utm_*` (land on the advertise page with UTMs, then click through). No empty UTM parameters. The fallback link works with JavaScript disabled. **Message test:** a `calendly.event_scheduled` posted from inside the real Calendly frame adds exactly one `calendly_booked`. The same message from the page's own origin, or from a `data:` iframe, adds **none**. |
| Nominate `/maple-meadows/nominate/` | See forms. The purpose notice is above the form. The "under 19" answer shows the guardian wording. There is no home-address field. |
| Story `/maple-meadows/stories/<slug>/` | Byline and dates with time zone. Article JSON-LD. Label shown when paid. The YouTube facade behaves (below). |
| About / standards / team | Team names, roles, phone 778-887-8465 and email match Settings. The cover policy is stated (§7). |
| Privacy `/legal/privacy/` (vanity `/privacy`) | All sections from Sec §4.5 present. Says data is processed outside Canada. Names the privacy officer. |
| Links `/links/` | At most 6 buttons in the Growth §4.3 order. Buttons carry no UTMs. noindex,follow (X11). |
| Media kit `/maple-meadows/advertise/media-kit/` | Reads the same rate data. The PDF link is served with `X-Robots-Tag: noindex`. |
| 404 | Real 404 status, with search and popular links. `/q/zz-unknown` also returns 404 (Q8). |
| *Later:* edition, community, events, directory, offers, find-a-copy, video, delivery calendar | Added to `urls.json` when each ships. The same `pageAudit()` applies. Event JSON-LD goes on detail pages only (SEO §3.3). |

**YouTube facade (wherever used):**
- Before the click: zero requests to Google hosts, and the poster comes from our origin.
- Enter and Space activate it. After activation, an iframe loads from `www.youtube-nocookie.com` with a `title`, and its `allow` attribute matches the Permissions-Policy (Sec §3.1).
- The `Referrer-Policy` header is `strict-origin-when-cross-origin`, which prevents YouTube's Error 153 (Growth §4.6).

**Forms** (nominate; and when live: newsletter, venue signup, event submission, waitlist, city interest, media-kit reminder, redemption report):

| Check | How |
|---|---|
| Detected by Netlify | The built HTML has `data-netlify="true"` and a hidden `form-name`. The name ends in `-qa` outside production (Q3). |
| Labels, errors, recovery | Submitting empty fields shows an error summary that receives focus. Each error is tied to its field with `aria-describedby`. Errors are announced. |
| Privacy rules | No `type=file` (C5). No pre-checked box. The CASL wording is present on any consent box. No address field. |
| Redundant entry (WCAG 3.3.7) | A city or community chosen once is prefilled on the next form in the same session. |
| Honeypot | Playwright never fills `bot-field`. A separate spec fills it, and the submission must not appear in the `-qa` form list. That check is **manual** in the sign-off (§3, item 20), because we hold no Netlify token (Arch ADR-024). |
| Success path | A post with `qa_test=1` lands on the success page and fires `*_submitted` once. |
| Server-side limits | Netlify Forms has no server-side validation rules, so Sec §3.5's length and URL limits can only be `maxlength` attributes plus Akismet. Formula escaping happens in the Zapier step. **Accepted gap:** add a validation function only if abuse shows up. |

### 1.5 Accessibility (WCAG 2.2 AA)

**Automated.**
- axe-core with the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` (the last one includes `target-size`). Zero serious or critical issues, on every template.
- Runs at **320**, 360 and 1440 px, in light and dark. 320 is added because WCAG 1.4.10 Reflow is defined at 320 CSS px, and the prototype was only checked at 360.
- One pass with `forced-colors: active` emulation, to check the accent Y's and labels stay visible in Windows High Contrast mode.
- LHCI's accessibility score is reported, but axe is the gate.

**WCAG 2.2 criteria we test explicitly:**

| Criterion | Test |
|---|---|
| 2.4.11 Focus Not Obscured (Minimum) | Tab through each page at 360 px. For each focused element, the point at its centre must belong to the element itself, not to **Growth's sticky mobile "Book a call" bar** or the header. This is the most likely failure. |
| 2.5.8 Target Size (Minimum) | axe `target-size`, plus a manual check of the term switch, board chips and footer links. |
| 2.5.7 Dragging Movements | No sliders or drag-only controls. The calculator uses `<select>` and number inputs. |
| 3.2.6 Consistent Help | DOM-order snapshot of the help links in the header and footer, identical on every template. |
| 3.3.7 Redundant Entry | Covered in §1.4 (forms). |
| 3.3.8 Accessible Authentication | Applies only to the CMS, which uses GitHub sign-in. Out of scope for the public site, but we confirm passkeys or password managers work for Avi and Moaziz. |
| 1.4.10 Reflow, 1.4.4 Resize Text, 1.4.12 Text Spacing | 320 px with no horizontal scroll. At 200% zoom, no clipped text. The text-spacing bookmarklet styles applied through Playwright, with no overlap. |
| 1.4.1 Use of Colour | Board statuses use words as well as colour. Paid labels are text, not colour alone. |
| 1.4.3 / 1.4.11 Contrast | G8 for tokens. A Playwright check of the computed colours of every rendered BrandName and Tagline Y (accent text at its actual size). |

**Brand-specific check.** The accessible name of each `BrandName` instance equals the name style in Settings, read as a word. The coloured Y spans are `aria-hidden`. Checked with `getByRole(…, { name })` and the accessibility tree snapshot.

**Keyboard-only paths** (Playwright, no mouse):
1. Home → Advertise → term switch → calculator → "Book a call" → `/book/` → into the iframe, and out again → fallback link.
2. Nominate: fill, cause an error, recover, submit.
3. Mobile menu: open, move through it, close with Esc. Focus returns to the toggle.
4. YouTube facade: activate, then Tab moves into the player.
5. Delivery lookup (from Feb 12): choose a community; the result is announced.
6. Newsletter signup (when live).

**Manual screen-reader pass** (on releases that change these templates): NVDA + Firefox on Avi's Windows machine, and VoiceOver on iPhone, over Home, Advertise, Book and Nominate. Recorded in §3, item 18.

### 1.6 Performance (LHCI budgets)

- **The deterministic gate is bytes.** `check-budgets.mjs` checks the per-type HTML, CSS, JS, font and image limits from Arch ADR-027 on `dist`. It blocks in the VM and in PR CI.
- **LHCI** runs on previews and `utwebqdev`: mobile simulation, 3 runs, median.
  - **Errors:** CLS ≤ 0.05, LCP ≤ 2.0 s, TBT ≤ 150 ms, Best Practices ≥ 95, and the third-party request count per page type.
  - **Performance score:** ≥ 90 is a *warning* on PRs (CI runners are noisy) and an *error* on `utwebqdev`.
  - **SEO score:** the `is-crawlable` audit is **turned off** on previews and `utwebqdev`, because noindex there is required (X13). SEO = 100 is asserted only by the nightly production run.
  - **Login:** LHCI and Playwright sign in through Netlify's password page once and reuse the cookie (see §8, item 4).
- **`/book/`** has its own budget. The Calendly iframe loads after first paint, and LCP is the heading.
- **Field data:** no custom RUM for Jan 4 (X15). Use CrUX and Search Console Core Web Vitals once there's traffic, plus whatever Netlify Pro reports. Revisit at 90 days.

### 1.7 Visual regression (decision Q4)

- **Scope (≤ 24 baselines):** BrandName (light and dark, 3 sizes), Seal, Tagline, PartnerLabel variants, plus Home, Advertise, Book, Story, City hub and 404, each at 360 and 1440 px, in light and a dark subset.
- **Determinism:** run only in the official Playwright container, pinned to the same version as the npm package. Animations off. Dynamic regions (dates, seat counter, `SYMPLY_NOW`-driven copy) are masked. Fonts are self-hosted, so rendering is stable.
- **Threshold:** `maxDiffPixelRatio: 0.01`. A failed diff uploads before/after/diff images to the PR.
- **Updating baselines:** a maintainer adds the label `update-snapshots`, and CI commits the new baselines to the PR. Agents never commit baselines made on the VM.

### 1.8 Link and redirect tests

| Target | Test | Where |
|---|---|---|
| **Host rules** | `http://symplycity.com/x`, `https://symplycity.com/x` and `http://www.symplycity.com/x` → one 301 hop to `https://www.symplycity.com/x/`. The production `*.netlify.app` host → 301 to www. | Production only (custom domains exist only there) |
| **`maplemeadows.emerxingmedia.com`** | Over HTTP and HTTPS, `/` → 301 to `https://www.symplycity.com/maple-meadows/` in one hop. Every printed deep path Avi lists (Arch §11, question 4) → its mapped page. Anything else → `/maple-meadows/`. Valid certificate on the alias. | **Production only.** Netlify domain aliases serve the production deploy (verify at setup). Before that, the generated `_redirects` host rules are unit-tested. |
| **QR register `/q/{code}`** | For every active code in `links/*.json`: **302**, `Location` = registered destination + derived UTMs, and no long `Cache-Control` (so a code can be re-pointed). Retired codes go to `retired_to`. Upper-case input such as `/q/MM-2703-P12A` gets the same result, because the function lowercases the code. Unknown codes → 404. | Unit tests; every entry on `utwebqdev` and production |
| **`/go/{advertiser}`** | Same rules. The destination host is on the allowlist. | Same |
| **Vanity paths** | `/founders`, `/advertise`, `/nominate`, `/letter`, `/privacy`, `/watch`, `/albion`, `/pitt-meadows`, `/maple-ridge`, `/mm` → 301 to the city-scoped canonical (C7, X11). `/book/` is a real page (200). | Preview, `utwebqdev`, production |
| **Postcard** | `/q/mm-letter-01` and `/letter` resolve **before print sign-off** (X18), tested on a phone camera from a print proof. | Production |
| **Slash and case** | No-slash → slash (301). No site-wide uppercase redirect (see §8, item 13). | Preview |
| **External links** | Nightly linkinator run on production. Failures open one issue a week; they never block. | Scheduled |
| **QR destinations** | From March, when external destinations exist: weekly TLS + 2xx/3xx check that the final host still equals the registered host (Sec §2.5). | Scheduled |

### 1.9 Security probes (Sec G6, renamed S6)

QA owns the harness integration. Security owns the rules.

- **Previews:** S6.1 (unauthenticated request gets 401), S6.2 (`X-Robots-Tag`), S6.3 (headers vs `expected-headers.json`), S6.4 (sensitive and dev paths return 404), S6.5 (no directory listing), S6.6 (TLS), S6.7 (open-redirect probes), S6.9 (cookies), S6.10 (information leaks).
- **`utwebqdev`:** all of S6, plus **S6.8 form abuse** against the `-qa` forms: a filled honeypot, and a 1 MB body.
- **Production:** S6 with `--expect-public`: 200, no `noindex` on HTML, HSTS present, and the `/q/` and `/go/` probes.

**Probes QA adds to S6.7:**
- `/q/%5Cevil.example`, `/q/..%2f..%2fevil`, `/go/x?to=//evil.example`
- `HEAD` vs `GET` parity on `/q/`
- `POST /q/<code>` → 405 or the same 302
- A code containing `%00`

**Two more checks:**
- **CMS origin** (C3, `cms.symplycity.com`): `noindex`, its own CSP, the Sveltia bundle served from our origin (X25), and no link to it from any public page.
- **ZAP baseline:** nightly on `utwebqdev`, weekly on production, not per PR (X24). A FAIL opens an issue and blocks the next sign-off (§3, item 6).

### 1.10 Content QA

**Automated content lint** (in `verify`; it reads `src/content` and the built `dist` HTML):

| Rule | Severity |
|---|---|
| `[TO CONFIRM]`, `TBD`, `TODO`, `lorem`, `XXX`, or any bracketed all-caps placeholder such as `[Our Publisher]` (Res §3) | Error (production and `utwebqdev`) |
| Banned claims (Growth §6.3 #3, Res §4): "valued at", "$299", "regular price", `<s>` or `<del>` near a `$`, "impressions" next to a number, "guarantee", "6,000+" or "quarterly" / "monthly" that disagrees with `City.cadence` | Error |
| Retired names: "Trusted Advisor", "Hometown Expert" (Growth §6.3 #6; see X15) | Error once Avi confirms X15 |
| Brand strings hard-coded outside `BrandName` and Settings ("SYMPLY CITY", "SymplyCity", "SYMPLYCITY", "Symply City"), except `alternateName` in JSON-LD | Error |
| The tagline exactly "Your City. Your Community. Your Story." with three full stops | Error |
| Phone numbers other than 778-887-8465 (catches 778-582-2896 and 604-720-8951) | Error |
| Any `calendly.com` link outside the `/book/` iframe | Error |
| Key dates hard-coded in templates (instead of `City.sales`) | Error |
| Home-address patterns in stories (G3 warn level) | Warning → a human reads it (Lane C DoD) |
| en-CA spelling (cspell with an en-CA dictionary): centre, neighbourhood, colour | Warning |

**Human checks** are in the lane Definitions of Done (§2) and the sign-off (§3). They cover: alt text that actually describes the image; no school name combined with a child's age; children by first name only; no routine or regular location of a featured person; photo credits; quotes reviewed where the release requires it; and every figure sourced and dated.

### 1.11 Browser and device matrix (decision Q5)

| Tier | What | When |
|---|---|---|
| Automated, full | Chromium desktop 1440, and Chromium mobile 360 and 412 | Every preview (changed templates); every `utwebqdev` RC (all templates) |
| Automated, smoke | WebKit (iPhone 390 px profile), Firefox desktop 1440 | Every `utwebqdev` RC; launch day |
| Manual, real devices | iPhone Safari (current iOS and the one before), Android Chrome (and Samsung Internet if a device is available), Windows Edge or Chrome | Lane A releases that change templates; launch day |
| Manual, occasional | iPad Safari (edition pages, from March), macOS Safari | Before the Mar 8 edition, then quarterly |
| Not supported | Internet Explorer, legacy Edge, Safari before 16.4 | The site must still give readable HTML. No polyfills. |

### 1.12 Environments, test data and auth

- **Previews and `utwebqdev`:** protected by Netlify's "Previews only" password. Fact check 1 confirms this covers branch deploys. Playwright, LHCI and the S6 probes sign in once through the password page and reuse the cookie, held in the CI secret `NETLIFY_PREVIEW_PASSWORD`. **If that can't be automated** (the Netlify setup task checks), fall back to Sec §3.10's edge Basic-Auth guard.
- **Content on `utwebqdev`** is production-like (C2). E2E creates no content. Synthetic fixtures are used only in unit and fixture tests.
- **QA-only category.** A category with `visibility: qa` (hidden in production builds) exists for funnel tests, so a real category never shows "Taken" because of a test (§4.2).
- **Defect severity for sign-off:**
  - **Sev-1:** booking broken; a wrong price or seat status; a consent or privacy breach; a security finding. No release.
  - **Sev-2:** a main feature broken, or an accessibility blocker on a key flow. No release unless Avi waives it in writing on the release issue.
  - **Sev-3/4:** backlog.

---

## 2. Definition of Done, per lane (Arch ADR-023)

A PR touches **one lane only**. Lane B never travels with code.

### Lane A: code

- [ ] One issue, one branch (name matches the regex), at most about 400 changed lines, Conventional Commit title. Hot files edited only by the task that owns them (Arch §7.6).
- [ ] Rebased on `origin/main` the same day. `npm run verify`, `security:local` and `check:servers` are green in the VM, and the summary lines are pasted into the PR.
- [ ] **Tests added:**
  - unit tests for every new function;
  - E2E for every new route, form or interaction;
  - the route added to `tests/fixtures/urls.json`;
  - a broken and a near-miss fixture for any new gate rule;
  - a visual baseline for any new brand component.
- [ ] **Accessibility:** the keyboard path is described in the PR. axe is clean at 320, 360 and 1440 px, light and dark. Any new interactive control is checked against the WCAG 2.2 table in §1.5.
- [ ] **Performance:** budgets are unchanged. If a budget changes, an ADR says why.
- [ ] **Security:** no new third-party origin, endpoint, function or dependency without Security's approval on the PR (`security-sensitive` label). The CSP and the endpoint inventory are updated if needed. Dependencies are maintained, and their install scripts are allowlisted (X23).
- [ ] The Deploy Preview is green, `/version.json` shows the SHA, screenshots at 360 and 1440 px (light and dark) are attached, and visual diffs are reviewed.
- [ ] Docs, ADRs and `AGENTS.md` updated if a convention changed.
- [ ] Avi approves (CODEOWNERS); squash merge.
- [ ] **Done means:** included in a `utwebqdev` RC that is `qa-approved` (§3), promoted, production smoke green, the issue closed with the `prod-*` tag.

### Lane B: sensitive data (rates, seats, advertisers, offers, profiles, links)

- [ ] Made in the CMS (or a data-only PR), with **evidence referenced in the entry** (never attached to the repo):

| Data | Evidence and rules |
|---|---|
| **Rates** | A **new** rate-card file with its own `effective_from`. A published card is never edited in place. Every displayed price has `confirmed: true`. `model` and `tax_note` are set. The card matches the rate sheet Avi signed off. The editor checks one total-for-term figure by hand. |
| **Seats and advertisers** | `status: signed` only with the PandaDoc document ID in a new `agreement_ref` field (add it to the Arch §4.2 Advertiser schema) and the signing date. `hold` only with an `until` date no more than 72 hours after the call (Growth §2.2). Name or logo public only with `public_name_opt_in` recorded. The category matches the B4 list. |
| **Offers** | `confirmed_in_writing_on` plus a file reference. Valid dates. Terms. The code format (`MM27-BRUCES`). The label. |
| **Profiles** | Release ID, `status: signed`, and a scope that covers every medium used. Guardian consent when minors appear. No contact fields (the schema has none). |
| **Links** | A new code (never reused) in Growth §5.6 format. The destination host is allowlisted. UTMs are derived, not hand-typed. `printed_on` is set when the code goes to print. The 302 is tested on the preview. |

- [ ] Gates G1, G5, G6 and G7 green.
- [ ] **The non-author** (Avi or Moaziz) has checked the preview on a phone. The CODEOWNER (Avi) approves. In Sveltia, marking the entry "Ready" counts as the approval, and nobody can approve their own entry (fact check 6).
- [ ] Promoted within the SLA. Seat or board changes: within 1 business hour, or by the next release train (X19).
- [ ] The editor confirms on production that the page shows the change and the counter is right. The pipeline Sheet row is updated.

### Lane C: editorial content (stories, editions, events, listings, venues, videos, communities, pages)

- [ ] **Entry complete:** SEO title, description, slug (locked on publish), municipality, community, topic, story kind, byline, and `published_at` with time zone. Edition link where relevant.
- [ ] **People:** every featured person has a Profile with a signed release that covers web (plus social and video where used). Minors: guardian consent and first names only. No street, house number, school-plus-age combination or routine location. Photos have no GPS data (G4.12). Alt text describes the image. Credits shown.
- [ ] **Paid:** `paid.status` set correctly. The label renders on the page, the card and the share image. Sponsor links are `rel="sponsored"`. Advertiser-written pieces live under `/partner/`.
- [ ] **Facts:** every number has a source and an "as of" date. No banned claims. Quotes approved where the release requires quote review.
- [ ] **Links and media:** internal links to the edition, community and businesses. External links work. Video has a transcript, or `captions_verified`.
- [ ] The author checks the preview on a phone. The other editor marks it "Ready" (the approval). Gates green.
- [ ] After publishing: the production page has been checked, and the share card renders. **The social post goes out only after the page is live** (SEO §9.12).

---

## 3. The `utwebqdev` QA sign-off checklist

The QA owner (Q7) works on the release issue "RC <date> <shortsha>" and adds `qa-approved` only when every item is ticked, or waived with a written reason from Avi. Target time: 45–60 minutes. The agent attaches the evidence for items 3–6, 21 and 23.

**A. Release identity**
1. `https://utwebqdev.symplycity.com/version.json` shows the RC's SHA, built today. The issue lists every PR in `production..utwebqdev` with its lane.
2. `UTWEBQDEV_FROZEN=true` is set while you check, and nothing newer is queued on top of the RC.

**B. Automated evidence (attached by the agent)**
3. Full E2E green on Chromium; WebKit and Firefox smoke green. Zero CSP violations, and zero console errors outside the allowlist.
4. axe: zero serious or critical issues on every template, at 320, 360 and 1440 px, light and dark.
5. LHCI medians and byte budgets are within limits on every template.
6. S6 probes green on `utwebqdev`. The last nightly ZAP has no FAIL. No open high or critical dependency issue without a dated waiver.

**C. Money and booking**
7. Rates on the page match the published rate-card data: check 4 cells across the 3 terms, the "from" price and one total-for-term figure. The edition model stated on the page matches the decision (B1).
8. Category board: the "N of X open" counter matches the data. One Taken row, one On-hold row (with its date) and one Open row read correctly. No partner name appears without opt-in.
9. `/book/`: the iframe shows the B2 event. Arrive with a UTM link, and the iframe URL carries those UTMs. With JavaScript blocked, the fallback link works.
10. The date-driven states render correctly in the three `SYMPLY_NOW` builds for this RC (§4.3): before opening, open, and closed.
11. Every "Book a call" goes to `/book/`. There is no calendly.com link anywhere else. The phone number is 778-887-8465 everywhere.

**D. Content and trust**
12. Content lint is green: no placeholders, no retired names, no banned claims, and the name style matches Settings.
13. For each type of paid item this RC changes, check one: the label shows on the card, on the page, and in the share image file.
14. On each new or changed page that features a person: G1 is green, and a human read finds no home address, no school-plus-age combination, and no child's full name.
15. Read new or changed copy end to end on a 360 px phone: the tagline is exact, the seven Y's render, spelling is Canadian, and every figure has a source and an "as of" date.
16. Run the Rich Results Test (paste the code) on one URL per changed template, with no errors. OG tags and the generated image are correct for 3 URLs.

**E. Accessibility and devices**
17. Keyboard-only run of the changed flows: focus always visible, never hidden under the sticky bar, logical order, Esc closes menus.
18. Screen reader on the changed templates (NVDA + Firefox, and VoiceOver on iPhone): the brand name is read as a word, form errors are announced, and every field has a label.
19. Real devices: iPhone Safari, Android Chrome, Windows Edge or Chrome. Also check one changed page at 200% zoom and at 320 px width.
20. Forms: one `qa_test` submission per changed form lands in the `-qa` form only (check in the Netlify UI). The success page shows. No row appears in the production Sheet. A filled honeypot is dropped.

**F. Security and hygiene**
21. A request without the password gets 401. `X-Robots-Tag: noindex` is present. The G9 report confirms that a production build of this SHA has no `noindex` on indexable templates.
22. Any new third-party origin, function or endpoint is in the inventory, with Security's approval on its PR. Otherwise there are none.
23. `check:servers` from the session that built the RC is attached and empty. gitleaks is green.

**G. Redirects**
24. Every new or changed `/q/`, `/go/` and vanity entry resolves exactly as registered (status, `Location`, UTMs). Retired codes still resolve. An unknown code gets a 404.

**H. Decision**
25. Known issues are listed with their severity, and there is no open Sev-1 or Sev-2. The rollback target (the current production deploy ID) is recorded on the issue.

---

## 4. Launch-day checks for Mon Jan 4, 2027

### 4.1 Run-up

| When | What |
|---|---|
| By Wed Dec 23 | Postcard QR `/q/mm-letter-01` and vanity `/letter` live in production as static `_redirects` rules, scanned from a print proof on two phones (X18). |
| Mon Dec 28–Thu Dec 31 | Feature RCs signed off on `utwebqdev` daily. The full funnel (§4.2) runs once **on `utwebqdev`**, using the QA-only category. |
| Sat Jan 2 | **Launch RC:** full §3 checklist, plus the three `SYMPLY_NOW` builds. Rollback drill: promote the RC, check it, use "Publish deploy" to go back to the previous deploy, check again, then promote again. Production is still the holding page at this point, so the drill costs nothing. |
| Sun Jan 3 | **Code freeze**: nothing in Lane A until Tue Jan 5. Lane B and C changes are allowed (seats, copy fixes). The uptime monitor is set up (Sec §6). |
| Mon Jan 4, 07:00 PT | Production smoke (§4.4). |
| Mon Jan 4, 08:00 PT | Funnel test in production (§4.2). |
| Mon Jan 4, 09:00 PT | Bio links switch to `/links/` (Growth §2.4). Each social bio link is tapped on a phone, and the UTMs are confirmed arriving in Fathom. |

### 4.2 End-to-end funnel test (Growth §8, QA ask 1)

**Roles.** Tester: Moaziz, on a phone on mobile data, acting as "QA TEST Co" with a personal Gmail address. Observer: Avi, at a laptop with Calendly, the pipeline Sheet, PandaDoc and Fathom open.
**Precondition.** Avi's Calendly plan supports the Zapier "Invitee created" trigger (Growth §5.7, still unconfirmed). If it doesn't, step 6 tests the manual copy procedure instead.

| # | Action | Expected result | Evidence |
|---|---|---|---|
| 1 | Scan the postcard QR (`/q/mm-letter-01`) from the printed card. | 302 to `/maple-meadows/advertise/?utm_source=postcard&utm_medium=qr&utm_campaign=mm-founders-2027&utm_content=mm-letter-01` (Growth §5.5). | Screenshot of the address bar; a Fathom visit with the campaign. |
| 2 | Tap "Book a call". | `/book/` loads; `book_call_click` is recorded. | Fathom event. |
| 3 | Pick a slot at an off-peak hour. Answer the questions: category "Other: QA test", source "Founders' Letter postcard", newsletter box left unticked. | Calendly confirmation screen. | Screenshot. |
| 4 | — | `calendly_booked` (and `calendly_time_selected`) appear in Fathom. If the C11 spike failed (§6, item 7), record "N/A, fallback in use". | Fathom events. |
| 5 | Avi opens the meeting in Calendly. | Invitee details show `utm_source=postcard`, `utm_medium=qr`, `utm_campaign=mm-founders-2027`, `utm_content=mm-letter-01`, and the answers. | Screenshot. |
| 6 | Wait up to 5 minutes. | A pipeline Sheet row appears with the UTMs, answers, category and business name. A name starting "QA TEST" marks it as a test. | Row link. |
| 7 | Avi creates the Founders' agreement from the PandaDoc template (B3), prefilled, and sends it to the tester. | The pipeline row's status changes to "sent". | Row and PandaDoc status. |
| 8 | The tester signs on the phone. | PandaDoc shows "completed", and the pipeline row changes to "signed" within 5 minutes. | Both. |
| 9 | Moaziz sets the **QA-only category** to Taken in the CMS. Avi marks it Ready, and it goes out through the Lane B path. | **Within 60 minutes of the signature**, the board on `utwebqdev` shows Taken and the counter drops by one. (The QA category is hidden in production, so the production timing is measured on the first real signed seat.) | Timestamps. |
| 10 | Clean up. | The booking is cancelled. The PandaDoc document is voided. The Sheet row is marked "test – excluded". The QA category is back to Open. Test submissions are deleted. | Checklist on the release issue. |

**Pass:** all 10 steps. A failure in steps 1–6 means social and print keep pointing at the Calendly link (Growth's bridge) until it is fixed, and Avi is told the same hour.
**Repeat** after any change to rates, categories, the Calendly event or its questions, the Zapier zaps or the PandaDoc template (Growth §8).

### 4.3 The Feb 13 switch test, with a date override (Growth §8, QA ask 2)

**Mechanism (Q2).** A manual workflow input builds `utwebqdev` with `SYMPLY_NOW`. Production ignores the variable, and G9 fails any production build that has it set.

**Unit boundaries** (run under both `TZ=UTC` and `TZ=America/Vancouver`):

| `SYMPLY_NOW` | Expected state |
|---|---|
| `2027-01-03T23:59:59-08:00` | Pre-opening copy (if any page is live before Jan 4) |
| `2027-01-04T00:00:00-08:00` | Booking open |
| `2027-02-05T00:00:00-08:00` | "Last call" copy: names the open categories, makes no new claims (Growth §2.4) |
| `2027-02-12T23:59:59-08:00` | Still open: "Book by Friday, February 12, 2027" |
| `2027-02-13T00:00:00-08:00` | **Closed**: "Founders' rates closed on Feb 12" |
| `2027-02-13T08:00:00Z` | Closed (the same instant written in UTC) |

**`utwebqdev` builds**: one each for Feb 8, Feb 12 23:59 and Feb 13 00:00 PT. Playwright checks:
- the hero and the rates heading;
- regular rates (if set) or the waitlist form (`waitlist_submitted` with `qa_test`);
- **the board still live**;
- the `/book/` copy and the FAQ deadline answers;
- meta descriptions, JSON-LD and the OG image text no longer saying "Book by Feb 12";
- the `/links/` order;
- offers unaffected.

**Production timing.** A static page changes only when a build runs. Arch §7.5's nightly rebuild runs at 03:00 PT, which would leave the deadline copy live for 3 hours after it passed. **Decision:** a dedicated GitHub Actions cron calls the production build hook at **00:02 PT** (`2 8 13 2 *` UTC), with a second call at 00:30 PT because Actions cron can run late. The hook URL is stored as a GitHub secret.

**Schedule:**
- **By Fri Feb 5:** first full run on `utwebqdev` (Growth's date). The build hook is triggered by hand once, and `/version.json` `built_at` must change.
- **Thu Feb 11:** re-run after the final copy (Growth §7, item 25).
- **Sat Feb 13:** Avi checks `/maple-meadows/advertise/` by 00:30 PT, or first thing that morning. Acceptance: the closed state is visible by 00:30 PT.

### 4.4 Production smoke list (Jan 4, and after every promotion)

Automated by `smoke-production` (Arch H6) unless marked **[manual]**.

1. `/version.json` equals the tagged release SHA (`prod-2027-01-0x`).
2. `https://www.symplycity.com/` returns 200. Apex → www and http → https are single-hop 301s. The certificate is valid. HSTS is present, without preload.
3. `maplemeadows.emerxingmedia.com` over HTTP and HTTPS → 301 to `/maple-meadows/`, including the printed deep paths.
4. Vanity paths, `/q/mm-letter-01` and the other registered codes resolve as registered. An unknown code gets 404.
5. The production `*.netlify.app` host → 301 to www. `utwebqdev` and a preview URL → 401.
6. `robots.txt` has the production rules, including the AI-bot rules (SEO D14). The sitemap index lists only 200, canonical, indexable URLs. No `noindex` appears on indexable pages. PDFs carry `X-Robots-Tag: noindex`.
7. Headers match `expected-headers.json`: CSP, Referrer-Policy, nosniff, `frame-ancestors`, Permissions-Policy. No CSP violations on Home, Advertise, Book or Nominate.
8. S6.4 sensitive paths return 404, and there are no source maps.
9. **[manual]** Fathom records a visit with `utm_source=qa` and the `book_call_click` event.
10. `/book/` shows the B2 event, the UTMs pass through, and the fallback link works.
11. **[manual]** One `qa_test` submission per live form: the notification reaches info@emerxing.com, Zapier drops it, the auto-reply (if any) comes from the right sender. Then delete it.
12. No Google or YouTube requests before a click on any page with video.
13. Content lint run against the production HTML: rates or "from" price, board counter, key dates, no placeholders.
14. Every URL in the sitemap returns 200, has a self canonical and a title in the right template, and its JSON-LD parses.
15. The 404 page returns status 404.
16. LHCI and axe on `/`, `/maple-meadows/advertise/` and `/book/`.
17. **[manual]** The Search Console domain property is verified and the sitemap submitted. Bing Webmaster Tools has imported it (SEO T15, T16).
18. **[manual]** The uptime monitor is alerting on `/`, `/maple-meadows/advertise/` and `/book/` (Sec §6).
19. `/.well-known/security.txt` is reachable, its `Expires` is valid, and its contact works (X20).
20. **[manual]** No dev server is running in any session. Netlify team MFA is enforced. The previous production deploy ID is written on the release issue.

---

# Part B: Reviewer

## 5. Contradictions that conflicts.md missed

Each row gives the contradiction, where it is, and my proposed resolution. Rows X1–X26 are the material ones; X27–X36 are smaller.

| # | Contradiction | Where | Proposed resolution |
|---|---|---|---|
| **X1** | **Two gate systems with the same IDs.** "G1–G9" are the Architect's content gates, and "G0–G7" are Security's gate stages. They overlap: consent appears as G1 and as G4.14, noindex as G9 and G4.6, the redirect register as G7 and G4.8, forms as ADR-011 and G4.11. They are in two languages (TS in `src/policy/`, Python in `scripts/security/`) and use **different consent fields**: Architect `Profile.release.status`, `minors_present`, `guardian_consent`; Security `story.consent.releaseId`, `minorsPresent`, `guardianReleaseId`. | Arch §4.3, §8.1; Sec §2.4 (G4.14), §2.3 | Rename Security's IDs to **S0–S7**. Keep one implementation per rule, in Node/TS, run by `npm run verify` (Q1). The Architect's schema wins (consent on the Profile, referenced by the Story). S4.14 becomes "see G1". |
| **X2** | **Gate severity in previews.** The Architect shows gate failures as banners in Deploy Previews. Security's static gate (step 3) FAILS on consent gaps (G4.14) before any preview exists, so an editor could never preview a draft story before its release is signed. | Arch §4.3 header, ADR-021 table; Sec §2.2 (step 3), G4.14 | A severity matrix (§1.2): content gates G1, G2, G4, G5 and G6 are banners in previews and errors everywhere else. Secrets, dev leftovers, G3, G7, G8 and G9 are errors everywhere. |
| **X3** | **Where e2e sits, and which branch is production.** Security merges the *feature branch* to `e2e` before `main`, then "merge to main" ships to production (so `main` is production). The Architect merges to `main` (integration), then CI fast-forwards the `utwebqdev` and `production` pointer branches. C2 settled the Netlify project question, not the branch model. | Sec §2.2 (rows 6–7), §2.5 (branch protection on `main` and `e2e`); Arch ADR-021, ADR-023, §7.2 | The Architect's model. `utwebqdev` tests the integrated release candidate, which suits parallel agents. Confirm with Avi through Arch ADR-021, question 8. |
| **X4** | **The QR and link register exists in three places**: a Google Sheet owned by the SMM ("nothing ships unregistered"), repo JSON `links/<city>.json` (G7), and repo CSV `security/qr-registry.csv` with `reassigned_by` columns. | Growth §5.5; Arch §4.2 (Link), ADR-014; Sec §3.11, G4.8 | **Repo JSON is the only source of truth**, edited through the CMS (Lane B). Security's columns (`owner`, `reassigned_by`, `reassigned_on`) move into that schema. The Sheet becomes a read-only nightly export for the SMM. |
| **X5** | **UTM and code formats differ.** SEO's `/q/` adds `utm_source=print&utm_campaign={title}-{yyyy-mm}`, with codes like `mm2703-cover`. Growth uses `utm_source=print-monthly / print-annual / postcard`, `utm_campaign=mm-edition-2703` and codes like `mm-2703-p12a`. Security's example is `mm2703`. | SEO §1.5, §1.3 (`/q/` row); Growth §5.5–5.6; Sec §3.11 | **Growth's convention** (Arch V2 already says so). G7 checks the code format and the UTM values against Growth's allowed lists. Update SEO's examples. |
| **X6** | **An unknown `/q/` code** returns a 200 noindex page (Architect), a 404 with search (Security), or must never be a soft 404 (SEO). | Arch ADR-014; Sec §3.11; SEO T13 | A **404** with a helpful body (Q8). |
| **X7** | **How a nominee is contacted.** Growth: only through the nominator or a public business contact. Security: contact the nominee directly, *not* through the nominator. | Growth §3 (Nominate row); Sec §4.3 (step 2) | Merge them. The form never collects the nominee's private contact details. For a person or family, the nominator passes on our invitation link and **the nominee contacts us directly**. For a business or organization, we use its public contact. No reply within 30 days means deletion. |
| **X8** | **Nomination retention.** The Architect deletes submissions from Netlify after 12 months. Security keeps the backend copy 30 days, then holds the export for 12 months after the decision. | Arch ADR-011; Sec §4.2 | **Security's.** It keeps less data with a US processor. Add a monthly export-and-purge checklist item. |
| **X9** | **The UGC release mechanism.** Growth plans a `/share/release` web form and a `ugc_release_submitted` event. Security says it must be a PandaDoc template, for the audit trail. | Growth §4.9, §5.4; Sec §4.3 (item 6) | **A PandaDoc template.** Drop `/share/release` and the event. UGC isn't needed on the site by Jan 4 anyway. |
| **X10** | **Video URLs.** Growth has `/watch`, `/watch/{series}`, and episodes on story pages. SEO has `/video/`, `/{title}/video/{series}/`, and a watch page per episode with the video as main content. | Growth §4.6; SEO §1.3, §3.3 | **SEO's paths**, city-scoped as in C7. The watch page is canonical for VideoObject. A story page embeds the episode and links to the watch page. Video QR codes go to the story page when one exists (Growth). `/watch` becomes a vanity 301. |
| **X11** | **Other path collisions that C7 didn't cover**: Growth's `/maple-meadows/how-delivery-works`, `/maple-meadows/annual`, `/community-groups`, `/newsletter`, `/links`, `/founders/media-kit`, `/founders/partners` vs SEO's `/delivery-calendar/`, `/find-a-copy/`, `/advertise/media-kit.pdf`, `/legal/privacy/` vs Security's `/privacy`. SEO's reserved-slug list doesn't include Growth's words. | Growth §2.1, §3, §4.3; SEO §1.3, §1.4 (rule 6); Sec §4.5 | **SEO's canonical paths.** Growth's paths become registered vanity 301s. `/links/` is a real page, `noindex,follow`. Add `links, book, watch, founders, letter, newsletter, go, annual, community-groups, share, admin, cms, privacy` to the reserved slugs. |
| **X12** | **The analytics default.** SEO T21 makes GA4 the default "because it integrates with GSC". Growth, the Architect and Security chose Fathom, with no GA4. | SEO T21; Growth §5.1; Arch ADR-019; Sec S4 | **Fathom.** SEO itself left the tool choice to the Architect and Security. Fathom reports referrers, which covers SEO's AI-assistant referral KPI. |
| **X13** | **Lighthouse SEO = 100 on previews is impossible**, because every non-production page must carry `noindex`, and Lighthouse's `is-crawlable` audit fails on it. | Arch ADR-027 (lab targets), §7.5 (`preview-checks`); Arch G9; SEO T5; Sec G4.6 | Turn off `is-crawlable` in non-production LHCI. Assert SEO = 100 only in the nightly production run (§1.6). |
| **X13b** | **"Rich Results Test in CI"** isn't possible: the tool has no API. | SEO T18 | JSON-LD snapshot and required-property tests in CI, plus a manual Rich Results Test per template at sign-off (§3, item 16). |
| **X14** | **Labels on surfaces C6 didn't settle.** C6 settled the wording only. Growth uses five channel labels ("Partner content", "Founding Partner · paid", "Partner episode", "Partner offer", "#ad · Partner Spotlight"). SEO adds "Partner content · Paid for by {Business}". The Architect's G2 component knows only two labels and only checks stories. | Growth §6.3 #10, §3 (offers row), §4.6, §4.8; SEO §3.3; Arch G2 | One label map, keyed by `paid.status` × surface (story, card, listing, offer, video, showcase, OG image), in one file. **G2 checks every paid surface.** The wording per C6 is a one-line change. |
| **X15** | **"Trusted Advisor"** is retired on the web by Growth, but SEO's guide rules link to "the category's Trusted Advisor listing" and keep a "Trusted Advisor badge". The brief's revenue table sells a "Trusted Advisor seat". | Growth §6.3 #6; SEO §5.2 (rules for guides), §9 #5; brief (Revenue streams) | Use "Founding Partner" during the founders' program, and add the old names to the content lint. **Avi decides**, because the brief uses the term. |
| **X16** | **Inventory and counter don't add up.** The prototype sells **third pages**, but the 43-position inventory (5 premium, 10 full, 12 half, 16 quarter) has none. The board counter says "N of 43 seats open", but seats are *categories* and the 43 are *ad positions*. The Architect hard-codes `positions_total: 43` in City data, which breaks his own rule 6 ("derived, never typed twice"). | Growth §6.3 #7, §2.2 (block 3); Arch §4.2 (City, Category seat), §4.1 (principle 6); context.md (rates include Third) | The counter is derived from `ad-positions` minus signed positions. The board shows category status separately. Avi settles thirds as part of B1 and B4. |
| **X17** | **The B2 deadline** (one Calendly event): Growth says Tue Dec 15. The Architect groups it with B1 and B5 for Dec 21. | Growth §0 (B2); Arch §8.2 (task 1), §10 P3 | **Dec 15.** The bio-link bridge from Dec 14 depends on it. |
| **X18** | **`/q/` arrives after the postcard.** Growth says the postcard lands Jan 4 with `/q/mm-letter-01` and `/letter`, registered and tested *before print sign-off*. The Architect schedules `/q/` after task 10 (late December at best). | Growth §2.4, §7 (item 15); Arch §8.2 ("Next after task 10") | Ship the postcard codes as **static `_redirects` rules in task 7** (the walking skeleton), generated from the register. The counting edge function can come before the Mar 8 print deadline. |
| **X19** | **Seat flips vs the promotion rule.** Growth requires the board to update within one hour without a developer, and implies the update is automatic (signature → Sheet → board). The Architect makes it a manual CMS flip, then blocks *all* content promotion while any Lane A commit waits for QA. Lane B needs Avi's approval. | Growth §2.2 (block 3), §2.3, §8 (Architect #1); Arch ADR-016, ADR-023 (auto-promotion rule), §7.2 (CODEOWNERS) | Keep the repo as the board's source of truth, with a manual flip (Arch). From Jan 4 to Feb 12, **Lane A merges in release trains (Tue and Thu, signed off the same day)**, so `production..main` is free of code most of the time. Publish the SLA: "within 1 business hour, or the next train". A Zapier alert on "signed" tells Moaziz to flip the seat. |
| **X20** | **A null MX vs `security@symplycity.com`.** The Architect and Security publish a null MX, `v=spf1 -all` and DMARC reject on symplycity.com. Security also makes `security@symplycity.com` the security.txt contact, SEO wants `@symplycity.com` addresses for NAP, and the Architect asks about `hello@symplycity.com`. A domain with a null MX can't receive any of that mail. | Arch ADR-022; Sec §3.3, §6; SEO §4.2, §9 #8; Arch §11 (question 5) | Jan 4: the security.txt `Contact:` is `mailto:info@emerxing.com`, and the null MX stays. When Avi adds mailboxes on symplycity.com, replace it with real MX, SPF, DKIM and DMARC `p=quarantine` the same day. |
| **X21** | **security.txt on the apex.** Security's `Canonical` and `Policy` URLs use `https://symplycity.com/…`, but the apex 301s to www. | Sec §6; Arch A20; SEO D2 | Use the `https://www.symplycity.com/…` URLs. |
| **X22** | **The Actions allowlist blocks the pipeline.** Security allows only `checkout`, `setup-node`, `osv-scanner-action` and `zaproxy/action-baseline`. The Architect's CI uploads `dist` (needs `actions/upload-artifact`) and runs Playwright and LHCI. | Sec §2.5 (Actions settings); Arch §7.5 | Add `actions/upload-artifact` and `actions/download-artifact`, all SHA-pinned. Everything else installs through npm (Playwright, LHCI) or as a pinned binary or container. |
| **X23** | **Hooks and install scripts.** The Architect uses husky + lint-staged + secretlint, and plain `npm ci`. Security uses `core.hooksPath=.githooks`, gitleaks pre-push, and `npm ci --ignore-scripts` with an allowlist. | Arch §7 (H1, step 0); Sec G1.1, G1.2, G2.4 | Husky, running Security's gitleaks pre-push command (secretlint only as a fallback). **`npm ci --ignore-scripts` everywhere**, plus `npm rebuild` for allowlisted packages (expect esbuild and sharp). On Netlify, set `NPM_FLAGS=--ignore-scripts` and run the rebuild in the build command. Verify in task 3. |
| **X24** | **ZAP cadence.** Security runs ZAP on every preview deploy, as a required check (`zap-preview`). The Architect runs it nightly on `utwebqdev`. | Sec §2.5 (`zap.yml`, branch protection); Arch H5, §7.5 | **Nightly on `utwebqdev` and weekly on production.** The S6 probes on every preview already assert the headers that ZAP's passive scan would flag. |
| **X25** | **Where the CMS bundle comes from.** The Architect allows a CDN with SRI, "or vendored". Security bans unpkg and jsdelivr and requires self-hosting. | Arch ADR-005; Sec G3.1, G4.7, §3.7 | **Vendored**: the pinned `@sveltia/cms` package, served from `cms.symplycity.com` (C3). |
| **X26** | **C4's Turnstile fallback isn't a switch.** Netlify Forms doesn't support Turnstile (fact check 8), and server-side verification means sending the POST to a function first. That is a new endpoint, more code, and a change to Arch ADR-011. The trigger thresholds also differ: more than 20 spam submissions a week (Architect) vs more than 10 (Security). | C4; Arch ADR-011; Sec S6, §3.5 | Threshold: **more than 10 a week reaching the inbox.** If it triggers, the work is a reviewed Lane A task (function + `siteverify` + forward to Netlify Forms), not a setting. Plan about 1 day for it. |
| X27 | The delivery lookup by **postal code** (Researcher) vs **community dropdown only**, with no personal data (Growth, Architect). | Res §1 (row 2); Growth §3; Arch ADR-010 | The dropdown. |
| X28 | **Flipbook at launch.** SEO's edition page includes a click-to-load flipbook. The Architect makes it optional Phase 2. Growth says no third-party flipbook. | SEO §2; Arch ADR-009; Growth §3 | Phase 2, self-hosted, if advertisers ask for it. |
| X29 | **Where the printed host redirects.** Growth: `/maple-meadows/`, "or `/founders` while the window is open". SEO and the Architect: `/maple-meadows/`. | Growth §6.3 #9; SEO §6 (redirect map); Arch ADR-022 | Always `/maple-meadows/`. Browsers cache 301s, so a 301 should never point at a campaign page. Before launch, a 302 to the Calendly event (Arch). |
| X30 | **Takedown SLA**: web within 1 business day (Security) vs 24 hours (SEO). | Sec §4.3 (item 3); SEO T13, §9 #4 | Commit to 1 business day in the release; aim for 24 hours internally. |
| X31 | **JavaScript budget**: SEO allows up to 100 KB on articles; the Architect allows 5 KB first-party plus Fathom. | SEO T11; Arch ADR-027 | The Architect's. SEO's figure is a ceiling, not a target. |
| X32 | **RUM**: SEO sends web-vitals.js to analytics; the Architect uses Netlify RUM. | SEO T11; Arch ADR-019 | Neither for Jan 4 (§1.6, §8). |
| X33 | **Delivery-calendar ownership**: Growth puts the zone map on the advertiser page (Feb 12) and in the reader lookup. SEO gives it its own page. The Architect computes it. | Growth §2.2 (block 7), §3; SEO §1.3; Arch §4.2 (Zone) | One data source and one canonical page (`/delivery-calendar/`), embedded as a block on Advertise. |
| X34 | **Board source**: Growth's Meet the Founders page "becomes the business directory from March", while SEO wants free basic listings. | Growth §2.1, §4.8; SEO §9 #5 | Already C8 (Avi). Listed only because the Growth path `/founders/partners` also needs a canonical path (X11). |
| X35 | **The Architect's test-flag plan doesn't work.** It says a `submission-created` function "drops submissions from non-production contexts", but that function runs after Netlify has stored the submission and fired its own email notifications and webhooks. Test data would reach info@emerxing.com and the Zapier pipeline. | Arch ADR-011 | Q3: form names with a `-qa` suffix outside production, notifications attached to production names only, `qa_test` filtered in Zapier. |
| X36 | **Scan counts could mix contexts.** A site-wide Netlify Blobs store is shared by every deploy context (verify at setup), so scans from previews and `utwebqdev` would land in the production counts that feed partner reports. | Arch ADR-014 | Name the store by context (`scans-production`, `scans-qa`), and unit-test it (§1.2). |

---

## 6. Fact spot-checks (Dec 13, 2026)

| # | Claim (who made it) | Finding | Source | Verdict |
|---|---|---|---|---|
| 1a | Netlify Pro is US$20/month (Arch A7, Sec, C-facts) | Pro starts at 3,000 credits for $20/month. Since Jul 14, 2026 there are larger tiers: 5,000 credits for $33, 10,000 for $63, 15,000 for $95 and 20,000 for $126, with rollover on the higher tiers. Auto-recharge is available. | [Netlify changelog, Jul 14, 2026](https://www.netlify.com/changelog/2026-07-14-pro-plan-credit-tiers.md); [credit-based plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | **Verified** |
| 1b | Password protection is Pro-only on credit plans | Netlify's docs say password protection isn't available on credit-based Free or Personal; the plan table shows it for Pro only. | [Password protection](https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/); [credit-based plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | **Verified** |
| 1c | Password protection covers branch deploys (Arch ADR-021: "verify") | The "Previews only" scope keeps production public and protects **Deploy Previews and branch deploys**. No bypass for automation tools is documented. Deploy Previews and branch deploys don't use credits. | [Password protection](https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/); [credit-based plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | **Verified.** The C2 fallback isn't needed for this reason. Automation logs in through the password page (§1.12). |
| 2a | GitHub Pro is US$4/month (Arch A10) | GitHub cut Pro to $4/month in April 2020. **GitHub's pricing page (stored copy, Dec 6, 2026) no longer lists Pro at all**, only Free, Team ($4 per user) and Enterprise. The docs still describe Pro as a plan. | [GitHub changelog, Apr 14, 2020](https://github.blog/changelog/2020-04-14-private-repositories-with-unlimited-collaborators-available-to-all-github-accounts-and-changes-to-github-paid-plans/); [github.com/pricing](https://github.com/pricing); [GitHub's plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) | **Unverified for 2026.** Avi checks the price in Settings → Billing before task 1. |
| 2b | Branch protection on a private, user-owned repo needs Pro | Protected branches on private repos are available with Pro, Team and Enterprise; Free covers public repos only. **Rulesets** are also available on private repos with Pro. | [About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches); [About rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) | **Verified.** This also corrects Sec's source note that repository rules on private repos need Team. Arch §7.2's rulesets work on Pro. |
| 3 | Fathom starts at $15/month and is cookieless (Growth §5.1) | The cheapest plan is $15/month for up to 100,000 monthly pageviews. Every plan is cookie-free, and Fathom says that means no consent banner is needed for its analytics. | [Fathom pricing](https://usefathom.com/pricing); [cookieless analytics](https://usefathom.com/why-fathom-analytics/cookieless-analytics) | **Verified** |
| 4 | Node.js 22 reaches end of life on Apr 30, 2027 (Arch A4, Sec G0.3) | Node 22's security support ends Apr 30, 2027; Node 24's ends Apr 30, 2028. | [endoflife.date/nodejs](https://endoflife.date/nodejs) | **Verified** |
| 5 | Astro 6 is stable and requires Node 22+ (Arch §1) | The Astro 6 release post is dated Mar 10, 2026. Astro 6 requires Node 22 or later, makes the CSP API stable, and adds a built-in Fonts API. The post doesn't call the Fonts API "stable". | [Astro 6](https://astro.build/blog/astro-6) | **Verified** |
| 6 | Sveltia supports an editorial workflow with GitHub and Netlify's OAuth provider (Arch ADR-005) | Sveltia's editorial-workflow docs say it needs the GitHub, GitLab or Gitea/Forgejo backend. On GitHub: marking an entry **Ready approves its PR**, you **can't approve your own**, **auto-merge must be allowed** in the repo, and the CMS waits only when checks are the sole blocker, not a required review. On sign-in: sites on Netlify can keep Netlify's built-in OAuth client. Without `base_url`, Sveltia uses Netlify as the OAuth provider. Caveats: no user roles, no Git LFS on GitHub, one maintainer. On Nov 4 the Hostsmith guide still called it beta; the README now announces it is out of beta. | [Sveltia editorial workflow](https://sveltiacms.app/en/docs/workflows/editorial); [sveltia-cms-auth](https://www.github.com/sveltia/sveltia-cms-auth); [Hostsmith guide, Nov 4, 2026](https://hostsmith.net/blog/sveltia-cms-astro/); [README](https://raw.githubusercontent.com/sveltia/sveltia-cms/main/README.md) | **Verified.** Consequences: turn on auto-merge in task 4. Draft schemas must allow empty fields, or set `allow_incomplete_drafts: false`, or previews go red. |
| 7 | Calendly inline embeds post `calendly.event_scheduled` to the parent page, and this works in a plain iframe without widget.js (Arch ADR-012, Growth §5.4, C11) | The events exist: `profile_page_viewed`, `event_type_viewed`, `date_and_time_selected`, `event_scheduled`, `page_height`. **The sources disagree on plain iframes.** Calendly's Help Center says iframe embeds don't support event tracking through postMessage. Calendly's community developer FAQ says a direct iframe does send the messages **if `embed_domain` and `embed_type` are added to the URL by hand**. Calendly's example listener doesn't check `origin`. | [Parent window events](https://developer.calendly.com/api-docs/overview/embedding/notifying-the-parent-window); [Advanced embed (Help Center)](https://calendly.com/help/advanced-calendly-embed-for-developers); [Developer FAQ](https://community.calendly.com/developer-faq-62/embed-i-am-not-receiving-parent-window-notifications-i-cannot-hide-the-cookie-banner-629); [Iframe embed](https://calendly.com/help/how-to-embed-calendly-with-an-iframe.html) | **Event names verified; plain iframe unverified (conflicting official sources).** **Decision:** a one-hour spike at the start of the `/book/` task with both parameters set; the listener checks `origin === "https://calendly.com"`. If the events don't arrive, keep the plain iframe and drop the two on-site events: attribution still works through Calendly's recorded UTMs and the "How did you hear" answer (Growth §5.7, layers 1 and 3). Don't add widget.js. |
| 8 | Netlify Forms has a honeypot and Akismet built in, and no Turnstile (Arch §1, ADR-011) | Akismet filters every submission automatically. The honeypot (`netlify-honeypot` attribute) and reCAPTCHA 2 are built-in options that must be added to each form. Turnstile isn't mentioned. | [Netlify spam filters](https://docs.netlify.com/manage/forms/spam-filters/) | **Verified**, with one nuance: the honeypot is opt-in per form, so the forms check (§1.3, item 7) must enforce it. |
| 9 | Google ended FAQ rich results for all sites in 2026 (SEO D7) | Google stopped showing FAQ rich results on May 7, 2026, including for the government and health sites that still had them. | [Search Engine Roundtable](https://www.seroundtable.com/google-drops-faq-rich-results-41298.html); [Search Engine Land](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957) | **Verified** |
| 10 | Bill C-36's stage: "first reading" (Growth §5.3) vs "second reading" (Sec §4.1) | First reading Jun 15, 2026. Second-reading debate continues, most recently Nov 30, 2026. Committee stage not reached; the Senate hasn't started. | [LEGISinfo C-36](https://www.parl.ca/legisinfo/en/bill/45-1/C-36); [openparliament.ca](https://openparliament.ca/bills/45-1/C-36/) | **Second reading: verified.** Growth's §5.3 is out of date. |

---

## 7. Brief coverage audit

Status: **Covered** = a round-1 plan decides it. **Partial** = mentioned, but with gaps. **Nobody** = no plan covers it.

| Brief section | Element | Where the plans cover it | Status |
|---|---|---|---|
| Vision and mission | One title per city, BC → Canada → US | Arch §4.2 (City: country, locale, currency), §4.4; SEO §1.6 | Covered (data-ready) |
| | Promise, tagline, seven-Y rule | Arch ADR-028 (BrandName notes), §8.2 (task 8); Growth §6.1 | Covered. Content lint checks the punctuation (§1.10). |
| | Principles (stories before sales, useful not loud, honest labels, fresh not junk mail, built to last) | Growth §1, §2.2 (no countdown); Arch G2; SEO D6; Res §2 | Covered |
| At a glance | City titles "SYMPLY CITY : <City>" | Arch City `display_title`; SEO §5.4 | Covered; name style is C14 |
| | Publisher line, EmerXing Media | Arch Settings `publisher_line`; SEO §3.2; Res row 23 (independence disclaimer) | Covered |
| | 12 monthly editions, rotating | Arch Zone, Edition, rotation; SEO §5.3; Growth §3 | Covered, waiting on B1 |
| | **Annual City Edition in public places**, restocked monthly | Arch Venue (`last_restocked`), ADR-010; Growth §3 (venue list, decal QR, venue form), §7 (item 21); SEO find-a-copy | Covered for the web. **Nobody reconciles its date:** the brief plans the first edition for January 2027, but ad booking runs Jan 4–Feb 12, so a January ACE can't carry this window's advertisers. The site must not promise "January 2027" until Avi dates it. |
| | Cover and centre story always local | Arch G2 (a cover can't be partner content); Res row 6 (Cover & Centre Story page); SEO §7 | Covered |
| | Buying guides | SEO §1.3, §5.2 (rules); Arch Story `kind` | Covered |
| | YouTube per city, domain series | Arch Video Series and Video, ADR-013; SEO §1.3; Growth §4.6 | Covered. **The first two domain series aren't chosen** (Avi). |
| | Social: every advertiser promoted (included) | Growth §4.8, §4.9; Res row 16 | Covered |
| | **Paid social management add-on** | Res row 14 (sell only what EmerXing delivers). No page, no product data, no tiers. | **Nobody** |
| | Web: symplycity.com **and emerxingmedia.com** | symplycity.com: everyone. emerxingmedia.com: only as the redirect host (Arch ADR-022) and the schema `@id` (SEO §3.2). | **Partial.** Nobody plans what emerxingmedia.com itself says or links to. |
| Opportunity | Albion Life proof (10,000+ copies; neighbours asked) | Growth §2.2 (proof strip), §6.1 #4, §7 (item 26, request log) | Covered |
| Four channels | Edition contents: advertiser pages, guides, community section, calendar, reader offers | Arch Edition `contents`; SEO §5.3; Growth §3 | Covered |
| | A 12-month advertiser appears in all 12 editions | Arch derived reach; Growth §2.2 (block 7) | Covered, waiting on B1 |
| | **ACE contents**: programs, events, **clubs, schools, community organizations**, business directory, year-long offers | Events (Arch Event; SEO), directory (C8), offers (Arch G6; Growth §3) | **Partial.** Arch §4.2 has no entity for clubs, schools, programs or organizations. Profile is only for featured subjects. Needed before the ACE pages. |
| | A QR code to its episode on every cover, centre story and guide | Growth §4.5 (default destinations); Arch Story `qr[]` | Covered |
| | "$299 a month" valued social promotion | Growth §6.3 #3; Res §4 | Covered (removed until substantiated) |
| Rotation | Zones (4–6) on community boundaries, never in URLs | Arch §4.1 (principle 3); SEO D3 | Covered |
| | City-wide stories plus a community section | SEO §5.3 ("Inside {Community}") | Covered |
| | Print run = homes in the zone; rates on total reach | Arch Zone `homes`, derived reach | Covered |
| | Published delivery calendar | SEO `/delivery-calendar/`; Arch computed; Growth lookup (Feb 12) | Covered (X33 settles the page) |
| | Hand delivery vs Neighbourhood Mail / EDDM | Arch Zone `delivery_method` (data only) | Covered as data. The choice is Avi's. |
| Editorial standards | Cover rotation; paid covers told as a story but labelled | Sec §4.6 ("Paid feature"); SEO §3.3; C6 | Covered |
| | **At least half of covers unpaid** | SEO §7 (standards page states the share); Res §2 (publish the count) | **Partial.** Nobody derives the count. Make it a computed figure from the Editions' cover stories' `paid.status`, shown on the standards page. |
| | Centre story with a marked sponsor strip | Arch G2 (disclosure line); Sec §4.6 ("Sponsored by" only without control) | **Partial.** The Story schema can't hold a sponsor strip on an otherwise unpaid story. Add `sponsor_strip`. |
| | "Partner content" on advertiser-written guides | SEO D6; Arch G2 | Covered (wording is C6) |
| | Consent, guardians, no home addresses | Arch G1, G3; Sec §4.3; Growth §3; SEO T12 | Covered |
| | Reader offers: a full year, confirmed in writing | Arch Offer, G6; Growth §7 (item 20) | Covered |
| Differentiation | The N2/BVM comparison claims | Res §4 (Greet, BeLocal, figures to date) | Covered as a caution. **Put no competitor comparison on the site.** |
| Audiences | Businesses; residents | Growth §2, §3 | Covered |
| | Community organizations: event listings and **calls for volunteers** | Growth §3 (`/community-groups`, Feb 12); Arch Event | **Partial.** There is no volunteer-call entity or form field. |
| | Public places: the venue's own programs listed | Growth §3 (venue list) | **Partial.** Venue programs need Event entries linked to the Venue. |
| Revenue streams | Monthly ad subscription | Arch rate card; Growth §2.2 | Covered |
| | ACE placements (directory, display, premium, year-long offers) | Arch `ad-positions` `product: annual`; Offer | **Partial.** No ACE rate card. Directory scope is C8. |
| | Feature packages (Hometown Headliner) | Growth §2.2 (block 4, "Ask us") | Partial |
| | Video packages (sponsorships, featured-expert episodes, shorts) | Arch Video `sponsor?` only | **Nobody** (no sales surface or data) |
| | Social media management | none | **Nobody** |
| Growth roadmap | One city at a time, phases and gates | Res row 8; Growth §3 (other-cities form); SEO `/cities/`; Arch multi-city data | Covered (minimal by design) |
| Success measures | Ad positions sold (70%) | Growth §5.9 | Covered |
| | **Advertiser renewals** | Growth §1 ("later") | **Partial.** Renewal terms are "[TO CONFIRM]", and nothing is tracked beyond `end_month`. |
| | **Homes reached** | Arch Zone `homes` (planned) | **Partial.** Nobody captures actual deliveries. |
| | Public-place pickup | Restock Sheet (Arch, Growth) | Covered (offline) |
| | Offer redemptions; QR scans; video reach; social reach; community voice | Growth §5.4–5.9; Arch ADR-014, ADR-015 | Covered |
| Brand essentials | Name style | C14 | Open (Avi) |
| | Colourways and contrast | Arch ADR-002, G8 | Covered |
| | Seal | Arch component list | Covered |
| | Contacts and the 30-minute call link | Growth B2, `/book/` | Covered |
| | **The full brand guidelines** (the artifact linked in the brief) | Nobody read it. Growth and Security couldn't open the launch kit. | **Nobody.** The design-system task (Arch task 8) must check against it. |
| Open decisions | Re-price (B1) | Growth B1; C13 | Covered as a blocker |
| | Zone map | Growth §7 (item 24) | Covered |
| | Hand delivery vs Neighbourhood Mail | — | Nobody (not a site decision) |
| | ACE plan (pages, print run, venues, permissions) | Growth §7 (items 20–22) | Partial (date not set; see above) |
| | Cover policy number | Res, SEO want it published | **Partial.** Nobody proposes the number. |
| | YouTube structure and first two series | Growth §4.6, SEO §9 #14 (one channel) | Partial (series not picked) |
| | Paid social tiers | — | **Nobody** |
| | New-city operating model | Res row 8; SEO §1.1 (what would change) | Open (Avi) |
| | **Trademark search (Canada and US)** | — | **Nobody.** It should come before the Google Business Profile, Wikidata, defensive domains and handle registration, all of which fix the name. |
| | "Partner content" vs Ad Standards and FTC | C6; Sec §4.6–4.7 (counsel) | Covered as a counsel item |
| | Web address per title | SEO D1, D4; Arch ADR-022 | Covered |
| Ready-to-use descriptions | One line; for businesses; for residents; About | Growth §6.1 (word for word, with conditions) | Covered |

---

## 8. Over-engineering check: what is heavier than Jan 4 needs

The context: two people, 43 ad positions, one city, and about 15 working days to Jan 4 over the holidays. "Defer" means it isn't built before Jan 4; the trigger says when it comes back.

| # | Item (where) | Cut or defer to | Risk of cutting it | Mitigation |
|---|---|---|---|---|
| 1 | **Four promotion workflows**: `deploy-utwebqdev`, `promote-production`, `content-autopromote`, `lane-label`, plus a label-guard bot (Arch §7.5, ADR-023) | One manual `promote.yml` (target: `utwebqdev` or production). It checks the actor, the SHA, the checks, the lanes in `production..main`, and who added `qa-approved` (through the API). Lanes come from CODEOWNERS paths. | A human forgets to press the button, and a seat flip waits. | A Zapier alert on Lane B merges; the published SLA (X19). |
| 2 | **Security's separate `security-gate.sh`**: Python, a clean-clone stage, a GitHub CI-status poll with a second PAT (G7.1), and a waivers file (Sec §2.4–2.7) | The static checks live in `verify` and CI. **Drop G7.1:** branch protection already requires CI before merge. Drop `waivers.yml` until the first waiver; use dated ignores in `osv-scanner.toml` instead. | Less defence in depth on the VM. | CI checks are required for merge. |
| 3 | **Semgrep CE with custom rules on every PR** (Sec G3.2) | Defer to February. Keep the G3.1 grep rules (`set:html`, `innerHTML`, `eval`, unapproved script hosts) and add a grep for a `message` listener without an origin check. | An unusual XSS pattern gets through. | No `set:html` on CMS content; strict CSP. |
| 4 | **Two auth layers on previews**: Netlify password plus an edge Basic-Auth guard (C2, Sec §3.10) | Netlify password only. Automation logs in through the password page. The edge guard is built only if that fails at setup. | Small. | Fact check 1c. Also, a bug in an edge guard can't lock production if there is no guard. |
| 5 | **The `/q/` edge function with Blobs logging, a monthly roll-up function, Zapier → Sheet, and SVG QR codes generated at build** (Arch ADR-014) | For Jan 4: static `_redirects` rules from the register (Sec S10). Scans are counted through `utm_medium=qr` in Fathom. Build the counting function before the Mar 8 edition's artwork deadline (Feb 19). | Postcard scans counted only when the landing page loads. | That covers almost every postcard scan, because postcard destinations are our own pages. |
| 6 | **Pagefind search** (Arch ADR-018) | Defer until there are more than 50 indexable pages. | None for Jan 4 (under 20 pages). | — |
| 7 | **OG images generated per page** with Satori and resvg (Arch §5) | For Jan 4, about 10 hand-made cards from one Canva template (with a "Partner content" variant). Build the generator before Mar 8, when per-story volume starts. | Manual work for each new page in January. | Few new pages are planned in January. |
| 8 | **The full 20-collection data model** before Jan 4 (Arch §4.2, task 9) | Build only the Jan 4 collections: Settings, City, Rate card, Ad positions, Categories, Advertisers, Story, Profile, Team, Page, Link. Add the rest with their features (Zone, Venue, Event, Offer, Listing, Video…). | Schema churn later. | Zod collections are additive, and URLs don't depend on the new collections. |
| 9 | **Newsletter function, ESP API and double opt-in by Jan 4** (Arch ADR-011; Growth §3). **Nobody picked an ESP.** | Collect consent in a Netlify Form (unticked box, CASL wording, timestamp). Send the double opt-in when the ESP goes live in February, before the first send. | Some early sign-ups don't confirm. | Growth's first send is in February anyway. |
| 10 | **Auto-reply function over Hostinger SMTP** (Arch ADR-011) | Defer. Use Netlify's email notification to info@ plus a clear success page. | Nominators get no email receipt. | A manual reply within 2 business days. |
| 11 | **Delivery lookup, SVG zone map, events, directory, offers, venue list, topic and municipality hubs, things-to-do** | Ship on Growth's and SEO's own later dates (Feb 12, the ACE, Mar 8). They aren't Jan 4 items. | None, if the Jan 4 copy makes no rotation claims. | Content lint (cadence rule). |
| 12 | **i18n `en-US.json`, US legal pages, GPC support** (Arch §4.4; Sec §4.7) | Defer to the first US city. Keep `lang` driven by data. | None. | — |
| 13 | **A site-wide uppercase → lowercase 301** (SEO §1.5, T2). No static Netlify rule anyone planned does this; it would need an edge function on every path. | Drop it. Lowercase only inside the `/q/` and `/go/` handling. Print is always lowercase. | A hand-typed uppercase URL gets a 404. | The 404 page links to the right sections. |
| 14 | **llms.txt, IndexNow** (SEO D15, D16) | Defer. SEO itself ranks llms.txt as P3 and IndexNow as P1. | None. | — |
| 15 | **CAA records, DNSSEC, HSTS preload** (Sec §3.3, §3.1) | Defer CAA until the issuing certificate authority is confirmed; a wrong CAA record breaks certificate renewal. Preload after 60 days, as Security already says. | Slightly weaker DNS hardening for a few weeks. | Registrar lock and 2FA now. |
| 16 | **Custom RUM** (SEO T11; Arch ADR-019) | Defer (X32). | No field data in January. | LHCI lab data; CrUX later. |
| 17 | **Per-PR Lighthouse on every template, plus ZAP per preview** | LHCI on changed templates only. ZAP nightly (X24). | Slower detection of a regression on a template the PR didn't touch. | Full LHCI on every `utwebqdev` RC. |
| 18 | **A bot GitHub account with a 90-day PAT, a deploy key, and CODEOWNERS with two owners** (Arch A10, C12) | **Keep.** Agents need their own identity so Avi can approve their PRs. | — | — |
| 19 | **A separate CMS origin** (C3) | **Keep.** It is one static page and a config file, and it removes a real token-theft risk. | — | — |

---

## 9. If Jan 4 slips: the smallest honest site that still supports public booking

**Decision point:** the PM decides on **Mon Dec 21** (the date Growth asked for). Switch to this fallback if Arch tasks 1–7 (platform, pipeline, DNS) won't be done by Wed Dec 23, or if B1 isn't decided by Mon Dec 28.

**What ships on Jan 4 (6 pages and a redirects file, built from the same repo through the same six steps):**

| Page | Contents |
|---|---|
| `/` | The one-line description from the brief. The promise. The Albion Life proof line with its source and date. "Know a story? Email info@emerxing.com" (the brief's own fallback). Team, contacts, the publisher line and the independence disclaimer. |
| `/maple-meadows/advertise/` (vanity `/founders`, `/advertise`) | Hero: "Founders' rates from $220 a month*, held for your term. Book by Friday, February 12, 2027", with the footnote on the same screen. **The full rates table only if B1 is decided and every price is confirmed**; otherwise "your exact rate on the call" (Growth §2.2, block 4). "One business per category" and the three steps with the key dates. A short FAQ v1 (only the answers that don't depend on B1). No calculator, no board, and no rotation claims. |
| `/book/` | Three lines on what the call covers, the plain Calendly iframe with UTMs, the fallback link, phone and email. |
| `/legal/privacy/` | Privacy and CASL notice: who we are, the privacy officer, what Calendly and Fathom collect, processing outside Canada. |
| `/about/standards/` | Short: unpaid-cover principle, paid labels, consent and children, corrections. |
| 404 | Real 404. |
| `_redirects` | Apex → www; `maplemeadows.emerxingmedia.com` → `/maple-meadows/`; `/q/mm-letter-01` and `/letter`; the vanity paths. |

**It keeps:** Netlify Pro with password-protected previews; the security headers and CSP; the noindex guard; the content lint (no placeholders, no banned claims); axe and keyboard checks on the 6 pages; Fathom pageviews with UTMs; the production smoke list; and the funnel test, run without the board step.

**It leaves out:**
- the CMS (agents edit data through reviewed PRs);
- the category board and seat counter (sales says which categories are open on the call);
- the calculator;
- the media kit (sent by email after the call);
- every form (nominations by email, as the brief allows);
- the newsletter;
- story pages, the Albion Life archive and testimonials;
- `/links/` (bios point to `/book/` and `/`);
- OG generation (one static share card);
- search, events, offers, venues, the zone map and video.

**Why it is honest:** it makes no claim about edition frequency, copies or reach beyond the sourced Albion Life figure. It shows no unconfirmed price, no "$299 value" and no placeholders. Every booking goes to the one Calendly event.

**If even this slips:** print and social keep using the Calendly event with UTMs (Growth's bridge). **The domain still has to resolve**, because the postcard's printed short URL depends on it. So the absolute minimum is a Netlify project at www.symplycity.com serving only the `_redirects` file and a one-line holding page. That is about 2 hours of work, and the postcard QR must not be approved for print until it is live.

---

## 10. Challenges for other roles

- **Avi:**
  - Confirm GitHub Pro's current price in Billing (fact check 2a).
  - Decide X15 (keep or retire "Trusted Advisor").
  - Date the first Annual City Edition against the Jan 4–Feb 12 sales window (§7).
  - Order a trademark search before the Google Business Profile and handles are created.
  - Decide whether thirds are sold (X16).
  - Name the QA owner (Q7).
- **PM:**
  - Make the Dec 21 go/fallback decision (R1, §9).
  - Adopt release trains for Jan 4–Feb 12 (X19).
  - Move the postcard redirects into task 7 (X18).
  - Move B2's deadline to Dec 15 (X17).
- **Architect:**
  - Q1–Q3 (one toolchain, the clock, form names).
  - Add `agreement_ref` to Advertiser.
  - Add entities for organizations and programs, and a volunteer call, before the ACE pages.
  - Add `sponsor_strip` to Story.
  - Make the Blobs store context-scoped (X36).
  - Replace the four promotion workflows with one (§8, item 1).
  - Turn on auto-merge for Sveltia (fact check 6).
- **Security:**
  - Rename the gate IDs to S0–S7 and port them to Node (X1).
  - Accept the severity matrix (X2).
  - Fix the null MX vs `security@` conflict (X20) and the apex security.txt URLs (X21).
  - Extend the Actions allowlist (X22).
  - Agree that ZAP runs nightly (X24).
  - Confirm the Turnstile threshold and that adding it is a task, not a setting (X26).
- **Growth:**
  - Update Bill C-36 to second reading (fact check 10).
  - Drop `/share/release` (X9).
  - Use SEO's canonical paths and keep your paths as vanity links (X10, X11).
  - Pick the ESP by Feb 1 (§8, item 9).
  - Record that `calendly_booked` depends on the C11 spike (fact check 7).
- **SEO:**
  - Remove "GA4 default" (X12).
  - Adopt Growth's UTM and code formats (X5).
  - Accept the manual Rich Results check (X13b).
  - Drop the site-wide case redirect (§8, item 13).
  - Add Growth's words to the reserved slugs (X11).
- **Researcher:** confirm whether Avi's Calendly plan supports the Zapier "Invitee created" trigger before Dec 28 (§4.2 precondition).

---

## Sources (checked Dec 13, 2026; paraphrased)

- Netlify:
  - [Pro plan credit tiers, Jul 14, 2026](https://www.netlify.com/changelog/2026-07-14-pro-plan-credit-tiers.md)
  - [Credit-based pricing plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
  - [Password protection](https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/)
  - [Forms spam filters](https://docs.netlify.com/manage/forms/spam-filters/)
- GitHub:
  - [GitHub's plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)
  - [About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
  - [About rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)
  - [Pricing](https://github.com/pricing)
  - [Changelog, Apr 14, 2020 (Pro at $4)](https://github.blog/changelog/2020-04-14-private-repositories-with-unlimited-collaborators-available-to-all-github-accounts-and-changes-to-github-paid-plans/)
- Fathom: [pricing](https://usefathom.com/pricing); [cookieless analytics](https://usefathom.com/why-fathom-analytics/cookieless-analytics)
- Node.js: [endoflife.date/nodejs](https://endoflife.date/nodejs)
- Astro: [Astro 6](https://astro.build/blog/astro-6)
- Sveltia CMS:
  - [Editorial workflow docs](https://sveltiacms.app/en/docs/workflows/editorial)
  - [Workflows overview](https://sveltiacms.app/en/docs/workflows)
  - [sveltia-cms-auth](https://www.github.com/sveltia/sveltia-cms-auth)
  - [README](https://raw.githubusercontent.com/sveltia/sveltia-cms/main/README.md)
  - [Hostsmith guide, Nov 4, 2026](https://hostsmith.net/blog/sveltia-cms-astro/)
- Calendly:
  - [Parent window events](https://developer.calendly.com/api-docs/overview/embedding/notifying-the-parent-window)
  - [Advanced embed for developers](https://calendly.com/help/advanced-calendly-embed-for-developers)
  - [Embed with an iframe](https://calendly.com/help/how-to-embed-calendly-with-an-iframe.html)
  - [Developer FAQ: parent window notifications](https://community.calendly.com/developer-faq-62/embed-i-am-not-receiving-parent-window-notifications-i-cannot-hide-the-cookie-banner-629)
  - [Community thread, message events](https://community.calendly.com/api-webhook-help-61/message-events-not-working-3207)
- Google FAQ rich results: [Search Engine Roundtable](https://www.seroundtable.com/google-drops-faq-rich-results-41298.html); [Search Engine Land](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957)
- Bill C-36: [LEGISinfo](https://www.parl.ca/legisinfo/en/bill/45-1/C-36); [openparliament.ca](https://openparliament.ca/bills/45-1/C-36/)
- **Not settled from primary sources:** GitHub Pro's 2026 price (github.com/pricing no longer lists Pro); Calendly `postMessage` from a plain iframe (the official Help Center and the community developer FAQ disagree).
