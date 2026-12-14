# SymplyCity website (symplycity.com): Claude Code handoff, v2

> **Claude Code: read §0 first.**
>
> - This v2 (Sun Dec 13, 2026, about 8:30 pm PT) **replaces** `SymplyCity_Claude_Code_Handoff_2026-12-13.md` (v1). You have already started from v1. §0 lists what changed, so you can adjust without redoing work.
> - v2 is the complete record of the planning session. It includes round 2:
>   - the PM's release plan, the 82-row backlog and the 36 decisions with defaults;
>   - the QA lead's test strategy;
>   - the Reviewer's 36 contradictions and 10 fact checks.
> - Full source reports are on Avi's machine: `C:\Users\avina\OneDrive\Documents\GitHub\Symplycity\docs\planning\` (untracked).
> - Suggested repo location for this file: `docs/HANDOFF.md`, with `CLAUDE.md` pointing to it.

---

## 0. Changes since v1 (read first)

### 0.1 How to reconcile work you started from v1
1. **Stop and tell Avi** if you have done any of these, then continue:
   - built or run git inside the OneDrive folder;
   - pushed to `main`;
   - written a token into a file;
   - deployed from your machine;
   - added a banned script (§1.2).
2. **Re-sequence to the PM backlog (§9.4).** v1's "first 10 tasks" are now backlog rows, re-estimated and partly reordered:

| v1 task | Now | What changed |
|---|---|---|
| 1 Avi prerequisites | D-01, D-02, D-03, S-01 | Split, with due dates and defaults (§9.1) |
| 2 Skeleton | **P-02** | Same, re-estimated at 3 h |
| 3 Tooling | **P-03** | Same, 4 h. Use `npm ci --ignore-scripts` everywhere (§6.7 RC12). |
| 4 + 5 Governance + CI | **P-04** | Merged into one task, 7 h. One `promote.yml` replaces four workflows (§6.7 RC2). The Actions allowlist adds the artifact actions. |
| 6 Netlify | **P-06** | Netlify password only; the edge Basic-Auth guard is built **only if** automation can't log in (§6.7 RC1) |
| 7 Pipeline + DNS | **P-08** | Also ships the postcard `/q/mm-letter-01` and `/letter` as static redirects (§6.7 RC8) |
| 8 Design system | **P-07** | Same, 8 h. Check against the brand guidelines artifact. |
| 9 Schemas + gates | **P-05** | **Jan 4 collections only** (§6.7 RC4), plus the new fields `agreement_ref`, `sponsor_strip`, `visibility: qa`. The seat counter is derived, not typed. |
| 10 Sveltia CMS | **P-09, moved to R2a (Fri Jan 15)** | **Not in R0 or R1.** Until then, seat flips go through data PRs. |
| (new) | **S-02** | The security gate in **Node**, folded into `verify` and a probe script; IDs renamed S0–S7 (§6.7 RC3) |
| (new) | **P-01** | URGENT. A bridge redirect for the printed, dead `maplemeadows.emerxingmedia.com` by **Wed Dec 16**, run through the six steps by hand (§6.7 RC9) |

3. **Re-estimates.** R0 + R1 = **138 agent-hours and about 28 hours of Avi's time** by Jan 4.
   - The PM estimates v1's tasks 2–10 at **54 agent-h**, not 31.5 (+71%).
   - **Avi's time is the constraint:** about 2.5 h every working day.
   - Keep each PR to 400 lines or fewer and batch your review requests into Avi's two daily windows (09:00–09:45 and 16:00–16:45 PT).
4. **New rules you must apply from now on:**
   - **One clock:** `SYMPLY_NOW`.
   - **Form names** get a `-qa` suffix outside production.
   - **Unknown `/q/` codes** return 404.
   - **The node toolchain only** for all checks.
   - **Release trains:** from Jan 4 to Feb 12, Lane A merges only on Tue and Thu.
   - Details are in §6.7 and §7.

### 0.2 What's new in v2
- **The full planning reports are on disk:** `docs/planning/` holds the README, brief, context, 5 round-1 reports and `round2/{conflicts.md, pm.md, backlog.csv, qa-review.md}`.
- **Round 2:**
  - PM: conflict rulings C1–C25, the release plan R0–R5, 36 decisions with defaults, critical path, risks, capacity and cut list.
  - QA lead: test strategy L1–L9, Definition of Done per lane, a 25-item sign-off checklist, launch-day checks, the Feb 13 switch test, a production smoke list.
  - Reviewer: 36 contradictions (X1–X36), 10 fact checks, brief coverage gaps, over-engineering cuts, the Jan 4 fallback site.
- **Orchestrator reconciliation:** 12 rulings where the PM and QA differed (§6.7).
- **Corrections:** the privacy path, security.txt host and mail, the `/q/` status code, Growth's paths mapped to SEO's, and 302 for future chooser paths (§6.6).
- **State re-checked 7:58 pm PT:** GitHub has only `main` at `7271faa`. The local OneDrive folder holds `.gitattributes`, `Claude outputs/` (v1 and this file) and `docs/planning/`.

---

## 1. Instructions for Claude Code

### 1.1 Scope
- Implement only what Avi has authorized, one backlog row at a time, in the order of §9.4 unless Avi reorders it.
- Draft ADRs, issues and docs as files for review.

### 1.2 Hard rules (every task)
1. **Workspace and branches**
   - Never build or run git inside the OneDrive folder. Work in a non-synced clone (§7.1).
   - Never push to `main`, `utwebqdev` or `production`. Work on a feature branch, through a PR.
2. **Servers and deploys**
   - Never leave a dev or preview server running. Stop it and prove it (§7.2 step 3, §7.6).
   - Never deploy from your machine. Netlify builds from GitHub; there are no Netlify tokens anywhere.
   - Never deploy to "utwebqdev" as an outside server until Avi defines it (§9.2). Until then it is a Netlify branch deploy.
3. **Secrets:** never put tokens, passwords or `.env` files in the repo, OneDrive, build output or chat.
4. **Content and claims**
   - Never invent rates, reach figures, testimonials or stats.
   - Never show on a public page: "[TO CONFIRM]" (or any placeholder), struck-through "regular" prices, a "$299 value", impression numbers, or a frequency or copies figure that contradicts decision B1.
5. **Third-party scripts:** never add GA4, Google Tag Manager, a Meta Pixel, reCAPTCHA, Instagram/Facebook embeds, Calendly's `widget.js`, runtime-CDN scripts (unpkg, jsdelivr), or Google Fonts.
6. **Personal data**
   - Never add a field that can hold a featured person's home address, phone or email.
   - Never publish a person without a signed release; minors need guardian consent.
   - No file uploads on public forms in phase 1.
   - Test fixtures never use real residents' names or photos.
7. **Time:** never call `new Date()` / `Date.now()` outside the `now()` helper (§6.7 RC10).
8. **Ask Avi first** before any account, billing, DNS or registrar change, and before acting on an open item in §9.
9. **Size and coordination:** one backlog row = one issue = one branch = one PR (about 400 changed lines at most). Don't edit hot files unless the row names them (§7.4).

---

## 2. Project context

- **Business:**
  - SYMPLY CITY (name style open; recommended "SymplyCity", §9) is a series of multi-community city magazines by **EmerXing Media**. Founder and Creative Director: **Avinash Atri (Avi)**. Publisher: **Moaziz William**.
  - Tagline: "Your City. Your Community. Your Story." Partner promise: "Your City. Your Business. Your Story."
  - Publisher line: "A SYMPLY CITY publication by EmerXing Media."
- **First title:** SYMPLY CITY : Maple Meadows (Maple Ridge and Pitt Meadows, BC), grown from Albion Life (10,000+ copies across the Oct and Nov 2026 editions; neighbouring communities asked to be included).
- **Model (Dec 13 vision brief):**
  - **Rotation:** 12 monthly editions to homes, rotating across 4–6 community zones (2–3 deliveries per home a year).
  - **Annual City Edition:** each January. Programs, events, clubs, schools, organizations, a business directory and year-long reader offers. Restocked monthly in libraries, cafés, rec centres, halls, clinics and sports centres.
  - **Cover and centre story:** always a local family, person, business or organization, in their own words. A paid package (The Hometown Headliner) is still told as a story.
  - **Video and social:**
    - YouTube podcasts and shorts per city in domain series (home and property, health and wellness, money and law, food and dining, family and education, makers and founders).
    - Every advertiser is promoted on SymplyCity's social pages.
    - Paid social management is an add-on.
  - **Revenue streams:** monthly ad subscriptions, ACE placements, feature packages, video, social management.
  - **Success measures:** positions sold (70% target), renewals, homes reached, public-place pickup, offer redemptions, QR scans, video reach, social reach, story nominations.
- **Open conflict:** the Nov 2026 launch brief and rate card assume a **quarterly** edition of 6,000+ copies. Cadence, rates and reach are **data**, never copy.
- **Current offer, the Maple Meadows Founders' Program:**
  - One business per category; 43 positions; target **30 signed by Fri Feb 12, 2027**.
  - Monthly rates (CAD, plus tax) by 12/24/36-month term (Partner / Leader / Icon): Full $1,290/$1,050/$820 · Half $645/$573/$410 · Third $480/$420/$350 · Quarter $351/$285/$220.
  - Lead offer "from $220 a month" (quarter page, 36 months).
  - **Inventory conflict:** the 43 positions (5 premium, 10 full, 12 half, 16 quarter) contain no thirds.
- **Editorial rules:**
  - Paid content is always labelled.
  - Story and photo release for every featured person; minors only with guardian consent; home addresses never printed.
  - Buying guides are checklist-style.
  - Reader offers run the full year and are confirmed in writing.
- **Brand:**
  - Seal: a clock face with camera-lens hour markers; the hands form the centre Y.
  - Seven-Y rule: one accent colour, used only on the 3 Y's of the name, the seal's centre Y and the capital Y of each "Your". On covers, each name Y takes a different accent.
  - Master colourway: ring #CF1F2E, inner #9E1622, navy #0E1B2E. Font: Montserrat.
  - City colourways: Maple Meadows 03, Langley 08, Coquitlam 09, Port Coquitlam 11, Port Moody 16, Surrey 14, Burnaby 06, Vancouver 04. Maple Meadows green #1E6B4A (proposed).
  - Guidelines: https://claude.ai/artifact/VR9XwrasUTn1HqdWvXUFB5 (task P-07 must check against them; nobody has yet).
- **Contacts:** info@emerxing.com · **778-887-8465 only** (retire 778-582-2896 and 604-720-8951) · 5307 Victoria Drive #1359, Vancouver, BC V5P 3V6.
- **Reference sites:** https://www.bestversionmedia.com/ · https://n2co.com/ · https://www.strollmag.com/locations/historic-brookhaven-ga
- **Calendar:**
  - Holidays: Dec 24–26 and Jan 1. Nothing merges or promotes on those days.
  - BC Family Day: **Mon Feb 15, 2027**.

---

## 3. Verified state

| Item | State |
|---|---|
| GitHub repo | `https://github.com/Emerxingx/Symplycity.git`. **Private, owned by a personal account.** Only `main` at `7271faa` "Initial commit" (`.gitattributes` only). Re-checked 7:58 pm PT Dec 13. |
| Local folder | `C:\Users\avina\OneDrive\Documents\GitHub\Symplycity` (**inside OneDrive**). On `main`, clean, plus untracked `Claude outputs/` and `docs/planning/`. |
| Cowork build VM (planning only) | Ubuntu 22.04. Installed: Node 22.23.5, npm 10.9.9, git 2.34.1, Python 3.10.12. Not installed: pnpm, yarn, docker, gh, Netlify CLI, Vercel CLI, trivy, semgrep, gitleaks. **Confirm `npm ping` works on day 1** (risk 4). |
| Netlify | Team on the **Free plan**, MFA not enforced, forms not enabled. Projects: emerxing-dental-demos, marigold-warmth, empirecpa-albionlife, kinproperties-albionlife (the last two carry client pricing: check they're noindexed). **No "utwebqdev".** |
| Vercel | One unrelated project. Not used. |
| Domains | symplycity.com **not live**; registrar unknown. `maplemeadows.emerxingmedia.com` **printed and dead**. |
| Calendly | Connected account `calendly.com/tyagi-avinash`. One active event, "Advertiser conversation" (`/advertiser-conversation`): 30 min, phone only, description says "Hometown Expert". The published links `calendly.com/emerxing` and `/emerxingmedia/30min` are not on this account. |
| PandaDoc | No templates. |
| Prototype | https://claude.ai/artifact/GccS6ireEMGXDjjnYpJvwt. WCAG 2.2 AA pass. Uses Poppins/Lora via Google Fonts and says "Quarterly, 6,000+ copies"; both must change. |

**Facts checked by the Reviewer (Dec 13):**

| # | Claim | Verdict |
|---|---|---|
| 1 | Netlify Pro is $20/mo for 3,000 credits | Verified. Larger tiers since Jul 14, 2026: 5,000 for $33, 10,000 for $63. |
| 2 | Netlify password protection is Pro-only | Verified. **The "Previews only" scope covers Deploy Previews and branch deploys.** Neither is credit-metered. |
| 3 | Branch protection and rulesets on a private, user-owned repo need GitHub Pro | Verified |
| 4 | GitHub Pro costs **$4/mo** | **Unverified for 2026.** The pricing page no longer lists Pro. Avi checks in Billing. |
| 5 | Fathom starts at $15/mo for 100k pageviews and is cookieless, so no banner | Verified |
| 6 | Node 22 reaches end of life on Apr 30, 2027 | Verified |
| 7 | Astro 6 is stable (Mar 10, 2026) and needs Node 22+ | Verified |
| 8 | Sveltia's editorial workflow works with GitHub and Netlify OAuth | Verified. "Ready" approves the PR, self-approval isn't possible, and **repo auto-merge must be enabled**. Drafts need empty-field tolerance. One maintainer, no roles. |
| 9 | Calendly event names (`event_scheduled`, `date_and_time_selected`, …) | Verified |
| 10 | Calendly events reach the parent page from a **plain iframe** | **Unverified:** official sources conflict. Needs a 1-hour spike with `embed_domain` and `embed_type` in the URL. |
| 11 | Netlify Forms has Akismet always on, honeypot and reCAPTCHA opt-in per form, and no Turnstile | Verified |
| 12 | Google ended FAQ rich results on May 7, 2026 | Verified |
| 13 | Bill C-36 status | **Second reading** (last debate Nov 30, 2026) |

---

## 4. What happened in the planning session (Dec 13, 2026)

1. **7:06 pm:** Avi's request. Build symplycity.com from the vision brief, with features like BVM and N2. Use specialist agents who question each other and decide. Plan first; Avi prioritizes; then implement with the six-step workflow.
2. **Context gathered:**
   - the vision brief (docx);
   - the 4 SymplyCity project docs;
   - the prototype;
   - both repos;
   - Netlify and Vercel;
   - the build VM.
3. **Round 1**, in parallel: the Researcher, an Architect with a Senior Developer, a Security engineer, a Growth council (CMO, social marketing strategist, social media manager) and an SEO specialist. The orchestrator then listed 14 conflicts.
4. **Round 2**, in parallel: a PM (rulings, releases, backlog, decisions, capacity) and a QA lead + Reviewer (tests, DoD, sign-off, contradictions, fact checks, coverage, cuts, fallback). The orchestrator then reconciled where they differed (§6.7).
5. **Plan doc:** https://claude.ai/artifact/L1TFMHp9mmTvzqvKRpZKTi
   - All 12 sections filled, plus a workflow diagram.
   - Summary, QA, release plan and risks were written from round 2 and match this handoff.
6. **About 7:50 pm:** v1 handoff written. Avi transferred it to Claude Code.
7. **About 7:57 pm:** reports saved to `docs/planning/`.
8. **About 8:30 pm:** this v2.

---

## 5. Goal and architecture

### 5.1 Goal and success measures
- **To Feb 12, 2027:** book Founding Partner calls toward 30 of 43 positions signed.
  - **Plan line:** (30 − Albion Life partners signed by Dec 18) ÷ 6 weeks. With 6 converted, that is 4 a week: 10 by Jan 8, 14 by Jan 15, 18 by Jan 22, 22 by Jan 29, 26 by Feb 5, 30 by Feb 12.
  - That means about 7 bookings a week (5 signed per 7 calls held, about 85% of booked calls held). Use actuals after week 2.
  - If fewer than 12 are signed by Fri Jan 22, the home hero switches to the founders' offer until Feb 12.
- **From Mon Mar 8:** residents first. Nominations are primary until then; the newsletter after.
- **Always:** stories lead the home page; the advertise page is one click away; Book a call on every page.
- **Quality bar for every release:**
  - WCAG 2.2 AA;
  - mobile p75 LCP ≤ 2.0 s, INP ≤ 150 ms, CLS ≤ 0.05;
  - Lighthouse mobile Performance ≥ 90, Accessibility 100, Best Practices ≥ 95; SEO 100 asserted on production only (noindex makes it impossible on previews);
  - zero high or critical security findings;
  - no placeholders.

| Audience | Main action (event) | Brief metric |
|---|---|---|
| Local businesses | `calendly_booked` via `/book/` | Positions sold, renewals |
| Residents | `nomination_submitted`, then `newsletter_signup` | Community voice, QR scans, redemptions, video reach |
| Venue partners | `venue_signup_submitted` | Public-place pickup |
| Community orgs | `event_submitted` | Community voice, social reach |
| Future cities | `city_interest_submitted` | Growth gates |

### 5.2 Architecture

```
Editors (Avi, Moaziz)
  │  until Jan 15: data PRs in GitHub · from Jan 15 (R2a): Sveltia CMS at cms.symplycity.com
  ▼
GitHub: Emerxingx/Symplycity (private, GitHub Pro)
  │  every change = branch + PR; GitHub Actions runs checks; one manual promote.yml moves pointer branches
  ▼
Netlify Pro (Git integration builds; no deploy tokens anywhere)
  ├─ Deploy Preview per PR .......................... Netlify password ("Previews only") + noindex
  ├─ branch utwebqdev → utwebqdev.symplycity.com ..... password + noindex, test keys, -qa forms, full E2E
  └─ branch production → www.symplycity.com
       ├─ Static Astro 6 pages (date-driven states read one now(); scheduled rebuilds)
       ├─ /q/{code}, /go/{advertiser}: static _redirects from the register (R1); counting edge function (R2a)
       ├─ Netlify Forms → email notification + Zapier → Google Sheets (production form names only)
       └─ Third parties: Calendly iframe (/book/ only), YouTube nocookie (click-to-load), Fathom
```

| Environment | URL | Built from | Protection |
|---|---|---|---|
| Local | `http://localhost:4321` | Working tree | Must be stopped and verified |
| Deploy Preview | `https://deploy-preview-<n>--symplycity.netlify.app` | Every PR into `main` | Netlify "Previews only" password, `X-Robots-Tag: noindex, nofollow` |
| main (integration) | `https://main--symplycity.netlify.app` | `main` | Password, noindex |
| utwebqdev (e2e/QA) | `https://utwebqdev.symplycity.com` | Pointer branch `utwebqdev`, moved by `promote.yml` | Password, noindex, test keys only, `-qa` form names, Netlify Drawer off |
| Production | `https://www.symplycity.com` (apex 301 → www) | Pointer branch `production`, moved by `promote.yml` | HSTS, header CSP |

**Cost:** about US$24/mo fixed (Netlify Pro $20 + GitHub Pro about $4, unverified) + Fathom $15 + domains. Netlify credits are about 680 of 3,000 a month.

---

## 6. Decisions (with reasons)

### 6.1 Stack and platform

| # | Decision | Reason | Rejected |
|---|---|---|---|
| A1 | Astro 6, `output: 'static'`; vanilla TS islands (Preact only if a component exceeds about 150 lines of state); Netlify Functions and Edge Functions only where needed | Content site, no JS by default, typed collections | Next.js 16, Eleventy 3, WordPress |
| A2 | Plain CSS with tokens (`src/styles/tokens.css`), cascade layers `reset, tokens, base, layout, components, utilities`, about 8 primitives, colourways generated from City data; Stylelint `declaration-strict-value` fails raw hex or px outside tokens | Readable; per-city theming | Tailwind (switch if >20% of design comments in the first 15 PRs are about drift) |
| A3 | TypeScript strict + `noUncheckedIndexedAccess`; Zod schemas in `src/content.config.ts`; `astro check` + `tsc --noEmit` | One contract for CMS, templates, agents | Plain JS |
| A4 | Node 22 + npm (`.nvmrc`, `NODE_VERSION = "22"`, `engines: ">=22 <25"`, committed lockfile); **`npm ci --ignore-scripts`** + `npm rebuild` for allowlisted packages (expect esbuild, sharp); on Netlify `NPM_FLAGS=--ignore-scripts` with the rebuild in the build command; **Node 24 by Mar 31, 2027 (P-10)** | Node 22 end of life Apr 30, 2027; supply-chain defence | pnpm, yarn |
| A5 | **Sveltia CMS** in R2a (P-09), on **`cms.symplycity.com`** (a separate tiny Netlify project). Vendored, pinned `@sveltia/cms` bundle; `publish_mode: editorial_workflow`; Netlify GitHub OAuth; **repo auto-merge enabled**; drafts tolerate empty fields (`omit_empty_optional_fields: true`); commit messages `content(<collection>): …` | Free, PR-native; its own origin protects the editor's `repo`-scoped token | Decap + Git Gateway, Tina, Sanity/Storyblok (migrate on 2 of 4 triggers: >3 editors, >1,500 entries or builds >6 min, real-time rates, Sveltia unreleased 6 months) |
| A6 | Content as Markdown/JSON in the repo; build-time policy gates G1–G9 | A wrong publish fails the build | A database |
| A7 | Netlify **Pro**, auto-recharge + budget alert, MFA enforced, Moaziz added | Free has public previews and pauses every project when credits run out | Vercel, Cloudflare |
| A9 | The Netlify GitHub App (this repo only) builds everything; **one manual, lane-aware `promote.yml`** fast-forwards `utwebqdev` and `production` with a deploy key | No Netlify PAT (it would reach 4 client sites); simplest workable promotion | CLI deploys; the Architect's four workflows (§6.7 RC2) |
| A10 | GitHub **Pro** (rulesets, CODEOWNERS); bot `symplycity-bot` (fine-grained PAT, this repo only, ≤ 90 days); squash merges; Conventional Commits | Free has no branch protection on private repos; self-approval isn't possible | |
| A11 | Build in a clone outside OneDrive; blobless + sparse (exclude `public/editions/`) | Avoids syncing node_modules, `.git` corruption and lock files | Building in OneDrive |
| A12 | Netlify Forms as static Astro components (`data-netlify="true"`, hidden `form-name`, `netlify-honeypot`); Akismet; **form names get `-qa` outside production**; notifications and the Zapier webhook attach to production names only; Zapier also filters `qa_test`; auto-replies (Hostinger SMTP) in R2a | A `submission-created` function can't stop Netlify's own notifications (X35) | A function that "drops" test submissions |
| A13 | HTML issue page per edition + PDF (noindex header; ≤ 10 MB monthly, ≤ 20 MB annual, in `public/editions/` until a second city or a 500 MB repo); PDF.js view Phase 2 | Accessible, indexable, a QR URL per story | Issuu or flipbook as primary |
| A14 | Static SVG zone map + "When does my edition arrive?" (community dropdown, no postal code); venue list with "Open in maps" | No map JS, keys or cookies | Mapbox, Google Maps, postal-code lookup |
| A15 | `/q/` and `/go/`: **R1 = static `_redirects` generated from the register** (scans counted via `utm_medium=qr` in Fathom). **R2a = counting edge function** (F-14): registered codes only, lowercased lookup, scans to a **context-scoped** Blobs store (`scans-production` / `scans-qa`; no IP, no UA), 302 + UTMs, unknown → **404**, monthly roll-up | Printed codes never depend on the function | Bitly; a 200 "not found" page |
| A16 | No online payment at launch: `/book/` → call → PandaDoc → seat flipped by a data PR (R1) or the CMS (R2a). Stripe-hosted later (R5) | Category checks and long terms need a person | Payment links |
| A17 | Fathom (cookieless); a `track()` helper; in non-production builds events also push to `window.__scEvents` for tests | Privacy; testable | GA4 (also overturns SEO's GA4 default, C15) |
| A18 | Pagefind **deferred** until more than 50 indexable pages | Not needed for Jan 4 | |
| A19 | Montserrat variable, self-hosted via the Astro Fonts API; system serif for long story bodies | Brand, ≤ 60 kB fonts, privacy | Poppins/Lora, Google Fonts |
| A20 | Netlify DNS for symplycity.com (`www` primary; apex and `*.netlify.app` 301 → www; `utwebqdev` subdomain; GSC TXT). **No mail through R1:** `v=spf1 -all`, null MX, DMARC `p=reject`. CAA only after the issuing CA is confirmed. `maplemeadows.emerxingmedia.com` staging (§9.3) | QA subdomain, TLS, a dead printed link fixed | External DNS (fallback if nameservers can't move by Dec 21) |
| A21 | No advertiser dashboard: a monthly results email or PDF | 43 positions | Portal now |
| A22 | OG images: **about 10 hand-made launch cards** (C-05, P1) for Jan 4; per-page generation (Satori + resvg) in R2a (F-13). Paid variants carry the label on the image | Few new pages in January | Generator before Jan 4 |

### 6.2 Product, marketing, measurement
- **Booking: `/book/`** is the only booking address.
  - A plain Calendly iframe with `embed_domain`, `embed_type=Inline` and first-touch UTMs (kept in `sessionStorage`).
  - An origin-checked (`https://calendly.com`) listener for `calendly.date_and_time_selected` and `calendly.event_scheduled`.
  - A no-JS fallback link.
  - **Spike first (1 h).** If events don't arrive, keep the iframe and drop the two on-site events; attribution still comes from Calendly's UTMs plus the "How did you hear?" answer.
- **Category board:**
  - Statuses: Open / On hold until {date} / Taken. Taken = signed agreement (`agreement_ref`). A hold lasts ≤ 72 h and starts only at the end of a call.
  - Names appear only with opt-in. A QA-only category (`visibility: qa`) exists for tests.
  - **The counter is derived** (`ad-positions` minus signed positions), and category status is shown separately.
  - **Seat flips:** a Zapier alert on PandaDoc "signed" tells Moaziz. The SLA is "within 1 business hour, or the next release train".
- **Rates:** from a dated rate card. Mobile shows one term at a time, defaulting to 12 months. Each row shows the total over the term. Unconfirmed prices render "Ask us". Never "Cover" as an ad size, struck-through prices, "$299 value" or impressions.
  - **No B1 by Dec 28:** "Founders' rates from $220 a month; your exact rate and schedule confirmed on your call", with no frequency or copies claims.
- **Calculator:** fires `calculator_used` once per page view, announced via `aria-live="polite"`, with the footnote "An estimate, not a forecast of results."
- **Media kit:** web + PDF, ungated (R1 P1; cut item 1).
- **Feb 13 switch:** closed state "Founders' rates closed on Feb 12", then regular rates or the waitlist (default: waitlist). The board stays live.
- **Bridge, Dec 14–Jan 3:** bios point to the Calendly event with UTMs; nominations by email; on Jan 4 at 09:00 PT the bios switch to `/links`.
- **Third parties:** no Meta embeds, feed widgets, pixel, GA4 or cookie banner. Paid social uses Meta engagement audiences.
- **Video:** one YouTube channel, "SymplyCity", with playlists per city and per series.
- **Wording:** "Stories", never "News". Program names: "Founding Partner" for the program; "The Hometown Headliner" for the feature package. "Trusted Advisor" and "Hometown Expert" are retired on the web **pending Avi (X15)**.

### 6.3 SEO
- **URLs and naming:**
  - One domain with subfolders; title → municipality → community. Zones never appear in URLs.
  - Titles and H1s say "Maple Ridge & Pitt Meadows".
- **Indexing:**
  - HTML first; PDFs noindexed.
  - Community pages indexed only with 300+ words and 3+ linked items; municipality hubs with 600+ words.
  - No municipality × category pages.
  - Directory categories need 3+ listings or a guide. Listings need 150+ words plus one of an offer, story, video or guide.
- **Structured data:**
  - Generated from the CMS, one `@graph` per page with stable `@id`s.
  - NewsMediaOrganization `#org` and WebSite on home and About; Periodical per title; PublicationIssue; Article (not NewsArticle).
  - Partner pieces: `["Article","AdvertiserContentArticle"]` + `sponsor`; fall back to `Article` + `sponsor` if it doesn't validate.
  - In-person Event; VideoObject with transcript; BreadcrumbList; ImageObject credits.
  - Listings: WebPage with `about` → LocalBusiness, no ratings.
  - No FAQPage or HowTo.
- **Validation:** CI runs snapshot and required-property tests on the JSON-LD; the Rich Results Test is run by hand once per template at sign-off (it has no API).
- **Paid links:** `rel="sponsored"`. The badge is optional, never contractual.
- **R1 (F-10):** canonicals, sitemap index, robots per context with AI-bot rules, OG tags, Organization and WebSite JSON-LD, title templates, the noindex guard, Search Console.
- **R2 (F-19):** image and video sitemaps, breadcrumbs, structured-data CI, Bing, IndexNow, llms.txt.
- **Dropped:** the site-wide uppercase → lowercase redirect. Only `/q/` and `/go/` lowercase their codes.

### 6.4 Security and privacy
- **The gate is in Node** (§6.7 RC3).
  - Static checks S0–S5 run in `npm run verify` and CI.
  - Live probes S6 run via `npm run security:probe -- --url <target>` at step 5 and on utwebqdev and production.
  - ZAP baseline nightly on utwebqdev, weekly on production.
  - Semgrep from February; until then, grep rules.
- **Accounts:** MFA or passkeys everywhere; two admins on critical accounts; recovery codes in a shared vault; registrar lock and auto-renew; quarterly review of Zapier connections.
- **Actions:**
  - Pinned to full SHAs; `permissions: contents: read`; `persist-credentials: false`; no `pull_request_target`.
  - Allowlist: `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`, `actions/download-artifact`, `google/osv-scanner-action`, `zaproxy/action-baseline`, plus pinned zizmor and Semgrep.
- **Spam:** never reCAPTCHA. If more than 10 spam submissions a week reach the inbox, add Turnstile. That is a reviewed Lane A task (about 1 day: function + `siteverify` + forward to Netlify Forms), not a setting.
- **Uploads:** none on public forms in phase 1. A build check fails on GPS EXIF.
- **Payments:** Stripe-hosted only; retire card fields on agreement PDFs.
- **Privacy law:**
  - BC PIPA plus PIPEDA for cross-border processing; CASL for all commercial email.
  - No Canadian cookie-banner law.
  - Bill C-36 at second reading (minors' data sensitive).
  - OPC Children's Privacy Code (Oct 2026).
  - US VPPA risk (*Salazar v. Paramount*, Dec 9, 2026).
- **Privacy officer:** Avi, with Moaziz as backup. Requests answered within 30 days. Breaches handled to the PIPEDA standard and logged 24 months.
- **security.txt:** `Contact: mailto:security@emerxing.com` (a new Hostinger alias), `Expires` ≤ 12 months, `Canonical` and `Policy` on `https://www.symplycity.com/…`. symplycity.com has no mail until the ESP is set up; then add DKIM and real MX the same day.
- **Incidents:** roll back in Netlify first (then lock publishing), rotate secrets, fix forward through the gate; a one-page review within 5 business days.
- **Backups:** monthly git bundle; DNS zone exports; monthly forms export and purge.
- **Dependency fix SLAs:** critical 48 h, high 7 days.

### 6.5 Conflict rulings C1–C25 (PM, round 2)

| # | Topic | Ruling |
|---|---|---|
| C1 | Gate placement | Avi's order unchanged: static checks in step 3 (and CI), live probes in step 5 |
| C2 | e2e | Branch deploy `utwebqdev` of the production project; branch-scoped test keys; `-qa` forms; noindex; password. Fallback: a separate `symplycity-e2e` project (about 2 h). If Avi says it's an existing server, nothing deploys there until owner and access are confirmed in writing. |
| C3 | CMS origin | `cms.symplycity.com`, **moved to R2a (Fri Jan 15)** |
| C4 | Spam | Never reCAPTCHA; Turnstile if more than 10 a week |
| C5 | Uploads | None in phase 1 |
| C6 | Labels (Avi decides by Dec 28; default applies) | "Paid partner content" · "Paid feature · sponsored by {Business}" (incl. Hometown Headliner covers) · "Founding Partner · paid" · "Paid partner episode" · social: Meta label + first line "#ad · Partner Spotlight". One label map keyed by `paid.status` × surface (story, card, listing, offer, video, showcase, OG) (X14). |
| C7 | URLs | City-scoped canonical pages; `/book/` is series-level. Print vanity paths (`/founders`, `/letter`, `/albion`, …) **301**. Future chooser paths (`/advertise/`, `/nominate/`) **302** while there is one city. |
| C8 | Directory (Avi decides by Dec 28; default applies) | Business listings advertisers only, labelled paid; non-commercial orgs, clubs, schools and venues free |
| C9 | QR counting | R1 static redirects + Fathom; R2a edge function with Security's constraints |
| C10 | CSP | HTTP header, external scripts |
| C11 | Calendly | Plain iframe + spike; `widget.js` banned |
| C12 | Approvals | Bot opens agent PRs and Avi approves; Avi's own PRs use an admin bypass with the reason, listed in the Monday review; Moaziz co-owns content paths |
| C13 | Edition model (Avi, B1) | Recommended: monthly rotating; publish prices only once confirmed; honour signed terms |
| C14 | Name (Avi, B5) | Recommended: "SymplyCity" in text, SYMPLYCITY logotype, "SYMPLY CITY" as `alternateName` |
| C15 | Analytics | Fathom (overturns SEO's GA4 default) |
| C16 | Promotion model | Pointer branches `utwebqdev` and `production`; the gates must be green on the SHA |
| C17 | Nominee contact | The form never asks for a private person's contact details. For businesses and orgs, use public contacts. For private people, the nominator passes on our invitation and the nominee contacts us. Delete after 30 days with no contact. |
| C18 | Nomination retention | Netlify copy 30 days (monthly export and purge); export 12 months after the decision |
| C19 | Unknown `/q/` | A real 404 with help |
| C20 | Printed ad QR destination | **Our listing page** (`#offer-{code}`), which links out via `/go/` |
| C21 | UGC release | A PandaDoc template; no `/share/release` page or event |
| C22 | Mail | No mail on symplycity.com through R1; addresses on emerxing.com (incl. `security@`) |
| C23 | Video URLs | SEO's (`/video/`, `/{title}/video/{series}/{episode}/`); `/watch` is a 301 vanity path |
| C24 | Flipbook | Phase 2 |
| C25 | Jan 4 scope | Reduced R1; 7 items move to R2a (§9.3) |

### 6.6 Smaller corrections
- **Privacy:** at `/legal/privacy/`; `/privacy` is a 301.
- **Unknown codes:** an unknown `/q/` code returns a real **404** with search, the latest edition and nominate, never a redirect.
- **Growth's paths, mapped to SEO's scheme:**

| Growth path | Canonical path |
|---|---|
| `/founders/media-kit` | `/{title}/advertise/media-kit/` (+ noindex PDF) |
| `/founders/partners` | `/{title}/advertise/partners/` |
| `/maple-meadows/annual` | `/{title}/find-a-copy/` + `/{title}/editions/{yyyy}-annual/` |
| `/maple-meadows/how-delivery-works` | `/{title}/delivery-calendar/` (one page, also embedded as a block on Advertise) |
| `/community-groups` | `/{title}/community-groups/` |
| `/newsletter` | `/newsletter/` |
| `/links` | `/links/` (a real page, `noindex,follow`) |

- **Reserved slugs added:** `links book watch founders letter newsletter go annual community-groups share admin cms privacy`.

### 6.7 Orchestrator reconciliation of round 2 (where the PM and QA differed)

| # | Topic | Ruling | Why |
|---|---|---|---|
| RC1 | Preview protection | **Netlify "Previews only" password only.** Playwright, LHCI and the probes log in through the password page with `NETLIFY_PREVIEW_PASSWORD` (a CI secret). Build the edge Basic-Auth guard **only if** that login can't be automated (P-06 records the result). | Fact check 2: the password covers branch deploys. Fewer moving parts. |
| RC2 | Promotion workflows | **One manual, lane-aware `promote.yml`** (input `target: utwebqdev \| production`, `sha`). It checks the actor (`QA_APPROVERS`/`PROD_APPROVERS`), the SHA, that every check is green, the lanes in `production..main`, and who added `qa-approved` (via the API). It replaces `deploy-utwebqdev`, `promote-production`, `content-autopromote`, `lane-label` and the label guard. **Jan 4–Feb 12: Lane A merges only in release trains (Tue and Thu, signed off the same day)**, so Lane B/C can promote any time. | Two people; about 15 working days; a seat flip mustn't wait on code QA (X19) |
| RC3 | Security gate | **Node/TypeScript, one toolchain.** Security's checks are renamed **S0–S7** and implemented once: S0–S5 inside `npm run verify` and CI, S6 in `npm run security:probe`. **Drop** the CI-status poll and its PAT (branch protection already requires CI). **Drop** `waivers.yml` until the first waiver (use dated ignores in `osv-scanner.toml`). **Semgrep from February.** Consent lives only in the Architect's schema (G1). | Avoids two implementations with different field names (X1) |
| RC4 | Data model scope | Build **only the Jan 4 collections** in P-05: Settings, City, Ad positions, Rate card, Categories, Advertisers, Story, Profile, Team, Page, Link. Add the others with their features. New fields: `Advertiser.agreement_ref`, `Story.sponsor_strip`, `Category.visibility: qa`. Before the ACE pages: entities for organizations, clubs, schools and programs, plus volunteer calls. | Zod collections are additive; URLs don't depend on them |
| RC5 | QA sign-off owner | **Moaziz recommended**, Avi as backup. Avi decides (utwebqdev Q3); the default is Moaziz. | The only independent check, since Avi approves the code PRs |
| RC6 | Launch timing | The PM's schedule (freeze Tue Dec 29 17:00; promote Thu Dec 31 14:00; latest Sat Jan 2 12:00). QA's **rollback drill runs on Dec 31** before the final promote. **Code freeze** from Sat Jan 2 12:00 to Tue Jan 5 (Lane B/C allowed). | Production is still the holding page, so the drill is free |
| RC7 | Feb 13 rebuild | A GitHub Actions cron calls the production build hook at **00:02 PT** (`2 8 13 2 *` UTC) and again at **00:30 PT** | Static pages only change when rebuilt; the nightly 03:00 run is too late |
| RC8 | Postcard codes | `/q/mm-letter-01` and `/letter` ship as static `_redirects` in **P-08 (Dec 23)**, scanned from a print proof before print sign-off | Print outlives everything (X18) |
| RC9 | P-01 bridge redirect (Dec 16) | A redirect-only Netlify project, **run through the six steps by hand** (rebase, branch, local check, preview, curl probes, publish) because the pipeline isn't built yet. **Avi approves the exception.** Retired when P-08 moves the host to the main project. | Respects Avi's "always" rule as closely as possible |
| RC10 | Clock | One `now()` helper. `SYMPLY_NOW` overrides it outside production, and **a production build fails if it is set**. ESLint bans direct `Date` calls. | Lets Jan 4, Feb 12, Feb 13 and offer expiry be tested ahead of time |
| RC11 | Plan B | The PM's reduced R1 is plan A, with its burn-down cut list (Dec 28 17:00). **QA's 6-page fallback is plan B**, triggered if P-02…P-08 aren't done by Wed Dec 23 or B1 isn't decided by Mon Dec 28 (Appendix A). | Both kept, each with a trigger |
| RC12 | Hooks and installs | Husky with gitleaks pre-push (secretlint fallback); `npm ci --ignore-scripts` + allowlisted `npm rebuild` everywhere | Merges the Architect's and Security's versions (X23) |

---

## 7. Delivery workflow (mandatory for every change)

### 7.1 Workspace
- Clone to a **non-synced** folder (`C:\dev\symplycity`, or `~/work/symplycity` in WSL or the VM). Leave the OneDrive clone alone.
- Commands are bash (Git Bash or WSL on Windows); the PowerShell server check is in §7.6.
- `.gitignore`: `node_modules/ dist/ .astro/ .netlify/ .run/ reports/ playwright-report/ test-results/ .env* !.env.example "Claude outputs/"`
- `.gitattributes` additions: `*.sh text eol=lf`; `*.pdf *.woff2 *.webp *.avif *.png *.jpg binary`.

### 7.2 The six steps and their gates

```bash
# Step 0 (once per session)
git clone --filter=blob:none --sparse https://github.com/Emerxingx/symplycity.git && cd symplycity
git sparse-checkout set --no-cone '/*' '!/public/editions/'
npm ping && node -v && npm -v && npm ci --ignore-scripts && npm run rebuild:allowed
# GATE 0: registry reachable; Node 22.x (24 after Mar 31, 2027); install exits 0

# Step 1: pull main and rebase
git fetch origin --prune
git switch -c feat/42-rate-card-table origin/main        # or: git switch <branch> && git rebase origin/main
# GATE 1: `git rev-list --count HEAD..origin/main` = 0; clean tree; no stale .git/*.lock.
#         Lockfile conflict: `git checkout origin/main -- package-lock.json && npm install && git add package-lock.json && git rebase --continue`.

# Step 2: push a new feature branch
git add -A && git commit -m "feat(rates): render the rate card from data"   # commitlint hook
git push -u origin HEAD                                                      # husky pre-push: gitleaks on outgoing commits, lint, typecheck
# GATE 2: hooks pass; the branch name matches the regex. Push at least hourly.

# Step 3: build locally + static security (nothing deployed yet)
npm run verify          # astro check + tsc, ESLint, Stylelint; gate runner G1-G9 (severity by context);
                        # astro build; html-validate; content lint; byte budgets + third-party inventory; forms check;
                        # output hygiene (no maps, dotfiles, dev strings, secret values, GPS EXIF); linkinator (internal);
                        # redirects-generator test; static security S0-S5 (npm audit, signatures, lockfile-lint, osv-scanner,
                        # gitleaks, grep rules)
npm run preview:smoke   # astro preview on :4321 via scripts/serve.sh (PID file), Playwright smoke, stop
npm run check:servers   # nothing listening on 3000 4321 4322 5173 6006 8080 8081 8888 9229 24678
# GATE 3: all green; paste each one-line summary into the PR.

# Step 4: deploy a preview
npm run pr:open -- --issue 42            # scripts/open-pr.mjs (GitHub REST via fetch; no gh CLI)
npm run wait:preview -- --pr <PR#>       # polls deploy-preview-<PR#>--symplycity.netlify.app/version.json (10-min timeout)
# GATE 4: Netlify check green; /version.json shows HEAD; preview URL in the PR.

# Step 5: live security checks
npm run security:probe -- --url https://deploy-preview-<PR#>--symplycity.netlify.app --target preview   # S6
# plus required CI: ci/verify, security (osv-scanner, gitleaks full history, npm audit, lockfile-lint, zizmor),
#   commitlint, preview-checks (Playwright pageAudit + axe on changed templates, LHCI on changed templates, headers/noindex)
# GATE 5: all green; PR checklist (Appendix D) ticked; Avi approves (CODEOWNERS) and squash-merges.
#         Security-sensitive PRs (netlify/, headers, CMS, workflows, deps) also get the security review.

# Step 6: e2e utwebqdev, then production (GitHub Actions only)
# promote.yml target=utwebqdev: checks green → fast-forward `utwebqdev` → wait for version.json → full E2E
#   (Chromium full; WebKit + Firefox smoke), axe on all templates (320/360/1440, light/dark), LHCI median of 3,
#   S6 probes incl. form abuse → release issue "RC <date> <shortsha>" with the evidence
# GATE 6: the QA owner works the sign-off checklist (Appendix E) and adds `qa-approved`
#         (promote.yml verifies, via the API, that the labeller is in QA_APPROVERS).
# promote.yml target=production (run by a PROD_APPROVERS user, i.e. Avi): SHA == utwebqdev head + qa-approved +
#   checks green → fast-forward `production`, tag prod-YYYY-MM-DD.N → production smoke (Appendix F) → close the issue.
# Rollback: Netlify → previous production deploy → "Publish deploy" (instant) → lock publishing → revert PR on main.
```

**Branch names:**

```
^(feat|fix|content|chore|docs|refactor|perf|test|ci|build|security|revert)\/[0-9]+-[a-z0-9-]{3,40}$   |   ^cms\/.+   |   ^dependabot\/.+
```

**Commit types:** `feat fix content docs style refactor perf test build ci chore security revert`. Scopes are a city slug or an area: `cms forms rates seo a11y links infra`.

### 7.3 Lanes, trains and Definition of Done

| Lane | Paths | Approval | To production |
|---|---|---|---|
| A, code | `src/components src/pages src/layouts src/lib src/styles netlify/ scripts/ .github/`, config, `package*.json` | Avi | Six steps + QA sign-off. **Jan 4–Feb 12: Tue and Thu trains only.** |
| B, sensitive data | `src/content/{rate-cards,categories,advertisers,offers,profiles,links}` | The non-author checks it on a phone; Avi approves (CODEOWNERS) | `promote.yml` any time when `production..main` holds no unreleased Lane A; SLA 1 business hour or the next train |
| C, editorial | Stories, editions, events, listings, venues, videos, communities, pages | The other editor | Same as Lane B |

- **A PR touches one lane only.** Lane B never travels with code.

**Definition of Done, Lane A:**
- Conventions followed; rebased the same day; summaries pasted.
- Tests added:
  - unit tests;
  - E2E for every new route, form or interaction;
  - the route in `tests/fixtures/urls.json`;
  - broken and near-miss fixtures for any new gate rule;
  - a visual baseline for any new brand component.
- axe clean at 320, 360 and 1440 px, light and dark; the keyboard path is described.
- Budgets unchanged, or an ADR explains why.
- Security: no new origin, endpoint or dependency without approval; the inventory is updated.
- Preview green, with screenshots.
- Docs and ADRs updated.
- **Done = included in a `qa-approved` RC that has been promoted, the smoke test is green, and the issue is closed with the `prod-*` tag.**

**Definition of Done, Lane B:** evidence is referenced, never attached to the repo.
- **Rates:** a *new* card with its own `effective_from`; never edit a published card; every displayed price `confirmed: true`; one total checked by hand.
- **Seats and advertisers:**
  - `signed` needs an `agreement_ref` (PandaDoc document ID) and the date.
  - `hold` needs an `until` date ≤ 72 h after the call.
  - The name shows only with `public_name_opt_in`.
- **Offers:** `confirmed_in_writing_on` plus a file reference.
- **Profiles:** release ID, `signed`, and a scope covering every medium used; guardian consent when minors appear.
- **Links:** a new code, never reused; the host on the allowlist; UTMs derived; `printed_on` set when it goes to print.
- Gates G1, G5, G6 and G7 green. Promoted within the SLA. The editor checks production and updates the pipeline row.

**Definition of Done, Lane C:**
- **Entry:** every field complete; the slug locked.
- **People:** releases cover the medium; minors by first name only; no street, school-plus-age or routine location; no GPS; alt text describes the image; credits shown.
- **Paid:** labels render on the page, the card and the share image; links `rel="sponsored"`; advertiser-written pieces under `/partner/`.
- **Facts:** sourced and dated.
- **Video:** a transcript, or `captions_verified`.
- The other editor marks it "Ready".
- **The social post goes out only after the page is live.**

### 7.4 Parallel agents
- At most 3 at once. Each has its own clone or worktree, its own `npm ci` and port (4321 + n).
- **Hot files**, changed only by the row that names them: `src/content.config.ts`, `astro.config.mjs`, `netlify.toml`, `package.json`, `package-lock.json`, `src/styles/tokens.css`, `.github/workflows/*`, CMS `config.yml`.
- **R0 lanes:**

| Agent | Dec 15–16 | Dec 17–18 | Dec 21–23 |
|---|---|---|---|
| A | P-02 → P-03 | P-04 → P-06 | P-06 → P-08 |
| B | P-01 | S-02 | S-02 → F-01, F-02 |
| C | | P-05 | P-07 → F-03 |

- `AGENTS.md` holds the component inventory, hot files, commands, gates, content policy and "ask, don't guess". `CLAUDE.md` points to it.

### 7.5 GitHub rules (needs GitHub Pro)
- **`main`:**
  - PR required; 1 approval; CODEOWNERS; stale approvals dismissed; conversations resolved.
  - Required checks: `ci/verify`, `security/scan`, `preview/checks`, `commitlint`, Netlify deploy-preview.
  - Branch up to date; linear history; no force push or deletion.
  - Admin bypass for PRs only, with the reason written in the PR.
- **`utwebqdev` and `production`:** updated only by the deploy key; fast-forward only.
- **Tags `prod-*`:** created only by the deploy key; never deleted.
- **Settings:** the Actions allowlist (§6.4); require SHA pinning; default token read-only; **allow auto-merge** (needed by Sveltia).
- **Dependabot:**
  - `npm` weekly (dev minor and patch grouped; security updates ungrouped);
  - `github-actions` weekly;
  - these PRs are Lane A.
- **Repo variables:** `QA_APPROVERS`, `PROD_APPROVERS`, `UTWEBQDEV_FROZEN`.
- **Secrets:** the deploy key, `NETLIFY_PREVIEW_PASSWORD`, `NETLIFY_PROD_BUILD_HOOK`.

### 7.6 "No server running"

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3000,4321,4322,5173,6006,8080,8081,8888,9229 -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Select-Object ProcessId,CommandLine
# Pass: no listeners, and no node.exe running astro/vite/netlify/vercel with dev|preview. Stop only PIDs you started.
```

```bash
ss -H -ltn '( sport = :3000 or sport = :4321 or sport = :4322 or sport = :5173 or sport = :6006 or sport = :8080 or sport = :8081 or sport = :8888 or sport = :9229 or sport = :24678 )'
```

---

## 8. Agreed structure

### 8.1 Repo layout

```
symplycity/
├─ AGENTS.md  CLAUDE.md  README.md  SECURITY.md  docs/HANDOFF.md  docs/planning/ (reports; commit: Avi decides)
├─ astro.config.mjs  netlify.toml  tsconfig.json  package.json  package-lock.json
├─ .nvmrc  .npmrc  .editorconfig  .gitignore  .gitattributes
├─ eslint.config.js  stylelint.config.js  .prettierrc  commitlint.config.js
├─ budgets.json  lighthouserc.json  playwright.config.ts  vitest.config.ts  osv-scanner.toml  .gitleaksignore  .zap/rules.tsv
├─ .husky/                        # pre-commit (lint-staged), commit-msg (commitlint), pre-push (gitleaks, lint, typecheck)
├─ .github/
│  ├─ workflows/                  # ci.yml, security.yml, commitlint.yml, preview-checks.yml, promote.yml, nightly.yml,
│  │                              # feb13-rebuild.yml (R3)
│  ├─ PULL_REQUEST_TEMPLATE.md  CODEOWNERS  dependabot.yml
│  └─ ISSUE_TEMPLATE/             # task.yml, bug.yml, release.yml, content-request.yml
├─ docs/adr/  docs/runbooks/      # workflow, release-and-rollback, cms-editing, new-city, takedown, incident
├─ public/
│  ├─ editions/<city>/<yyyy-mm>/  # web PDFs (sparse-excluded)
│  └─ favicon.svg  .well-known/security.txt  (robots.txt generated per context)
├─ netlify/
│  ├─ edge-functions/links.ts     # R2a: /q/* and /go/* counting (R1 uses static _redirects)
│  └─ functions/                  # R2a: submission-created.ts, newsletter-subscribe.ts, scans-rollup.ts
├─ scripts/                       # serve.sh, check-servers.sh, open-pr.mjs, wait-for-deploy.mjs, postbuild.mjs,
│                                 # gen-redirects.mjs, gen-qr.mjs, gen-colourways.mjs, check-budgets.mjs,
│                                 # security/ (Node: S0–S6 checkers, probe.mjs), content-lint.mjs
├─ security/                      # endpoints.txt, redirect-hosts.txt, third-party-origins.txt, expected-headers.json,
│                                 # grep-rules.txt, allowlist.txt, allowed-install-scripts.txt, secret-env-names.txt,
│                                 # noindex-allowlist.txt
├─ src/
│  ├─ content.config.ts
│  ├─ content/                    # R1: settings cities ad-positions rate-cards categories advertisers stories profiles
│  │                              #     team pages links ; later: municipalities communities zones editions offers events
│  │                              #     listings video-series videos venues organizations programs
│  ├─ policy/                     # gates G1–G9 + runner
│  ├─ components/                 # brand/ layout/ editorial/ commerce/ place/ media/ forms/
│  ├─ layouts/  pages/  lib/ (now(), queries, derive, utm, jsonld, format, track)  i18n/  styles/
└─ tests/                         # unit/ e2e/ visual/ fixtures/ (urls.json, gates/<gate>/{broken,near-miss}/)
```

The CMS project (vendored Sveltia, `config.yml`) lives at `cms.symplycity.com`, from R2a.

### 8.2 URL patterns (`https://www.symplycity.com`, lowercase, trailing slash on HTML)

| Page | Pattern | Indexed |
|---|---|---|
| Home, cities | `/`, `/cities/` | yes |
| City / municipality / community | `/{title}/`, `/{title}/{muni}/`, `/{title}/{muni}/{community}/` | community after the publish gate |
| Delivery calendar | `/{title}/delivery-calendar/` | yes |
| Editions | `/{title}/editions/`, `/{title}/editions/{yyyy-mm}/`, `/{title}/editions/{yyyy}-annual/` | yes (PDFs noindex) |
| Stories, guides, paid | `/{title}/stories/{slug}/`, `/{title}/guides/{slug}/`, `/{title}/partner/{slug}/` | yes |
| Topics, things to do | `/{title}/topics/{topic}/`, `/{title}/things-to-do/` | yes |
| Events | `/{title}/events/`, `/{title}/events/{slug}/`, `/{title}/events/submit/` (noindex) | yes |
| Directory, offers | `/{title}/directory/`, `/{title}/directory/{category}/`, `/{title}/business/{slug}/`, `/{title}/offers/` | content minimums |
| Video | `/video/`, `/{title}/video/{series}/`, `/{title}/video/{series}/{episode}/` | yes |
| Pickup venues | `/{title}/find-a-copy/` | yes |
| Advertise | `/advertise/` (302 → city while one city), `/{title}/advertise/`, `/{title}/advertise/media-kit/`, `/{title}/advertise/partners/` | yes (PDF noindex) |
| Nominate, groups, newsletter | `/nominate/` (302 → city), `/{title}/nominate/`, `/{title}/community-groups/`, `/newsletter/` | yes |
| About and legal | `/about/`, `/about/standards/`, `/about/team/`, `/authors/{slug}/`, `/contact/`, `/legal/privacy/`, `/legal/terms/`, `/legal/consent/`, `/accessibility/`, `/security/` | yes |
| Short links | `/q/{code}` (302 + UTMs; unknown 404), `/go/{advertiser}`, `/book/` (page), `/links/` (page, noindex), 301s: `/founders` `/letter` `/watch` `/privacy` `/albion` `/pitt-meadows` `/maple-ridge` `/mm` | no |
| Search | `/search/?q=` (when Pagefind ships) | disallowed |

- **Slugs:** `a–z0–9-`, ASCII, 3–6 words, ≤ 60 characters, no dates (editions excepted). Locked on publish; a rename gets an automatic 301.
- **Reserved slugs:** `editions stories guides partner topics things-to-do events directory business offers video find-a-copy delivery-calendar advertise nominate about authors search q legal cities community-groups links book watch founders letter newsletter go annual share admin cms privacy`.

### 8.3 Data model

**Settings:**
- `series_name`, `name_style`, `tagline`, `partner_promise`, `publisher_line`
- `contact`, `booking.calendly_url` (one URL), `social`, `legal_entity`

**City:**
- `id`, `title_name`, `display_title`, `seo_place_label`, `status`
- `country`, `region`, `locale`, `currency`, `timezone`
- `colourway`, `cadence` (monthly / quarterly), `rotation {start_month, sequence[]}`, `annual_edition_month`
- `sales {booking_opens, booking_deadline, artwork_deadline, target_sold}` (no typed `positions_total`; it is derived)
- `youtube`, `legacy_hosts`, `disclaimer`

**Commerce:**
- **Ad position:** `id`, `name`, `product` (monthly / annual / both / digital), `size`, `premium`, `inventory_per_edition`, `specs_pdf`.
- **Rate card:** `effective_from/to` (no overlap), `status`, `model`, `terms[]`, `prices[{position, months, amount, confirmed}]`, `includes[]`, `footnotes[]`, `calculator`. The "from" price is derived.
- **Category:** `id`, `name`, `definition`, `owner_group`, `topic`, `seats: 1`, `status_override {hold, until}`, **`visibility` (public / qa)**. Open, hold and taken are derived.
- **Advertiser:** `display_name`, `category`, `tier`, `term_months`, `start_month`, `end_month`, `status`, **`agreement_ref`**, `founders_program`, `public_name_opt_in`, `positions[]`, `listing`, `website`, `logo`, `social`. No prices.

**Stories and people:**
- **Story:**
  - `kind` (cover / centre / feature / buying-guide / partner / community-news), `title`, `seo_title`, `description`, `dek`, `byline`, `published_at`, `updated_at`
  - `editions[]`, `municipality`, `community`, `topic`, `featured[]` (Profile refs), `images[{src, alt, decorative, credit}]`, `video`, `related_businesses[]`, `qr[]`
  - `paid {status, sponsor}`, **`sponsor_strip {sponsor}`**, `status`
  - The label is derived from `paid.status` × surface.
- **Profile:** `kind`, `display_name`, `municipality`, `community`, `minors_present`, `guardian_consent`, `release {status, signed_on, scope[]: print / web / social / video / search, record_ref}`, `public_links[]`, `quote`. **No address, phone or email fields.**

**Other R1 collections:**
- **Link:** `code` (immutable), `kind` (qr / short / vanity / go), `edition?`, `placement`, `destination`, `utm` (derived), `advertiser?`, `owner`, `status`, `retired_to`, `reassigned_by`, `reassigned_on`, `created_on`, `printed_on`. **The repo JSON is the only register**; the SMM's Sheet is a nightly read-only export.
- **Team**, **Page.**

**Later collections:** Municipality, Community, Zone (with `homes {count, source, as_of}`; delivery months computed), Edition, Offer, Event, Listing, Video series, Video, Venue, **Organization / Program / Volunteer call** (needed for the ACE).

**Kept outside the repo:** contracts, prices actually agreed, signed releases, contact details, submissions, and redemption and restock counts.

### 8.4 Policy gates (`npm run gates`; called by the build)

Severity in previews: G1, G2, G4, G5 and G6 show as banners. G3, G7, G8, G9 and every security check stay errors everywhere. Each gate has **broken** fixtures (must fail) and **near-miss** fixtures (must pass).

| Gate | Rule | Example broken fixture |
|---|---|---|
| G1 Consent | Signed release covering the medium; guardian consent when minors appear; a withdrawn release removes the page (410 list) | A pending release; a scope missing `web`; a video guest missing `video` |
| G2 Paid label | One label map by `paid.status` × surface; `/partner/` only; `rel="sponsored"`; a cover or centre story never partner content; a disclosure line on paid packages | A partner piece outside `/partner/`; a free-text label |
| G3 No home address | No address fields; a regex for house number + street and BC postal codes (fail on Profile and Event, warn on Story) | "we live at 12345 Dewdney Trunk Road"; `V2X 1A1` |
| G4 Alt text | ≥ 5 characters, not a filename | `alt="IMG_4031.jpg"` |
| G5 Rates | Displayed prices confirmed; no overlapping cards; the lead offer = lowest confirmed price; **no placeholder anywhere in content or `dist`** | "[TO CONFIRM]" anywhere |
| G6 Offers | Confirmed in writing; expired offers don't render (uses `now()`) | An offer past `valid_to` still rendering |
| G7 Link register | Unique codes, never deleted or reused; allowlisted HTTPS hosts; no query-string destination; code format matches | A duplicate code; `?url=` |
| G8 Contrast | ≥ 4.5:1 for text; accent on navy only for large text; focus ring ≥ 3:1 | #CF1F2E on #0E1B2E at body size |
| G9 Noindex | Production never sends noindex on indexable templates; non-production always does; no sitemap outside production; **a production build with `SYMPLY_NOW` set fails** | A non-production page without noindex |

### 8.5 Headers (production)

```
Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.usefathom.com;
  style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self';
  connect-src 'self' <Fathom beacon origin - confirm>; frame-src https://www.youtube-nocookie.com https://calendly.com;
  form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; manifest-src 'self';
  worker-src 'self'; upgrade-insecure-requests
Strict-Transport-Security: max-age=31536000; includeSubDomains      # preload no earlier than Fri Mar 5, 2027 (60 clean days)
Referrer-Policy: strict-origin-when-cross-origin                    # stricter values break YouTube (Error 153)
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Cross-Origin-Opener-Policy: same-origin
Permissions-Policy: accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(),
  payment=(), usb=(), browsing-topics=(), autoplay=(self "https://www.youtube-nocookie.com"),
  encrypted-media=(self "https://www.youtube-nocookie.com"), fullscreen=(self "https://www.youtube-nocookie.com"),
  picture-in-picture=(self "https://www.youtube-nocookie.com")
X-Robots-Tag: noindex, nofollow   # previews, utwebqdev, CMS; in production only on PDFs
```

- Scripts stay external; at most one inline script, by hash.
- Playwright fails on any `securitypolicyviolation`.
- Cookies: `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax`, ≤ 13 months. Consent choices go in `localStorage`.

### 8.6 Conventions
- **UTMs:**
  - `utm_source`: `instagram facebook youtube linkedin google-business newsletter sales-email postcard print-monthly print-annual venue-poster chamber partner-share`
  - `utm_medium`: `social paid-social email qr vanity-url referral video`
  - `utm_campaign` = `{city}-{program}-{period}`: `mm-founders-2027`, `mm-nominate-2027`, `mm-ace-2027`, `mm-edition-2703`, `mm-newsletter-2702`, `mm-always-on`, `series-{slug}`
  - `utm_content` = `{format}-{slug}-{nn}` or the QR code
  - Lowercase, no personal data, no internal UTMs. G7 validates them.
- **QR codes:** `{city}-{piece}-{slot}`: `mm-2703-p12a`, `mm-ace27-p40a`, `mm-letter-01`, `mm-venue-{slug}`, `mm-event-{slug}`.
  - One per ad; the short URL printed under each.
  - Destinations: story or video → story page; ad → **our listing page** `#offer-{code}`; offer → offer anchor; back cover → `/nominate/`.
- **Offer codes:** `MM27-BRUCES` (annual), `MM2703-BRUCES` (monthly).
- **Analytics events:**
  - `book_call_click calendly_time_selected calendly_booked media_kit_download calculator_used`
  - `phone_click email_click waitlist_submitted nomination_submitted newsletter_signup delivery_lookup`
  - `edition_open partner_click offer_click video_play share_click venue_directions_click`
  - `venue_signup_submitted event_submitted city_interest_submitted`
  - plus server-side `qr_scan` (R2a).
  - **`ugc_release_submitted` is dropped (C21).** Additions need CMO sign-off.

### 8.7 Budgets

| Template | HTML gz | CSS gz | Own JS gz | Fonts | LCP image | Total |
|---|---|---|---|---|---|---|
| Story / guide / partner / event | ≤ 50 kB | ≤ 30 kB | ≤ 5 kB | ≤ 60 kB | ≤ 120 kB | ≤ 600 kB |
| Home / city / community / edition | ≤ 60 kB | ≤ 30 kB | ≤ 15 kB | ≤ 60 kB | ≤ 150 kB | ≤ 800 kB |
| Advertise | ≤ 60 kB | ≤ 30 kB | ≤ 30 kB | ≤ 60 kB | ≤ 100 kB | ≤ 700 kB |
| `/book/` | ≤ 30 kB | ≤ 30 kB | ≤ 10 kB | ≤ 60 kB | none | Calendly after first paint |

- **Third-party JS:** Fathom only, except on `/book/`.
- **The byte budgets are the blocking gate.** LHCI Performance ≥ 90 is a warning on PRs and an error on utwebqdev.
- **No custom RUM for Jan 4.**

### 8.8 Tests (QA lead)
- **Layers:**
  - **L1** unit and gate fixtures (Vitest);
  - **L2** build checks (`verify`);
  - **L3** E2E: Playwright `pageAudit()` on every URL in `urls.json`, checking:
    - 200 status, one H1, `lang=en-CA`;
    - title and canonical templates;
    - noindex by context;
    - zero console or CSP errors;
    - no Google, YouTube or Meta requests before interaction;
    - skip link;
    - consistent help;
    - footer disclaimer;
    - JSON-LD and OG;
  - **L4** axe (`wcag2a/aa`, `21a/aa`, `22aa`) at 320, 360 and 1440 px, light and dark, plus forced-colors and keyboard paths;
  - **L5** bytes + LHCI;
  - **L6** visual: at most 24 baselines in the Playwright container; advisory until Jan 18, then blocking; updated only via the `update-snapshots` label;
  - **L7** links and redirects: every register entry, vanity paths, host rules in production;
  - **L8** security S0–S6 and ZAP;
  - **L9** content lint (Appendix H) and human checklists.
- **Browsers:**
  - Chromium full; WebKit and Firefox smoke on each RC.
  - Manual on iPhone Safari, Android Chrome, Windows Edge or Chrome for template releases.
  - Support floor: Safari/iOS 16.4+, and the last two versions of each other browser.
- **Calendly:** no automated real bookings. E2E posts the message from inside the real Calendly frame and checks the origin filter. A page-origin message must add nothing.
- **Defect severity:**
  - **Sev-1** (booking, price or seat wrong, privacy breach, security finding): no release.
  - **Sev-2** (a main feature or an accessibility blocker on a key flow): only with Avi's written waiver.

---

## 9. Plan, decisions and remaining tasks

### 9.1 Decisions for Avi (36; PM defaults apply on the due date)

| # | Decision | Recommended | Due | Default if no answer |
|---|---|---|---|---|
| 1 | B2: the one Calendly event | The connected account's event, renamed "Founding Partner call, 30 minutes", video or phone, 5 questions (Appendix K); retire the other links | **Tue Dec 15** | Use `calendly.com/tyagi-avinash/advertiser-conversation` as is |
| 2 | Netlify Pro, auto-recharge, budget alert, MFA | Yes | **Tue Dec 15** | Free + synthetic content only; R1 at risk from Dec 18 |
| 3 | GitHub Pro (check the price in Billing) | Yes | **Tue Dec 15** | Gates advisory; Avi merges by hand |
| 4 | Fathom ($15/mo); a site + a test site | Yes | Mon Dec 21 | No site analytics; Calendly UTMs + self-reported source |
| 5 | Bot account + repo-only PAT (≤ 90 days, outside OneDrive) | Yes | Wed Dec 16 | Avi's credential + admin bypass on every merge |
| 6 | Moaziz's GitHub username; invite him to GitHub and Netlify | Invite now | Wed Dec 16 | Avi is the only CODEOWNER |
| 7 | Registrar and services; delegate to Netlify DNS | Nameservers by **Fri Dec 18** | Wed Dec 16 | External DNS: `www` CNAME + apex A; utwebqdev on its Netlify URL |
| 8 | emerxingmedia.com DNS host; printed paths after `maplemeadows.…/`; Albion Life URLs | Give access and a list | **Tue Dec 15** | All paths go to one destination |
| 9 | utwebqdev Q1, Q2, Q9: server or stage name? Any naming standard? | A stage name; C2 branch deploy | Wed Dec 16 | Treated as a stage name |
| 10 | utwebqdev Q3, Q6: QA owner and tool | **Moaziz** signs off (RC5), Avi as backup; Playwright | Wed Dec 16 | Moaziz |
| 11 | utwebqdev Q4, Q5: access and content | Avi and Moaziz only; real content with signed releases; synthetic form data and test keys | Wed Dec 16 | As recommended |
| 12 | utwebqdev Q7, Q8: URL and RC model | `utwebqdev.symplycity.com`, integrated RC; per-feature checks on previews | Wed Dec 16 | As recommended |
| 13 | Font and red | Montserrat + #CF1F2E | Fri Dec 18 | As recommended |
| 14 | B5: name style | "SymplyCity" / SYMPLYCITY / "SYMPLY CITY" as `alternateName` | Mon Dec 21 | "SymplyCity" |
| 15 | B4: categories and definitions; recount 43 (thirds?) | Option A owner groups; drop thirds unless counted | **Fri Dec 18** (Moaziz) | Board left off R1; hero says "ask which are open" |
| 16 | B6: do releases cover web, social and video? | Check each person | **Fri Dec 18** (Moaziz) | Treated as print-only; nothing about people goes online until new releases are signed |
| 17 | B3: PandaDoc Founders' agreement (lawyer-reviewed, no card fields) | Yes; PAD or Stripe-hosted only | **Fri Dec 18** | One-off documents from the current agreement with card fields removed |
| 18 | B1: edition model + confirmed 2027 rate card | Monthly rotating; prices only once confirmed; honour signed terms | **Mon Dec 21** (hard Dec 28) | No rate table; "from $220…confirmed on your call"; no frequency or copies claims |
| 19 | Drop "$299 value", struck-through prices, "20,000–30,000 impressions", "6,000+" | Drop all four | Mon Dec 21 | Not shown (lint and G5 enforce it) |
| 20 | C6: label wording | §6.5 C6 set | Mon Dec 28 | That set |
| 21 | C8: directory scope | Businesses advertisers-only; non-commercial orgs free | Mon Dec 28 | As recommended |
| 22 | Cover policy | ≥ 6 of 12 covers unpaid; paid covers labelled "Paid feature"; the count is computed on the standards page | Mon Dec 28 | As recommended |
| 23 | Counsel: launch copy (FAQ terms, privacy, CASL, labels) | Book counsel **Dec 15** | Wed Dec 30 | Conservative drafts ship with a dated "last updated" line; reviewed by Jan 15 |
| 24 | Auto-reply sender; mail on symplycity.com | info@emerxing.com via Hostinger; no mail on symplycity.com until the ESP | Fri Jan 8 | As recommended |
| 25 | Newsletter ESP | MailerLite (verify free tier and API), Brevo fallback: double opt-in, consent log, server-side key, segments, < $30/mo at 2,000 subscribers | Fri Jan 8 | Newsletter slips to R3; no newsletter box on nominate |
| 26 | Separate content-only GitHub account for Avi's CMS use | Yes (the token has `repo` scope over client repos) | Fri Jan 8 | CMS for Moaziz only |
| 27 | YouTube structure (and the first two series) | One channel, playlists per city and series | Fri Jan 15 | One channel |
| 28 | ACE print schedule, pages, venues with written permission | Distribution Mon Jan 25 | **Fri Jan 8** | R2b = Mon Jan 25; only permitted venues shown. Note: a January ACE can't carry advertisers signed in this window. |
| 29 | Counsel: release templates (adult, guardian, business, UGC) + AI position | Scopes print, web, social, video, search; AI training excluded | Fri Jan 8 | Training bots stay blocked; no people published without a release |
| 30 | Zone map (zones, homes, communities, months, method) | 4–6 zones on community lines | **Fri Jan 29** (latest Wed Feb 3) | Generic explainer; the promise becomes "with the March edition" |
| 31 | Feb 13 state | Waitlist unless regular rates are confirmed | Fri Jan 29 | Waitlist |
| 32 | Node 24 on the VM | Yes | Mon Mar 1 | `npx -p node@24` fallback |
| 33 | Defensive domains | Buy `symplycity.ca` (verify the price) | Fri Jan 15 | Not bought |
| 34 | Google Business Profile prerequisites (registered name; non-mailbox address; is `#1359` a mailbox?) | Register "SymplyCity" or use EmerXing Media | Mon Mar 1 | No profile |
| 35 | Trademark knockout search (CIPO, USPTO) | Before more brand spend | Fri Jan 29 | Avi runs the free search |
| 36 | Counsel: PIPA journalism exclusion, Quebec Law 25, PAD wording, retention | Use Security's retention table | Fri Feb 26 | That table applies |

**Also for Avi (from the Reviewer):**
- Keep or retire "Trusted Advisor" (X15).
- Approve the P-01 exception (RC9).
- Whether `docs/planning/` gets committed.
- What emerxingmedia.com itself should say.
- Pricing and selling for paid social management, video packages and ACE placements (nobody has planned a sales page or data for them).

### 9.2 utwebqdev (unanswered; defaults in decisions 9–12)
1. Server or stage name?
2. What do "ut" and "q" mean?
3. Who signs off QA?
4. Who has access?
5. Real or test content?
6. Must E2E pass, and with which tool?
7. Which URL?
8. RC or per-feature deploys?
9. Is the naming required by a client or employer standard?

**If it is a self-managed server:**
- written owner authorization;
- only ports 80 and 443 open; SSH key-only from an allowlist or VPN; automatic security updates;
- `autoindex off`, `server_tokens off`, TLS 1.2+, no `.git` in the web root;
- static files only, with no Node or dev server behind them;
- deploys from GitHub Actions;
- port probes added to S6.

### 9.3 Release plan

| Release | Dates | Scope | Exit criteria (summary) |
|---|---|---|---|
| **Bridge** | Dec 14–Jan 3 | Bios → Calendly with UTMs; nominations by email; the Links and QR register created (C-01). **Dec 16:** `maplemeadows.emerxingmedia.com` → 302 to the B2 event via P-01. **Dec 23:** `www.symplycity.com` holding page (launch date, Calendly link, nominate by email, phone) | Printed host resolves; postcard codes live before print sign-off |
| **R0 Platform** | Mon Dec 15–Wed Dec 23 | D-01, D-02, D-03, C-01, P-01, P-02, P-03, S-01, P-04, S-02, P-05, D-04, P-06, D-07, P-07, P-08 | 1. Holding page live through all six steps; apex/http one hop; same SHA on utwebqdev and production. 2. Every PR gets a preview with 401, noindex and headers. 3. The gate fails on 10 seeded violations; rulesets block direct pushes. 4. G1–G9 fail on their broken fixtures; the kitchen-sink page passes axe. 5. maplemeadows redirects; DNS has SPF `-all`, null MX, DMARC reject; MFA sweep done. |
| **R1 Booking opens** | Build Dec 21–Tue Dec 29 17:00 (freeze); RC Wed Dec 30; promote **Thu Dec 31 14:00** (latest **Sat Jan 2 12:00**); **live Mon Jan 4** | **P0:** F-01 Fathom, F-02 register + static redirects, C-02 privacy/CASL texts, F-03 nominate, C-03 founders copy, C-06 core copy, D-09 policy decisions, F-04 home/city/links/404, F-05 advertise page, F-06 rates + calculator, F-07 board, F-08 `/book/`, F-09 trust/legal pages, F-10 SEO launch, S-03 monitoring, Q-01 E2E, Q-02 go-live. **P1 (may slip to Jan 8):** F-11 media kit, C-04 testimonials, C-05 OG cards, C-07 pipeline Zapier, D-10 counsel | All R1 P0 routes live; E2E green; axe 0; Lighthouse Perf ≥ 90 and A11y 100. A real booking carries UTMs; a signed test agreement flips the board within 60 min. `/q/mm-letter-01` and `/letter` resolve; unknown codes 404. No banned claims. Privacy live; security.txt valid; uptime monitor on. |
| **R2a** | **Fri Jan 15** (Meet the Founders Mon Jan 18) | P-09 CMS, F-12 forms round 2 (newsletter, auto-replies, venue form), C-08 + F-13 Albion Life stories + generated OG, F-14 QR counting, F-15 Meet the Founders, D-11, D-13 | A CMS seat flip reaches production within 60 min; the CMS is noindex. Double opt-in works. 3 stories live with web releases. Scans counted in Blobs with no IP. |
| **R2b** | ACE distribution day (default **Mon Jan 25**; latest Fri Jan 29; content in the repo 5 working days before) | C-09 ACE content, F-16 ACE page + find-a-copy, F-17 offers + directory, F-18 events (P1), F-19 SEO round 2 (P1), Q-03 | ACE, find-a-copy and offers live; every ACE proof QR registered; every offer confirmed in writing |
| **R3 Founders' close** | Fri Jan 22 case videos (C-10) · **Fri Jan 29** zone data + Feb 13 state (D-14) · Mon Feb 1 FAQ v2 + media kit v2 (C-11) · **Fri Feb 5** Feb 13 switch passes on utwebqdev (F-22, Q-04) + **code freeze** · Mon Feb 8 last-call copy · Fri Feb 12 zone map, delivery calendar, lookup (F-21), video (F-20), community groups + city interest (F-23, P2) · **Sat Feb 13 00:02/00:30 PT** scheduled rebuilds, maplemeadows → 301 · 08:00 Avi checks | | Lookup works for every community, without JS too; figures sourced; the closed state goes live with no manual deploy |
| **R4 First monthly edition** | Fri Feb 19 March QR codes registered and proofs scanned (C-12) · Fri Feb 26 templates (F-24, F-25) · Wed Mar 3 content (C-13); hubs and community pages (F-26, P1) · Fri Mar 5 QA incl. takedown drill (Q-05) · **Mon Mar 8** edition + cover story live, resident-first switch (F-27), newsletter send · Mon Mar 15 centre story · Wed Mar 31 Node 24 (P-10) · Mon Apr 5 first partner reports | | Every printed code resolves; every contents link resolves; a takedown returns 410 within 1 business day |
| **R5 Deferred** | On trigger | F-28 seat-flip automation, then Stripe (>10 flips/mo, or a 2nd city, or >50% close without a call) · F-29 dashboard and claim codes (about 50 advertisers) · F-30 private uploads (>50 photo items/mo) · S-04 Turnstile (>10 spam/wk), HSTS preload (≥ Mar 5), no `unsafe-inline` · F-31 MapLibre, PDF.js, city chooser (>50 venues, renewal asks, 2nd or 3rd city) · P-11 Sanity, object storage, GitHub org · F-32 consented pixel or GA4 on `/book/` (>$1,000/mo ads for 4 weeks) · D-15 Google Business Profile · D-16 new-city model, Franchises Act, full trademark search · S-05 US readiness | | |

**`maplemeadows.emerxingmedia.com` staging:**

| Date | Behaviour |
|---|---|
| Dec 16 | 302 → B2 Calendly event (P-01) |
| Dec 23 | Alias on the main project; 302 → holding page |
| Jan 4 | 302 → `/maple-meadows/advertise/` |
| Sat Feb 13 | **301** → `/maple-meadows/` |

**Critical path to Jan 4** (target / latest safe):
1. D-01–D-03 plus `npm ping` on the first morning: Dec 15 / **Dec 16**
2. P-02 → P-03 → P-04 → P-06: Dec 18 / **Dec 21**
3. Nameservers delegated (48 h propagation): Dec 18 / **Dec 21**
4. P-08 walking skeleton on www: Dec 22 / **Dec 23**
5. B1, B4 and B5 decided; copy C-02, C-03 and C-06 in the repo: Dec 21–28 / **Dec 28**
6. R1 feature PRs merged: Dec 28 / **Dec 29 17:00**
7. RC E2E green; sign-off; promotion: Dec 31 14:00 / **Jan 2 12:00**
8. Funnel test; go/no-go; bios switched: Dec 31 / **Jan 4 08:00–09:00**

**Capacity:**

| Release | Agent h | Avi h |
|---|---|---|
| R0 | 62 | 11 |
| R1 | 76 | 17 |
| **R0 + R1** | **138** (129 P0) | **28** (about 30 available at 2.5 h/day; **no slack**) |
| R2 | 74 | 10.75 |
| R3 | 32 | 8 |
| R4 | 31 | 5.25 |
| R5 | 127 (deferred) | 13 |

- **Agent capacity before the freeze:** about 144 h (6 h per agent-day; 3 agents from Dec 17), about 9% slack.
- **Moved from Growth's Jan 4 list to R2a (about 37 h):** newsletter, venue form, auto-replies, Albion Life stories, generated OG, the CMS, QR counting.

**Cut list** (applies if, at **Mon Dec 28 17:00 PT**, more than 20 agent-hours of R1 P0 remain or more than 6 PRs wait for Avi). In this order:
1. Media kit → Jan 8.
2. Calculator → R2a (the table stays).
3. `/accessibility/` and `/security/` → R2a.
4. Structured data beyond Organization and WebSite → R2a.
5. Testimonials → Jan 18.

**Never cut:** the advertise page, rates (if B1), the board, `/book/`, nominate, privacy, redirects, the security gate, E2E, monitoring.

**Plan B** (RC11): QA's 6-page fallback (Appendix A).

**Top risks:**
1. Avi's holiday review time (high/high): two daily windows, small PRs, defaults on due dates.
2. Platform overrun (estimates +71%): CMS and counting moved; cut list.
3. B1 unsettled: rates as data, G5, fallback copy.
4. Day-1 VM blockers (npm registry, bot credential): `npm ping` at 09:00 Dec 15.
5. DNS over the holidays: answers by Dec 16, nameservers by Dec 18, external-DNS fallback.
6. Netlify behaving differently from the docs: P-06 records each test; separate-project fallback.
7. Counsel unavailable: book Dec 15; conservative defaults.
8. Consent gap (B6): G1; stories in R2a after D-13.
9. Wrong or unregistered print codes: register first; scan every proof; append-only.
10. Account takeover or supply chain: S-01 by Dec 18; pinned Actions; `--ignore-scripts`; gitleaks and osv.

### 9.4 Backlog (82 rows; full CSV with acceptance criteria: `docs/planning/round2/backlog.csv`)

Format: id · release · priority · owner · agent h / Avi h · depends on · title

**R0**
- D-01 · R0 · P0 · Avi · 0/0.75 · – · B2: the one Calendly event behind /book
- D-02 · R0 · P0 · Avi · 0/1.5 · – · Netlify Pro (auto-recharge, MFA), GitHub Pro, Fathom, bot + PAT, invite Moaziz
- D-03 · R0 · P0 · Avi · 0/1 · – · Registrar and services, emerxingmedia.com DNS host, printed paths, utwebqdev Q1–Q9
- C-01 · R0 · P0 · SMM · 2/0.5 · D-01 · Bridge: register sheet, bios → B2 event, email nominations, handle audit, postcard code freeze + proof scan
- **P-01** · R0 · P0 · Developer · 1/0.5 · D-01 D-03 · **URGENT: bridge redirect for maplemeadows.emerxingmedia.com (by Dec 16; RC9)**
- P-02 · R0 · P0 · Architect · 3/0.25 · D-02 · Workspace bootstrap + Astro 6 skeleton (AGENTS.md, holding page, /version.json)
- P-03 · R0 · P0 · Architect · 4/0.25 · P-02 · Quality tooling + local gates (ESLint, Stylelint tokens, Prettier, commitlint, husky, verify, preview:smoke, check:servers)
- S-01 · R0 · P0 · Avi · 1/2 · – · Account and domain hardening sweep (2FA or passkeys, recovery vault, two owners, registrar lock)
- P-04 · R0 · P0 · Architect · 7/0.75 · P-03 D-02 · Governance + CI (rulesets, CODEOWNERS, templates, deploy key, Actions settings, ci/security/commitlint, **promote.yml**)
- S-02 · R0 · P0 · Security · 12/0.25 · P-03 · Security gate **in Node**: S0–S5 in verify and CI, S6 probe script (RC3)
- P-05 · R0 · P0 · Architect · 10/0.5 · P-03 · **Jan 4 collections**, gates G1–G9 with fixtures, derive helpers, `now()`, seed data (RC4)
- D-04 · R0 · P0 · Avi · 0/0.5 · – · Font + red (Dec 18); B5 name (Dec 21)
- P-06 · R0 · P0 · Architect · 7/0.5 · P-04 S-02 D-02 D-03 · Netlify project, contexts, Previews-only password (**edge guard only if needed**), scoped env vars, header CSP, preview checks; verify C2
- D-07 · R0 · P0 · Avi · 0/0.5 · D-03 P-06 · Delegate nameservers to Netlify DNS
- P-07 · R0 · P0 · Developer · 8/0.5 · P-03 D-04 · Design system (tokens, colourways + G8, Montserrat + serif, BrandName, Seal, PartnerLabel, shell, dark mode) — check against the brand guidelines
- P-08 · R0 · P0 · Architect · 7/0.75 · P-06 D-07 S-02 · Walking skeleton on www, DNS records, apex and netlify.app 301s, maplemeadows alias, no-mail DNS, GSC TXT, **postcard static redirects** (RC8)

**R1** (build Dec 21–29; live Jan 4)
- D-05 · R1 · P0 · Moaziz · 0/0.5 · – · B4 categories + recount; B6 release coverage
- D-06 · R1 · P0 · Avi · 0/2 · D-05 · B3 PandaDoc Founders' agreement (lawyer-reviewed, no card fields)
- D-08 · R1 · P0 · Avi · 0/2.5 · – · B1 edition model + confirmed 2027 rates; drop unsubstantiated claims
- F-01 · R1 · P0 · Developer · 3/0 · D-02 P-06 · Fathom: `track()`, Jan 4 events, CSP origins, first-touch UTMs
- F-02 · R1 · P0 · Developer · 4/0.25 · P-05 C-01 · Link register → `_redirects`, vanity paths, print SVG QR (static, G7)
- C-02 · R1 · P0 · Security · 3/0.5 · – · Privacy notice, CASL texts, nomination purpose + guardian text
- F-03 · R1 · P0 · Developer · 4/0.25 · P-06 C-02 · Nominate form (honeypot, under-19 routing, no uploads, no nominee private contact, `-qa` naming)
- C-03 · R1 · P0 · Growth · 4/1 · D-08 D-05 · Founders copy: hero + footnote, includes, steps + dates, FAQ v1
- C-04 · R1 · P1 · Moaziz · 1/0.25 · D-05 · 3 Albion Life testimonials with signed permission
- C-05 · R1 · P1 · Design · 2/0.25 · D-04 · OG and social templates + static launch cards
- D-09 · R1 · P0 · Avi · 0/0.5 · – · C6 labels, C8 directory, cover share
- C-06 · R1 · P0 · Growth · 3/1 · D-04 D-08 D-09 · Copy: home, city hub, About, standards, team, contact; photos and bios
- F-04 · R1 · P0 · Developer · 6/0.5 · P-07 P-05 C-06 · Home, /maple-meadows/, /links/, 404
- F-05 · R1 · P0 · Developer · 6/0.5 · P-07 P-05 C-03 · /maple-meadows/advertise/ (+ /founders 301, /advertise 302)
- F-06 · R1 · P0 · Developer · 7/0.5 · P-05 D-08 · Rate table + calculator from data
- F-07 · R1 · P0 · Developer · 4/0.25 · P-05 D-05 · Category board + derived counter
- F-08 · R1 · P0 · Developer · 5/0.25 · P-07 D-01 P-06 · /book/ (plain iframe, UTMs, origin-checked listener; **spike first**)
- F-09 · R1 · P0 · Developer · 4/0.25 · P-07 C-06 C-02 · /legal/privacy/, /about/ (+ standards, team), /contact/, /accessibility/, security.txt, /security/
- F-10 · R1 · P0 · SEO · 5/0.25 · P-05 P-08 · SEO launch set
- S-03 · R1 · P0 · Security · 2/0.5 · P-08 · Uptime monitor (4 URLs), alerts, incident/rollback/takedown runbooks, monthly git bundle
- F-11 · R1 · P1 · Growth · 3/0.5 · F-06 C-03 · Media kit v1 (web + noindex PDF)
- C-07 · R1 · P1 · Growth · 2/0.5 · D-01 D-06 · Pipeline Sheet via Zapier (Calendly invitee, PandaDoc status) + "signed" alert
- D-10 · R1 · P1 · Counsel · 1/1 · C-03 C-02 D-09 · Counsel review of launch copy
- Q-01 · R1 · P0 · QA · 6/0 · F-02..F-10 · R1 E2E suite + checklist on utwebqdev
- Q-02 · R1 · P0 · Avi · 1/3 · Q-01 D-06 · UAT, promotion, Jan 4 go-live, funnel test, bios switch

**R2:** D-11 tooling decisions · D-12 ACE schedule and venues · D-13 release templates (counsel) · P-09 CMS on cms.symplycity.com (8 h) · F-12 forms round 2 (9 h) · C-08 Albion Life stories prep · F-13 story template + author pages + generated OG (10 h) · F-14 QR counting edge function (8 h, P1) · F-15 Meet the Founders · C-09 ACE content (Moaziz) · F-16 ACE page + find-a-copy · F-17 offers + directory · F-18 events (P1) · F-19 SEO round 2 (P1) · Q-03 R2 QA.

**R3:** D-14 zone data + Feb 13 state · C-10 case videos · F-20 video pages · C-11 FAQ v2, media kit v2, last call · F-21 zone map, calendar, lookup · F-22 Feb 13 switch (cron 00:02/00:30 PT; maplemeadows 301) · F-23 community groups + city interest (P2) · Q-04 R3 QA.

**R4:** C-12 March QR codes · F-24 monthly edition page · F-25 guide template + /partner/ · C-13 March content · F-26 hubs and community pages (P1) · F-27 resident-first switch + partner report v1 · P-10 Node 24 · Q-05 R4 QA.

**R5:** F-28, F-29, F-30, S-04, F-31, P-11, F-32, D-15, D-16, S-05 (triggers in §9.3).

### 9.5 Brief coverage gaps (nobody planned these yet)
- **Not planned at all:**
  - selling paid social management;
  - video packages;
  - an ACE placement rate card;
  - what **emerxingmedia.com** itself says;
  - a trademark search before GBP, Wikidata, handles or defensive domains;
  - a check against the **brand guidelines artifact**.
- **ACE contents:** entities for clubs, schools, programs and organizations; volunteer calls; venues' own programs as Events linked to the Venue.
- **Editorial:** the unpaid-cover count computed from data; a sponsor strip on unpaid centre stories (now `sponsor_strip`).
- **Measures:** renewal tracking; actual homes reached (only planned counts exist).
- **YouTube:** the first two domain series aren't chosen.
- **ACE date vs the sales window:** a January ACE can't carry advertisers signed Jan 4–Feb 12, so don't promise "January 2027" on the site until Avi dates it.
- **Comparisons:** put no competitor comparison on the site.

### 9.6 Verify before relying on it
- The Calendly plain-iframe events (1-hour spike in F-08).
- That Calendly's plan supports Zapier "Invitee created" (before Dec 28).
- That Netlify branch-deploy forms register as separate `-qa` forms; otherwise rely on the `qa_test` filter.
- That a Netlify Blobs store is shared across contexts (hence context-scoped names).
- That Netlify builds previews for PRs into `main`.
- Fathom's CSP origins.
- GitHub Pro's price.
- AdvertiserContentArticle validation.
- GBP category names.
- Search volumes for the 30 queries, plus a geo-located SERP check.
- N2 BeLocal's frequency.
- The postcard print sign-off date (from the launch kit).

---

## 10. File and change log

| Location | Change |
|---|---|
| GitHub `Emerxingx/Symplycity` | **No changes.** Only `main` at `7271faa` (7:58 pm PT). |
| Local `…\Symplycity\Claude outputs\` | `SymplyCity_Claude_Code_Handoff_2026-12-13.md` (v1); `SymplyCity_Claude_Code_Handoff_v2_2026-12-13.md` (this file). Untracked. |
| Local `…\Symplycity\docs\planning\` | Untracked: `README.md`, `brief.md`, `context.md`, `round1/{researcher,architect,security,growth,seo}.md`, `round2/{conflicts.md, pm.md, backlog.csv, qa-review.md}` |
| Netlify, Vercel, GitHub, Calendly, PandaDoc, Google Drive | Read-only checks only |
| Plan doc https://claude.ai/artifact/L1TFMHp9mmTvzqvKRpZKTi | All 12 sections filled, plus the workflow diagram; aligned with round 2 |
| SymplyCity project (claude.ai) | `claude/symplycity-website-handoff.md` = this v2 |

**Reference links:**
- Prototype: https://claude.ai/artifact/GccS6ireEMGXDjjnYpJvwt
- Brand guidelines: https://claude.ai/artifact/VR9XwrasUTn1HqdWvXUFB5
- 90-day execution plan: https://claude.ai/artifact/1h9dJjJUcHgPGypVWe7FNk

---

## Appendix A. Jan 4 scope: plan A (R1) and plan B (fallback)

### Plan A, the R1 P0 pages

**Home:**
- Stories lead; then a "For businesses" band.
- The proof strip uses sourced figures only.
- No frequency or copies claims until B1.

**`/maple-meadows/`:**
- Title "Maple Ridge & Pitt Meadows".
- The independence disclaimer.

**`/maple-meadows/advertise/`**, blocks in order:
1. Hero, with the footnote on the same screen and **no countdown**.
2. "Reach, counted honestly".
3. Category board + derived counter.
4. Rates table (if B1).
5. Calculator.
6. What's included (concrete deliverables).
7. How delivery works (only if B1 = monthly).
8. Testimonials (P1).
9. Three steps + key dates.
10. FAQ v1 (`<details>`).
11. Sticky mobile Book a call, plus phone and email.

**FAQ v1 must answer:**
- What do I get each month?
- Who sees it, and how are copies counted?
- What does one per category cover? What if my category is taken?
- Cancel and exit notice? Renewals?
- Is the price held if frequency changes?
- Do you design my ad? When is artwork due?
- Payment (PAD) and taxes?
- Is promotion labelled paid?
- Can I be on the cover (only as a story)?
- What results can I expect (no guarantee; here's how we report)?

**`/book/`:**
- Three lines on what the call covers.
- The iframe, with the no-JS fallback.

**Nominate:**
- The purpose notice above the form.
- Fields: who / why / nominator contact / community / under 19?
- An unticked "I've asked the person, or I understand SymplyCity will contact them first".
- Guidance: no children's names, health details or addresses.
- No uploads.

**Other pages:**
- `/links/`, 404.
- `/legal/privacy/`, `/about/` (+ standards, team), `/contact/`, `/accessibility/`, `/security/`, `security.txt`.

**Plumbing:**
- Static `/q/` and vanity redirects.
- Fathom.
- SEO launch set.
- Uptime monitor.

### Plan B, the fallback (6 pages + `_redirects`; same repo, same six steps)

| Page | Contents |
|---|---|
| `/` | One-liner, promise, sourced Albion Life proof line, "Know a story? Email info@emerxing.com", team and contacts, publisher line, independence disclaimer |
| `/maple-meadows/advertise/` | Hero "Founders' rates from $220 a month*, held for your term. Book by Friday, February 12, 2027" with the footnote. The rates table **only if** B1 is decided and every price is confirmed, otherwise "your exact rate on the call". One per category; 3 steps + dates; short FAQ v1 (answers not dependent on B1). No calculator, board or rotation claims. |
| `/book/` | Three lines, iframe with UTMs, fallback link, phone and email |
| `/legal/privacy/` | Privacy and CASL notice incl. Calendly, Fathom, processing outside Canada |
| `/about/standards/` | Unpaid-cover principle, paid labels, consent and children, corrections |
| 404 | Real 404 |

- **`_redirects`:** apex → www; maplemeadows host; `/q/mm-letter-01`, `/letter`; vanity paths.
- **Kept:** Pro previews, headers + CSP, noindex guard, content lint, axe + keyboard on 6 pages, Fathom pageviews, smoke list, funnel test (without the board step).
- **Absolute minimum if even this slips:** a Netlify project at www serving only `_redirects` and a one-line holding page (about 2 h). **The postcard QR must not be approved for print until it is live.**

## Appendix B. Launch content list (owner, due)

| # | Item | Owner | Due |
|---|---|---|---|
| 1 | Edition model + 2027 rate card (B1) | Avi | Dec 21 |
| 2 | Calendly event (B2) | Avi | Dec 15 |
| 3 | Categories + definitions (B4) | Moaziz | Dec 18 |
| 4 | Founders' agreement, lawyer-reviewed (B3) | Avi | Dec 18 |
| 5 | Release coverage review (B6) | Moaziz | Dec 18 |
| 6 | Links and QR register | SMM | Dec 14 |
| 7 | Social handle audit | SMM | Dec 15 |
| 8 | 3 partner quotes with permission | Moaziz, SMM | Dec 23 |
| 9 | Albion Life covers + 3 stories (incl. the Kanaka Creek history feature), releases + writers' permission | Avi | Dec 28 (published in R2a) |
| 10 | OG and social templates | Design, SMM | Dec 28 |
| 11 | FAQ v1 answers | CMO, Avi | Dec 28 |
| 12 | Team photos, bios, owned scenery | Avi | Dec 28 |
| 13 | Media kit v1 | CMO | Dec 31 |
| 14 | Privacy, CASL, nomination and guardian texts | Security, CMO | Dec 31 |
| 15 | Postcard QR + vanity tested on a proof | SMM, Dev | Before print sign-off (P-08 by Dec 23) |
| 16 | `/links` order | SMM | Jan 4 |
| 17 | YouTube channel, trailer, 3 shorts | Avi, SMM | Jan 15 |
| 18 | Meet the Founders cards | SMM | From Jan 18, weekly |
| 19 | 2 case-story videos | SMM, Avi | Jan 22 |
| 20 | ACE offers confirmed + codes | Moaziz | Before the ACE prints |
| 21 | Venue list with permissions | Avi | Before the ACE |
| 22 | ACE programs and events | Moaziz | On ACE publication |
| 23 | FAQ v2 + media kit v2 | CMO | Feb 1 |
| 24 | Zone map + 2027 delivery calendar | Avi, Moaziz | Feb 12 (data Jan 29) |
| 25 | Feb 13 switch copy | CMO, Avi | Feb 5 |
| 26 | "Neighbours asked" request log | Moaziz | Current by Jan 4 |

## Appendix C. Security checks (renamed S0–S7; Node)

| ID | Check | Pass rule |
|---|---|---|
| S0 | Preconditions: not on `main`; rebased; clean tree; no `.git/*.lock`; Node 24/26 (22 until 2027-03-31); npm ≥ 10; lockfile present | All true |
| S1 | `npm ci --ignore-scripts` + install-script allowlist; `lockfile-lint --type npm --allowed-hosts npm --validate-https --validate-integrity --validate-package-names`; `npm audit --omit=dev --audit-level=high` and `--audit-level=critical`; `npm audit signatures`; osv-scanner | Fails on any `MAL-*`, or severity ≥ 7.0 without a dated ignore |
| S2 | gitleaks ≥ 8.30.1 (history in CI, outgoing commits pre-push); no tracked `.env*`, keys, `.npmrc`, `.netrc` or credential JSON; `.gitignore` coverage | Exit 0 |
| S3 | Grep rules: `set:html`, `innerHTML =`, `dangerouslySetInnerHTML`, `eval(`, `new Function(`, `youtube.com/embed`, `fbq(` / `connect.facebook.net`, `googletagmanager.com`, `google.com/recaptcha`, `unpkg.com` / `cdn.jsdelivr.net`, non-localhost `http://`, `PUBLIC_*SECRET/TOKEN/PASSWORD/PRIVATE`, Calendly `widget.js`, **a `message` listener without an origin check**; zizmor ≥ medium. Semgrep from February. | Zero unallowlisted hits |
| S4 | Build output: no `.map` / `sourceMappingURL`; no dotfiles, keys, `desktop.ini`, `Thumbs.db`, backups, logs or `package*.json`; no `/@vite/client`, `/@fs/`, dev toolbar or localhost; gitleaks on `dist` + secret-value scan; security.txt (Expires ≥ 30 days ahead), robots and headers config present; third-party origins = allowlist = CSP; inline scripts hashed; forms (POST, honeypot, no `type=file`, no pre-checked consent, notice text, `-qa` naming); no GPS EXIF; endpoint inventory = `security/endpoints.txt` | All pass |
| S5 | No listeners on dev ports; no dev-server processes (list only; stop only your own PIDs); no `--host` in dev scripts; Windows check (§7.6) | Empty |
| S6 | Live probes (`npm run security:probe`): 401 on preview/utwebqdev, 200 on production; `X-Robots-Tag`; headers = `expected-headers.json`; sensitive paths 404 (`/.env`, `/.git/HEAD`, `/.git/config`, `/package.json`, `/netlify.toml`, `/astro.config.mjs`, `/src/`, `/node_modules/`, `/@vite/client`, `/__vite_ping`, `.map`); no directory listing; http→https 301 + valid cert; open-redirect probes (`/q/zz-test?url=…`, `/q/%2F%2Fevil.example`, `/q/%5Cevil.example`, `/q/..%2f..%2fevil`, `/go/x?to=//evil.example`, HEAD/GET parity, POST → 405 or the same 302, `%00`); honeypot dropped and 1 MB body rejected (utwebqdev only); no first-party cookies on public pages; no `X-Powered-By`, versions or stack traces | All pass |
| S7 | (Dropped: CI status poll and waivers file; branch protection requires CI) | — |

**ZAP baseline** (nightly on utwebqdev, weekly on production):
- **Fail:** 10038, 10020, 10021, 10035 (custom domains), 10010, 10011, 10054, 10098, 90022.
- **Warn:** 10055, 10202, 10017.

**Weekly checks:** deps; QR and `/go/` destinations still resolve to their registered hosts (from March); security.txt expiry.

## Appendix D. PR template

```markdown
## What and why
Closes #<issue> (backlog row <ID>). <2–4 sentences>

## Lane
- [ ] A Code   - [ ] B Sensitive data   - [ ] C Editorial content   (one lane per PR)

## How to check it
Preview: https://deploy-preview-<n>--symplycity.netlify.app/<path>
Steps for the reviewer: …

## Gates
- [ ] 1 Rebased on origin/main today (`git rev-list --count HEAD..origin/main` = 0)
- [ ] 2 Branch name and commits follow the conventions
- [ ] 3 `npm run verify` (incl. static security S0–S5): <paste summary lines>
- [ ] 3 `npm run check:servers`: nothing listening
- [ ] 4 Deploy Preview green; /version.json shows this SHA
- [ ] 5 `npm run security:probe` on the preview: <paste summary>; no secrets, tokens or personal data in the diff
- [ ] Tests added (unit / E2E / urls.json / gate fixtures / visual baseline as applicable)
- [ ] Accessibility: keyboard path described; axe 0 serious/critical at 320/360/1440, light and dark
- [ ] Content policy: paid items labelled; releases signed; no home address; minors only with guardian consent
- [ ] ADR or docs updated if a decision changed

## New or upgraded dependencies
| package | version | why | maintained? | install script? |

## Screenshots: 360 px and 1440 px, light and dark

## Agent
Role/agent: …  Worktree: …  Files touched outside my task area: none / list
```

**CODEOWNERS:**

```
*                                   @Emerxingx
/src/content/                       @Emerxingx <moaziz-username>
/src/content/rate-cards/            @Emerxingx
/src/content/categories/            @Emerxingx
/src/content/advertisers/           @Emerxingx
/src/content/offers/                @Emerxingx
/src/content/profiles/              @Emerxingx
/src/content/links/                 @Emerxingx
/.github/                           @Emerxingx
/netlify/                           @Emerxingx
/security/                          @Emerxingx
```

## Appendix E. utwebqdev QA sign-off checklist (QA owner; 45–60 min; on release issue "RC <date> <shortsha>")

**A. Release identity**
1. `/version.json` shows the RC SHA, built today; the issue lists every PR in `production..utwebqdev` with its lane.
2. `UTWEBQDEV_FROZEN=true` while checking.

**B. Automated evidence (attached by the agent)**
3. E2E green (Chromium full; WebKit and Firefox smoke); zero CSP and console errors.
4. axe 0 serious or critical on every template (320/360/1440, light and dark).
5. LHCI and byte budgets within limits.
6. S6 green; last nightly ZAP has no FAIL; no undated high or critical dependency issue.

**C. Money and booking**
7. Rates match the data: 4 cells, the "from" price and one term total; the model matches B1.
8. Board counter matches the data; one Taken, one On-hold and one Open row read correctly; no name without opt-in.
9. `/book/` shows the B2 event; UTMs pass through; the no-JS fallback works.
10. The three `SYMPLY_NOW` builds render the right states (before opening, open, closed).
11. Every Book a call goes to `/book/`; no other calendly.com link; phone 778-887-8465 everywhere.

**D. Content and trust**
12. Content lint green; the name style matches Settings.
13. Each changed paid item type shows its label on the card, the page and the share image.
14. Pages featuring people: G1 green; a human read finds no address, school-plus-age or full child name.
15. Copy read on a 360 px phone: exact tagline; seven Y's; Canadian spelling; figures sourced.
16. Rich Results Test on one URL per changed template; OG correct for 3 URLs.

**E. Accessibility and devices**
17. Keyboard run: focus visible, never hidden under the sticky bar, Esc closes menus.
18. NVDA + Firefox and VoiceOver: the brand name is read as a word; errors announced; labels present.
19. iPhone Safari, Android Chrome, Windows Edge or Chrome; 200% zoom; 320 px.
20. One `qa_test` submission per changed form lands only in the `-qa` form; no production Sheet row; a filled honeypot is dropped.

**F. Security**
21. 401 without the password; noindex present; a production build of this SHA has no noindex on indexable templates.
22. Any new origin, function or endpoint is inventoried and approved.
23. `check:servers` from the build session is attached and empty; gitleaks green.

**G. Redirects**
24. Every new or changed `/q/`, `/go/` and vanity entry resolves as registered; retired codes still resolve; unknown codes 404.

**H. Decision**
25. Known issues listed by severity, with no open Sev-1 or Sev-2; the rollback target deploy ID is recorded.

## Appendix F. Launch-day checks

**Run-up:**

| When | What |
|---|---|
| By Dec 23 | Postcard codes live as static redirects, scanned from a proof on two phones |
| Dec 28–31 | Daily RCs; the full funnel run once on utwebqdev with the QA-only category |
| **Thu Dec 31** | Launch RC sign-off + rollback drill (promote → "Publish deploy" back → promote) → promote 14:00 → funnel test by 16:00 |
| Sat Jan 2 12:00 | Latest safe promote; then **code freeze until Tue Jan 5** (Lane B/C allowed) |
| Mon Jan 4 07:00 | Production smoke |
| Mon Jan 4 08:00 | Funnel test + go/no-go |
| Mon Jan 4 09:00 | Bios → `/links/`, each tapped on a phone, UTMs confirmed in Fathom |

**Funnel test** (Moaziz on a phone as "QA TEST Co"; Avi observes Calendly, the Sheet, PandaDoc and Fathom):
1. Scan the postcard QR → 302 to `/maple-meadows/advertise/?utm_source=postcard&utm_medium=qr&utm_campaign=mm-founders-2027&utm_content=mm-letter-01`.
2. Book a call → `book_call_click`.
3. Book an off-peak slot (category "Other: QA test", source "Founders' Letter postcard", newsletter unticked).
4. `calendly_booked` in Fathom, or "N/A, fallback" if the spike failed.
5. The invitee shows the UTMs and answers.
6. A pipeline row within 5 min.
7. Avi sends the agreement → "sent".
8. The tester signs → "signed" within 5 min.
9. QA-only category set to Taken → board and counter updated on utwebqdev **within 60 min**.
10. Clean-up: cancel, void, mark "test – excluded", reset the category, delete submissions.

If any of steps 1–6 fails, bios and print stay on Calendly and Avi is told within the hour. **Repeat** after any change to rates, categories, the Calendly event, the zaps or the agreement template.

**Feb 13 switch test:**
- **Boundaries** under both `TZ=UTC` and `America/Vancouver`:

| `SYMPLY_NOW` | Expected state |
|---|---|
| 2027-01-03T23:59:59-08:00 | Pre-open |
| 2027-01-04T00:00-08:00 | Open |
| 2027-02-05T00:00-08:00 | Last call |
| 2027-02-12T23:59:59-08:00 | Still open |
| 2027-02-13T00:00-08:00 | **Closed** |
| 2027-02-13T08:00Z | Closed |

- **utwebqdev builds** for Feb 8, Feb 12 23:59 and Feb 13 00:00. Playwright checks: the hero and rates heading; waitlist or regular rates; **the board still live**; `/book/` and FAQ copy; meta, JSON-LD and OG no longer say "Book by Feb 12"; the `/links/` order; offers unaffected.
- **Schedule:** first run by Fri Feb 5; re-run Thu Feb 11; the cron fires 00:02 and 00:30 PT Sat Feb 13; Avi checks by 00:30 or first thing.

**Production smoke** (Jan 4 and after every promotion; **[m]** = manual):
1. `/version.json` = the tagged SHA.
2. www 200; apex and http one-hop 301s; valid cert; HSTS without preload.
3. maplemeadows host as staged.
4. Vanity paths and registered `/q/` codes resolve; unknown codes 404.
5. `*.netlify.app` → www; utwebqdev and previews → 401.
6. robots with AI-bot rules; the sitemap lists only 200 canonical URLs; no noindex on indexable pages; PDFs noindexed.
7. Headers = expected; no CSP violations on Home, Advertise, Book, Nominate.
8. Sensitive paths 404; no source maps.
9. **[m]** Fathom records a `utm_source=qa` visit and `book_call_click`.
10. `/book/` shows the B2 event, with UTMs and the fallback.
11. **[m]** One `qa_test` submission per live form: notification arrives, Zapier drops it, delete it.
12. No Google or YouTube requests before a click.
13. Content lint on the production HTML.
14. Every sitemap URL returns 200 with a self canonical, the right title template and parseable JSON-LD.
15. The 404 page returns 404.
16. LHCI and axe on `/`, advertise and `/book/`.
17. **[m]** Search Console verified, sitemap submitted; Bing imported.
18. **[m]** The uptime monitor is alerting.
19. security.txt valid and its contact working.
20. **[m]** No dev server running; Netlify MFA enforced; the previous deploy ID recorded.

## Appendix G. Netlify settings, env vars, redirects

**Settings:**
- Production branch `production`; branch deploys `main` and `utwebqdev`; Deploy Previews for PRs into `main` (verify).
- "Previews only" password.
- Build: `npm run build` = `astro build && node scripts/postbuild.mjs` (plus `pagefind` once search ships), after the allowlisted `npm rebuild`. `NPM_FLAGS=--ignore-scripts`. Publish `dist`.
- `/version.json` `{sha, context, built_at}`. Form detection on. Netlify Drawer off on utwebqdev.

**Environment variables:**

| Variable | Scope |
|---|---|
| `PUBLIC_SITE_URL`, `PUBLIC_ENV` | All contexts |
| `FATHOM_SITE_ID` | Production |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Functions; production + utwebqdev (R2a) |
| `ESP_API_KEY` | Production; utwebqdev uses a test list (R2a) |
| Blobs store name | Per context |

- Nothing secret is named `PUBLIC_*`. Secrets use `astro:env` server/secret, and runtime code reads `process.env`.
- **Credits:** about 680 of 3,000 a month. Previews and branch deploys aren't metered.

**Redirects:**

| From | To | Code |
|---|---|---|
| `http://symplycity.com/*`, `http://www.symplycity.com/*`, `https://symplycity.com/*` | `https://www.symplycity.com/:splat` | 301 |
| `maplemeadows.emerxingmedia.com/*` | Staged per §9.3 | 302 → 301 on Feb 13 |
| Printed Albion Life URLs (list from Avi) | Albion page or matching story | 301 |
| `/founders` | `/maple-meadows/advertise/` | 301 |
| `/letter` | `/q/mm-letter-01` destination | 301 |
| `/watch` | `/video/` | 301 |
| `/privacy` | `/legal/privacy/` | 301 |
| `/albion`, `/pitt-meadows`, `/maple-ridge`, `/mm` | Hubs | 301 |
| `/advertise`, `/nominate` | City pages | **302** while one city |
| `*.netlify.app` (production) | www | 301 |
| `symplycity.ca`, `symply.city` (if bought) | www | 301 |

- Client pitch sites: not redirected; noindexed and ideally password-protected.

## Appendix H. Content lint rules (errors on utwebqdev and production)

**Errors:**
- **Placeholders:** `[TO CONFIRM]`, `TBD`, `TODO`, `lorem`, `XXX`, and bracketed all-caps placeholders such as `[Our Publisher]`.
- **Banned claims:** "valued at", "$299", "regular price", `<s>` / `<del>` near a `$`, "impressions" beside a number, "guarantee", "6,000+", or "quarterly" / "monthly" that disagrees with `City.cadence`.
- **Retired names** "Trusted Advisor" and "Hometown Expert" (once Avi confirms X15).
- **Brand strings** hard-coded outside `BrandName` and Settings (except `alternateName` in JSON-LD). The tagline must be exactly "Your City. Your Community. Your Story."
- **Contact and booking:** phone numbers other than 778-887-8465; any `calendly.com` link outside the `/book/` iframe.
- **Dates:** key dates hard-coded in templates instead of `City.sales`.

**Warnings:**
- Home-address patterns in stories (a human reads them).
- en-CA spelling (centre, neighbourhood, colour) via cspell.

## Appendix I. SEO details

**Title templates** (`{brand}` is a variable until B5):

| Page | Template |
|---|---|
| City hub | `Maple Ridge & Pitt Meadows Magazine: Stories, Events \| {brand}` |
| Municipality | `Pitt Meadows: Local Stories, Events & Guide \| {brand}` |
| Community | `Albion, Maple Ridge: Neighbourhood Stories & Events \| {brand}` |
| Story | `{Headline} \| {brand}` |
| Guide | `How to Choose a Dentist in Maple Ridge & Pitt Meadows \| {brand}` |
| Event | `{Event} {Mon d}, {yyyy} in {Municipality} \| {brand}` |
| Advertise | `Advertise in Maple Ridge & Pitt Meadows \| {brand}` |
| Edition | `{Month yyyy} Edition: {Community}, {Municipality} \| {brand}` |

**OG and Twitter:** 1200×630, `og:type` article, `og:locale` `en_CA`, `twitter:card` `summary_large_image`. Partner titles carry the label prefix.

**30 target queries** (validate volumes):
1. **Brand and category:** symplycity / symply city · maple ridge magazine · pitt meadows magazine · albion life magazine
2. **Advertiser intent:** advertise in maple ridge · local magazine advertising maple ridge / pitt meadows · community magazine advertising bc · how to market a small business in maple ridge
3. **Events and things to do:** maple ridge events · pitt meadows events · things to do in maple ridge · things to do in pitt meadows · things to do in maple ridge in {month} · christmas events maple ridge · u-pick farms pitt meadows · pumpkin patch maple ridge · haney farmers market · kids activities maple ridge · pitt meadows day
4. **Places:** albion maple ridge · silver valley / kanaka creek / {community} · moving to maple ridge · living in pitt meadows · people of maple ridge
5. **Buying guides:** choose a dentist · choose a realtor · accountant · hiring a contractor · buying a used car · best restaurants

**Guide rules:** answer first; numbered checklist; local specifics; a "Reviewed {month year}" line; link the category's advertiser, labelled; the guide stays useful without the advertiser block.

**robots.txt:**
- Allow Googlebot, Bingbot, Applebot, OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-SearchBot, Claude-User.
- Disallow GPTBot, Google-Extended, CCBot, ClaudeBot, Applebot-Extended, Meta-ExternalAgent, Bytespider.
- Disallow `/search`, `/q/`, `/api/`, `/*?*sort=`; include the sitemap line.
- Non-production: `Disallow: /`, no sitemap.

**KPIs:**
- ≥ 90% of submitted URLs indexed within 8 weeks.
- #1 brand result by Mar 31.
- Category queries in the top 10 by Mar 31 and the top 3 by Jun 30, 2027.
- 10 of 30 targets in the top 10 by Dec 2027.
- AI prompt panel: 5 of 20 prompts cite SymplyCity.
- 30 local referring domains; 50% of advertisers linking.

## Appendix J. Nomination, release and retention

- **Nominee contact (C17):** never collect a private person's contact details. The nominator passes on our invitation. Businesses and orgs use public contacts. No reply within 30 days means deletion.
- **Release** (PandaDoc template per subject type):
  - media: print, web, social, YouTube, search;
  - AI training excluded;
  - neighbourhood-level location only; children's faces yes/no;
  - quote review;
  - withdrawal (print can't be recalled);
  - takedown: web within 1 business day, social and YouTube within 3.
- **Minors (under 19 in BC):** a guardian signs; teens 13+ give recorded assent; first name only; no school plus age; no routines or geotags; other children need their own release, or are cropped or blurred.
- **UGC:** a credited Instagram Story reshare needs no release. Web, print or paid use needs the PandaDoc release.

**Retention:**

| Record | Retention |
|---|---|
| Nomination | Netlify 30 days (monthly export and purge); export 12 months after the decision |
| Feature file | While published + 2 years (raw material 12 months after publication) |
| Releases | While the content is in use + 6 years |
| Enquiries with no deal | 24 months |
| Contracts | 6 years after the tax year |
| CASL evidence | ≥ 3 years after the last message |
| Spam | 30 days |
| Breach log | ≥ 24 months |

**CASL:**
- An unticked box; the purpose; "EmerXing Media, publisher of SYMPLY CITY"; mailing address; contact method; a withdrawal statement.
- Every commercial email (incl. one-to-one sales email) carries sender identity, mailing address and an unsubscribe (live 60 days; honoured within 10 business days).
- Implied consent lasts 6 months after an inquiry and 2 years after a purchase. Log the source for conspicuous publication. No bought lists.

## Appendix K. Calendly event, pipeline, dashboard

**Event "Founding Partner call, 30 minutes"** (video or phone). Questions:
1. Business name (required).
2. Category (single select from B4 + "Other").
3. Phone (for phone calls).
4. "How did you hear about SymplyCity?" (required): Founders' Letter postcard / Albion Life magazine / Instagram / Facebook / LinkedIn / Chamber or BIA event / A partner told me (name) / Google search / Other.
5. Optional, unticked: "Email me SymplyCity Maple Meadows updates".

The self-reported source wins over UTMs.

**Pipeline:**
- Calendly "invitee created" → Zapier → the pipeline Sheet.
- PandaDoc sent / viewed / signed → the Sheet, plus an alert to Moaziz to flip the seat.

**Offers:** on the 1st of each month, a prefilled form asks "How many customers used `{code}`?" Reports say "self-reported by partner"; a partner who doesn't report shows "not reported", never zero.

**Weekly dashboard** (Mondays 10:00 PT, 30 min):
- seats against the plan line;
- pipeline;
- sources;
- site;
- social;
- community;
- QR (from March);
- video;
- offers and venues.

Each red line gets one action and a named owner. No A/B tests below 1,000 advertise-page visits a week. Every bypass from the week is reviewed.

## Appendix L. Google Business Profile and local links
- **Prerequisites:** a registered name and a non-mailbox address; category "Publisher" (verify).
- **Settings:** service areas Maple Ridge and Pitt Meadows; website `/maple-meadows/?utm_source=gbp&utm_medium=organic`.
- **Citations:**
  - Tier 1: Bing Places, Apple Business Connect, socials.
  - Tier 2: YP/Canada411, Canpages, Yelp.ca, BBB listing, Foursquare, Nextdoor, Alignable.
  - Tier 3: Ridge Meadows Chamber, Pitt Meadows business directory.
- **Links:** advertisers (optional badge); featured people ("your story is live" kit); the Chamber; City of Maple Ridge "Choose Maple Ridge – Support Local"; Pitt Meadows events and economic development; FVRL libraries and rec centres; the Maple Ridge Museum; a press release to Maple Ridge-Pitt Meadows News; Eventbrite for our own events.

## Appendix M. Competitor findings (23 pages read Dec 13)

**Beat both on:**
1. A visible rotation (delivery-month lookup; homes per zone and annual reach for advertisers).
2. The Annual City Edition online as a working guide.
3. Video tied to every story.
4. Honest labels per paid piece (BVM was seen running an unlabelled business-written article); a published unpaid-cover policy; sourced, dated stats.
5. A fair nomination path (Stroll has none; BVM asks for a perpetual, irrevocable licence), with every nomination counted.

**Skipped for v1:** franchise or publisher funnel, advertiser dashboard, public admin links, feed widgets.

**Avoid:** unlabelled advertorials, over-broad licences, thin location pages, borrowed or conflicting stats, live placeholders, US-only form fields, popups and autoplay, recruiting ahead of readers, media kits on file-share links, stacked trackers.

**Market notes:**
- BVM publishes Mission City Living and Port Moody Living, right next door.
- BVM's "48M+" counts magazines, not homes.
- N2's counts conflict across its own pages.
- **Search (Dec 13):** no local magazine ranks for "Maple Ridge magazine" or "Pitt Meadows community magazine".
