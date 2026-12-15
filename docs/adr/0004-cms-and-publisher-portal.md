# ADR-0004: Content management (Sveltia CMS on GitHub) and the publisher portal (amends A5, A6; adds per-city roles)

- Status: **accepted as the free option** under Avi's "full permission" instruction (relayed by the coordinating
  session, Dec 14, 2026). Paid alternatives, accounts and hosting changes stay Avi's decision (§11).
- Author: CMS engineer session, Dec 14, 2026. Block list agreed with the web-dev session (v1) and confirmed by
  the web architect (UX spec 08), who set the variants and the R1/R2 split in §5a.
- Decided: the §13 questions were answered on Dec 14, 2026 by the orchestrator session under Avi's delegation
  (ORCHESTRATION §5). They are recorded in §13 as decisions; Q4, Q5 and Q7 stay open for Avi.
- Amends: HANDOFF §6.1 A5 (Sveltia on a Netlify project with Netlify OAuth), §8.1 (CMS location), §8.3 (adds
  `pages`, `banners`, `editions` and per-city folders). Respects ADR-0003 (GoDaddy, deploys only from Actions).
- Sources: §14 lists the official pages each fact in §2 and §3 comes from (all read Dec 14, 2026).

## 1. Context
- The public site is static Astro 7 with JSON content collections. Every build runs gates G1–G9 and the security
  gate. It is uploaded by `deploy.yml` over FTPS to GoDaddy Deluxe: `main` goes to staging, production is a manual
  run approved by Avi.
- Avi wants a drag-and-drop CMS for the team: cities, editions, stories, featured people, advertisers, Founding
  Partner categories, block-built pages, the running banner and SEO fields.
- New (Dec 14): **publishers** run SymplyCity in their own city and sell ads there. Each needs an account scoped
  to their city (content, advertisers, categories, editions, leads). Avi sees everything and approves anything
  public. This needs real authentication, per-city roles, onboarding and an audit trail. Advertiser and lead
  personal data must stay out of the repo and the static site.
- Constraints:
  - Public CSP `script-src 'self'`.
  - No secrets in the repo.
  - Human review before production.
  - Ask before accounts or paid services.

## 2. Facts that decide it (checked Dec 14, 2026; sources in §14)
- **GoDaddy Deluxe has 1 CPU and 1 GB RAM for the whole account**, and offers only Node 24 in "Setup Node.js App".
  - Strapi 5's minimum is 2 GB RAM. Payload 3 builds inside Next.js and has no MySQL adapter.
  - cPanel out-of-memory fixes need WHM or root. **A Node CMS on Deluxe is not viable for production.**
- **GitHub has no per-folder write permission.** CODEOWNERS only requires reviews. Per-city scope on Git content
  must be a required CI check plus code-owner review.
- **Sveltia CMS v5 (MIT, GA since v5.0):**
  - Editorial workflow on GitHub: one `cms/<collection>/<slug>` branch and PR per entry; Draft, In review and
    Ready labels.
  - "Ready" approves the PR, self-approval is impossible, and auto-merge is used only while CI is still running.
  - Code or config PRs can't be published from it, and it works with protected branches.
  - List fields with variable `types` and drag reorder; JSON output; self-hosted bundle (no CDN, no `unsafe-eval`).
  - **Sign-in with a fine-grained token needs no server.** An OAuth sign-in needs an external client; PHP clients
    exist. No roles: signing in needs Write on the repo.
- **Hosted visual builders put roles and approval stages on custom-priced tiers.** That covers Storyblok Premium,
  Builder Enterprise and Sanity Enterprise. Their images come from vendor CDNs, which breaks `img-src 'self'` unless
  downloaded at build time. Their live visual editing needs SSR. Storyblok's Canada region is Elite-only.
- **PHP 8.4 + MySQL on the existing plan run Laravel 12 + Filament 4 at no extra cost.** Filament has tenancy and
  enforceable TOTP MFA; Laravel is MIT. Craft CMS Pro (per-site permissions, required 2FA) costs $399 + $99/yr and
  needs MySQL 8.0.17+.
- **GoDaddy's server is in Phoenix, US** (`p3plzcpnl507070.prod.phx3`). Any personal data stored there leaves
  Canada. PIPEDA allows this with transparency (the privacy policy must say so). The OPC recommends MFA for admins
  and audit records of logins.

## 3. Options scored
Scores are 1–5 (5 = best). "Roles" means per-city scoping. Costs in USD.

| Option | Drag-and-drop editing | Astro collections fit | Hosting fit | Auth and per-city roles | Review/PR | Cost | Lock-in | Maintenance | Total |
|---|---|---|---|---|---|---|---|---|---|
| **A. Sveltia CMS + GitHub PRs** (self-hosted static admin) | 3 (typed block list, drag reorder, form plus preview; not WYSIWYG) | 5 (writes our JSON) | 5 (static files; no server) | 2 (repo-wide; per-city via CI check) | 5 (PR per entry) | 5 ($0) | 5 | 4 (pin and vendor; frequent releases) | **34** |
| B. Decap CMS + PHP OAuth client | 3 | 5 | 4 (OAuth proxy in PHP) | 1 | 5 | 5 ($0) | 5 | 3 | 31 |
| C. CloudCannon (Git, visual) | 5 (editable regions, component drag-drop) | 4 | 4 (external hosting supported) | 4 (folder globs on Team only) | 5 | 1 ($49–55/mo; Team ~$300/mo for folder permissions) | 3 | 4 | 30 |
| D. TinaCMS (TinaCloud Team) | 4 (click-to-edit needs SSR or islands) | 3 | 2 | 2 | 4 (paid tier) | 3 ($24/mo; self-host needs serverless + DB) | 3 | 3 | 24 |
| E. Storyblok (hosted visual builder) | 5 | 3 (loader + image download) | 3 | 2 (roles on Premium, custom price) | 3 (vendor stages, paid) | 2 ($99/mo Growth) | 2 | 4 | 24 |
| F. Payload or Strapi in a GoDaddy Node slot | 4 | 2 (custom loader) | 1 (1 GB RAM; OOM) | 4 | 3 (Strapi workflows Enterprise) | 4 (software free) | 3 | 1 | 22 |

Portal backends (private data: leads, advertiser contacts, onboarding):

| Option | Per-city roles | MFA | Audit trail | Runs on | Cost | Verdict |
|---|---|---|---|---|---|---|
| **P1. Laravel 12 + Filament 4** | Filament tenancy + policies | TOTP + recovery codes, enforced | built (append-only table) | GoDaddy PHP 8.4 + MySQL | $0 extra | **Chosen (free, fits)** |
| P2. Craft CMS 5 Pro | per-site permissions | passkeys/TOTP, required per group | revisions; audit log unconfirmed | GoDaddy PHP | $399 + $99/yr | Good paid alternative |
| P3. Directus on Fly.io yyz (Toronto) | `$CURRENT_USER` item filters | required-2FA policy | activity log | Docker on Fly + Postgres | ~$11/mo | Best if data must stay in Canada |
| P4. Supabase ca-central-1 + custom UI | row-level security | MFA all plans | 7-day auth log on Pro | hosted | $25/mo (free tier pauses) | More code to write |

## 4. Decision
Two planes with a strict line between them:

1. **Public content plane, Git:** Sveltia CMS v5.
   - The admin is a static app served from its own origin, `cms.symplycity.com`: a cPanel subdomain, noindex, with
     its own CSP. Never `/admin` on the public site, so an editor's token never shares an origin with public pages.
   - Every edit is a `cms/<collection>/<slug>` PR. It passes CI (gates G1–G9, security, commitlint and the new
     `cms-scope` check) and code-owner review (Avi) before merge.
   - Merge to `main` deploys to staging. Production stays a manual run Avi approves.
2. **Private business plane, portal:** Laravel + Filament at `portal.symplycity.com` on the same GoDaddy plan,
   with MySQL.
   - It holds publishers, leads, advertiser contacts, agreement references, onboarding and the audit log.
   - **It never serves public pages and never writes to the public site directly.** Anything meant for the public
     (an opted-in advertiser listing, a category status, a new city) is exported as JSON in a PR from a GitHub App
     bot, through the same gates and review.
   - **Built after the CMS** (phase 4), once Avi has done its account and hosting steps (§11).
3. Rejected:
   - Hosted builders: cost, CSP and CDN images, roles on custom tiers, content outside Git.
   - Node CMSs on Deluxe: not viable.
   - CloudCannon: best visual editing, but $300/mo for folder permissions. Revisit if more than 3 cities need
     WYSIWYG editing.

**Why the portal is a separate app, not the CMS:** Git-based CMSs can only store what may live in Git, and leads
and contacts never may. A database-backed CMS that also renders content would put public content outside Git,
where the gates only see it at build time. The web architect agrees ("two apps, one experience", UX spec 09 Part B):
the portal has a Content section that deep-links to the city's group in Sveltia and lists its open PRs; it is not one
merged admin. There is no public "Publisher login" link.

## 5. Content model (per city)
Folder rule: every city-owned entry lives under `src/content/<collection>/<city>/…`, and its `city` field (or the
folder) must match. A new gate check enforces this (§7).

| Collection | Path | Lane | Key fields (new or changed in **bold**) | Editable in CMS by |
|---|---|---|---|---|
| settings | `settings/site.json` | A | (unchanged) | owner only (rarely) |
| cities | `cities/<city>.json` | B | (unchanged) + **`publisher_display`?** | owner only |
| **banners** | `banners/<id>.json` | C | **text (≤ 140), target, active_from, active_to, city?** | owner, editor; publisher for own city |
| **pages** | `pages/<city\|site>/<slug>.json` | C | **slug, city, status, seo{title ≤ 60, description ≤ 155}, blocks[]** | owner, editor; publisher for own city |
| **editions** | `editions/<city>/<yyyy-mm>.json` | C | **title, month, kind (monthly/annual), summary, topics[], cover{image}, pdf?, status** | owner, editor, publisher |
| stories | `stories/<city>/<slug>.json` | C | existing schema + **city** | owner, editor, publisher |
| profiles | `profiles/<city>/<id>.json` | B | existing schema (no contact fields; release `record_ref` opaque) | owner, editor, publisher |
| advertisers | `advertisers/<city>/<slug>.json` | B | existing schema (no prices, no contacts) | owner, publisher (own city) |
| categories | `categories/<city>.json` | B | (unchanged; seats derived) | owner, publisher (own city) |
| offers | `offers/<city>/<code>.json` | B | existing schema | owner, publisher (own city) |
| links | `links/<city>.json` | B | (unchanged; G7) | owner only (printed codes are permanent) |
| rate-cards | `rate-cards/…` | B | (unchanged) | **not in the CMS**: prices never display; owner edits by PR |
| team, ad-positions | — | A/B | (unchanged) | owner only |

**Relations** (CMS relation fields → Zod slugs):
- story.featured[] → profile.
- story.paid.sponsor and offer.advertiser → advertiser.
- advertiser.category → category id.
- page blocks → story, edition, profile, advertiser and city.
- edition → city.

**Page blocks (agreed v1, 23 types)**, defined in `src/lib/blocks.ts` as a Zod union on `type`:
- hero (first and unique, the page's H1), section-heading, rich-text, image, image-text, card-grid, cta-band, banner
  (in-page).
- story-feature, story-list, edition-showcase.
- key-dates, rates-ask-us, founding-partners, advertiser-grid, offer-list, partner-content.
- people-spotlight, quote, team-list, faq, video, nominate-cta.

Block rules:
- No colour, class or price fields; ≤ 2 variants per block.
- Link targets come only from internal paths, `book`, tel/mailto from Settings, or link codes.
- Images in the repo with alt text. Full field list: §5a.

**Running banner:** global, rendered from Base above the header with WCAG 2.2.2 behaviour. Its text goes through
G5. `active_from/to` are evaluated with `now()` **at build time**, so a banner changes only on the next build.
Options: a daily scheduled rebuild (a deploy.yml cron; Avi's call, §11), or the CMS hint "takes effect on the next
publish" (default).

### 5a. Block fields (v1; variants and R1/R2 from UX spec 08)
At most two variants per block, as closed enums mapped to tokens. **R1** (the 13 the January pages need) ships in
`feat/0-cms-content-model`; **R2** blocks come with the collections they read.

| type | Fields | Rel. | Notes |
|---|---|---|---|
| `hero` | heading, lede?, image?, image_mobile?, cta?, cta_secondary?, tone: default / inverse | R1 | first and unique; the page H1 |
| `section-heading` | heading, intro? | R1 | H2 |
| `rich-text` | body (Markdown: h3–h4, lists, links, emphasis; no raw HTML), width: text / wide | R1 | G3, G5 scan the text |
| `image` | image, caption?, size: content / wide | R1 | G4 |
| `card-grid` | heading? (≤ 8 words), style: cards / numbered, cards[2–6]{title ≤ 6 words, text ≤ 45 words, target?, image?} | R1 | whole-card link when `target` is set |
| `cta-band` | heading, text, cta, cta_secondary?, tone: default / inverse | R1 | |
| `banner` | tone: info / notice, text, target? | R1 | in-page `Callout`, not the global ticker |
| `edition-showcase` | layout: feature / strip, edition (ref) or latest, heading?, text?, show_pdf_link | R1 | strip = the proof row |
| `key-dates` | — | R1 | reads `city.sales` |
| `rates-ask-us` | heading?, text? | R1 | no price field exists |
| `team-list` | — | R1 | reads team |
| `faq` | heading?, items[]{q, a} | R1 | `<details>`; no FAQPage JSON-LD |
| `nominate-cta` | city, heading?, text?, tone: default / inverse | R1 | links to `/{city}/nominate/` |
| `image-text` | image, body, side: left / right | R2 | |
| `story-feature` | story (ref), layout: wide / split | R2 | G1/G2 from the story |
| `story-list` | heading?, source, topic?, edition?, stories[]?, limit 3–12, density: cards / compact | R2 | a query, not copies |
| `founding-partners` | city, show: open-categories / partners | R2 | derived seats; opt-in names only |
| `advertiser-grid` | city, category? | R2 | opt-in names; `rel="sponsored"` |
| `offer-list` | city, limit | R2 | G6 |
| `partner-content` | sponsor (advertiser ref), story? | R2 | label always rendered (G2) |
| `people-spotlight` | heading?, profiles[] (refs) | R2 | G1 |
| `quote` | profile (ref), style: inline / message | R2 | text from the profile; G1 |
| `video` | video_id, title, transcript? / captions_verified, thumbnail?, duration_s? | R2 | transcript required over 60 s; thumbnail link, no iframe |

Targets: `{kind: internal, path}`, `{kind: book}`, `{kind: phone}`, `{kind: email}` (the last three resolve from
Settings), or `{kind: link, code}` (a registered link, G7). Images (media producer's shape, `.strict()`):
`{src, alt, decorative, credit?, focus?}`. `src` is relative to `src/assets` and goes through Astro's image
pipeline (`src/lib/media.ts`); CMS uploads land in `src/assets/media/<city>/` and are stored as
`media/<city>/<file>`. `alt` is at least 5 characters and not a filename, or `""` only when decorative.

## 6. Roles and workflow
| Role | Who | Git/CMS | Portal |
|---|---|---|---|
| **Owner** | Avi | Admin; CODEOWNER; approves every PR; runs production deploys | all cities; manages publishers; approves exports |
| **Editor** | HQ staff (Moaziz) | Write; any city's lane C; lane B with owner approval; marks others' entries Ready | read all cities |
| **Publisher** | city operator | Write (repo-wide in Git, **scoped by `cms-scope`** to own city's folders) | own city only: leads, advertisers, categories, editions plan |
| **Contributor** | writer or photographer | **no Git access**: submits drafts in the portal (phase 4) or to their publisher | own city: drafts only |

Workflow mapped to the lanes (HANDOFF §7.3):
- **Lane C** (stories, pages, editions, banners):
  1. The editor or publisher saves a Draft, which opens a draft PR `cms/<collection>/<slug>`.
  2. They set it to In review.
  3. A second person marks it Ready. Sveltia approves the PR as that person, so self-approval is impossible.
  4. CI runs the gates, the `cms-scope` check and commitlint.
  5. Avi approves as code owner, and publish merges the PR.
  6. Staging deploys. Avi promotes to production manually.
- **Lane B** (advertisers, categories, offers, profiles): the same path plus the Lane B Definition of Done
  (agreement_ref, release ID, confirmed_in_writing_on). The PR template checklist stays.
- One entry per PR keeps every CMS PR in one lane. `lane-label.yml` already labels it.
- Commit messages are set in the CMS config, e.g. `content(<city>): create stories "<slug>"`, so commitlint passes.

## 7. How CMS edits pass the gates
- The CMS writes only files; the **build** decides.
  1. Zod schemas (`.strict()`) reject unknown fields, including any address or price field.
  2. G1–G9 run inside `astro build` on every PR and on `main`.
  3. Nothing reaches staging without a green `ci`.
- Guardrails in the CMS config mirror the schemas so editors see errors before CI:
  - required fields, patterns (slug, dates), max lengths;
  - closed enums;
  - no free-text label field (G2);
  - image alt required unless decorative (G4);
  - a hint text on every rates surface: "Rates are never shown: the site says Ask us".
- **New checks** (in the build PRs):
  - (a) **Drift test:** the CMS config's collections, block types and enums equal the Zod union, so the two
    can't drift.
  - (b) **City-folder gate:** an entry's `city` matches its folder.
  - (c) **Banner text through G5.**
  - (d) **`cms-scope` CI check** (`scripts/check-cms-scope.mjs`):
    - It reads `.github/cms-scope.json`: `{owners: [login], editors: [login], publishers: {city: [login]}}`.
      GitHub logins are public identifiers, not personal data beyond that.
    - It fails a `cms/*` PR whose author is a publisher and which touches files outside their own city's folders,
      or any owner-only path (cities, links, rate-cards, settings, team, code).
- CODEOWNERS keeps Avi as the required reviewer of all content. A publisher can't merge their own city's PR without
  the owner.

## 8. Publisher portal (design; built in phase 4)
- **Stack:** Laravel 12 + Filament 4, PHP 8.4, MySQL on the GoDaddy plan, at `portal.symplycity.com`. Its own
  repo (`Emerxingx/symplycity-portal`) so PHP never mixes with the static site. Deployed from GitHub Actions over
  FTPS or SSH, like ADR-0003.
- **Tenancy:** `City` is the tenant. Every model has `city_id`, plus global scopes and policies. Tests assert that a
  publisher can't read or write another city's records.
- **Auth:** email + password (bcrypt/argon2id), **TOTP MFA required for every user**, recovery codes, login
  throttling, session timeout, no public sign-up (invite-only links that expire in 72 h).
- **Audit trail:** an append-only `audit_events` table: actor, city, action, record, before/after hash, IP, user
  agent, time. Logins and failed logins are recorded too. The owner can read it; nobody can edit it. Exported
  monthly.
- **Screens** (to confirm with the web-architect):
  - Dashboard: seats sold/open from categories, leads by stage.
  - Leads pipeline: new → call booked → proposal → signed/lost.
  - Advertisers (private contact + public listing fields).
  - Categories board, edition planner, publisher onboarding checklist, content queue (open `cms/*` PRs for the
    city, read through the GitHub API), audit log (owner).
- **Personal data stored:**
  - Publisher name, email and MFA secret (encrypted).
  - Advertiser business contact name, email and phone; lead source and notes; agreement reference (PandaDoc ID, not
    the document).
  - Excluded: no card data, no featured residents' contact details, and no release documents (only `record_ref`).
- **Protection:**
  - TLS (AutoSSL); MySQL user limited to its database; Laravel encryption for MFA secrets and contact fields; the
    app key outside the web root.
  - Nightly encrypted backup; retention per the Security retention table (decision 36).
  - Privacy policy updated: data is stored in the US (GoDaddy, Phoenix).
  - If Canadian residency becomes a requirement, move to P3 (Directus or Laravel on Fly.io Toronto, about $11/mo).
- **Public bridge:**
  - A GitHub App ("symplycity-portal-bot", repo-scoped, Contents + PRs) opens PRs with only public fields:
    advertiser display name if opted in, category hold or taken, new-city skeleton.
  - The App's private key lives in the portal's server config, never in a repo.

## 9. Expansion: adding a new city end to end
1. **Owner, portal** (phase 4; until then, a PR): create City `langley` with its colourway (G8 checks contrast),
   cadence, timezone and sales dates. Invite the publisher, who sets up MFA. Onboarding checklist: agreement,
   training, GitHub username.
2. **Owner, repo:**
   - `npm run new-city -- langley` (phase 3 script) creates `cities/langley.json`, `categories/langley.json` (all
     `visibility: qa`), `links/langley.json` (empty), and starter `pages/langley/{index,advertise,nominate}.json`
     built from blocks.
   - Adds the publisher's login under `publishers.langley` in `.github/cms-scope.json`. One Lane A PR, reviewed
     by Avi.
3. **Owner, GitHub:** invites the publisher with Write.
   - The CMS config is the same for every user (Sveltia has no roles). So `npm run build:cms` generates one
     collection group per city ("Langley: Stories", …) pointing at that city's folders, and the publisher works
     in their city's group.
   - The CMS doesn't hide other cities. **`cms-scope` is the enforcement**: a PR touching another city fails.
4. **Publisher, CMS:** writes pages, stories and editions, adds advertisers and categories (lane B) and the banner.
   Each is a PR reviewed by Avi.
5. **Routes:** the web-dev's dynamic routes (`/[city]/…`) pick the city up from the collections. No code change
   per city. Colourway tokens come from city data.
6. **Go live:** city `status: selling` and categories `visibility: public` go in a PR. Avi merges, checks staging,
   and runs the production deploy.

## 10. Build plan (about 400 changed lines per PR; `feat/0-<slug>` branches from `origin/main`)
| # | PR | Builds | Needs from Avi |
|---|---|---|---|
| 1 | `docs/0-cms-adr` | this ADR as `docs/adr/0004-…`, `docs/runbooks/cms-editing.md` | — |
| 2 | `feat/0-cms-content-model` | `src/lib/blocks.ts` (the 13 R1 block schemas, hero rule), `pages` + `banners` collections, schemas, gate wiring (banner G5, city-folder check), fixtures and tests | — |
| 3 | `feat/0-cms-editions` | `editions` collection, stories/profiles/advertisers/offers registered with per-city folders, tests | — |
| 4 | `feat/0-cms-admin` | `cms/` static admin: pinned `@sveltia/cms` bundle (URL and sha512 in `cms/sveltia.lock.json`; the build fails closed and never runs in the site build or `deploy.yml`), local-repository mode until the subdomain exists, `config.yml` (all collections, the blocks list, per-city filters, editorial workflow, commit messages), its own CSP + noindex `.htaccess`, `npm run build:cms` → `dist-cms/`, the drift test | — |
| 5 | `feat/0-cms-scope` | `scripts/check-cms-scope.mjs` + tests, `.github/cms-scope.json`, a ci.yml step, CODEOWNERS per city | publishers' GitHub logins |
| 6 | `feat/0-cms-new-city` | `npm run new-city` scaffold + starter pages from blocks | — |
| 7 | `ci/0-cms-deploy` | a workflow job that uploads `dist-cms/` to the cms subdomain over FTPS (like deploy.yml) | **the cms subdomain + FTP account + secret (Avi)** |
| 8 | `feat/0-cms-oauth` | optional PHP OAuth client on cms.symplycity.com so editors log in with GitHub instead of pasting a token | **a GitHub OAuth App (Avi)** |
| P-a…P-f | portal repo | Laravel/Filament skeleton, tenancy + MFA, audit log, leads + advertisers, onboarding, GitHub App bridge | **subdomain, MySQL DB, new repo, GitHub App (Avi)** |

Web-dev builds in parallel: `blocks/*` components, `BlockRenderer`, the dynamic page routes, and the banner in
Base.

## 11. Steps only Avi can do (no account or payment is made by agents)
1. Create the cPanel subdomain `cms.symplycity.com` (static, AutoSSL) and an FTP account locked to it. Add the
   `FTP_PASSWORD` secret in a GitHub environment `cms`.
2. Until OAuth exists: each editor creates a fine-grained PAT (this repo only; Contents and Pull requests
   read/write; ≤ 90 days; stored in their password manager) and pastes it into "Sign in with token".
3. Optional: register a GitHub OAuth App (callback `https://cms.symplycity.com/auth/callback`) for PR 8.
4. Turn on "Allow auto-merge" and the main ruleset (needs GitHub Pro, decision 3). Add `cms-scope` as a required
   check once PR 5 lands.
5. Portal: create `portal.symplycity.com`, a MySQL database and user, the repo `symplycity-portal`, and a GitHub
   App for the bridge.
6. Check the MySQL version in phpMyAdmin (8.0+ is preferred).

## 12. Consequences
- **Free:** no new monthly cost for the CMS or the portal on the current plan.
- **Editing style:** form-based editing with drag-to-reorder blocks, not WYSIWYG. Editors check the result on
  staging after merge, since there are no per-PR previews (ADR-0003).
- **Publisher access:** publishers get Write on the whole repo. They can read other cities' Lane B files,
  including rate cards (prices never display, but they are in the repo). Decided (Q3): rate cards stay owner-only in
  `cms-scope`, and publishers get no CMS access to other cities' Lane B data.
- **Main risk:** a publisher with a PAT could push a non-`cms/` branch. Branch rules and required reviews (GitHub
  Pro) stop merges, and `cms-scope` checks every PR, not just `cms/*` branches.
- **Sveltia release pace:** pin the exact version and its sha512 in `cms/sveltia.lock.json`; a human or a
  Dependabot-style PR bumps both together.

## 13. Decisions and open questions
Answered Dec 14, 2026 by the orchestrator session under Avi's delegation (ORCHESTRATION §5):
1. **Sveltia ($0)**, not CloudCannon.
2. **Local-repository mode** until Avi creates `cms.symplycity.com` (§11 step 1); then the deploy job (PR 7).
3. **Rate cards stay owner-only.** Publishers get no other city's Lane B data through the CMS.
4. **Data residency:** open, Avi's call before the portal is built.
5. **Editors' GitHub logins:** open (Avi's TODO). CODEOWNERS stays Avi only until then.
6. **No daily rebuild** for now; banners and offers switch on the next build.
7. **Who signs Lane B for a publisher's city:** open; Avi only until decided.
8. **Portal:** its own repo `symplycity-portal`, built after launch.
9. **Fees and contracts:** open. Proposed: out of scope for the software, with no revenue share or price data in the
   portal; Avi to confirm.

## 14. Sources (official pages, read Dec 14, 2026)
- Sveltia: https://sveltiacms.app/en/docs/workflows/editorial · https://sveltiacms.app/en/docs/backends/github ·
  https://sveltiacms.app/en/docs/fields/list · https://sveltiacms.app/en/docs/data-output ·
  https://sveltiacms.app/en/docs/security · https://sveltiacms.app/en/docs/additions ·
  https://github.com/sveltia/sveltia-cms/releases
- Decap: https://decapcms.org/docs/editorial-workflows/ · https://decapcms.org/docs/external-oauth-clients/
- TinaCMS: https://tina.io/docs/frameworks/astro · https://tina.io/pricing · https://tina.io/docs/self-hosted/overview
- CloudCannon: https://cloudcannon.com/astro-cms/ · https://cloudcannon.com/pricing/ ·
  https://cloudcannon.com/documentation/articles/what-are-permission-groups/
- Pages CMS: https://pagescms.org/ · https://pagescms.org/docs/guides/roles/
- GoDaddy limits: https://www.godaddy.com/help/resource-limits-12001 · Node versions:
  https://www.godaddy.com/help/retiring-older-versions-of-nodejs-and-ruby-42764
- Payload: https://payloadcms.com/docs/database/overview · https://payloadcms.com/docs/plugins/multi-tenant
- Strapi: https://docs.strapi.io/cms/deployment · https://strapi.io/pricing-self-hosted
- Directus: https://directus.com/docs/self-hosting/requirements · https://directus.com/pricing ·
  https://directus.com/docs/guides/auth/access-control
- Storyblok: https://www.storyblok.com/pricing · https://www.storyblok.com/docs/concepts/visual-editor ·
  https://www.storyblok.com/docs/concepts/assets · https://www.storyblok.com/faq/where-are-your-servers-or-aws-sites-located
- Builder.io: https://www.builder.io/pricing · https://www.builder.io/c/docs/custom-roles
- Sanity: https://www.sanity.io/pricing · https://www.sanity.io/docs/astro/astro-visual-editing
- Filament: https://filamentphp.com/docs/4.x/users/tenancy · https://filamentphp.com/docs/4.x/users/multi-factor-authentication
- Craft CMS: https://craftcms.com/pricing · https://craftcms.com/docs/5.x/requirements.html
- Supabase: https://supabase.com/docs/guides/platform/regions · Fly.io: https://docs.fly.io/about/pricing
- GitHub: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
- OPC: https://www.priv.gc.ca/en/privacy-topics/identities/identification-and-authentication/02_05_d_70_pw/
