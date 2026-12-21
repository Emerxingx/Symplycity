# Product Manager, Round 2: symplycity.com plan, releases and backlog

Prepared Sun Dec 13, 2026 (America/Vancouver). Planning only: no code, no pushes, no deploys, no account changes.

**Inputs:** `context.md`, `brief.md`, `round2/conflicts.md`, and the round-1 files from the Researcher, Architect, Security, Growth and SEO.
**Companion file:** `round2/backlog.csv` has 82 rows in recommended order. Row IDs (P-, F-, C-, S-, Q-, D-) are used throughout this file.

**The plan in five lines**
1. From Dec 14 to Jan 3 the business runs on the bridge: bio links go to Calendly, nominations come in by email, and the printed `maplemeadows.emerxingmedia.com` gets a redirect by **Wed Dec 16**.
2. R0 builds the platform and the six-step pipeline from **Mon Dec 15 to Wed Dec 23**, ending with a holding page live on `www.symplycity.com`.
3. R1 opens booking on **Mon Jan 4**. It is a reduced set: the Founders' Program page, `/book/`, nominations, the legal pages, redirects and analytics. Seven items from Growth's Jan 4 list move to R2a (Fri Jan 15), because the full list does not fit (§7).
4. R2 (January) adds the CMS, QR counting, the newsletter, stories and the Annual City Edition pages. R3 closes the Founders' window on **Fri Feb 12**. R4 puts the first monthly edition on the web in the **week of Mar 8**.
5. Avi's time is the constraint, more than agent time. R0 and R1 need about **28 hours of Avi's time in 12 working days**. Each decision in §4 has a default that applies on its due date.

---

## 1. Conflict decisions

"Accept" means I accept the orchestrator's lean. "Overturn" means I replace it.

| # | Topic | Decision | Reason |
|---|---|---|---|
| C1 | Where the security gate runs | **Accept.** Avi's step order stays as he wrote it. The static gate (G0–G5) runs inside step 3 and also as a required CI check. The live probes (G6–G7) run at step 5. A PR can't be opened until the local static gate summary is pasted into the PR template. | Step 3 already comes before step 4, so nothing reaches the internet before the static checks run. Security gets what it asked for without any reordering, and the step-5 probes need a live URL anyway. |
| C2 | e2e "utwebqdev" | **Accept, with conditions.** It is a branch deploy of the production project at `utwebqdev.symplycity.com`. Env vars scoped to that branch hold test keys only. Test form submissions are flagged and dropped. The edge Basic-Auth guard is the main protection, with Netlify's password added on top, and the site is noindex. P-06 tests the fallback conditions and records the result. If any test fails, we move to a separate `symplycity-e2e` project the same day (about 2 h). If Avi answers (D-03) that utwebqdev is an existing server, nothing deploys there until its owner and access are confirmed in writing (Security §2.8). | A branch deploy tests the exact production config at no extra cost. Security's three concerns (secrets, real people's data, indexing) are each handled by a specific control. |
| C3 | Where the CMS admin lives | **Accept**: its own origin, `cms.symplycity.com`. **I move it from R0 to R2a** (P-09, Fri Jan 15). | The browser token has `repo` scope over all of Avi's private client repos, so a separate origin is cheap insurance. R1 doesn't need a CMS: the few seat flips each week go through as data PRs in the content lane (about 25 minutes). |
| C4 | Spam fallback | **Accept Security's position.** Never reCAPTCHA. If needed, Turnstile verified server-side. The trigger is **10** spam submissions a week reaching the inbox on any form (Security's figure, not the Architect's 20). | reCAPTCHA sends visitor data to Google and breaks the no-tracker promise. Nomination spam can carry personal data, so the lower trigger is right. |
| C5 | Photo uploads on the nomination form | **Accept**: no uploads in phase 1. Photos are collected after the release is signed. | Children's photos and GPS metadata would be the most sensitive data we hold, and we only need photos once a release exists. |
| C6 | Paid labels | **Accept** as Avi decision D-09, due Mon Dec 28. My recommended set: **"Paid partner content"** for advertiser-written pieces; **"Paid feature · sponsored by {Business}"** for paid packages we write, including Hometown Headliner covers; **"Founding Partner · paid"** on the showcase and directory; **"Paid partner episode"** on video; and on social, Meta's paid-partnership label plus a first line reading "#ad · Partner Spotlight". If there's no answer, this set applies. | This is the clearest wording under Ad Standards Clause 2, and it already satisfies the FTC's stricter preference. The label is one component, so counsel can change it later in a single edit. |
| C7 | Root vs city-scoped campaign URLs | **Accept, with one refinement.** Canonical pages are city-scoped, and `/book/` is a series-level page. Print-only vanity paths (`/founders`, `/letter`, `/albion`) return **301**. Root paths that will later become city choosers (`/advertise/`, `/nominate/`) return **302** while there is only one city. | Browsers cache 301s. A cached `/nominate/` 301 would skip the chooser for returning visitors once Langley launches. |
| C8 | Directory scope | **Avi decision** D-09, due Mon Dec 28. My recommendation: **business listings are advertisers only, labelled paid. Non-commercial organisations, clubs, schools and venues are listed free** from the Annual City Edition data. Revisit at the first renewals, or if category pages are still noindexed after 6 months. | Free listings for competitors in a sold category would undercut the exclusivity that founders are paying for during the close. Free community listings give SEO the depth it needs, and that data already exists. |
| C9 | QR counting | **Accept**, phased. In R1, F-02 builds static `_redirects` from the reviewed register, and Fathom counts scans through `utm_medium=qr`. In R2a, F-14 adds the counting edge function with all of Security's constraints. | Printed codes never depend on the function, because the static rules redirect the same codes. Counting with no IP stored meets both the Architect's and Security's requirements. |
| C10 | How the CSP is delivered | **Accept**: an HTTP header, with external scripts. | A meta-tag CSP can't set `frame-ancestors`, and the gate and ZAP both test the header. |
| C11 | Calendly embed | **Accept.** A plain iframe with UTM query parameters and a message listener that checks the origin. F-08 starts with a 1-hour test. If Calendly doesn't send events to a plain iframe, we keep the iframe, drop the on-site booking event, and count bookings through Calendly → Zapier → pipeline sheet (C-07) plus the self-reported source. `widget.js` stays banned. | Layers 1 and 3 of booking attribution survive either way. `widget.js` would force `unsafe-inline` into the CSP. |
| C12 | Required approvals | **Accept the Architect's design.** A bot account opens agent PRs, and Avi approves them. Avi's own PRs use the admin bypass, with the reason written in the PR and every bypass listed in the Monday review. Moaziz is a second owner on content paths. Security's "no bypass" position is overturned for Avi's own PRs only. | GitHub doesn't allow self-approval. Without a bot, every agent PR would need a bypass, and the review gate would mean nothing. |
| C13 | Edition model and rates | **Accept** as Avi decision B1 (D-08), due **Mon Dec 21**, with a hard fallback on Mon Dec 28. My recommendation: sell the **monthly rotating** model from Jan 4, publish a price only once it is confirmed for that model, and honour terms already signed. | It is the Dec 13 vision, and every URL and data structure already assumes it. The site keeps the cadence as data, so a different answer costs nothing in code. |
| C14 | Name style | **Accept** as Avi decision B5 (D-04), due Mon Dec 21. My recommendation: **"SymplyCity"** in running text, **SYMPLYCITY** as the logotype (caps applied with CSS), and "SYMPLY CITY" as the schema `alternateName`. | It matches the domain, the handles, the Dec 13 launch kit and the prototype. People type what they see in the URL, and "Symply City" gets autocorrected to "Simply City". |

**Conflicts the list missed**

| # | Conflict | Decision | Reason |
|---|---|---|---|
| C15 | Analytics: SEO T21 makes GA4 the default; Growth, the Architect and Security chose Fathom | **Overturn SEO.** Fathom, plus Search Console and Bing Webmaster Tools. | Fathom gives SEO what it needs (landing pages, referrers including AI assistants, conversion events) with no consent banner. Search Console supplies the query data. |
| C16 | Promotion model: Security uses an `e2e` branch in a separate project and treats a merge to `main` as production; the Architect uses `utwebqdev` and `production` pointer branches | **The Architect's pointers** (this follows from C2). Security's rule that nothing goes to e2e unless the gate passes becomes a precondition in `deploy-utwebqdev` and `promote-production`: the gate jobs must be green on that SHA. | `main` stays the integration branch, and production moves only from a SHA that passed QA. |
| C17 | Nominee contact: Growth says reach the nominee through the nominator or a public business contact; Security says contact the nominee directly, never through the nominator | The form **never asks for a private person's contact details**. For businesses and organisations we use public contacts. For private people, the nominator passes our contact details on and the nominee contacts us. We speak only with nominees who have agreed to be contacted, and we delete the nomination after 30 days with no contact. | We collect no third-party personal data, and the nominee still gives consent directly to us. |
| C18 | Nomination retention: the Architect says 12 months in Netlify; Security says 30 days in the backend, then 12 months in an export | **Security's rule.** | Netlify stores data in the US, so its copy should be short-lived. The export meets PIPA's one-year rule. |
| C19 | Unknown `/q/` code: the Architect returns a 200 noindex page; Security and SEO return a 404 | **A real 404** with a helpful page (search, nominate, the city hub). | A 404 is not a soft 404, and it can never act as a redirect. |
| C20 | Destination of printed ad QR codes: Growth sends them to the advertiser's page via `/go/`; Security prefers our own page | Printed ad codes go to **our listing page** (`#offer-{code}`), which links out through `/go/` with `rel="sponsored"`. | If an advertiser's domain lapses, we change one link on our site instead of living with a bad printed code. |
| C21 | UGC release: Growth proposes a `/share/release` web form; Security proposes a PandaDoc template | **A PandaDoc template** (part of D-13). | It gives an e-sign audit trail and adds no new form handling personal data. |
| C22 | Mail on symplycity.com: Security wants no-mail DNS hardening *and* `security@symplycity.com`; SEO wants `@symplycity.com` addresses | Through R1, **symplycity.com sends and receives no mail** (SPF `-all`, null MX, DMARC `p=reject`). All addresses stay on emerxing.com, including a new `security@` alias. When the ESP is set up (D-11), the domain gets DKIM and `hello@` and `security@` addresses. | No half-configured mail domain during launch, and no new mailbox to run. |
| C23 | Video URLs: Growth uses `/watch` and `/watch/{series}`; SEO uses `/video/` and `/{title}/video/{series}/` | **SEO's pattern.** `/watch` is a 301 vanity path. | City-scoped canonical URLs, consistent with C7. |
| C24 | Flipbook: SEO puts a click-to-load flipbook on edition pages; the Architect makes it Phase 2 | **Phase 2** (F-31, triggered when advertisers ask for it at renewal). | It saves about 400 kB of JavaScript and build time, and no reader has asked for it. |
| C25 | Jan 4 scope: Growth's Jan 4 list vs capacity | Seven items move to R2a. See §7. | Growth's full list doesn't fit alongside R0 with Avi's available hours. |

---

## 2. Epics

| Epic | One line |
|---|---|
| E1 Platform & delivery pipeline | Astro skeleton, tooling, GitHub governance, CI, Netlify environments and Avi's six steps run as code. |
| E2 Security & privacy baseline | The security gate, account hardening, headers, monitoring, incident runbooks and phase-2 hardening. |
| E3 Domains, DNS & redirects | symplycity.com on Netlify DNS, canonical `www`, and the printed `maplemeadows` host fixed and then retired properly. |
| E4 Design system & brand | Tokens, city colourways with a contrast gate, Montserrat, the seven-Y BrandName, Seal and share templates. |
| E5 Content model & CMS | Zod schemas, policy gates G1–G9, seed data, Sveltia on its own origin, and scale-up triggers. |
| E6 Advertiser funnel (Founders' Program) | Advertise page, rates, category board, calculator, `/book/`, media kit, Meet the Founders and the Feb 13 switch. |
| E7 Resident & community funnel | Nominations, newsletter, venue and community forms, and the resident-first switch on Mar 8. |
| E8 Stories, editions & video | Story and guide templates, the Albion Life archive, monthly edition pages, partner content, and video. |
| E9 Annual City Edition & places | ACE pages, find-a-copy, events, offers, directory, zone map, delivery calendar, community pages. |
| E10 Measurement, links & QR | Fathom events, the link register, `/q/` and `/go/`, the pipeline sheet, partner reports and print-proof scans. |
| E11 SEO foundations | Canonicals, sitemaps, robots and AI-bot rules, structured data, Search Console and Bing, IndexNow, Google Business Profile. |
| E12 Legal, consent & compliance | Privacy and CASL texts, releases, the Founders' agreement, labels, counsel reviews, new-city and US readiness. |
| E13 Core pages | Home, city hub, `/links`, About, standards, team, contact and 404. |
| E14 QA & release management | E2E suites, the utwebqdev sign-off, promotions, go-live checklists and date-switch tests. |

---

## 3. Release plan

**Calendar rules**
- **Holidays:** Thu Dec 24 to Sat Dec 26 and Fri Jan 1. Nothing merges or gets promoted on those days. Agents may prepare branches on Sat Dec 26 and Sun Dec 27; those PRs queue for Mon Dec 28.
- **Family Day:** BC Family Day is **Mon Feb 15, 2027**, the first working day after the Feb 13 switch.
- **Review windows:** Avi reviews in two fixed windows, 09:00–09:45 and 16:00–16:45 PT, on every working day from Dec 15 to Dec 31.
- **Parallel agents:** at most 3 at once (the same as Netlify Pro's concurrent builds).
- **Decision log:** a pinned GitHub issue, "Decision log", with one comment per decision. P-02 creates it.

### 3.0 Bridge, Mon Dec 14 to Sun Jan 3 (no site needed)

| When | What | Row |
|---|---|---|
| Mon Dec 14 | The sales engine goes live on social. Bios point to Calendly with UTMs: the connected account's "advertiser-conversation" event until B2 is decided. Nominations go to info@emerxing.com. The "Links and QR register" sheet is created. | C-01 |
| Tue Dec 15 | B2 Calendly event fixed and bios re-pointed to it. Social handle audit done. Postcard URL format frozen: `www.symplycity.com/q/mm-letter-01` and `symplycity.com/letter`. | D-01, C-01 |
| Wed Dec 16 | `maplemeadows.emerxingmedia.com` returns a 302 to the B2 event. | P-01 |
| Before postcard print sign-off | QA scans every QR code on the postcard proof. | C-01 |
| Wed Dec 23 | `www.symplycity.com` serves a holding page (launch date, a book-a-call link to Calendly, nominate by email, phone). | P-08 |
| Mon Jan 4, 08:00 PT | Bios switch to `symplycity.com/links`. | Q-02 |

### 3.1 The printed, dead `maplemeadows.emerxingmedia.com` (urgent)

| Stage | Date | Behaviour | Row |
|---|---|---|---|
| Bridge | **Wed Dec 16** | A redirect-only Netlify project (one `_redirects` line, no HTML, JS or forms) returns a 302 to the B2 event with `utm_source=print&utm_medium=vanity-url`. This is the only change made outside the six steps. Security and Avi review it, and it is retired on Dec 23. | P-01 |
| Walking skeleton | Wed Dec 23 | The host becomes a domain alias on the main project and returns a 302 to the holding page. | P-08 |
| Booking open | Mon Jan 4 | 302 to `/maple-meadows/advertise/`. The printed material is aimed at businesses. | F-05 |
| Founders' close | Sat Feb 13, 00:05 PT | Permanent **301** to `/maple-meadows/`. | F-22 |

### 3.2 R0, Platform and pipeline: Mon Dec 15 to Wed Dec 23

**Rows:** D-01, D-02, D-03, C-01, P-01, P-02, P-03, S-01, P-04, S-02, P-05, D-04, P-06, D-07, P-07, P-08. The Avi and Moaziz decisions D-05, D-06 and D-08 are also due in this window, for R1.

**Who works on what**

| Agent | Dec 15–16 | Dec 17–18 | Dec 21–23 |
|---|---|---|---|
| A, platform chain | P-02 → P-03 | P-04 → P-06 | P-06 → P-08 |
| B | P-01 | S-02 (gate) | S-02 deployed stage; then F-01 and F-02 (R1) |
| C | — | P-05 (schemas) | P-07 (design system); then F-03 (R1) |

**Exit criteria (Wed Dec 23, 17:00 PT)**
1. The holding page is live at `https://www.symplycity.com` through all six steps. The apex and `http` redirect to it in one hop, and `/version.json` shows the same SHA on utwebqdev and production.
2. Every PR gets a preview that returns 401 without credentials, sends noindex and every §3.1 header, and runs the deployed-stage gate.
3. `security-gate.sh` fails on all 10 seeded violations. Rulesets block direct pushes to `main`.
4. The schemas and gates G1–G9 fail on their broken fixtures. The design-system kitchen-sink page passes axe in light and dark.
5. The maplemeadows host redirects. DNS has SPF `-all`, a null MX, DMARC `p=reject` and CAA. The MFA sweep (S-01) is complete.

### 3.3 R1, "Booking opens": build Mon Dec 21 to Tue Dec 29, live **Mon Jan 4, 2027**

**P0 scope**
- **Advertiser:** `/maple-meadows/advertise/` (F-05), the rate table and calculator (F-06), the category board (F-07) and `/book/` (F-08).
- **Residents:** the nominate form (F-03).
- **Core pages:** home, city hub, `/links` and 404 (F-04), plus the trust and legal pages (F-09).
- **Links, measurement and SEO:** link register and redirects (F-02), Fathom (F-01), SEO for launch (F-10).
- **Security and QA:** monitoring (S-03), the E2E suite (Q-01), go-live (Q-02).
- **Copy:** C-02, C-03, C-06.

**P1 scope (may slip to Fri Jan 8 without blocking Jan 4):** media kit v1 (F-11), testimonials (C-04), OG templates (C-05), pipeline automation (C-07), counsel review (D-10).

**Schedule**

| Date | What happens |
|---|---|
| Dec 21–23 | Fathom, link register, nominate form, then home and city-hub pages, built against draft content. The G5 gate keeps any draft marker out of production. |
| Dec 26–27 | Optional: agents prepare F-05, F-06 and F-08 as PRs. Nothing merges. |
| **Mon Dec 28** | Content and decision day for Avi (C-03, C-06, D-09). Feature PRs merge. **Burn-down check at 17:00 PT** (§7.3). |
| **Tue Dec 29, 17:00 PT** | **Feature freeze.** After this, only defect fixes and content. |
| Wed Dec 30 | Release candidate on utwebqdev. Full E2E. Avi starts UAT. Counsel comments arrive. |
| **Thu Dec 31, 14:00 PT** | Avi adds `qa-approved` and promotes to production. The real-booking funnel test runs by 16:00. |
| Sat Jan 2–Sun Jan 3 | Fix window for P0 defects only. The latest safe promotion is **Sat Jan 2, 12:00 PT**. |
| **Mon Jan 4, 08:00 PT** | Go/no-go. Bios switch to `/links`, and the postcard QR is checked live. |

**Exit criteria (Mon Jan 4)**
1. Every R1 P0 route is live on production. E2E is green on the promoted SHA, with 0 axe serious or critical issues, Lighthouse mobile Performance of 90 or more and Accessibility of 100.
2. A real booking carries UTMs into Calendly. A test agreement is signed in PandaDoc, and the board flips within 60 minutes.
3. `/q/mm-letter-01` and `/letter` resolve with UTMs. Unknown codes return 404.
4. No page shows "[TO CONFIRM]", "$299 value", a struck-through price, an impression count, or a frequency or copies figure that contradicts B1.
5. The privacy notice is live with unticked consent boxes. `security.txt` is valid. The uptime monitor is running.

### 3.4 R2, January

**Drop R2a: Fri Jan 15**
- **Rows:** P-09 CMS, F-12 forms round 2 (newsletter, auto-replies, venue form), C-08 and F-13 Albion Life stories with generated OG images, F-14 QR counting, and the D-11 and D-13 decisions.
- Meet the Founders (F-15) goes live **Mon Jan 18**.
- Leftovers from the R1 cut list also land here.

**Drop R2b: Annual City Edition pages on the ACE distribution day**
- **Default date: Mon Jan 25, 2027.** Avi confirms the real date in D-12 by Fri Jan 8, and R2b moves with it. The latest date compatible with R3 is Fri Jan 29.
- Content (C-09) must be in the repo **5 working days before** distribution.
- **Rows:** F-16 ACE edition page and find-a-copy, F-17 offers and directory, F-18 events (P1), F-19 SEO round 2 (P1), Q-03 QA.

**Exit criteria**
1. A seat flip made in the CMS reaches production within 60 minutes, and the CMS origin is noindex.
2. A newsletter signup is confirmed through double opt-in, with consent wording and timestamp stored.
3. Three Albion Life stories are live, each backed by a signed web release.
4. `/q/` scans are counted in Blobs with no IP stored, and the open-redirect probes pass.
5. On distribution day the ACE page, find-a-copy and offers are live. Every QR on the ACE proof scans to a registered code. Every offer shown has written confirmation.

### 3.5 R3, "Founders' close": by **Fri Feb 12, 2027**

| Date | Milestone |
|---|---|
| Fri Jan 22 | Two case-story videos (target; the latest date is Fri Feb 5). C-10. |
| **Fri Jan 29** | Zone map data and the Feb 13 state decided. D-14. The latest safe date is Wed Feb 3. |
| Mon Feb 1 | FAQ v2 and media kit v2 live. C-11. |
| **Fri Feb 5** | Feb 13 switch built and passing a date-override test on utwebqdev (F-22, Q-04). **Code freeze**: only content merges after this. |
| Mon Feb 8 | Last-call copy live (open categories only). |
| Fri Feb 12 | Zone map, delivery calendar and lookup live (F-21). Case stories live (F-20). Community-groups page and city-interest form (F-23, P2) only if capacity allows; otherwise they move to R4. |
| Sat Feb 13, 00:05 PT | A scheduled build flips the site to the closed state, and `maplemeadows` becomes a 301. |
| Sat Feb 13, 08:00 PT | Avi checks production. Mon Feb 15 is Family Day. |

**Exit criteria**
1. The delivery lookup works for every community, without JS as well.
2. Every figure in the FAQ v2 and media kit v2 is sourced.
3. The closed state is live on Feb 13 without anyone deploying by hand.

**If the zone data misses Wed Feb 3:** the generic 4-zone explainer stays, and the "zone map published by Feb 12" promise on the advertise page is changed to "published with the March edition" on Feb 4.

### 3.6 R4, first monthly edition on the web: week of **Mon Mar 8, 2027**

| Date | Milestone |
|---|---|
| **Fri Feb 19** (artwork due) | Every March QR code registered. Proof scanned before print sign-off. C-12. |
| Fri Feb 26 | Edition, guide and partner templates complete (F-24, F-25). |
| Wed Mar 3 | Cover story and edition content in the repo (C-13). Municipality hubs and community pages that pass the D9 gate (F-26, P1). |
| Fri Mar 5 | QA sign-off (Q-05). This includes a takedown drill. |
| **Mon Mar 8** | Edition page and cover story live. Resident-first switch (F-27). Newsletter send. |
| Mon Mar 15 | Centre story. Buying guides follow weekly through March. |
| Wed Mar 31 | Node 24 upgrade (P-10). |
| Mon Apr 5 | First partner reports. |

If B1 chooses quarterly, the URL stays `/editions/2027-03/` and the page is titled "Spring 2027 edition".

**Exit criteria**
1. Every printed March code resolves.
2. Every contents link on the edition page resolves to a story page.
3. A takedown returns 410 within 1 business day.

### 3.7 R5, Phase 2 backlog (deferred on purpose; each item has a trigger)

| Row | Item | Trigger |
|---|---|---|
| F-28 | PandaDoc "signed" → seat-flip automation; Stripe-hosted checkout | More than 10 seat changes a month, or a flip goes live more than 1 hour late. Stripe: a second city, or more than half of deals closing without a call. |
| F-29 | Advertiser dashboard and verified claim codes | About 50 active advertisers, or renewal interviews asking for self-serve or verified data. |
| F-30 | Private photo uploads | More than 50 photo nominations or UGC items a month. Security reviews before the build. |
| S-04 | Turnstile; HSTS preload; drop style `unsafe-inline` | More than 10 spam submissions a week reaching the inbox. HSTS: 60 clean days, so **Fri Mar 5, 2027** at the earliest. |
| F-31 | MapLibre map, PDF.js page view, city chooser, multi-city finder | More than 50 venues per city; renewal requests for a page view; a second city; three or more cities. |
| P-11 | Sanity, PDF object storage, GitHub organization | Any two ADR-005 conditions; a second city or a repo over 500 MB; a second developer. |
| F-32 | Opt-in Meta Pixel and CAPI; GA4 on `/book/` | More than $1,000 a month in paid social or Google Ads, sustained for 4 weeks. |
| D-15 | Google Business Profile | Business name registered and a verification address that is not a mailbox. |
| D-16 | New-city model: licence page, BC Franchises Act advice, full trademark search | Avi decides how new cities run, or plans a second title. |
| S-05 | US readiness: FTC labels, Global Privacy Control, CAN-SPAM, state laws, VPPA | The first US title is planned. |

---

## 4. Decisions Avi must make

"Default" is what the team does if there's no answer by the due date. The latest safe date is noted where it differs from the due date.

| # | Decision | Recommended answer | Owner | Due | What slips if late | Default if no answer |
|---|---|---|---|---|---|---|
| 1 | **B2**: the one Calendly event behind `/book` (D-01) | The connected account's event, renamed "Founding Partner call, 30 minutes", video or phone, with Growth's 5 questions and no "Hometown Expert" text. Retire `calendly.com/emerxing` and `/emerxingmedia/30min`. | Avi | **Tue Dec 15** | Bridge bio links, the maplemeadows bridge (P-01), `/book/` | Use `calendly.com/tyagi-avinash/advertiser-conversation` as it is. |
| 2 | **Netlify Pro** at US$20/mo, with auto-recharge, budget alert and enforced MFA (D-02) | Yes. | Avi | **Tue Dec 15** | Protected previews. No real people or advertiser data can be committed. R1 slips day for day. | Work continues on Free with the edge guard and synthetic content only. R1 is at risk from Dec 18. |
| 3 | **GitHub Pro** at about US$4/mo; confirm the price at purchase (D-02) | Yes. | Avi | **Tue Dec 15** | Rulesets and CODEOWNERS, so the gates are advisory only. | Gates run but don't block. Avi merges by hand until Pro is bought. |
| 4 | **Fathom** at US$15/mo up to 100k views, per Growth; verify at signup (D-02) | Yes. Create the site and a separate test site. | Avi | Mon Dec 21 | Site conversion events from Jan 4 | Launch without site analytics. Attribution relies on Calendly UTMs and the self-reported source. |
| 5 | **Bot account and PAT** (D-02) | A separate bot GitHub account. Fine-grained PAT for this repo only, 90-day expiry, kept in a connected folder outside OneDrive. | Avi | Wed Dec 16 | Agents can't push | Agents push with Avi's credential, and every merge uses the admin bypass. |
| 6 | **Moaziz's GitHub username** (Architect Q6), and invites to GitHub and Netlify (D-02) | Invite now. | Avi, Moaziz | Wed Dec 16 | Second CODEOWNER; the CMS in R2a | CODEOWNERS is Avi only. |
| 7 | **Registrar** for symplycity.com, anything running on it, and OK to delegate to Netlify DNS (Architect Q3; D-03, D-07) | Delegate the nameservers by **Fri Dec 18**. | Avi | Wed Dec 16 (nameservers Dec 18) | `www` live by Dec 23; the utwebqdev subdomain | Keep the external DNS: `www` CNAME and apex A record to Netlify. utwebqdev uses its Netlify URL. |
| 8 | **emerxingmedia.com DNS host**, and any paths printed after `maplemeadows.emerxingmedia.com/` or Albion Life URLs (Architect Q4; D-03) | Give access to the DNS host and a list of printed paths. | Avi | **Tue Dec 15** | The bridge redirect (P-01) | Every path goes to one destination. |
| 9 | **utwebqdev Q1, Q2, Q9**: an existing server, or a name for a test stage? Any naming standard? (D-03) | A name for the QA stage. Build it as the C2 branch deploy. | Avi | Wed Dec 16 | P-06 and P-08 | Treated as a stage name. If it turns out to be a server, nothing deploys there until its owner and access are confirmed in writing. |
| 10 | **utwebqdev Q3, Q6**: who signs off QA, and which e2e tool | Avi signs off using the QA checklist. The Playwright suite must pass. | Avi | Wed Dec 16 | The release checklist | As recommended. |
| 11 | **utwebqdev Q4, Q5**: who has access, and real or test content | Avi and Moaziz only. Real page content that has signed releases; synthetic form data and test keys. Advertisers proof their ads as PDFs. | Avi | Wed Dec 16 | Environment variables and access set-up | As recommended. |
| 12 | **utwebqdev Q7, Q8**: the URL, and whether it holds a release candidate or per-feature deploys | `utwebqdev.symplycity.com` holds the integrated release candidate. Per-feature checks happen on Deploy Previews. | Avi | Wed Dec 16 | P-08 DNS records | As recommended. |
| 13 | **Brand font and accent red** (D-04) | Montserrat and #CF1F2E, from the vision brief. G8 limits accent-on-navy to large text. | Avi | Fri Dec 18 | Design tokens (P-07), OG templates | As recommended. |
| 14 | **B5 name style** (D-04, C14) | "SymplyCity" in text, SYMPLYCITY logotype, "SYMPLY CITY" as `alternateName`. | Avi | Mon Dec 21 | Titles, OG cards, schema, handles | "SymplyCity". |
| 15 | **B4 category list**, definitions, and a recount of the 43 positions (thirds in or out) (D-05) | Use Option A's owner groups. Drop thirds unless they're counted in the 43. | Moaziz | **Fri Dec 18** | The board (F-07), the Calendly category question, the agreement | On Dec 28 the board is left off R1 and the hero says "one business per category; ask which are open". |
| 16 | **B6**: do the existing releases cover web, social and video? (D-05) | Check each featured person. | Moaziz | **Fri Dec 18** | Albion Life stories, testimonial photos | Treated as print-only. No people content goes online until new releases are signed (D-13). |
| 17 | **B3**: PandaDoc Founders' agreement template, reviewed by a lawyer, card-number fields removed (D-06) | Yes. Payment by pre-authorised debit or Stripe-hosted pages only. | Avi, Counsel | **Fri Dec 18** | The e-sign step, the funnel test, "Taken" flips on the board | One-off PandaDoc documents made from the current agreement with the card fields removed. The board flips only on a signature. |
| 18 | **B1**: edition model and confirmed 2027 rate card (D-08, C13) | Monthly rotating. Publish prices only once confirmed for that model. Honour terms already signed. | Avi | **Mon Dec 21** (hard fallback Mon Dec 28) | Rate table, calculator, media kit, FAQ "what do I get", rotation block, copies figure | From Dec 28: no rate table. The hero says "Founders' rates from $220 a month; your exact rate and schedule confirmed on your call". No frequency or copies claims. |
| 19 | **Drop unsubstantiated claims**: "$299 value", struck-through "regular" prices, "20,000–30,000 impressions", "6,000+" (D-08) | Drop all four until each can be substantiated. | Avi | Mon Dec 21 | Nothing is blocked | Not shown. Copy rules and G5 enforce this. |
| 20 | **C6 paid labels** (D-09) | The set in §1, C6. | Avi, with counsel | Mon Dec 28 | Standards page, PartnerLabel, OG variant | The §1 set. |
| 21 | **C8 directory scope** (D-09) | Advertisers only for businesses; non-commercial organisations and venues free. | Avi | Mon Dec 28 | R2 directory; the ACE print directory layout | As recommended. |
| 22 | **Cover policy** (D-09) | At least 6 of 12 covers each year unpaid; every paid cover labelled "Paid feature". | Avi | Mon Dec 28 | Editorial standards page | As recommended (this is the brief's own recommendation). |
| 23 | **Counsel: launch copy**: FAQ v1 terms (cancellation, exit, renewal, PAD), privacy notice and CASL texts, labels (D-10) | Book counsel **on Dec 15** for holiday availability. | Counsel | Wed Dec 30 | Counsel-reviewed legal copy at launch | The conservative drafts ship with a dated "last updated" line. Review in R2a, with corrections by Fri Jan 15. |
| 24 | **Sender address** for form auto-replies, and mail on symplycity.com (Architect Q5; D-11, C22) | info@emerxing.com through Hostinger SMTP. symplycity.com stays no-mail until the ESP is set up. | Avi | Fri Jan 8 | Auto-replies (F-12) | As recommended. |
| 25 | **Newsletter ESP** (D-11). No one in round 1 has chosen it. | MailerLite (verify the free tier and API at signup; Brevo is the fallback). Requirements: double opt-in, exportable consent log, server-side API key, community segments, under US$30/mo at 2,000 subscribers. | Avi (Growth recommends) | Fri Jan 8 | Newsletter (F-12); the first send by February | Newsletter slips to R3, and the nominate form carries no newsletter box. |
| 26 | **CMS identity for Avi** (Architect S2; D-11) | Yes: a content-only GitHub account. The CMS token's `repo` scope would otherwise reach all of Avi's client repos. | Avi | Fri Jan 8 | CMS go-live for Avi (P-09) | The CMS opens for Moaziz only. Avi keeps editing data through PRs. |
| 27 | **YouTube structure** (D-11) | One "SymplyCity" channel, with playlists per city and domain series. | Avi | Fri Jan 15 | Trailer, video pages (F-20), VideoObject markup | One channel. |
| 28 | **ACE print schedule**, page count, and venues with written permission (D-12) | Distribution on Mon Jan 25. Venues shown only with written permission. | Avi | **Fri Jan 8** | The R2b date; venue list; ACE QR codes | R2b = Mon Jan 25. Only permitted venues appear. |
| 29 | **Counsel: release templates** (adult, guardian, business, UGC) and the AI-training position (D-13) | Scopes: print, web, social, video, search. AI training excluded for now (SEO D14). | Counsel, Moaziz | Fri Jan 8 | New stories, case videos, March content | Training bots stay blocked. Nothing about people is published without a signed release. |
| 30 | **Zone map**: number of zones, homes per zone, communities, months, delivery method (D-14) | 4–6 zones on recognised community lines (brief). | Avi, Moaziz | **Fri Jan 29** (latest Wed Feb 3) | Zone map, lookup, delivery calendar (F-21) | Generic explainer. The promise is changed to "with the March edition". |
| 31 | **Feb 13 state**: regular rates or waitlist (D-14) | Waitlist, unless regular rates are confirmed. | Avi | Fri Jan 29 | Feb 13 switch (F-22) | Waitlist. |
| 32 | **Node 24 on the VM** by Mar 31 (Architect Q7; P-10) | Yes. Allow the package install. | Avi | Mon Mar 1 | Builds after Node 22 reaches end of life on Apr 30 | Use the `npx -p node@24` fallback. |
| 33 | **Defensive domain** `symplycity.ca` (optionally `symply.city`) | Buy `.ca` now (verify the price). | Avi | Fri Jan 15 | Nothing | Not bought; the squatting risk is accepted. |
| 34 | **Google Business Profile prerequisites**: registered business name, and a verification address that is not a mailbox (is #1359 a mailbox?) (D-15) | Register "SymplyCity", or use EmerXing Media. | Avi | Mon Mar 1 | Local pack, citations | No profile until both are met. |
| 35 | **Trademark knockout search** for SymplyCity in the free CIPO and USPTO databases; full search later under D-16 | Do it before more brand spend. | Counsel, Avi | Fri Jan 29 | The B5 name carries unknown risk | Avi runs the free search himself. |
| 36 | **Counsel: later items**: PIPA journalistic exclusion, Quebec Law 25, PAD mandate wording, retention periods (Security ⚖ items 1, 3, 6, 7) | Operate on Security's §4.2 retention table and consent-based processing. | Counsel | Fri Feb 26 | Nothing blocks a release | Security §4.2 applies as written. |

---

## 5. Critical path to Mon Jan 4

| # | Link | Target | Latest safe date |
|---|---|---|---|
| 1 | Accounts, money and answers (D-01, D-02, D-03), plus **`npm ping` from the VM** on the first morning | Tue Dec 15 | **Wed Dec 16** |
| 2 | Platform chain P-02 → P-03 → P-04 → P-06 (protected previews, C2 tested) | Fri Dec 18 | **Mon Dec 21** |
| 3 | Nameservers delegated to Netlify DNS (D-07), allowing 48 h for propagation | Fri Dec 18 | **Mon Dec 21** |
| 4 | P-08 promotion pipeline and walking skeleton live on `www` | Tue Dec 22 | **Wed Dec 23** |
| 5 | Decisions B1, B4 and B5, and copy C-02, C-03 and C-06 in the repo | Mon Dec 21 / Mon Dec 28 | **Mon Dec 28** |
| 6 | R1 feature PRs merged (F-05, F-06, F-07, F-08, F-03, F-09) | Mon Dec 28 | **Tue Dec 29, 17:00** (freeze) |
| 7 | Release candidate on utwebqdev, E2E green (Q-01), Avi's sign-off and promotion | Thu Dec 31, 14:00 | **Sat Jan 2, 12:00** |
| 8 | Funnel test on production, go/no-go, bios switched (Q-02) | Thu Dec 31 | **Mon Jan 4, 08:00 PT** |

---

## 6. Top risks

| # | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| 1 | Avi's review and decision time runs short over the holidays while the sales engine is live. R0 and R1 need about 28 h of his time. | High | High | Two fixed review windows a day. PRs of 400 lines or fewer. Moaziz reviews content paths. Every decision has a default that applies on its due date. The burn-down check on Dec 28 can cut about 3 h of Avi's work. | PM, Avi |
| 2 | Platform work overruns. My estimates are 71% above the Architect's, and the gate was never estimated. | High | High | Already re-estimated. CMS and QR counting moved to R2a. All 3 agents busy from Dec 17. Pre-agreed cut list (§7.3). | PM, Architect |
| 3 | B1 (edition model and rates) isn't settled, so the Jan 4 offer is vague or contradicts itself. | Medium–High | High | Rates are data with `confirmed` flags. G5 fails the build on placeholders. Fallback copy is pre-written. No frequency or copies claims until B1. | Avi |
| 4 | Day-1 blockers in the VM: the npm registry isn't on the egress allowlist, or the bot credential isn't ready, so no agent can build. | Low–Medium | High | Gate 0 runs `npm ping` at 09:00 on Dec 15. Avi fixes the allowlist the same day. D-02 is due before P-02 starts. | Architect, Avi |
| 5 | DNS problems over the holidays: unknown registrar, slow propagation, or no access to emerxingmedia.com's DNS. | Medium | High | Answers due Dec 16, nameservers changed by Dec 18. Fallback to external DNS (ADR-022). The bridge redirect doesn't depend on symplycity.com. | Avi, Architect |
| 6 | Netlify behaviour doesn't match the plan: no previews for PRs into `main`, branch deploys not covered by the password, or env vars that can't be scoped by context. | Medium | Medium | P-06 records a pass or fail for each test. The edge guard is the main protection either way. Fallback is a separate e2e project (about 2 h). | Architect |
| 7 | Counsel is unavailable over the holidays for the agreement, FAQ terms, privacy text and labels. | High | Medium–High | Book counsel on Dec 15. Ship the conservative defaults (stronger labels, no claims) with dated "last updated" lines. Review in R2a. | Avi |
| 8 | The consent gap: existing releases may be print-only (B6), and a story or photo could go online without a release. | Medium | High | G1 and G4.14 fail the build. Stories moved to R2a, after D-13 delivers release templates. Preview fixtures never use real residents. | Moaziz, Security |
| 9 | Printed codes or URLs are wrong or unregistered (postcard, ACE, March). Print lives 12 months. | Medium | High | Register first. Every proof is scanned (C-01, Q-03, C-12). The short URL is printed beside every code. The register is append-only. The bridge is live by Dec 16. | SMM |
| 10 | Account takeover or a supply-chain compromise while moving fast. | Low–Medium | High | The S-01 sweep by Dec 18. MFA enforced. Actions pinned by SHA. `npm ci --ignore-scripts`. gitleaks and osv-scanner in the gate. | Security |

The Feb 13 switch falls on a Saturday before the Family Day holiday. It is covered by the date-driven rendering, a scheduled build, a test by Feb 5 and Avi's 08:00 check (§3.5).

---

## 7. Capacity check

### 7.1 Totals per release

These are sums from `backlog.csv`. Agent hours are working time including self-checks. Avi hours are his own clicks, decisions, reviews and UAT. Moaziz and Counsel time is noted separately below.

| Release | Rows | Agent h (all) | Agent h (P0) | Avi h (all) | Avi h (P0) | Window |
|---|---|---|---|---|---|---|
| R0 | 16 | 62 | 62 | 11.0 | 11.0 | Dec 15–23 (7 working days) |
| R1 | 25 | 76 | 67 | 17.0 | 14.5 | Dec 21–Jan 4 (build until Dec 29) |
| **R0 + R1** | **41** | **138** | **129** | **28.0** | **25.5** | **Dec 15–31: 11 working days, plus Dec 14** |
| R2 | 15 | 74 | 55 | 10.75 | 9.75 | Jan 5–Jan 25/29 |
| R3 | 8 | 32 | 29 | 8.0 | 7.75 | Jan 25–Feb 12 |
| R4 | 8 | 31 | 26 | 5.25 | 4.75 | Feb 15–Mar 31 |
| R5 (deferred) | 10 | 127 | n/a | 13.0 | n/a | On trigger |

**Moaziz:** about 5 h in R1 (B4, B6, testimonials), about 10 h in R2 (ACE content, Meet the Founders cards) and about 10 h in R4 (March content).
**Counsel:** four engagements: Dec 18 (agreement), Dec 30 (launch copy), Jan 8 (releases) and Feb 26 (later items).

### 7.2 Is R1 feasible by Jan 4 with at most 3 agents and Avi's review time?

**Agents: feasible, with a thin margin.**
- **Capacity.** I assume 6 productive hours per agent per working day, allowing for CI waits, rebases and review loops.
  - Dec 15–16: the work is serial, so only about 1.5 agents can be busy. That gives 18 h.
  - Dec 17–23: 3 agents × 5 days = 90 h.
  - Dec 28–29: 36 h.
  - That is **144 h before the freeze**, plus 36 h on Dec 30–31 for QA and fixes.
- **Demand.** 138 h, of which 131 h is build work before the freeze. That leaves about 13 h of slack (9%).
- **Rework.** Normal rework (15–20% of build) would use all of that slack. That is why the optional prep on Dec 26–27 (up to 36 h, no merges) and the cut list exist.

**Avi: feasible only at about 2.5 h on every working day, which is no slack.**
- 28 h of demand against about 30 h available (12 working days × 2.5 h).
- The load peaks at about 2.7 h a day on Dec 28–31: content approvals, UAT and the funnel test.
- The re-pricing work behind B1 is business time and is **not** included. If Avi can give less than 2.5 h a day, the cut list applies early.

**Verdict.** Growth's full Jan 4 list is **not** feasible. The R1 P0 set (129 agent-h and 25.5 Avi-h across R0 and R1) **is** feasible, on two conditions: D-01, D-02 and D-03 are done by Wed Dec 16, and B1, B4 and B5 are decided by Mon Dec 21.

**What moves from Growth's Jan 4 list to R2a (Fri Jan 15), about 37 agent-h and 4 Avi-h**

| Item | Row | Agent h |
|---|---|---|
| Newsletter signup (no ESP has been chosen; D-11) | F-12 | ~5 |
| Venue signup form | F-12 | ~1.5 |
| Form auto-reply function | F-12 | ~2.5 |
| Albion Life archive and 3 stories (blocked by B6 and the release templates anyway) | C-08, F-13 | ~9 |
| Generated per-page OG images. Static launch images (C-05) cover Jan 4. | F-13 | ~3 |
| Sveltia CMS on its own origin. The C3 decision makes it bigger than the Architect's task 10. | P-09 | 8 |
| QR counting edge function. Static redirects cover the postcard. | F-14 | 8 |

### 7.3 Cut list

**When it applies:** at the burn-down check on **Mon Dec 28, 17:00 PT**, if more than 20 agent-hours of R1 P0 work remain, or more than 6 PRs are waiting for Avi.

**Order of cuts.** Items move to R2a in this order until the remaining work fits:
1. Media kit v1 (F-11) moves to Fri Jan 8. Growth sends the PDF from the rates data by email on request.
2. The calculator half of F-06 moves to R2a. The rate table stays.
3. `/accessibility/` and `/security` from F-09 move to R2a. `security.txt`, privacy, about and contact stay.
4. Structured data beyond Organization and WebSite in F-10 moves to R2a.
5. Testimonials (C-04) move to go live with Meet the Founders on Jan 18.

**Never cut:** the advertise page, rates (if B1 is decided), the board, `/book/`, nominate, privacy, redirects, the security gate, E2E and monitoring.

### 7.4 Specialist estimates that look low

- **Architect §8.2:** 31.5 agent-h for tasks 2–10. My estimate for the same scope is **54 h (+71%)**.

  | Task | Architect | Mine | Main reason |
  |---|---|---|---|
  | 4–5 Governance and CI | 4.5 | 7 | GitHub Actions debugging |
  | 6 Netlify | 4 | 7 | Edge guard and the C2 verification |
  | 7 Pipeline | 3.5 | 7 | Three workflows plus DNS and alias work |
  | 8 Design system | 5 | 8 | Seven-Y accessible BrandName, dark mode |
  | 9 Schemas | 6 | 10 | About 20 collections, 9 gates and their fixtures |
  | 10 CMS | 4 | 8 | Separate origin (C3) |

  His forecast that the platform would be ready Dec 22–23 still holds, but only because the CMS moved out.
- **Architect, Avi time:** 3.5 h for task 1 and the settings clicks. My figure is **11 h for R0**, which adds the MFA sweep, the utwebqdev answers and PR reviews.
- **Security gave no hours.** The gate script with its standard-library checkers is about **12 h**, and no one had counted it.
- **Growth §2.4** implies about **113 agent-h** for Jan 4 (R1's 76 plus the 37 moved). That doesn't fit next to R0's 62 h.
- **Growth's "within one hour without a developer"** holds before the CMS only if Avi edits a data file in GitHub's web editor (content lane, about 25 min). It holds for Moaziz from R2a.
- **SEO's P0 list** puts Bing, IndexNow, structured-data CI and image and video sitemaps before Jan 4. Those are about 5 more hours, and I moved them to R2 (F-19). I kept only what affects indexing on day one (F-10).

---

## Appendix: assumptions

- "Agent hours" cover agents in every role (Architect, Developer, Security, SEO, Growth, SMM, QA, Design). Rows owned by Avi, Moaziz or Counsel show agent hours only where an agent prepares something.
- An agent day is 6 productive hours. Avi has 2.5 h a working day for the site until Jan 4, and less afterwards.
- Netlify, GitHub and Fathom prices come from the round-1 files and must be confirmed at purchase. The BC Family Day date (Feb 15, 2027) is calculated as the third Monday of February.
- I could not read the project docs `symplycity-launch-kit-dec13.md` or `maple-meadows-launch-brief.md` from this session. The postcard print sign-off date and the Dec 14–Feb 12 social calendar should be checked against the launch kit.
