# Solution Architect, Round 1: symplycity.com

Prepared Sun Dec 13, 2026 (America/Vancouver) by the Solution Architect. A Senior Developer challenged each decision, and those challenges appear inline as **Senior Dev** / **Architect** exchanges. This is a plan only: no code was written, nothing was pushed or deployed, and no hosting account was changed. The only account access was read-only (Netlify team and project metadata, GitHub repo metadata).

I read `context.md`, `brief.md`, and the other round 1 files already in this folder (`seo.md`, `growth.md`, `researcher.md`). Where they had already decided something in their own area (URL patterns, canonical host, analytics vendor, QR rule), I adopted it and built the architecture around it. Where I disagree, I say so in section 10.

---

## 0. Decisions at a glance

| # | Area | Decision | Reason in one line |
|---|---|---|---|
| A1 | Framework | **Astro 6, static output** (`output: 'static'`), with Netlify Functions and Edge Functions only where needed | Content site, zero JS by default, typed content collections, first-class Netlify support |
| A2 | Styling | **Modern CSS with design tokens** (custom properties, cascade layers, scoped component styles) plus Stylelint guardrails. **No Tailwind.** | Per-city colourways are CSS variables anyway, the prototype is plain CSS, and the code stays readable for a non-developer founder |
| A3 | Language | **TypeScript, strict**, with Zod schemas for all content | Schemas are the contract between the CMS, AI agents and templates. Type errors catch agent mistakes before review. |
| A4 | Runtime | **Node 22 + npm** now (VM constraint). Move to **Node 24 by Mar 31, 2027.** | Node 22 reaches end of life on Apr 30, 2027 |
| A5 | CMS | **Sveltia CMS** (git-based, at `/admin`) with the **Editorial Workflow** (each edit becomes a PR with a Deploy Preview). Login through Netlify's GitHub OAuth provider. | Free, Decap-compatible, works with a protected `main`, no extra server. Migrate to Sanity when the triggers in ADR-005 fire. |
| A6 | Content store | **Markdown + JSON in the repo**, as Astro content collections, with **build-time policy gates**: consent, paid label, no home address, alt text, confirmed rates, QR register integrity, colour contrast | The repo is the publishing system, not the CRM. A wrong publish fails the build. It never reaches readers. |
| A7 | Hosting | **Netlify.** Upgrade the team from **Free to Pro (US$20/mo)**, with auto-recharge on, **before any real story, person or advertiser data is committed** | The team is on Free today. Free has no password protection, so previews are public, and when credits run out every project goes offline. |
| A8 | Environments | **local (VM) → Deploy Preview per PR → `utwebqdev` (password-protected QA/E2E) → production (`www.symplycity.com`)** | Matches the founder's six steps, and each step has a gate |
| A9 | Deploy mechanics | **Netlify Git integration** builds and deploys. **GitHub Actions** runs the checks and moves two pointer branches, `utwebqdev` and `production`. No Netlify token exists outside Netlify. | No CLIs in the VM, and the smallest secret surface |
| A10 | Git platform | **GitHub Pro (US$4/mo)** for rulesets and CODEOWNERS on the private repo. A **bot account** for AI agents. Squash merges, Conventional Commits. | GitHub Free has no branch protection on private repos. A separate bot lets Avi approve agent PRs, because GitHub does not let you approve your own PR. |
| A11 | Workspace | **Build in a VM-native clone (`$HOME/work/symplycity`), never inside OneDrive.** Blobless, sparse clone. | Avoids node_modules syncing, `.git` corruption and the mounted-folder delete lock |
| A12 | Forms | **Netlify Forms** (unlimited and free on credit plans) + honeypot + Akismet + a `submission-created` function for auto-replies | No extra vendor, no keys in the browser, spam filtering built in |
| A13 | Edition reader | **HTML issue pages first + a downloadable PDF** (noindex). A self-hosted flipbook view, loaded on click, is Phase 2 and optional. | Accessible, indexable, QR-addressable per story (agrees with SEO D5 and Researcher) |
| A14 | Finder and maps | **Static, accessible SVG zone map + a "When does my edition arrive?" community lookup.** No map library at MVP. | Zero JS weight, WCAG 2.5.7-safe, works offline. MapLibre + free tiles later, on click. |
| A15 | QR and short links | **Every printed code resolves to `www.symplycity.com/q/{code}`** (Growth's rule), using an Edge Function that logs the scan (no IP), appends UTMs and returns a 302. A generated `_redirects` file is the static fallback. The register lives in the repo. | Printed codes outlive vendors. The register is portable to any host. |
| A16 | Checkout | **No self-serve checkout at MVP.** Book a call (`/book`, Calendly) → PandaDoc agreement → manual seat flip. Stripe Checkout later, on triggers. | Category exclusivity, legal review and 12–36-month terms need a human. There are 43 positions, not 4,300. |
| A17 | Analytics | **Fathom** (Growth's decision, accepted). **QR scans are stored separately in Netlify Blobs**, so scan history never depends on the analytics vendor. | Cookieless, no banner, small script |
| A18 | Search | **Pagefind** (static index, built after `astro build`), loaded on demand | No server, no vendor, about 0 kB until used |
| A19 | Fonts | **Montserrat variable, self-hosted** via the Astro Fonts API, for headings and UI. A **system serif stack** for long-form story body. **Drop Poppins and Lora.** | Brand compliance, ≤ 1 font file on most pages, no Google Fonts privacy leak |
| A20 | DNS | **Move symplycity.com DNS to Netlify DNS.** Canonical host `www.symplycity.com`, apex → www (301). `maplemeadows.emerxingmedia.com` becomes a domain alias with a 301 to `/maple-meadows/`. | Enables `utwebqdev.symplycity.com` as a branch subdomain and automatic TLS. Agrees with SEO D2. |

**Run cost at MVP:** about US$24/month in fixed platform cost (Netlify Pro $20 + GitHub Pro $4) plus Fathom (Growth to confirm the plan price), plus domains. Netlify credits are estimated at about 700 of the 3,000 included each month (section 6.1).

---

## 1. Facts verified today that drove these decisions

| Fact (Dec 13, 2026) | How verified | Consequence |
|---|---|---|
| Netlify team `tyagi-avinash` is on the **Free** credit plan (team `type_name: "Free"`). `nf_team_dev` in `context.md` is a per-project plan code, not the team plan. 1 member, **MFA not enforced**, forms not enabled on any of the 4 projects. | Netlify API, read-only (`get-team`, `get-projects`) | Free = 300 credits/month. A production deploy costs 15 credits. When credits run out, **all projects in the team pause and go offline**, and Free cannot buy more ([Netlify: paused projects](https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/)). **Password protection is Pro only** ([credit-based plans](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)). |
| Netlify Pro is $20/month for 3,000 credits with unlimited free seats since Apr 14, 2026. Form submissions are free on all credit plans. Bandwidth is 20 credits/GB. | [Netlify changelog Apr 14, 2026](https://www.netlify.com/changelog/2026-04-14-pricing-updates-april-2026/), [pricing](https://netlify.com/pricing.md) | Moaziz can be added at no cost. Forms cost nothing. |
| Deploy Previews, branch deploys and failed deploys are **not** credit-metered. Only production deploys are. | [credit-based plans](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | QA and preview environments cost nothing, so promote to production deliberately |
| On credit Pro, password protection sits under "Project visibility" with **Production and previews** or **Previews only** scopes | [Netlify password protection](https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/) | Use **Previews only**: production is public, everything else is protected |
| Branch subdomains (e.g. `utwebqdev.symplycity.com`) require **Netlify DNS** and are available on all plans | [Netlify: domains for branch deploys](https://docs.netlify.com/manage/domains/manage-domains/manage-domains-for-branch-deploys/) | Drives A20 |
| GitHub repo `Emerxingx/symplycity` is **private and user-owned**, created Dec 14, 2026 01:56 UTC | GitHub API, read-only | The plan's rules must work for a personal private repo |
| GitHub Free has **no protected branches or CODEOWNERS on private repos**. Pro adds them and gives 3,000 Actions minutes/month. | [GitHub plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans), [protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches) | GitHub Pro is required (A10) |
| **Environment required reviewers and wait timers are not available for private repos on Free, Pro or Team** | [GitHub: deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) | The production gate is a labelled release issue plus an allow-listed actor, not GitHub environments (ADR-023) |
| Astro 6.0 has been stable since Mar 10, 2026. It requires Node 22+ and adds a built-in Fonts API, stable CSP and live content collections. | [Astro 6](https://astro.build/blog/astro-6) | A1, A4, A19 |
| Netlify supported Astro 6 from day one. `import.meta.env` is now inlined at build, so runtime secrets must use `process.env`. Netlify's secret scanning fails builds that expose secrets. | [Netlify changelog Mar 10, 2026](https://netlify.com/changelog/2026-03-10-astro-6/) | Rule for functions code |
| Cloudflare acquired The Astro Technology Company (Jan 16, 2026). Astro stays open source. | [Cloudflare press release](https://www.cloudflare.com/press/press-releases/2026/cloudflare-acquires-astro-to-accelerate-the-future-of-high-performance-web-development/), [Astro blog](https://astro.build/blog/joining-cloudflare/) | Vendor risk is noted in ADR-001 |
| Next.js is on the 16.x line. Eleventy 3 is stable and v4 is in alpha. Tailwind is at v4.3. | [Next.js blog](https://nextjs.org/blog), [Eleventy 4 alpha](https://newreleases.io/project/npm/@11ty/eleventy/release/4.0.0-alpha.9), [Tailwind 4.3](https://tailwindcss.com/blog/tailwindcss-v4-3) | Alternatives considered at current versions |
| Sveltia CMS is out of beta per its README. Its config is Decap-compatible. Its Editorial Workflow keeps working when `main` requires PRs. It has no Git LFS on GitHub and one main maintainer. Its GitHub login uses Netlify's OAuth provider or a self-hosted worker, and GitHub PKCE is not available yet. | [Sveltia README](https://raw.githubusercontent.com/sveltia/sveltia-cms/main/README.md), [Hostsmith guide (Nov 4, 2026)](https://hostsmith.net/blog/sveltia-cms-astro/), [sveltia-cms-auth](https://www.github.com/sveltia/sveltia-cms-auth) | A5 |
| Netlify Identity is staying (reversal of Feb 19, 2026), but **Git Gateway is still deprecated** | [Netlify forum summary](https://answers.netlify.com/t/netlify-identity-is-staying-feb-2026-reversal-what-changed-whos-affected-and-how-to-proceed/162733) | Do not build on Decap + Git Gateway |
| Sanity Free gives 20 seats but only Admin and Viewer roles; Growth is $15/seat. Storyblok Starter is free with 1–2 seats; Growth is $99/month. TinaCloud Free has 2 users, and the editorial workflow starts on Team. | [Sanity](https://www.sanity.io/pricing), [Storyblok](https://storyblok.com/pricing), [Tina](https://tina.io/pricing) | ADR-005 comparison |
| Vercel Hobby is for personal, non-commercial projects. Pro is $20 per developer seat, and Pro **password protection costs $20/month extra per project**. | [Vercel Hobby](https://vercel.com/docs/plans/hobby) | ADR-020 |
| Netlify Forms has Akismet, a honeypot and reCAPTCHA 2 built in, and **no Turnstile**. The request body limit is about 8 MB. | [spam filters](https://docs.netlify.com/manage/forms/spam-filters/), [Netlify forum](https://answers.netlify.com/t/file-upload-limits-on-forms/136798) | ADR-011 |
| Pagefind's current line is 1.5.x | [Codeberg dependency PR](https://codeberg.org/Codeberg/Documentation/pulls/840) | A18 |

**Blocked during research:** `https://sveltiacms.app/en/docs/workflows` (the permission request timed out). I used the Hostsmith guide, which was checked against Sveltia's docs on Nov 4, 2026, instead. **Not re-verified today:** the Node 22 end-of-life date (Apr 30, 2027, from the Node release schedule) and Fathom pricing (owned by Growth).

---

## 2. Stack ADRs

### ADR-001 Framework: Astro 6, static output

- **Decision.** Use Astro 6.x (pin the minor version at scaffold) with `output: 'static'`. Interactive pieces are small islands, written in vanilla TypeScript inside Astro `<script>` tags. A UI framework (Preact) is allowed only if one component exceeds about 150 lines of state logic. Server work happens in `netlify/functions/` (forms, newsletter) and `netlify/edge-functions/` (`/q/`, `/go/`), not in Astro SSR.
- **Context.** The site is mostly content: stories, editions, events, a directory and rates. The founder is "technical, not a developer", AI agents write the code, and SEO wants SSG with all indexable content in the initial HTML (SEO D12). One codebase serves many cities and zones.
- **Reasons.**
  1. Content collections with Zod schemas give typed, validated content and broken-reference errors at build time. This is the main safety net for a two-editor team.
  2. Pages ship 0 kB of JS unless a component asks for it, which makes the performance budgets (section 9) achievable without heroics.
  3. Built-in image pipeline, Fonts API, CSP, sitemap and RSS integrations.
  4. The Content Layer abstracts the source. If we move to Sanity later (ADR-005), we swap the loader and the templates stay.
- **Alternatives rejected.**
  - **Next.js 16:** ships a React runtime on every page, adds App Router and caching complexity that a static magazine does not need, and its best path is Vercel (which costs more, see ADR-020).
  - **Eleventy 3:** excellent and lean, but no typed content schemas or references out of the box, a smaller ecosystem for images and fonts, and v4 is still in alpha.
  - **WordPress:** the most familiar editor, but PHP/DB hosting, plugin patching, a larger attack surface and weaker Core Web Vitals. Every competitor runs on it, and we want to beat them on speed and accessibility.
- **Senior Dev:** "Cloudflare owns Astro now. What if Netlify support rots?" **Architect:** Astro is MIT-licensed, Netlify shipped Astro 6 support on day one, and our output is static HTML, which any host serves. The only Netlify-specific code is about 4 small functions. Exit cost: 1–2 days.
- **Senior Dev:** "AI agents write better Next.js than Astro." **Architect:** True for app code, but our templates are mostly HTML + CSS. `astro check` and strict TypeScript catch the rest, and `AGENTS.md` will hold Astro conventions so agents don't guess.
- **What would change our mind:** (a) a logged-in advertiser portal becomes a priority. It would then be a **separate** app (`partners.symplycity.com`) and would not change the public site. (b) Astro stops releasing Netlify adapter updates for more than 2 minor versions.

### ADR-002 Styling: modern CSS + tokens, no Tailwind

- **Decision.**
  - `src/styles/tokens.css` holds every colour, space, type size, radius and shadow as a custom property.
  - Each city colourway is a block, e.g. `[data-city="maple-meadows"] { --accent: …; }`, **generated at build from City data** so a new city needs no CSS.
  - Cascade layers: `reset, tokens, base, layout, components, utilities`.
  - About 8 layout primitives (stack, cluster, grid, center, sidebar, switcher, frame, visually-hidden) in `utilities`.
  - Component styles are scoped in `.astro` files.
  - Stylelint (`declaration-strict-value`) **fails** on raw hex colours or px spacing outside `tokens.css`.
- **Reasons.**
  - Per-city theming is native CSS variables.
  - The prototype already passed WCAG 2.2 AA in plain CSS, so porting is fast.
  - Markup stays readable for Avi.
  - There is no utility-class soup inside CMS-rendered Markdown.
- **Rejected:** Tailwind v4.3. Its tokens would map 1:1, but it adds class noise, a typography plugin for prose and a build plugin. CSS-in-JS: runtime cost.
- **Senior Dev:** "Three agents writing scoped CSS in parallel will drift. Tailwind's constrained scale is the guardrail." **Architect:** The guardrail is the Stylelint token rule plus a component inventory in `AGENTS.md`. Agents must reuse primitives before writing CSS.
- **What would change our mind:** if review finds more than 20% of design comments in the first 15 PRs are about spacing or colour drift, switch to Tailwind v4. The tokens move into `@theme` unchanged, so the switch costs about 1 day.

### ADR-003 TypeScript strict

- **Decision.** `strict: true` and `noUncheckedIndexedAccess`. Zod schemas in `src/content.config.ts` are the single source of truth. `astro check` + `tsc --noEmit` run in `npm run verify` and in CI.
- **Reason.** The schema is what the CMS config, templates and agents all agree on. Errors appear at build time, not on the live site.
- **Rejected:** plain JS + JSDoc (weaker guarantees for agents).
- **What would change our mind:** nothing realistic.

### ADR-004 Runtime and package manager

- **Decision.**
  - Node **22.x** pinned in `.nvmrc` and `netlify.toml` (`NODE_VERSION = "22"`).
  - npm with a committed `package-lock.json`; `npm ci` everywhere.
  - `engines.node: ">=22 <25"`.
  - **Upgrade to Node 24 by Mar 31, 2027**, a month before Node 22's end of life. If the VM cannot be upgraded, the fallback is `npx -p node@24 node …` for builds.
- **Rejected:** pnpm/yarn (not installed in the VM; `npx pnpm` would work, but a second package manager is one more thing for agents to get wrong).
- **What would change our mind:** monorepo needs (e.g. a separate partner portal), at which point pnpm workspaces become worth it.

---

## 3. Content management

### ADR-005 CMS: Sveltia CMS with the Editorial Workflow (MVP); Sanity as the migration target

**Comparison for this team (2 editors, monthly cadence, many cities later):**

| Option | Cost now | Editor UX for Avi and Moaziz | Fits the PR + preview + gate workflow | Structured data (rates, zones, seats) | Lock-in | Ops burden |
|---|---|---|---|---|---|---|
| **Sveltia** (git-based) | $0 | Good: forms, lists, image upload, previews via Deploy Preview | **Native.** Each entry is a branch and a PR; publish merges the PR. | Good (file collections, lists, relations) | None: content stays as files in our repo | Very low. Netlify OAuth, no server. |
| Decap (git-based) | $0 | Older UI | Native, but the usual auth path (Git Gateway) is deprecated | Good | None | Low, with auth risk |
| TinaCMS | Free for 2 users; the editorial workflow needs Team ($24–29/mo) | Visual editing is excellent | Editorial workflow is paid | Good | Medium (Tina Cloud) | Low–medium |
| Keystatic | $0 | Good | GitHub mode works; drafts as branches are less mature | Good | None | Needs an SSR route for the admin UI |
| Sanity | Free (20 seats, Admin and Viewer roles only); Growth $15/seat | Excellent, real-time | Content changes bypass git, so the 6-step gate needs a webhook-rebuild design | Excellent | Medium (GROQ, hosted data) | Low, plus a webhook rebuild |
| Storyblok | Free for 1–2 seats; $99/mo Growth | Excellent visual editor | Same as Sanity | Good | High | Low |
| Contentful / Payload | Contentful's free tier is tight; Payload needs a DB and server | Good | Same as Sanity | Excellent | High / self-hosted | Payload: high |
| Plain Markdown/JSON, edited by agents only | $0 | Poor: every rate change needs an agent | Native | Good | None | None, but blocks Growth's "live within one hour without a developer" |

- **Decision.** Sveltia CMS, served at `/admin/`.
  - `backend: github`, repo `Emerxingx/symplycity`, `branch: main`.
  - `publish_mode: editorial_workflow`, so each saved entry becomes a `cms/<collection>/<slug>` branch and PR with a Netlify Deploy Preview.
  - Authentication through **Netlify's GitHub OAuth provider** (no `base_url`; set up once in the Netlify UI with a GitHub OAuth app).
  - Avi and Moaziz each sign in with their own GitHub account, which has write access to the repo.
  - Collections mirror the Zod schemas one-to-one (section 4). `omit_empty_optional_fields: true`, so empty optional fields do not fail Zod.
  - Commit messages are templated as Conventional Commits, e.g. `content(stories): create {{slug}}`.
  - Pin the Sveltia version in `public/admin/index.html` (it is loaded from a CDN with an SRI hash, or vendored).
- **How a non-developer edit reaches the live site (Growth's "within one hour" test):**
  1. Moaziz edits in `/admin` and saves. A PR and a Deploy Preview are created automatically (about 3 min).
  2. He clicks the preview link and checks the page.
  3. The other editor approves the PR. GitHub forbids self-approval, so the two-person rule is built in.
  4. Moaziz clicks "Publish" in the CMS, which merges the PR.
  5. The content lane (ADR-023) checks the change and promotes it automatically to `utwebqdev` and then production (about 10 min).

  Typical total: 15–25 minutes after approval. No developer is involved.
- **Media.**
  - Story images live in the story's own folder (`src/content/stories/<city>/<slug>/`), so Astro optimises them.
  - Uploads are capped at 3,000 px and 5 MB. If the pinned Sveltia version has upload image transformations, also resize to 2,400 px and WebP on upload; otherwise a CI check rejects oversize files with a plain-English message.
  - EXIF/GPS is stripped (see ADR-011).
- **Rejected:** see the table. The deciding factors were zero cost, PRs as the native unit (which fits the founder's gated workflow), and no lock-in.
- **Senior Dev:** "Sveltia has one maintainer. That's a bus factor of one." **Architect:** Accepted. Content is plain files, and the config format is Decap's, so falling back to Decap (with Netlify OAuth, not Git Gateway) is a config swap. Exit cost: half a day.
- **Senior Dev:** "Netlify's GitHub OAuth asks for the `repo` scope, so an editor's browser token can reach *every* private repo that editor can access." **Architect:** Correct, and it is the main residual risk of git-based CMSs. Mitigations:
  - a strict CSP on `/admin`, with no third-party scripts anywhere on the site;
  - the editors' GitHub accounts use 2FA;
  - Moaziz's account is a collaborator on this repo only.

  Security engineer to decide whether Avi edits content from a separate GitHub account with no other repos (challenge S2).
- **When to migrate to Sanity Growth** (or re-evaluate Storyblok). Migrate when **any two** of these hold:
  1. More than 3 regular editors, or a licensee publisher needs city-scoped permissions.
  2. More than about 1,500 content entries, or Netlify builds take longer than 6 minutes.
  3. Rates or seat status must change in real time without a rebuild.
  4. Sveltia has had no release for 6 months.

  Migration path: Zod schemas map to Sanity schemas, a one-off import script moves the files, and Astro switches to a Sanity content loader. Estimated 1–2 weeks.

### ADR-006 Media and PDFs

- **Decision.**
  - **Web edition PDFs live in the repo at MVP**, under `public/editions/<city>/<yyyy-mm>/…pdf`: compressed, at most 10 MB for monthly editions and 20 MB for the Annual Edition (enforced by CI). They are served with `X-Robots-Tag: noindex` (SEO D5).
  - The VM clones with `--filter=blob:none --sparse` and excludes `public/editions/`, so agent sessions never download PDFs.
  - The Edition schema stores the PDF as a **URL field**, so moving PDFs to object storage later changes data, not templates.
- **Reason.** There are about 13 PDFs in 2027 for one city (about 130 MB), which is bounded. No new vendor, and Sveltia can upload them.
- **Rejected:** Git LFS (Sveltia doesn't support it on GitHub). Netlify Large Media (deprecated). Cloudflare R2 with a custom domain (needs the domain on Cloudflare DNS, which conflicts with A20). Issuu (SEO and accessibility problems, and our content would rank on their domain).
- **Senior Dev:** "Binary PDFs in git are an anti-pattern." **Architect:** Agreed long term. That is why the trigger is explicit.
- **Migration trigger:** a second city launches, **or** the repo exceeds 500 MB. Then move PDFs (and optionally image originals) to Bunny.net Storage or another S3-compatible store behind `files.symplycity.com` (a CNAME works with Netlify DNS), and rewrite the URL fields with a script.

---

## 4. Data model (ADR-007)

### 4.1 Principles

1. **The repo is the publishing system, not the CRM.** Negotiated prices, contracts, signed releases, personal contact details, nomination submissions, redemption counts and restock counts stay in PandaDoc, Google Sheets and Netlify Forms. The repo holds only what the website shows, plus status flags.
2. **Everything belongs to a City** (a title, e.g. `maple-meadows`). A new city is new data, not new code.
3. **Places and delivery are separate** (SEO D3). Municipality → Community are stable public places that appear in URLs. **Zones are an operational overlay** that groups communities for delivery, can change, and never appear in URLs.
4. **IDs are stable slugs.** A slug is locked once published. Renaming adds a redirect entry automatically.
5. **No field can hold a home address.** Person and event schemas have no address field, and a lint rule flags address-like strings (section 4.4).
6. **Numbers that sales quote** (rates, reach, homes, seats) **are derived from one source**, never typed twice.

### 4.2 Entities

Storage: `src/content/<collection>/<city>/…`. `md` means Markdown with frontmatter; `json` means data files. "Public" says whether the entity renders on the site.

| Entity | File | Key fields | Public | Rules |
|---|---|---|---|---|
| **Settings** (singleton) | `settings/site.json` | `series_name` (pending decision B5), `name_style`, `tagline`, `partner_promise`, `publisher_line`, `contact {email, phone, mailing_address}`, `booking {calendly_url, event_label}`, `social {…}`, `legal_entity` | yes | One Calendly URL only (Growth B2) |
| **City** (title) | `cities/<id>.json` | `id`, `title_name` ("Maple Meadows"), `display_title` ("SYMPLY CITY : Maple Meadows"), `seo_place_label` ("Maple Ridge & Pitt Meadows", SEO D4), `status` (planned/selling/live/paused), `country` (CA/US), `region` (BC), `locale` (en-CA/en-US), `currency`, `timezone`, `colourway {id:"03", accent, primary, surface, on_accent, …}`, `cadence` (monthly/quarterly), `rotation {start_month, sequence:[zone ids]}`, `annual_edition_month` (1), `sales {booking_opens, booking_deadline, artwork_deadline, positions_total:43, target_sold:30}`, `youtube {channel_id, playlists}`, `legacy_hosts` [`maplemeadows.emerxingmedia.com`], `disclaimer` | yes | Colourway contrast gate (G8). `cadence` keeps the site valid whichever way pricing decision B1 goes. |
| **Municipality** | `municipalities/<city>/<id>.json` | `id` (maple-ridge), `city`, `name`, `official_url`, `wikidata`, `intro` | yes | URL: `/{title}/{muni}/` |
| **Community** (place) | `communities/<city>/<id>.md` | `id` (albion), `municipality`, `name`, `aliases[]` (for the lookup, e.g. "Kanaka Creek"), `profile` (body), `hero_image`, `zone` (current), `geo_centroid?`, `boundary_geojson?` | yes, once it passes SEO's publish gate D9 | URL: `/{title}/{muni}/{community}/` |
| **Zone** (delivery overlay) | `zones/<city>/<id>.json` | `id`, `city`, `label`, `communities[]`, `homes {count, source, as_of}`, `delivery_method` (hand / cp-neighbourhood-mail / usps-eddm), `routes[]` (internal), `active_from/to` | homes and months only | **Delivery calendar** = City `rotation` + Edition overrides. The months each zone gets its edition are computed, never typed. |
| **Edition** | `editions/<city>/<yyyy-mm or yyyy-annual>.md` | `city`, `kind` (monthly/annual/quarterly), `issue`, `title`, `zone` (monthly), `status` (planned/booking/in-production/printed/published/archived), `dates {booking_deadline, artwork_deadline, in_homes_from, in_homes_to, published_at}`, `print_run`, `cover {image, alt, story}`, `centre_story`, `contents [{story, page}]`, `pdf {url, bytes, pages, tagged}`, `intro`, `annual {valid_from, valid_to}` | yes | An Edition entry overrides the rotation for its month, e.g. a zone swap |
| **Story** | `stories/<city>/<slug>/index.md` + images | `kind` (cover/centre/feature/buying-guide/partner/community-news), `title`, `seo_title`, `description`, `dek`, body, `byline`, `published_at`, `updated_at`, `editions [{edition, page}]`, `municipality`, `community`, `topic` (domain series), `featured[]` (Profile refs), `images [{src, alt, decorative, credit, profile_release_ok}]`, `video`, `related_businesses[]`, `qr[]`, `paid {status: none/partner-content/sponsored-feature/paid-package, sponsor}`, `status` (draft/scheduled/published/withdrawn) | yes | URL by kind (SEO): `/stories/`, `/guides/`, `/partner/`. The **label is derived from `paid.status`, never free text** (G2). The slug locks on publish. |
| **Profile** (featured person, family, business or org) | `profiles/<city>/<id>.json` | `kind`, `display_name`, `municipality`, `community`, `minors_present`, `guardian_consent {status, on}`, `release {status: pending/signed/withdrawn/expired, signed_on, scope[]: print, web, social, video, search; record_ref}`, `public_links[]`, `quote` | name, quote and links only | **No address, phone or email fields exist.** `record_ref` is an opaque ID into PandaDoc or Drive, never a URL. |
| **Advertiser** | `advertisers/<city>/<id>.json` | `display_name`, `category`, `tier` (partner/leader/icon), `term_months` (12/24/36), `start_month`, `end_month`, `status` (prospect/hold/signed/active/ended), `founders_program`, `public_name_opt_in` (Growth), `positions [{ad_position, scope}]`, `listing`, `website`, `logo`, `social` | only if `public_name_opt_in` | **No prices or contract terms** (principle 1) |
| **Category seat** | `categories/<city>.json` (list) | `id`, `name`, `definition` (Growth B4), `owner_group`, `topic`, `seats` (1), `status_override {status: hold, until}` | yes (the category board) | Status (open/hold/taken) is derived from Advertisers. "N of 43 open" is computed. |
| **Ad position** | `ad-positions/positions.json` | `id`, `name` (full/half/third/quarter/back cover…), `product` (monthly/annual/both/digital), `size {trim, bleed, live}`, `premium`, `inventory_per_edition`, `specs_pdf` | yes | |
| **Rate card** | `rate-cards/<city>-<effective_from>.json` | `city`, `effective_from/to`, `status` (draft/published/retired), `basis` (per-month), `currency`, `tax_note` ("+ GST"), `model` (monthly-rotation/quarterly), `terms [{months, tier_label}]`, `prices [{position, months, amount, confirmed}]`, `includes[]`, `footnotes[]`, `calculator {defaults}` | the published card only | **Reach is derived** from Zones and Venues. The lead offer ("from $X") is derived from the lowest confirmed price. An unconfirmed price renders as "Ask us" (G5). Effective dates must not overlap. |
| **Reader offer** | `offers/<city>/<code>.json` | `code` (Growth format, e.g. `MM2703-BRUCES`), `advertiser`, `editions[]`, `annual`, `title`, `terms`, `valid_from/to`, `confirmed_in_writing_on`, `redemption_method`, `status` | yes, on the listing page (SEO: no separate offer URLs) | Redemption counts live in the Offers Sheet (Growth 5.8), not here |
| **Event** | `events/<city>/<yyyy-mm-dd>-<slug>.md` | `title`, `start`, `end`, `all_day`, `recurrence` (annual/weekly + until), `venue` or `public_location`, `municipality`, `community`, `organizer` (Profile), `cost`, `accessibility`, `url`, `image`, `source` (editorial/submitted), `status` | yes | In-person only (SEO). No private-home locations. |
| **Directory listing** | `listings/<city>/<slug>.json` | `business_name`, `category`, `description`, `advertiser?` (makes it a paid listing, labelled), `tier` (basic/featured), `address_public` + `address`, `service_area[]`, `phone`, `website`, `hours`, `logo`, `offers[]`, `verified_on` | yes; noindex below SEO's content minimum | Home-based businesses show only a service area |
| **Video series / Video** | `video-series/<city>/<id>.json`, `videos/<city>/<id>.json` | Series: `topic`, `title`, `playlist_id`, `sponsor?`. Video: `series`, `kind` (podcast/short), `youtube_id`, `title`, `description`, `duration`, `published_at`, `guests[]` (Profiles), `sponsor?`, `story?`, `transcript` or `captions_verified`, `thumbnail` (self-hosted copy) | yes | Guests need `release.scope` to include video (G1) |
| **Venue** (Annual Edition pickup) | `venues/<city>/<id>.json` | `name`, `type` (library/café/rec-centre/hall/clinic/sports/event), `municipality`, `community`, `public_address`, `geo`, `permission {status, on}`, `show_publicly`, `active_from/to`, `last_restocked` (month), `qr` | only if permission is granted and `show_publicly` | Restock counts live in a Sheet |
| **Link** (QR, short, vanity, go) | `links/<city>.json` (one register per city) + `links/series.json` | `code` (immutable, Growth's format), `kind` (qr/short/vanity/go), `edition?`, `placement` (page/slot), `destination {type: internal/external, path or url}`, `utm {source, medium, campaign, content}` (defaults derived), `advertiser?`, `status` (active/retired), `retired_to`, `created_on`, `printed_on` | redirect only | **A code can never be deleted or reused**: CI compares against the production register (G7). External hosts must be allow-listed (advertiser domains, youtube.com). |
| **Page**, **Team member** | `pages/*.md`, `team/*.json` | Standard fields | yes | Editorial standards and privacy pages are content, not code |

### 4.3 Policy gates (run by `npm run build`; errors in production and `utwebqdev`, warnings with an on-page banner in Deploy Previews)

| Gate | Rule |
|---|---|
| G1 Consent | Every Profile featured in a published Story, Video or Event has `release.status = signed`, with a scope covering the medium (web; also video for videos). `minors_present` requires `guardian_consent = signed`. A `withdrawn` release removes the item from the build. The URL then returns **410** (takedown SLA per SEO challenge 4). |
| G2 Paid label | `paid.status ≠ none` (or `kind = partner`) renders the fixed label component, "Partner content" or "Sponsored feature" (wording pending Reviewer/legal). Partner pieces must use the `/partner/` route. Outbound links get `rel="sponsored"`. `kind = cover/centre` can never be `partner-content`. A paid package requires a visible disclosure line. |
| G3 No home address | Profiles and Events have no address fields. A regex lint (house number + street suffix) fails on Profile and Event text and warns on Story bodies. A Directory address renders only when `address_public: true`. |
| G4 Alt text | Every non-decorative image has alt text of at least 5 characters that is not a filename. |
| G5 Rates | A published card has every displayed price `confirmed`, and its dates don't overlap another card. Unconfirmed prices render "Ask us". Any number with a "[TO CONFIRM]" marker fails the build. |
| G6 Offers | Displayed offers have `confirmed_in_writing_on` set and `valid_to ≥ build date`. Expired offers drop off automatically, and a nightly rebuild keeps this true. |
| G7 Link register | Codes are unique. Codes that exist in production can't be removed, only retired. External hosts must be allow-listed. Builds generate `/_redirects` and print-ready SVG QR codes in `dist/qr/<code>.svg` for designers. |
| G8 Colour contrast | Colourway text pairs must be at least 4.5:1. Accent-on-navy is allowed only for large text (at least 3:1). Example: #CF1F2E on white is 5.4:1 (passes), #1E6B4A on white is 6.5:1 (passes), but **#CF1F2E on navy #0E1B2E is about 3.2:1, so large text only** (challenge C3). |
| G9 Noindex guard | SEO D13: production must not emit noindex on indexable templates, and every non-production context must emit noindex. |

### 4.4 Locale (en-CA now, en-US later)

- `lang` comes from `City.locale`. Prices use `Intl.NumberFormat(locale, {style: 'currency', currency})`, and dates use `Intl.DateTimeFormat` in the city's timezone.
- UI strings live in `src/i18n/en-CA.json` and `en-US.json`, with en-US falling back to en-CA (centre/center, neighbourhood/neighborhood).
- Story content is written per city, in that city's spelling.
- No locale prefix in URLs and no hreflang (SEO D11). If French (fr-CA) is ever needed, add Astro i18n routing with a `/fr/` prefix; Sveltia's i18n supports multiple locales.
- Legal pages (privacy, email consent) are per country: PIPEDA/PIPA and CASL for Canada, CAN-SPAM and state privacy laws for the US.

---

## 5. Feature implementation ADRs

### ADR-009 Digital edition reader

- **Decision.**
  - **The HTML issue page** at `/{title}/editions/{yyyy-mm}/` is the reader: cover, contents with links to each story page, the zone and delivery dates, and the advertisers and offers in that edition.
  - **The PDF** is a download link (noindex), with its size and page count shown.
  - **Phase 2 (optional):** a "page view" button that loads a self-hosted PDF.js viewer only on click (about 400 kB of JS, on that route only).
- **Reason.** Agrees with SEO D5 and the Researcher. Accessible, indexable, every story has a QR-ready URL, and no third-party ads.
- **Rejected:** Issuu, FlippingBook or Heyzine as the primary reader (heavy JS, poor WCAG, content ranks on their domain).
- **What would change our mind:** advertisers asking for the page-turn look in renewal interviews, in which case build the Phase 2 view.

### ADR-010 Publication and city finder, and maps

- **Decision (MVP).**
  - **"When does my edition arrive?"**: a native `<select>` of communities and their aliases, which shows the zone, the next delivery months and a link to the community page. It is progressively enhanced; without JS it is a list of links.
  - **A static, build-generated SVG zone map** from GeoJSON (if boundaries exist) or a schematic, always paired with the same data as an HTML list.
  - **"Find a copy"** (venues): a list grouped by community, with "Open in maps" links (Growth's decision). No embedded map.
  - A **"Bring SYMPLY CITY to my city"** waitlist form (Researcher).
  - A multi-city finder once there are 3 or more cities.
- **Reason.** 0 kB of map JS, keyboard and screen-reader friendly, no WCAG 2.5.7 dragging problem, no API keys, no cookies.
- **Rejected:** Mapbox (paid, token in the page), Google Maps embed (cookies, weight), Leaflet with OSM's public tiles (OSM's tile servers are not meant for production use).
- **Later (Phase 2):** MapLibre GL with a free tile provider (e.g. OpenFreeMap; verify its terms at the time), loaded on a "Show map" click, only on `find-a-copy`.
- **What would change our mind:** more than 50 venues per city, or a need for user geolocation.

### ADR-011 Forms

- **Decision. Netlify Forms** for: nominate a story, advertiser enquiry, venue partner request, waitlist, event submission, offer redemption report (advertiser monthly), and the media-kit reminder.
  - **Spam:** a `netlify-honeypot` field plus Akismet (both built in). If one form gets more than 20 spam submissions a week that get through, turn on Netlify's reCAPTCHA 2 for **that form only**. Turnstile is not supported natively.
  - **Notifications:** Netlify's native email notifications to `info@emerxing.com`, plus an outgoing webhook to Zapier, which writes to the pipeline Sheets (Growth). No staff-routing code.
  - **Auto-reply:** a `submission-created` event function sends a confirmation through **Hostinger SMTP**. Credentials are a Netlify env var scoped to Functions. The function also **drops submissions from non-production contexts**, using a hidden `env` field filled at build.
  - **Newsletter:** a function posts to the email tool's API with **double opt-in** and stores the CASL consent wording and timestamp. The key stays server-side. CMO/Growth picks the tool.
  - **Photos on nominations:** an upload field appears **only when the submitter is the subject** (self, their family or their own business). Nominations about someone else take no photos; we contact the subject later. JPEG/PNG/HEIC only, at most 5 MB, **re-encoded in the browser to strip EXIF/GPS** (about 3 kB of JS on that page only). An under-19 "yes" (Growth) shows guardian-consent wording and hides the upload field.
  - **Retention:** submissions are deleted from Netlify after 12 months (a quarterly checklist item). The privacy page says that Netlify stores data in the US.
- **Rejected:** Formspree or Basin (another vendor and another data processor). Custom functions storing to a database (more code, more personal data under our responsibility).
- **Senior Dev:** "Netlify Forms are detected by parsing the built HTML. An agent that renders a form client-side will silently break it." **Architect:** Every form is a static Astro component with `data-netlify="true"` and a hidden `form-name`. An E2E test submits each form on `utwebqdev` with a test flag.
- **What would change our mind:** a need to show submitted events live without moderation, or more than 1,000 submissions a month. Either would justify a database (Netlify DB) and a moderation UI.

### ADR-012 Booking (Calendly)

- **Decision.**
  - **`/book/`** (Growth) is the one booking page. It is server-rendered text, followed by the **inline Calendly embed loaded after first paint**.
  - The page passes stored first-touch UTMs into the embed's `utm` object and listens for `calendly.event_scheduled` to fire a Fathom event.
  - A plain "Open the booking page" link is the no-JS and blocked-script fallback.
  - The Calendly URL comes from Settings.
  - Every other "Book a call" button links to `/book/` and never embeds Calendly.
- **Performance exception:** the third-party JS budget applies to `/book/` separately (section 9).
- **Rejected:** the Calendly popup widget on every page (third-party JS site-wide). A link straight to calendly.com (loses attribution, which Growth needs).

### ADR-013 YouTube

- **Decision.**
  - A **click-to-load facade** (lite-youtube-style component, via `astro-embed`'s YouTube component or a 3 kB local web component) that loads `youtube-nocookie.com` only after the click.
  - **Self-host the poster image** (downloaded at build), so no request goes to Google before the click.
  - Every video page links its transcript, or states that captions are verified.
  - Requires `Referrer-Policy: strict-origin-when-cross-origin` (Growth's Error 153 note).
- **Rejected:** raw iframes (about 500 kB+ and cookies on load).

### ADR-014 QR and short links (`/q/`, `/go/`, vanity paths)

- **Decision.**
  - **Edge Function** `netlify/edge-functions/links.ts` on `/q/*` and `/go/*`:
    1. Look up the code in the build-time register (bundled JSON).
    2. Write a scan event to **Netlify Blobs** (key `scans/<yyyy-mm>/<code>/<ulid>`, value `{ts, code, device_class, country}`, with **no IP and no full user agent**).
    3. Return a **302** to the destination with UTMs appended.
    4. Unknown codes go to a helpful `/q/not-found/` page that is a 200 with noindex, never an open redirect.
  - **Static fallback:** the same register generates `/_redirects` rules, so if the function fails, scans still redirect (uncounted).
  - **Monthly roll-up:** a scheduled function on the 1st of each month writes a CSV per city and code to Blobs and posts it to Zapier, which writes to the Sheet (feeds Growth's dashboard and partner reports).
  - **Print assets:** the build emits SVG QR codes for designers.
- **Portability (Growth's question).** The register is plain JSON in the repo. The function is about 60 lines of standard Web APIs, and `_redirects`-style rules exist on every major host. Moving hosts costs hours, not reprints.
- **Rejected:** Bitly or other SaaS shorteners (codes on someone else's domain, monthly fees, no control). Encoding destination URLs directly in print.
- **What would change our mind:** scan volume above about 100k a month (then aggregate counters in a real database).

### ADR-015 Reader offers and redemption tracking

- **Decision (MVP).**
  - Offers render on the advertiser's directory listing (SEO: no separate offer URLs) and on the edition page. QR codes go to `/q/{code}`, which redirects to the listing's `#offer-{code}` anchor.
  - Redemptions are **self-reported** monthly by advertisers through the prefilled Netlify form or email (Growth 5.8). They are labelled "self-reported" and stored in the Sheet.
  - Scans and offer clicks come from Blobs and Fathom.
- **Later (Phase 3):** unique per-reader claim codes (a reader requests a code, a function issues it, and a small "redeem" page for the advertiser marks it used), stored in Netlify DB.
- **Trigger:** advertisers ask for verified redemptions at renewal, or a second city launches.

### ADR-016 Founders' seat checkout

- **Decision. MVP: no self-serve payment.**
  - The flow is: category board (live status from data) → `/book/` → call → PandaDoc agreement (Growth: within one business day) → signature → **Moaziz flips the seat in the CMS** (about 2 minutes, content lane).
- **Phase 2 (trigger: a second city, or more than half of deals closing without a call):**
  - Stripe Checkout in subscription mode (CAD, GST) for the first month or a deposit, launched from the signed PandaDoc agreement.
  - A Stripe webhook function opens an auto-mergeable data PR that sets the seat to "taken".
  - Automating seat flips from PandaDoc's "signed" webhook via Zapier comes first.
- **Reasons.** Category definitions and conflicts need judgement. 12–36-month terms with exit options and escalators belong in a contract. There are only 43 positions.
- **Rejected:** Stripe Payment Links on the site at launch (selling a seat before eligibility checks). A shopping cart.

### ADR-017 Advertiser results dashboard

- **Decision. Later (Phase 3).** Until then, send a monthly results email or PDF per partner, built from the Sheet: QR scans, offer clicks, self-reported redemptions and social reach. An optional interim is one Looker Studio report per partner, shared by link (Google Workspace is connected).
- **Trigger:** about 50 active advertisers, or renewal interviews showing partners want self-serve data (agrees with the Researcher).
- **Shape when built:** a separate authenticated app at `partners.symplycity.com`, reading aggregated data only. It never shares the public site's deploy or CMS credentials.

### ADR-018 Search

- **Decision.** Pagefind 1.5.x runs after `astro build`. Index filters: `city`, `kind`, `topic`, `community`. The search UI loads only on `/search/` and when the header search is focused.
- **Rejected:** Algolia (vendor, keys, cost), Fuse.js (ships the whole index).

### ADR-019 Analytics and Web Vitals

- **Decision.** Use **Fathom** (Growth). The script loads with `defer`, the CSP allows only Fathom's script host, and Growth's event taxonomy is implemented in one `track()` helper. **Netlify RUM** (Pro, 30 days) covers field Web Vitals. QR scans are stored independently in Blobs (ADR-014).
- **Rejected:** GA4 (cookies and consent banner), Meta Pixel (Growth: no).

### Also decided (small)

- **OG images:** generated per page at build (Satori + resvg-wasm), with a "Partner content" variant. Each is under 300 kB, 1200×630, with dimensions declared (Growth challenge 5).
- **RSS** per city, a sitemap, `llms.txt` (SEO D15), and IndexNow ping on production deploy (SEO D16).
- **Structured data:** a JSON-LD helper per template, following SEO's section 3.

---

## 6. Hosting, environments and DNS

### ADR-020 Host: Netlify Pro

- **Decision.**
  - Netlify, project `symplycity` (or `symplycity-web` if the name is taken), on the **existing team upgraded to Pro ($20/mo)**.
  - **Auto-recharge on**, with a monthly budget alert, because a pause takes the site offline.
  - **Enforce MFA** for the team.
  - Enable form detection.
  - Add Moaziz as a member (free).
- **Reasons.**
  - Avi already uses Netlify for 4 projects.
  - Forms are free and unlimited.
  - Password protection for every non-production URL is included.
  - Netlify's GitHub OAuth serves the CMS.
  - Branch deploys and previews are not metered.
  - Edge Functions and Blobs are built in.
- **Credit estimate per month (Pro, 3,000 included):**

  | Item | Assumption | Credits |
  |---|---|---|
  | Production deploys | 20 × 15 | 300 |
  | Bandwidth | 20k page views × 0.6 MB ≈ 12 GB × 20 | 240 |
  | PDF downloads | 300 × 8 MB ≈ 2.4 GB × 20 | 48 |
  | Web requests | about 200k | 40 |
  | Functions, edge, Blobs | | about 50 |
  | **Total** | | **about 680** |

  The other 4 projects share the pool.
- **Rejected.**
  - **Vercel:** Hobby is non-commercial; Pro is $20 per developer seat, and password protection is **another $20/month per project**; no built-in forms; the existing Vercel project is unrelated.
  - **Cloudflare Pages/Workers:** strong (free commercial use, R2, Access, and Cloudflare owns Astro), but no account is connected, forms would need building, and it adds a vendor for a two-person team.
  - **Staying on Netlify Free:** previews would be public (unpublished stories and pending-consent people at guessable `deploy-preview-N--…` URLs), and the team pauses when credits run out.
- **What would change our mind:** credit spend above $60/month for 3 months in a row, which would trigger a re-quote of Cloudflare.

### ADR-021 Environments, including "e2e utwebqdev"

**Interpretation of "e2e utwebqdev".** "e2e" almost certainly means **end-to-end testing**. "utwebqdev" reads like an enterprise server-naming convention: a prefix ("ut": user/UAT test, or a site code), "web" (role), "q" (QA) and "dev" (tier). This is likely carried over from the founder's or a partner's workplace. In other words, it is a **shared pre-production QA/UAT web environment where end-to-end tests run before production.** I propose implementing it as a **password-protected, noindexed Netlify branch deploy named `utwebqdev`**, with the stable host **`https://utwebqdev.symplycity.com`** (fallback `https://utwebqdev--symplycity.netlify.app`). It holds production-like content (published plus scheduled), and Playwright E2E, accessibility and performance suites run against it. Production promotion happens only from the exact SHA that passed there.

| Environment | URL | Built from | Who uses it | Protection | Content shown |
|---|---|---|---|---|---|
| **local** | `http://localhost:4321` (inside the VM only) | working tree | agents | not reachable from outside the VM; dev and preview servers must be stopped at step 5 | everything including drafts, with a "Draft" banner |
| **Deploy Preview** | `https://deploy-preview-<PR#>--symplycity.netlify.app` | every PR into `main`, including CMS PRs (`cms/*`) | reviewers, editors, the security job | Netlify password ("Previews only"), plus `X-Robots-Tag: noindex, nofollow` | the PR's content. Policy gates show as banners, not failures. |
| **main (integration)** | `https://main--symplycity.netlify.app` | `main` (branch deploy) | agents, for quick integration checks | password, noindex | as above |
| **utwebqdev (e2e/QA)** | `https://utwebqdev.symplycity.com` | `utwebqdev` pointer branch, fast-forwarded from `main` by CI only | QA, Avi, Moaziz, optionally partners previewing their ad | password, noindex; test form submissions are flagged and dropped | production rules (gates are errors) |
| **production** | `https://www.symplycity.com` (apex 301 → www) | `production` pointer branch, fast-forwarded only by the promote workflow | public | HSTS (Security decides preload), production CSP | published only |

- **Netlify settings:**
  - Production branch: `production`.
  - Branch deploys: `main`, `utwebqdev`.
  - Deploy Previews: PRs against production or branch-deploy branches. **Verify at setup** that PRs into `main` get previews. If they don't, the fallback is production branch = `main` with auto-publishing locked, promoting with "Publish deploy" (unpublished locked deploys are not credit-metered).
  - Project visibility: **Previews only**. **Verify** that this covers branch deploys. If it doesn't, generate a `Basic-Auth` `_headers` rule for non-production contexts at build.
  - Build: `npm run build` (`astro build && pagefind --site dist && node scripts/postbuild.mjs`), publish `dist`.
  - Every build writes `/version.json` with `{sha, context, built_at}`.
- **Environment variables (Netlify UI, per context):**
  - `PUBLIC_SITE_URL`, `PUBLIC_ENV` (all contexts).
  - `SMTP_HOST/USER/PASS` (Functions scope; production and `utwebqdev`).
  - `ESP_API_KEY` (production only; `utwebqdev` uses a test list).
  - `FATHOM_SITE_ID` (production only).

**Questions for Avi about "e2e utwebqdev" (please answer before task 7):**
1. Is `utwebqdev` an **existing server** (a VPS, IIS, Hostinger or company host) or a **name for a test stage**? If it is a server: its hostname, who administers it, and how deploys reach it (SFTP/SSH/rsync). The VM cannot reach SSH or non-HTTPS hosts, so deploys would go from GitHub Actions.
2. What do "ut" and "q" stand for in your convention, e.g. UAT and QA? Is there a matching production name (`utwebpprd`?) that you expect?
3. Who signs off QA there: you, Moaziz, or a QA contractor? What must they check (a checklist we should copy)?
4. Who needs access? Should advertisers be able to preview their ads, or story subjects approve their story there?
5. Should it hold real unpublished content (real people, real advertisers), or anonymised test data?
6. Does "e2e" mean automated end-to-end tests must pass there, and is there a tool or standard you expect (Playwright, Cypress, Selenium)?
7. Preferred URL: `utwebqdev.symplycity.com`, `qa.symplycity.com`, or the Netlify URL?
8. Should each feature get its own e2e deploy (that is our Deploy Preview), or does `utwebqdev` hold the integrated release candidate (our proposal)?
9. Is this naming required by a client, partner or employer standard we must document against?

### ADR-022 DNS and redirects

- **Decision.**
  - **Delegate symplycity.com to Netlify DNS** (change the nameservers at the registrar; Avi to confirm the registrar).
  - Records:
    - apex and `www`, managed by Netlify, with `www` primary and the apex 301 to `www` (SEO D2);
    - the `utwebqdev` branch subdomain;
    - Search Console TXT;
    - **no-mail hardening** until the domain sends email: `v=spf1 -all`, a DMARC `p=reject` record and a null MX (Security to confirm).
  - **emerxingmedia.com stays where it is.** Add a CNAME `maplemeadows` → `symplycity.netlify.app`, add `maplemeadows.emerxingmedia.com` as a domain alias on the project, and add `_redirects` host rules: the root → `/maple-meadows/` (301), known printed paths mapped one by one, and everything else → `/maple-meadows/` (301).
  - Also redirect the production `*.netlify.app` host to `www` (SEO challenge 7).
- **Urgent:** `maplemeadows.emerxingmedia.com` is **printed and dead today**. As soon as task 7 ships the walking skeleton to production (section 8), the alias goes live. Before that, the fallback is a 302 from that host to the Calendly bridge link (Growth's Dec 14–Jan 3 bridge).
- **Rejected:** keeping external DNS with an A record for the apex (no branch subdomains without workarounds, and a slower apex). Moving emerxingmedia.com's DNS (it carries client pitch subdomains; not worth the risk).
- **What would change our mind:** the registrar's DNS hosts email or other services that Avi doesn't want moved. Then keep external DNS and use the Netlify support guide's CNAME workaround for `utwebqdev`.

---

## 7. Delivery workflow (the founder's six steps, made executable)

### ADR-023 Branches, lanes and promotion

- **Branches.**
  - `main`: integration, protected.
  - `utwebqdev`: QA pointer; only CI moves it, fast-forward only.
  - `production`: live pointer; only the promote workflow moves it, fast-forward only.
  - Feature branches: `<type>/<issue#>-<slug>`.
  - CMS branches: `cms/<collection>/<slug>`, created by Sveltia.
- **Naming regex** (enforced in CI): `^(feat|fix|content|chore|docs|refactor|perf|test|ci|build|security|revert)\/[0-9]+-[a-z0-9-]{3,40}$`, or `^cms\/.+`, or `^dependabot\/.+`.
- **Change lanes** (classified automatically by changed paths):
  - **Lane A, code:** `src/components`, `src/pages`, `src/layouts`, `src/lib`, `src/styles`, `netlify/`, `scripts/`, `.github/`, config files, `package*.json`. Runs the full six steps, and **QA signs off manually on `utwebqdev`**.
  - **Lane B, sensitive data:** `rate-cards`, `categories`, `advertisers`, `offers`, `profiles`, `links`. Needs CODEOWNERS approval by Avi, then promotes automatically like Lane C.
  - **Lane C, editorial content:** stories, editions, events, listings, venues, videos, communities, pages. Uses the CMS editorial workflow with preview and one approval, then **promotes automatically** if every gate passes.
  - **Rule:** auto-promotion happens only when `production..main` contains **no Lane A commits**. Otherwise it waits for QA sign-off of the pending code release and posts a note on the release issue. This keeps code QA cycles short, with a target of sign-off within 1 business day.

### The six steps, with commands and gates

**Step 0: session bootstrap in the VM (once per session).** This is not in the founder's list, but every step depends on it.

```bash
# Work outside OneDrive and outside $HOME/mnt (ADR-025)
export WORK="$HOME/work"; mkdir -p "$WORK"; cd "$WORK"
# The bot token reaches the session via the method Security approves (challenge S1); never echo it
export GIT_ASKPASS="$WORK/.askpass"     # a 2-line script that prints $SYMPLY_BOT_TOKEN
git clone --filter=blob:none --sparse https://github.com/Emerxingx/symplycity.git
cd symplycity
git sparse-checkout set --no-cone '/*' '!/public/editions/'
git config user.name  "symplycity-bot"
git config user.email "<bot-id>+symplycity-bot@users.noreply.github.com"
node -v && npm -v && npm ci
```

**Gate 0:** `node -v` prints v22.x, and `npm ci` exits 0. If `npm ci` cannot reach the registry, **stop** and report: the egress allowlist needs `registry.npmjs.org`.

**Step 1: fetch and rebase onto `origin/main`.**

```bash
git fetch origin --prune
git switch -c feat/42-rate-card-table origin/main   # new work, branch from the latest main
# or, resuming:
git switch feat/42-rate-card-table && git rebase origin/main
```

**Gate 1:** `git rev-list --count HEAD..origin/main` prints `0`, and `git status` is clean.
- On conflicts, resolve only files in your task's scope.
- For `package-lock.json`, run `git checkout origin/main -- package-lock.json && npm install && git add package-lock.json && git rebase --continue`. Never hand-merge a lockfile.
- **Stop and comment on the issue** if a conflict touches a hot file (section 7.6).

**Step 2: push to a new feature branch.**

```bash
git add -A
git commit -m "feat(rates): render the rate card from data"   # commit-msg hook runs commitlint
git push -u origin HEAD                                      # pre-push hook: lint + typecheck (about 30 s)
```

**Gate 2:**
- Hooks pass, and the branch name matches the regex.
- The push succeeds. **No PR yet**, so no deploy happens: Netlify builds PRs and configured branches, not arbitrary pushes.
- The push is also the session's backup: VM files are ephemeral, so push at least every hour.

**Step 3: build locally.**

```bash
npm run verify          # lint, stylelint, typecheck (astro check + tsc), unit tests (vitest), content policy gates (G1-G9),
                        # production build + pagefind, size budgets, internal link check
npm run preview:smoke   # starts `astro preview` on :4321 through scripts/serve.sh (PID file), curls 12 key routes, stops it
npm run check:servers   # fails if any node/astro/vite process is listening (4321-4330, 8888); kills only PIDs this session started
```

**Gate 3:** all three exit 0. Paste the one-line `verify` summary into the PR. Budgets come from `budgets.json` (section 9).

**Step 4: deploy (preview).** There is no `gh` CLI, so the repo ships `scripts/open-pr.mjs` (Node 22 `fetch`, GitHub REST, PR template prefilled).

```bash
npm run pr:open -- --issue 42                # opens the PR: head = this branch, base = main, title = first commit subject
npm run wait:preview -- --pr <PR#>           # polls https://deploy-preview-<PR#>--symplycity.netlify.app/version.json
                                             # until sha == HEAD (timeout 10 min)
```

**Gate 4:**
- The Netlify "deploy-preview" check is green.
- `/version.json` shows this SHA.
- The preview URL is in the PR body.

**Step 5: security checks.** Coordinate with the Security engineer, who owns the rule content; the hook points below are architecture.

| Hook | Where | What runs (default set; Security finalises) | Blocks |
|---|---|---|---|
| H1 pre-commit | VM, husky + lint-staged | `secretlint` on staged files, Prettier, ESLint on staged files | the commit |
| H2 local step 5 | VM, `npm run security:local` | `npm audit --omit=dev --audit-level=high`, `secretlint "**/*"`, `lockfile-lint` (https npm registry only), a check that no `.env*` file is tracked, `check:servers` | the PR |
| H3 PR CI | GitHub Actions `security.yml` (required) | OSV-Scanner, gitleaks (PR range), Semgrep CE (JS/TS + secrets rules), npm audit, a new-dependency report | the merge |
| H4 post-preview | GitHub Actions `preview-checks.yml` (required) | header and CSP assertions against the preview, noindex present, `/admin` not linked publicly, Playwright + axe smoke | the merge |
| H5 pre-promotion | the `promote-production` workflow | re-verifies that H3 and H4 plus the `utwebqdev` E2E passed on the exact SHA; nightly OWASP ZAP baseline on `utwebqdev` | production |
| H6 post-production | the `smoke-production` job | headers, TLS, `version.json`, key pages return 200 | opens an incident issue |

Netlify's smart secret detection (Pro) also scans build output. GitHub's own code and secret scanning for private repos are paid add-ons, so the open-source tools above replace them.

**Gate 5:**
- All required checks are green.
- The PR checklist is ticked, including "no dev server left running".
- PRs labelled `security-sensitive` (they touch `netlify/`, headers, `/admin`, workflows or dependencies) need the Security reviewer's approval.
- Then **Avi approves** (CODEOWNERS) and **squash-merges**, with the PR title as a Conventional Commit. The branch is deleted automatically.

**Step 6: deploy to e2e `utwebqdev`, then production after QA sign-off.**

- **`deploy-utwebqdev.yml`** runs on push to `main`, or manually with an input SHA:
  1. If the repository variable `UTWEBQDEV_FROZEN=true` (QA is mid-test), exit.
  2. Confirm all required checks are green on the SHA.
  3. Fast-forward the pointer with `git push origin <sha>:refs/heads/utwebqdev` using a **deploy key** that is the only bypass actor on that branch.
  4. Wait until `https://utwebqdev.symplycity.com/version.json` shows the SHA.
  5. Run the **full E2E suite**: every template, every form with the test flag, `/q/` and `/go/` codes, the CMS admin loading, the noindex guard, Lighthouse CI and axe on all templates.
  6. Open or update the release issue "RC <date> <shortsha>" with the results and the QA checklist.

**Gate 6a:** E2E is green.

**Gate 6b (QA sign-off):** the QA owner works through the checklist on `utwebqdev` and adds the label `qa-approved`. Only users in the `QA_APPROVERS` repository variable count; a workflow removes the label if anyone else adds it.

- **`promote-production.yml`** (Actions → "Promote to production" → Run; the SHA defaults to the `utwebqdev` head). Run by Avi.
  1. Check that the actor is in `PROD_APPROVERS`, the SHA equals the `utwebqdev` head, the release issue for that SHA has `qa-approved`, and every check on the SHA succeeded.
  2. Fast-forward `production` to the SHA (deploy key) and tag it `prod-YYYY-MM-DD.N`.
  3. Wait until `https://www.symplycity.com/version.json` shows the SHA.
  4. Run the production smoke test (H6), ping IndexNow, and close the release issue.
- **On failure:** the workflow opens an incident issue with the rollback steps:
  1. Netlify → Deploys → the previous production deploy → "Publish deploy" (instant).
  2. Then a revert PR on `main`.

**Gate 7:** the production smoke test is green, and Avi spot-checks the changed pages.

- **`content-autopromote.yml`** (Lanes B and C): on push to `main`, if every commit in `production..main` is Lane B or C and all checks passed, it runs the `utwebqdev` deploy, a smoke-level E2E and the promotion steps without the label. Otherwise it does nothing and comments on the open release issue.

### 7.2 Branch rules (GitHub rulesets; needs GitHub Pro)

| Target | Rules |
|---|---|
| `main` | Require a PR. 1 approval. CODEOWNERS review. Dismiss stale approvals on new commits. Require conversation resolution. Required checks: `ci/verify`, `security/scan`, `preview/checks`, `commitlint`, Netlify deploy-preview. **Require the branch to be up to date before merging.** Linear history (squash only). Block force pushes and deletion. Bypass: repo admin (Avi), **for PRs only**, emergencies only, with the reason written in the PR. |
| `utwebqdev`, `production` | Restrict updates to the deploy key (bypass list). Block force pushes and deletion. Linear history. |
| `cms/**`, feature branches | No rules (they are deleted on merge) |
| Tags `prod-*` | Only the deploy key can create them. No deletion. |

GitHub's merge queue isn't available for a personal private repo, so "require up to date" plus frequent rebases is the substitute.

**CODEOWNERS (draft):**

```
# One pattern per line; later lines win.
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
/public/admin/                      @Emerxingx
```

- **Lane C paths:** Moaziz is a second owner, so Avi and Moaziz can approve each other's CMS PRs.
- **Lane B and code paths:** Avi only.
- **Bot PRs:** need a human approval.
- **Avi's own Lane B or code PRs:** a PR's author cannot approve it, so these use the admin bypass (PRs only, with the reason written in the PR), or Moaziz reviews them once he is added as an owner there.

### 7.3 PR template (`.github/PULL_REQUEST_TEMPLATE.md`, draft)

```markdown
## What and why
Closes #<issue>. <2–4 sentences>

## Lane
- [ ] A Code   - [ ] B Sensitive data (rates, seats, advertisers, offers, profiles, links)   - [ ] C Editorial content

## How to check it
Preview: https://deploy-preview-<n>--symplycity.netlify.app/<path>
Steps for the reviewer: …

## Gates
- [ ] 1 Rebased on origin/main today (`git rev-list --count HEAD..origin/main` = 0)
- [ ] 2 Branch name and commits follow the conventions
- [ ] 3 `npm run verify` passed locally: <paste summary line>
- [ ] 4 Deploy Preview is green and /version.json shows this SHA
- [ ] 5 `npm run security:local` passed; `npm run check:servers` shows no server running;
      no secrets, tokens or personal data in the diff
- [ ] Accessibility: keyboard path and focus checked on changed pages; axe shows 0 serious/critical; alt text present
- [ ] Content policy: paid items labelled; every featured person has a signed release; no home address;
      minors only with guardian consent
- [ ] ADR or docs updated if a decision changed

## New or upgraded dependencies
| package | version | why | maintained? |

## Screenshots: 360 px and 1440 px, light and dark

## Agent
Role/agent: …  Worktree: …  Files touched outside my task area: none / list
```

### 7.4 Conventional Commits

- **Types:** `feat`, `fix`, `content`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `security`, `revert`.
- **Scopes:** a city slug (`maple-meadows`) or an area (`cms`, `forms`, `rates`, `seo`, `a11y`, `links`, `infra`).
- Enforced by commitlint locally (commit-msg hook) and on the PR title in CI.
- Sveltia commit templates use `content(<collection>): …`.

### 7.5 CI jobs (GitHub Actions; about 13 min per PR, within Pro's 3,000 min/month)

| Workflow | Trigger | Jobs | Required for merge |
|---|---|---|---|
| `ci.yml` | PR, push to `main` | `verify`: setup-node 22 (npm cache), `npm ci`, lint, stylelint, typecheck, vitest, build with policy gates, budgets, link check; uploads `dist` | yes |
| `security.yml` | PR, push to `main`, weekly | OSV-Scanner, gitleaks, Semgrep CE, npm audit, lockfile-lint | yes |
| `commitlint.yml` | PR | PR title + commits | yes |
| `preview-checks.yml` | PR, after the Netlify preview | wait-for-deploy, Playwright smoke + axe on changed templates, Lighthouse CI (budgets), headers, noindex | yes |
| `lane-label.yml` | PR | classifies Lane A/B/C, adds `security-sensitive` | n/a |
| `deploy-utwebqdev.yml` | push to `main`, manual | pointer fast-forward, full E2E, release issue | n/a |
| `promote-production.yml` | manual | the checks above, pointer fast-forward, tag, smoke | n/a |
| `content-autopromote.yml` | push to `main` | lane check, then deploy and promote | n/a |
| `nightly.yml` | schedule 03:00 PT | rebuild (expires offers), external link check, ZAP baseline on `utwebqdev`, Lighthouse on production, gitleaks on full history | n/a |
| Dependabot | weekly | grouped npm + Actions updates (Lane A, so they need QA) | n/a |

### 7.6 How AI agents work in parallel without conflicts

1. **One task = one issue = one branch = one PR**, at most about 400 changed lines. At most **3 agents at once**, matching Netlify Pro's 3 concurrent builds.
2. **Separate clones or worktrees.** Agents in separate VM sessions each clone (Step 0). Agents sharing a session use `git worktree add "$WORK/wt/<branch>" -b <branch> origin/main`, each with its own `npm ci` and its own dev port (`4321 + agent#`).
3. **Hot files are serialized**, and only the platform agent (or a task that explicitly names them) edits them: `src/content.config.ts`, `astro.config.mjs`, `netlify.toml`, `package.json`, `package-lock.json`, `src/styles/tokens.css`, `.github/workflows/*`, `public/admin/config.yml`. Others request changes in their issue.
4. **Rebase before opening a PR and again before merging.** "Require up to date" enforces the second.
5. **Agents never** push to `main`, `utwebqdev` or `production` (rulesets block it), hold a Netlify token, run a deploy from the VM, or leave a server running.
6. **`AGENTS.md`** at the repo root holds: the component inventory (reuse first), the hot-file list, commands, the gates, content policy and "ask, don't guess" rules. `CLAUDE.md` points to it.

### ADR-024 Deploy mechanism: Netlify Git integration (not CLI deploys from Actions)

- **Decision.** Install the Netlify GitHub App on `Emerxingx/symplycity` only. Netlify builds previews, `main`, `utwebqdev` and `production`. Actions only verifies and moves pointers.
- **Reason.** No Netlify personal access token in GitHub secrets (Netlify PATs carry full account scope and would reach the other 4 client projects). Previews are created automatically, and the VM needs no CLI.
- **Rejected:** build once in Actions and deploy with `npx netlify-cli deploy` (stronger "same artifact" guarantee, but a high-value token in CI).
- **Mitigation for the rebuild gap:** a pinned Node version, `npm ci` with the lockfile, and `/version.json` checks on every environment.
- **What would change our mind:** a reproducibility bug between the `utwebqdev` and production builds of the same SHA. Then switch to artifact deploys with a Netlify token scoped to a dedicated team.

### ADR-025 Local workspace and OneDrive

- **Decision.**
  - **Agents never build or run git in the OneDrive folder.** The working clone lives in the VM's own filesystem (`$HOME/work/symplycity`), with blobless and sparse settings. It is ephemeral, so work is pushed at least hourly.
  - The OneDrive clone at `C:\Users\avina\OneDrive\Documents\GitHub\Symplycity` is left untouched, so **no delete permission is needed**.
  - If Avi wants a persistent Windows copy, re-clone to a non-synced folder (e.g. `C:\dev\symplycity`) and use it read-only. If an agent must ever use a mounted folder, grant delete permission once for that folder only.
  - `.gitignore`: `node_modules/`, `dist/`, `.astro/`, `.netlify/`, `.run/`, `playwright-report/`, `test-results/`, `.env*`.
  - Add to `.gitattributes`: `*.sh text eol=lf`, plus `*.pdf`, `*.woff2`, `*.webp`, `*.avif`, `*.png`, `*.jpg` as binary.
- **Reasons.**
  - OneDrive cannot exclude a folder by name, so node_modules (tens of thousands of files) would sync.
  - OneDrive can corrupt `.git` (locks, partial syncs).
  - The mounted folder leaves `.lock` files until delete permission is granted.
  - Native ext4 makes `npm ci` and builds much faster.
- **Rejected:** junctioning node_modules out of OneDrive (fragile), "Free up space" on node_modules (still syncs metadata), building on the mount.
- **What would change our mind:** the VM gaining a persistent non-synced disk. Then keep a long-lived clone there.

---

## 8. Repo layout and the first 10 scaffolding tasks

### 8.1 Folder tree

```
symplycity/
├─ AGENTS.md                      # rules for AI agents (CLAUDE.md points here)
├─ README.md  SECURITY.md
├─ astro.config.mjs  netlify.toml  tsconfig.json  package.json  package-lock.json
├─ .nvmrc  .npmrc  .editorconfig  .gitignore  .gitattributes
├─ eslint.config.js  stylelint.config.js  .prettierrc  commitlint.config.js
├─ budgets.json  lighthouserc.json  playwright.config.ts  vitest.config.ts
├─ .husky/                        # pre-commit, commit-msg, pre-push
├─ .github/
│  ├─ workflows/                  # ci, security, commitlint, preview-checks, lane-label,
│  │                              # deploy-utwebqdev, promote-production, content-autopromote, nightly
│  ├─ PULL_REQUEST_TEMPLATE.md  CODEOWNERS  dependabot.yml
│  └─ ISSUE_TEMPLATE/             # task.yml, bug.yml, release.yml, content-request.yml
├─ docs/
│  ├─ adr/                        # one file per ADR in this plan
│  └─ runbooks/                   # workflow.md, release-and-rollback.md, cms-editing.md, new-city.md, takedown.md
├─ public/
│  ├─ admin/                      # index.html (Sveltia, pinned + SRI), config.yml
│  ├─ editions/<city>/<yyyy-mm>/  # web PDFs (excluded from VM sparse checkout)
│  └─ favicon.svg  robots.txt (generated per context)
├─ netlify/
│  ├─ edge-functions/links.ts     # /q/* and /go/*
│  └─ functions/                  # submission-created.ts, newsletter-subscribe.ts, scans-rollup.ts (scheduled)
├─ scripts/                       # serve.sh, check-servers.sh, open-pr.mjs, wait-for-deploy.mjs, postbuild.mjs,
│                                 # gen-redirects.mjs, gen-qr.mjs, gen-colourways.mjs, check-budgets.mjs
├─ src/
│  ├─ content.config.ts           # Zod schemas for every collection in section 4
│  ├─ content/                    # settings/ cities/ municipalities/ communities/ zones/ editions/ stories/
│  │                              # profiles/ advertisers/ categories/ ad-positions/ rate-cards/ offers/ events/
│  │                              # listings/ video-series/ videos/ venues/ links/ pages/ team/
│  ├─ policy/                     # gates G1–G9 (pure functions, unit-tested)
│  ├─ components/
│  │  ├─ brand/                   # BrandName (seven-Y rule), Seal, Tagline, PartnerLabel
│  │  ├─ layout/                  # Header, Footer, SkipLink, Breadcrumbs, primitives
│  │  ├─ editorial/               # StoryCard, IssueContents, BuyingGuideChecklist, Byline
│  │  ├─ commerce/                # RateCard, CategoryBoard, SeatCounter, BreakEvenCalculator
│  │  ├─ place/                   # EditionLookup, ZoneMap (SVG), VenueList
│  │  ├─ media/                   # YouTubeFacade, Picture, PdfLink
│  │  └─ forms/                   # Nominate, Enquiry, Venue, Waitlist, Event, Newsletter, RedemptionReport
│  ├─ layouts/                    # Base, City, Article, Issue
│  ├─ pages/                      # routes per SEO's URL table, [title]/… getStaticPaths across cities
│  ├─ lib/                        # queries, derive (reach, seats, calendar), utm, jsonld, format (Intl), track
│  ├─ i18n/                       # en-CA.json, en-US.json
│  └─ styles/                     # tokens.css, base.css, layout.css, utilities.css (+ generated colourways)
└─ tests/
   ├─ unit/                       # policy gates, derive, utm, rates
   ├─ e2e/                        # Playwright: templates, forms, links, admin
   └─ fixtures/                   # urls.json per environment
```

### 8.2 First 10 tasks, in order

"Agent h" is agent working time including self-checks. "Avi" is founder clicks and time. Each task is one PR (except task 1), and each goes through the six steps once the pipeline exists. Tasks 2–5 go straight to `main` through PRs with Avi's review before tasks 6–7 automate the rest.

| # | Task | Depends on | Done when | Estimate |
|---|---|---|---|---|
| 1 | **Prerequisites (Avi):** upgrade Netlify to Pro, enforce MFA, auto-recharge with an alert. Buy GitHub Pro. Create the bot GitHub account, add it as a collaborator, issue a fine-grained PAT (this repo only, 90-day expiry). Invite Moaziz to GitHub and Netlify. Confirm the symplycity.com registrar. Answer the utwebqdev questions and Growth's B2 (one Calendly link) and B5 (name style). | none | all checked in the issue | Avi 60–90 min |
| 2 | **Workspace bootstrap + Astro 6 skeleton:** VM clone (Step 0), `npm ping`, test push; Astro 6 + TS strict, `.nvmrc`, `.gitignore`/`.gitattributes`, `AGENTS.md`, README, `/version.json`, a holding home page | 1 | `npm run build` passes in the VM, and the PR is merged | 2 h |
| 3 | **Quality tooling and local gates:** ESLint (astro, a11y), Prettier, Stylelint token rules, commitlint, husky + lint-staged, the `verify`, `security:local`, `check:servers`, `preview:smoke` scripts, `serve.sh` | 2 | all scripts run green on the skeleton | 2.5 h |
| 4 | **GitHub governance:** rulesets for `main`, `utwebqdev`, `production` and tags; CODEOWNERS; PR and issue templates; labels; `dependabot.yml`; deploy key; `open-pr.mjs` | 1, 3 | a test PR is blocked until its checks pass | 1.5 h + Avi 30 min (settings clicks) |
| 5 | **CI:** `ci.yml`, `security.yml`, `commitlint.yml`, `lane-label.yml` | 3, 4 | required checks appear on PRs | 3 h |
| 6 | **Netlify project:** Git integration; `netlify.toml` contexts; branch deploys `main` and `utwebqdev`; Previews-only password; form detection on; `_headers` baseline (Security); `wait-for-deploy.mjs`; `preview-checks.yml` (Playwright + axe smoke, Lighthouse CI, headers, noindex) | 4, 5 | a PR gets a protected preview and green preview checks | 4 h + Avi 20 min |
| 7 | **Promotion pipeline + walking skeleton to production:** `deploy-utwebqdev`, `promote-production`, `content-autopromote`, release issue form; Netlify DNS delegation; `www` primary; apex and `*.netlify.app` redirects; the `maplemeadows.emerxingmedia.com` alias and 301s | 6, Avi's DNS answer | the holding page is live at `www.symplycity.com` through the full pipeline, and the printed host redirects | 3.5 h + Avi 20 min (nameservers, CNAME) |
| 8 | **Design-system foundation:** tokens; colourway generator + contrast gate (G8); Montserrat via the Fonts API + system serif; BrandName (seven-Y, accessible), Seal, Tagline, PartnerLabel; layout shell (header, footer, skip link, breadcrumbs); dark mode; primitives | 3 | axe 0 issues and Lighthouse budgets met on a kitchen-sink page | 5 h |
| 9 | **Content schemas + policy gates + seed data:** every collection in section 4; gates G1–G9 with unit tests; derive helpers (reach, seats, calendar); Maple Meadows seed from the brief and prototype (rates with `confirmed` flags, categories, zones as placeholders until Avi's zone map) | 2, 3 | the build fails on each deliberately broken fixture | 6 h |
| 10 | **Sveltia CMS:** `/admin` (pinned + SRI), Netlify GitHub OAuth app, collections mirroring the schemas, editorial workflow, commit templates, media rules, an editor how-to (`docs/runbooks/cms-editing.md`), and a 30-minute walkthrough with Avi and Moaziz | 6, 9 | Moaziz changes a seat status end to end, and it reaches production through the content lane | 4 h + Avi 20 min + 30-min walkthrough |

**Total:** about 31.5 agent hours plus about 3.5 hours of founder time. With review latency, that is about 6–7 working days. Starting Dec 15, the platform is ready around Dec 22–23. The Jan 4 minimum pages (Growth 2.4) then fit in Dec 28–Jan 2 **only if** Avi clears task 1 by Dec 16 and decisions B1, B2 and B5 by Dec 21. **Next after task 10:** port the prototype's Home and Advertise views onto the components; then `/book/`, `/nominate/`, the category board, the legal pages, `/q/` (needed before the first QR is printed), and the Annual Edition venue list.

---

## 9. Performance and accessibility budgets

### ADR-027 Budgets (enforced in CI by `check-budgets.mjs` on `dist` and Lighthouse CI on previews)

| Page type | HTML (gz) | CSS (gz) | JS (gz, first-party) | Third-party JS | Fonts | Images above the fold | Total transfer |
|---|---|---|---|---|---|---|---|
| Story, guide, partner, event | ≤ 50 kB | ≤ 30 kB | ≤ 5 kB | Fathom only | ≤ 1 file, ≤ 60 kB | LCP image ≤ 120 kB (AVIF, 1× mobile) | ≤ 600 kB |
| Home, city, community, edition | ≤ 60 kB | ≤ 30 kB | ≤ 15 kB | Fathom only | ≤ 60 kB | ≤ 150 kB | ≤ 800 kB |
| Advertise (calculator, category board) | ≤ 60 kB | ≤ 30 kB | ≤ 30 kB | Fathom only | ≤ 60 kB | ≤ 100 kB | ≤ 700 kB |
| `/book/` | ≤ 30 kB | ≤ 30 kB | ≤ 10 kB | Calendly + Fathom, after first paint | ≤ 60 kB | none | own budget; LCP is the heading |
| `/search/` | ≤ 30 kB | ≤ 30 kB | Pagefind UI ≤ 80 kB, on demand | Fathom only | ≤ 60 kB | none | n/a |
| `/admin/` | excluded (private, noindex) | | | | | | |

- **Core Web Vitals targets.** Field, at p75 on mobile: **LCP ≤ 2.0 s, INP ≤ 150 ms, CLS ≤ 0.05**. Lab, in Lighthouse CI on mobile simulation: Performance ≥ 90, **Accessibility = 100**, Best Practices ≥ 95, SEO = 100.
- **Accessibility gates (WCAG 2.2 AA):**
  - axe-core: 0 serious or critical on every template.
  - Keyboard-only E2E for the nav, forms, lookup and calculator.
  - Focus never obscured (2.4.11).
  - Targets at least 24×24 px (2.5.8).
  - No dragging-only interactions (2.5.7).
  - Consistent help (3.2.6): contact and book links in the same place on every page.
  - Redundant entry (3.3.7): forms remember the city and community.
  - Reduced-motion respected.
  - Light and dark themes both pass at 360 px and 1440 px (the prototype's bar).
- **Image pipeline:**
  - Astro `<Picture>` serves AVIF + WebP at widths 360, 640, 960, 1280 and 1600, with `sizes` set per layout.
  - Width and height are always set.
  - **Only the LCP image** gets `fetchpriority="high"` and `loading="eager"`; everything else is lazy.
  - Uploads are capped at 3,000 px and 5 MB.
  - Metadata is stripped on output.
  - YouTube posters are self-hosted.
  - OG images are generated at build.

### ADR-028 Fonts

- **Decision.**
  - **Montserrat variable** (weight axis about 400–800, normal style only), self-hosted with the Astro 6 Fonts API (Fontsource provider). Subsets: latin, with latin-ext loaded through `unicode-range` only when a page needs it.
  - The **main file is preloaded**, and the Fonts API generates metric-matched fallbacks (no CLS).
  - **Long-form story body** uses a **system serif stack** (`Charter, "Bitstream Charter", "Sitka Text", Cambria, Georgia, serif`), which costs 0 kB and gives an editorial feel.
  - UI, headings, navigation and the brand all use Montserrat.
  - **Remove Poppins and Lora** and all Google Fonts requests.
- **Reasons.**
  - The brand specifies Montserrat.
  - One font file keeps fonts at 60 kB or less.
  - Self-hosting avoids sending readers' IPs to Google (SEO challenge 6).
- **Rejected:**
  - Keeping Poppins/Lora (off-brand).
  - Montserrat for body text too (wide letterforms tire readers in long stories).
  - A second web serif such as Lora (+40–60 kB for marginal gain).
- **What would change our mind:** brand/CMO requiring a specific serif. If so, add one variable serif file and raise the font budget to 120 kB.
- **Brand implementation notes:**
  - `BrandName` renders the name in mixed case in the HTML and applies caps with CSS (SEO challenge 1).
  - The seven accent Y's are wrapped in an `aria-hidden` visual span, with a visually hidden plain-text name beside it, so screen readers don't spell the word letter by letter.

---

## 10. Challenges for other roles

**Security engineer**
- **S1. Bot credential in an ephemeral VM.** Agents must push from the VM, and the only practical credential is a fine-grained PAT (this repo only; contents, PRs, issues and actions write; 90-day expiry) for a bot account. Decide how it reaches each session (a file in a dedicated, non-synced connected folder vs. pasted per session) and how it is rotated.
- **S2. The CMS OAuth `repo` scope** reaches every private repo the editor can access. Decide whether Avi edits from a separate content-only GitHub account. Lock `/admin` with a strict CSP and SRI.
- **S3. MFA is not enforced** on the Netlify team (verified today). Enforce it, and require GitHub 2FA for all collaborators.
- **S4.** The redirect service is the highest-value target (Growth agrees). Review the allow-list, the register-integrity gate (G7) and who can merge Lane B.
- **S5.** Own the content of hooks H1–H6. I fixed the hook points and tools only. Confirm the no-mail DNS records and HSTS preload timing.

**PM**
- **P1.** `context.md` says the Netlify team plan is `nf_team_dev`. The team is actually on **Free**, which changes cost and schedule: task 1 is a hard blocker for any real content.
- **P2.** `maplemeadows.emerxingmedia.com` is printed and dead. The walking skeleton (task 7) fixes it. Until then, use Growth's bridge redirect. Prioritise task 7 ahead of feature pages.
- **P3.** The Jan 4 date holds only if task 1 is done by Dec 16 and decisions B1, B2 and B5 by Dec 21. Please put owners and dates on those.
- **P4.** "e2e utwebqdev": the questions in ADR-021 need answers before task 7, but my default design does not block Jan 4.

**SEO specialist and Growth (a conflict to settle in round 2)**
- **SG1. Root campaign pages vs city-scoped pages.**
  - Growth puts `/founders`, `/book` and `/nominate` at the root. SEO puts `/{title}/nominate/` and `/{title}/advertise/` under the city.
  - **My position:** canonical pages are city-scoped (they scale to Langley and Coquitlam). Root short paths are **registered vanity links** in the same register as `/q/`: a 301 while there is one city, and a city chooser later.
  - The exception is `/book/`, which stays a real series-level page with a `?city=` parameter, because it is one Calendly event.
  - The architecture supports either choice, but print needs the answer before the first QR code goes out.
- **SG2.** SEO wants offers only on listing pages, and Growth's offer QR codes go to "the offer card". I resolved this as a listing-page anchor (`#offer-{code}`). Confirm this is acceptable for both.

**CMO and brand**
- **C1.** The name style (B5) is needed by Dec 21. It drives `Settings.series_name`, schema.org, title tags, OG templates and the `BrandName` component.
- **C2.** Montserrat plus a system serif for story body. Push back now if a branded serif is required.
- **C3. Contrast:** red #CF1F2E on navy #0E1B2E is about 3.2:1, so the accent Y on navy works **only at large sizes** (at least 24 px, or 18.7 px bold). Small text on navy needs a lighter accent tint. The build gate (G8) enforces this per colourway. Also settle #CF1F2E vs #B3261E (Growth raised it).

**Reviewer and legal**
- **R1.** The paid-label wording ("Partner content" vs "Sponsored feature") becomes a fixed component. Give final wording and the disclosure line for paid cover packages (G2).
- **R2.** The release schema has scopes print/web/social/video/search. Confirm the release document grants exactly these, plus the AI-training position (SEO D14), so G1 means something.
- **R3.** Netlify Forms stores data in the US. Confirm that the privacy notice wording and 12-month retention satisfy BC PIPA.

**QA**
- **Q1.** You own the `utwebqdev` checklist (release issue template) and the E2E suites. Define what "QA sign-off" covers for Lane A, and agree the test-flag convention for form submissions.
- **Q2.** Please add tests for G1–G9 with deliberately broken fixtures. A gate that never fails is untested.

**Social media manager and video strategist**
- **V1.** The YouTube structure (one channel with city playlists, per SEO) affects the Video Series model. The model supports both, but `City.youtube` needs the decision.
- **V2.** Use the UTM convention from Growth 5.5 only. The link register derives UTMs, and hand-typed UTMs in posts will break reports.

**Researcher**
- **RS1.** Verify Sveltia's editorial workflow plus Netlify GitHub OAuth end to end on a scratch repo before task 10. My source is a Nov 4, 2026 tutorial; the official docs page was blocked today.
- **RS2.** Confirm the registrar for symplycity.com, and whether any email or services exist on it, before the nameserver move.

**Developer**
- **D1.** Hold the line on ADR-002. Any raw hex value or px spacing outside `tokens.css` is a failing build, not a review comment.
- **D2.** Forms must be static HTML (ADR-011), and every new route needs a fixture URL in `tests/fixtures/urls.json`, or the a11y and performance jobs will skip it.

---

## 11. Consolidated questions for Avi

1. The nine utwebqdev questions (ADR-021).
2. OK to spend about US$24/month (Netlify Pro + GitHub Pro), plus Fathom per Growth?
3. Who is the registrar for symplycity.com, and does anything else (email, forwarding) run on it today?
4. Which paths, if any, are printed after `maplemeadows.emerxingmedia.com/`? Are there any Albion Life URLs that need redirects?
5. Which address should confirmation emails come from (e.g. `hello@symplycity.com` vs `info@emerxing.com`)? Hostinger needs a mailbox for SMTP.
6. Moaziz's GitHub username (for the CMS and CODEOWNERS).
7. Can the VM's Node be upgraded to 24 by March 2027?

---

## Sources (checked Dec 13, 2026; paraphrased)

- Netlify: [pricing](https://netlify.com/pricing.md); [credit-based plans](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/); [April 2026 pricing update](https://www.netlify.com/changelog/2026-04-14-pricing-updates-april-2026/); [paused projects](https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/); [password protection](https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/); [domains for branch deploys](https://docs.netlify.com/manage/domains/manage-domains/manage-domains-for-branch-deploys/); [Forms spam filters](https://docs.netlify.com/manage/forms/spam-filters/); [Forms upload limit (forum)](https://answers.netlify.com/t/file-upload-limits-on-forms/136798); [Astro 6 on Netlify](https://netlify.com/changelog/2026-03-10-astro-6/); [Identity reversal (forum)](https://answers.netlify.com/t/netlify-identity-is-staying-feb-2026-reversal-what-changed-whos-affected-and-how-to-proceed/162733).
- GitHub: [plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans); [protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches); [deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments).
- Astro: [Astro 6](https://astro.build/blog/astro-6); [joining Cloudflare](https://astro.build/blog/joining-cloudflare/); [Cloudflare press release](https://www.cloudflare.com/press/press-releases/2026/cloudflare-acquires-astro-to-accelerate-the-future-of-high-performance-web-development/).
- Alternatives: [Next.js blog](https://nextjs.org/blog); [Eleventy 4 alpha](https://newreleases.io/project/npm/@11ty/eleventy/release/4.0.0-alpha.9); [Tailwind 4.3](https://tailwindcss.com/blog/tailwindcss-v4-3); [Vercel Hobby](https://vercel.com/docs/plans/hobby); [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines).
- CMS: [Sveltia README](https://raw.githubusercontent.com/sveltia/sveltia-cms/main/README.md); [sveltia-cms-auth](https://www.github.com/sveltia/sveltia-cms-auth); [Sveltia release v0.224.0](https://newreleases.io/project/github/sveltia/sveltia-cms/release/v0.224.0); [Sveltia + Astro guide (Hostsmith)](https://hostsmith.net/blog/sveltia-cms-astro/); [Keystatic review](https://makerstack.co/reviews/keystatic-review/); [Sanity pricing](https://www.sanity.io/pricing); [Storyblok pricing](https://storyblok.com/pricing); [Tina pricing](https://tina.io/pricing).
- Other: [Pagefind 1.5.2 dependency PR](https://codeberg.org/Codeberg/Documentation/pulls/840); [Plausible plans](https://plausible.io/docs/subscription-plans) (considered; Growth chose Fathom).
- Blocked: `https://sveltiacms.app/en/docs/workflows` (permission request timed out).
- Account facts: Netlify API (read-only: team plan, projects, MFA, forms) and GitHub API (read-only: repo visibility and owner type), queried Dec 13, 2026.
