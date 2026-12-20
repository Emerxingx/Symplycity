# AGENTS.md: working on symplycity.com

The source of truth is `docs/HANDOFF.md` (handoff v2). This file is the short version for agents.

## Ask, don't guess
- Implement one backlog row at a time, in the order of HANDOFF §9.4, only when Avi has authorized it.
- Ask Avi before any account, billing, DNS or registrar change, and before acting on an open decision (§9.1).
- If a fact, price, figure or name isn't in the repo or the handoff, ask. Never invent it.

## Hard rules
1. Never build or run git inside OneDrive. Work in a non-synced clone (e.g. `C:\dev\symplycity`).
2. Never push to `main`, `utwebqdev` or `production`. One row = one issue = one branch = one PR (≤ about 400 changed lines).
3. Never deploy from a machine. The main site deploys from GitHub Actions to GoDaddy over FTPS (ADR-0003); FTP passwords live only in GitHub environment secrets. No Netlify tokens anywhere.
4. Never leave a dev or preview server running; stop it and prove it (`npm run check:servers`, from P-03).
5. No secrets, tokens, passwords or `.env` files in the repo, OneDrive, build output or chat.
6. No placeholders, "[TO CONFIRM]", struck-through prices, "$299 value", impression numbers, or frequency/copies claims that contradict decision B1. Rate-card prices never appear on the site, even confirmed: it says "Ask us"; prices are for presentations only (Avi, 2026-12-14; G5 enforces it).
7. No GA4, GTM, Meta Pixel, reCAPTCHA, Instagram/Facebook embeds, Calendly `widget.js`, runtime-CDN scripts or Google Fonts.
8. No field that can hold a featured person's home address, phone or email. No person without a signed release; minors need guardian consent. No uploads on public forms in phase 1. Fixtures never use real residents.
9. Time: never call `new Date()` / `Date.now()` outside `now()` in `src/lib/now.ts`; `SYMPLY_NOW` freezes it (never in production).
10. Wording: "Stories", never "News".

## Media (directive Sections 27-42)
Read `docs/design/MEDIA-PRODUCTION-STANDARDS.md` before touching an image, video or cover. Edit photos only with
`scripts/media/enhance.mjs` from masters outside the repo; never filter blindly; no panoramas in tall frames; never
fabricate or crop covers; `sizes` states the real displayed size. Run `npm run build && npm run media:qa`, and look at
the rendered page: automated passes are not art-direction approval.

## Commands
| Command | What it does |
|---|---|
| `npm ci --ignore-scripts && npm run rebuild:allowed` | Install (`.npmrc` also sets `ignore-scripts`). `rebuild:allowed` is the allowlist of packages whose install scripts may run; as of Astro 7.5.1 none need one (sharp ships prebuilt binaries), so it is effectively a no-op. Add a package only with a reviewed reason. |
| `npm run build` | Static build to `dist/` |
| `npm run check` | `astro check` + `tsc --noEmit` |
| `npm test` | Vitest: unit tests and the G1–G9 gate fixtures (each broken fixture must fail with its gate, each near-miss must pass). |
| `npm run dev` / `npm run preview` | Local servers on :4321. **Stop them when done.** |
| `npm run hooks:install` | Once per clone: turns on the git hooks (pre-commit: lint-staged; commit-msg: commitlint; pre-push: branch-name check). `ignore-scripts` stops npm doing this for you. |
| `npm run verify` | ESLint, Stylelint, Prettier check, type check, tests, build (the build runs the gates). Must pass before every PR. |
| `npm run preview:smoke` | After a build: starts preview, checks the key routes, stops its own server, then runs `check:servers`. |
| `npm run check:servers` | Fails if anything listens on 4321-4330 or 8888, and names the PID. Never kills; stop only what you started. |
| `npm run check:branch` | Checks the branch name against the rule below. |
| `npm run security:local` | Step 3 security gate, static stage (S0–S5): preconditions, supply chain, secrets, grep rules, a `DEPLOY_TARGET=preview` build and its output checks, no dev server. Needs a committed, rebased tree. Exit 0 pass, 1 fail, 2 error. |
| `npm run security:probe -- --url <preview> --target preview` | Step 5 live probes (S6) against a deployed preview; the preview credential comes from `GATE_PREVIEW_AUTH` in the environment. |
| `npm run test:security` | Tests for the gate (seeded violations, fake protected preview). |
| `npm run format` | Rewrites code with Prettier (docs and Markdown are not touched). |

Lint rules that bite: no `new Date()`, `Date()` or `Date.now()` in `src/` outside `src/lib/now.ts` (RC10; `scripts/` is exempt); colours in CSS only via
custom properties (no hex, named colours or rgb()/hsl() outside `src/styles/tokens.css`), no `px` spacing (Stylelint). jsx-a11y is off until it supports ESLint 10 (ADR-0002).

P-03 adds `verify`, `preview:smoke`, `check:servers`; S-02 adds `security:local`, `security:probe` and `test:security`.

## Node
Node 22 (`.nvmrc`); engines `>=22.23.4 <25` (Astro 7's minimum). Node 24 by Mar 31, 2027 (P-10).

## Hot files (changed only by the row that names them)
`src/content.config.ts`, `astro.config.mjs`, `netlify.toml`, `package.json`, `package-lock.json`,
`src/styles/tokens.css`, `.github/workflows/*`, the CMS `config.yml`.

## Branches and commits
- Branch: `^(feat|fix|content|chore|docs|refactor|perf|test|ci|build|security|revert)\/[0-9]+-[a-z0-9-]{3,40}$`, or `cms/…`, `dependabot/…`.
- Conventional Commits; scopes are a city slug or `cms forms rates seo a11y links infra`.

## Lanes
A code (Avi approves; QA sign-off; Jan 4–Feb 12 Tue/Thu trains only) · B sensitive data
(`src/content/{rate-cards,categories,advertisers,offers,profiles,links}`) · C editorial. A PR touches one lane only.

## Component inventory
None yet. P-07 adds the design system (BrandName, Seal, Tagline, PartnerLabel, layout shell).

## Content policy and gates
Policy gates G1–G9 (HANDOFF §8.4) live in `src/policy/` and run inside `astro build` (content before,
`dist/` after): consent, paid label, no home address, alt text, rates confirmed and no placeholders,
offers confirmed, link register, contrast, noindex/clock. A failure names its gate. Schemas are in
`src/lib/schemas.ts`, derived numbers (lead offer, seats, delivery months, link UTMs) in `src/lib/derive.ts`.
Every gate has a broken and a near-miss fixture in `tests/fixtures/gates/`; `npm test` runs them.

## CI (P-04)
Every PR runs `ci` (verify + smoke), `security` (npm audit, lockfile-lint, osv-scanner, gitleaks, zizmor;
plus `build-output`, which runs `test:security` and the `security:local` gate from S-02),
`commitlint` (PR title + commits) and `lane-label`. Actions are pinned to commit SHAs and run with a
read-only token; downloaded binaries are checksum-verified. Known advisories live in `osv-scanner.toml`
with a reason and an expiry date. GitHub settings that files can't set: `docs/github-settings.md`.

## Page, wording and preview rules (owner directives, Dec 17 2026)
Every agent follows these; CLAUDE.md and `docs/design/GLOBAL-DESIGN-SYSTEM.md` carry the detail.
- Visible changes appear in the owner preview `http://127.0.0.1:4322/` at the next checkpoint, are rendered at 1440/820/390 and inspected; builds and tests do not close a visual requirement. Never stop or replace the 4322 listener; test on other ports and stop only processes you started, by pid.
- Public text names British Columbia and Canada only, makes no "first" claims, shows no rates, and invents no fees, territories, training, guarantees or timelines. `scripts/dist-audit.mjs` rule `wording` enforces part of this.
- New compositions use owned originals or approved covers; `stock-preview` and `magazine-preview` assets are preview-only.
- A form may say "received" only after the handler stored or mailed the message. The primary navigation (Magazines, Communities, Advertise, Publish, About, Search and one red Contact action, with a Menu button below 76em; owner directive SC-NAV-28 supersedes SC-NAV-01), the footer, social links and settings are data (`src/data/navigation.json`, `src/data/social.json`, `src/content/settings`) editable in the CMS (owner only); do not hard-code them again.
- Before reporting a CMS change as working, load the real admin (`npm run cms:local`) once: unit tests did not catch a config the admin rejected.
