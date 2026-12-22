# Production readiness: gates, forms, CMS and hosting checklist

Status: written 2026-12-21 from the repository at `622d1f1` on `test/0-360-verify` (SC-PRODUCTION-READY-01). **Nothing here
publishes, pushes, deploys or touches an account.** Items marked NOT PROVEN have no evidence yet. This is a working
checklist for Codex and the owner, not a certification.

## 1. Gate results on the development tip (first failing gate first)

| Gate | Result | Owner | Note |
| --- | --- | --- | --- |
| `DEPLOY_TARGET=production npm run build` | **FAIL** at static paths | Owner / Codex (media approvals) | `stock-preview/stock-home-makers-together.jpg` is an unapproved preview asset (`src/lib/placeholder.ts`). `src/content/home/home.json` alone references 15 `stock-preview`, 4 `magazine-preview` and 1 `dev-placeholder` assets. The development tip cannot produce a production dist; only a release-scoped tree can. Not fixable in code without bypassing the rule. |
| `eslint . --max-warnings=0` | **FAIL** (5 errors) | CD | All `no-control-regex` in `scripts/dist-audit.mjs` lines 267-274, pre-existing. Needs a reviewed targeted change; not suppressed. |
| `stylelint` | pass after fix | CD | `src/components/FollowUs.astro` flex-flow shorthand fixed. |
| `prettier --check .` | 3 listed files + `HeroMedia.astro` still flagged | CD / owner | `HeroMedia.astro` is the hero video component: not touched. `public/site.webmanifest` and `scripts/media/annual-promo*.mjs` flagged but unchanged by `--write` (line endings?). |
| `tsc --noEmit`, `astro check` | pass (0 errors) | CD | |
| `vitest` unit suite | pass (1364) | CD | Build-spawning tests can flake under memory load. |
| Preview-target `npm run build` | pass, 48 pages, dist gates passed on 70 files | CD | |
| `scripts/dist-audit.mjs` on that dist | **FAIL** 63 errors, most from the non-production build | CD | Fixed in `622d1f1`: footer address class (`mailing-address`, 47 pages) and the `/faq/` FAQPage JSON-LD. Remaining: client-JS caps (`nav.js` 13190 B vs 6 kB, `rail.js` 15263 B vs 13 kB, `search.js` 4113 B vs 4 kB), dev-only candidate routes (`release-candidate`) that only exist in non-production builds (canonical, js allowlist, `/search-index-release.json`), image budgets (below). Must be re-run on a production dist. |
| `scripts/media/qa.mjs` | **FAIL** | CD / owner | Image budgets: Maple Meadows 2027 promo cover WebP 311 KB at 800 px (cover budget 200 KB), 1127 KB at 1600 px (hero budget 500 KB); `pitt-meadows-autumn-trees` 726 KB hero. "Grew past bounded-exception ceiling": the cover regeneration enlarged the file. |
| Link crawl, sitemap check, responsive/Playwright suites, `security:local`, `test:security` | **NOT RUN** | CD | Free memory about 1 GB; run serially when memory allows. |

### Release-safe candidate route matrix (base 14 + 12)

Base 14 (protected release `7da11f6`, unchanged): `/`, `/about/`, `/about/standards/`, `/accessibility/`, `/advertise/`,
`/advertise/thanks/`, `/albion-life/`, `/book/`, `/contact/`, `/links/`, `/maple-meadows/`, `/maple-meadows/advertise/`,
`/maple-meadows/advertise/thanks/`, `/404.html`.

The 12 candidates (SC-1600-READINESS): `/magazines/`, `/communities/`, `/become-a-publisher/`, `/search/`, `/mission-and-vision/`,
`/faq/`, `/albion-life/2026-10/`, `/albion-life/2026-11/`, `/enquiry/saved/`, `/enquiry/thanks/`, `/langley/advertise/thanks/`,
`/coquitlam/advertise/thanks/`. `RELEASE_PATHS` in `src/lib/release-scope.ts` currently holds the 11 release routes plus
`/magazines/`, `/communities/`, `/become-a-publisher/`; the others are not in scope yet.

Blockers per candidate: every candidate that shows a cover, the rail, a photo slot or `home.json` media is blocked until those
assets are approved and moved out of `stock-preview/`, `magazine-preview/`, `dev-placeholder/` (rights register and owner
decision). Pages with no preview media (the four enquiry/thanks pages, FAQ, Mission, Search) are the most likely to pass a
production build once assembled on a release-scoped tree. NOT BUILT: I have not assembled or built a 14 + 12 production tree.

## 2. Forms to handlers (source map; nothing sent)

| Form (component, pages) | Posts to | Recipient | After |
| --- | --- | --- | --- |
| `LeadForm` on `/advertise/`, `/maple-meadows/advertise/` (and city advertise pages) | `/api/lead.php` (`public/api/lead.php`, `_lead_lib.php`) | `LEAD_HQ_EMAIL` = `info@emerxing.com`; route table written at deploy by `scripts/write-lead-routes.mjs`; no publisher Cc | redirect to `/advertise/thanks/` or `/<city>/advertise/thanks/`; token-bound `lead_ok` cookie read by `lead-thanks.js` |
| `EnquiryForm` on `/contact/`, `/become-a-publisher/` | `/api/enquiry.php` **only when `ENQUIRY_HANDLER_VERIFIED=yes` at build**; otherwise the form returns to its own page and does not submit (`src/lib/enquiry-gate.ts`) | `ENQ_HQ_EMAIL` = `info@emerxing.com` | `/enquiry/thanks/` (mailed or stored), `/enquiry/saved/` (stored, mail refused, queued in `outbox/` for `server/enquiry-retry.php`), error page (neither) |
| Search form | client-side only (`/js/search.js`) | n/a | n/a |

Evidence that exists: unit tests on recipients, thanks-token logic, booking routing, the saved and thanks wording, the form
design system (`recipient-contract`, `lead-thanks`, `enquiry-delivery`, `booking-routing`). **NOT PROVEN:** any PHP execution.
PHP is not installed in this environment; `scripts/security/lead-handler.test.mjs` needs PHP; `enquiry.php` states in its own
header that it is "written without a PHP runtime; NOT YET TESTED". The isolated `mail_transport` modes (`file`, `fail`) in
`config.php` exist to prove success and failure without live mail; they need a PHP-enabled run (CI or another machine) and a
GoDaddy-side mail test (SPF/DKIM, sender, delivery to `info@emerxing.com`). Decision needed: whether `ENQUIRY_HANDLER_VERIFIED`
stays `no` for the first release (then Contact and Become a Publisher show no working form).

## 3. CMS

- `npm run build:cms` builds Sveltia CMS 5.8.0 into `dist-cms/` (integrity verified) and ran successfully today; `cms-drift.test.ts`
  (3 tests) confirms the generated config equals the source `cms/config.mjs`; `cms-config` and `cms-scope` unit tests cover field
  parity with the Zod schemas and per-city editing scope.
- `cms/config.mjs` sets backend repo/branch `main` and `publish_mode: editorial_workflow` with `direct_publish: false`, so edits
  go through a pull request. Today's removals (Publishing Model, Stories hub) were mirrored into the CMS config.
- NOT PROVEN: a signed-in editor session, an actual editorial-workflow pull request, or review of one. No signed-in evidence
  exists in this environment (no accounts or credentials used). Gap list: GitHub OAuth app and editor accounts, who reviews PRs,
  the CODEOWNERS or branch-protection setting for `main`, and a rehearsal of publishing one small change end to end.

## 4. Hosting and release checklist (GitHub Actions to GoDaddy)

Workflow `.github/workflows/deploy.yml`: build with gates, write `.htaccess` and the lead route table, upload `dist/` over FTPS
to one isolated folder per environment (separate FTP account `deploy@symplycity.com` for production, `deploy@staging.symplycity.com`
for staging), check `version.json` shows the commit, run the live smoke check for production. The FTP password is an environment
secret that only the owner enters.

Before the first production run (all owner or Codex unless stated):

1. [ ] Decide the release content: protected 14 only, or 14 + chosen candidates on a release branch (needs cleared media; section 1).
2. [ ] Open the PR from the release branch to `main` (none exists today for `7da11f6`); CI (`ci.yml`, `security.yml`, `commitlint.yml`) must run green.
3. [ ] Confirm the GoDaddy production folder for `symplycity.com` is isolated (the FTP account cannot see other sites) and the staging account is separate; verify directory permissions and that `~/symplycity-private/` (enquiries, `config.php`, rate-limit files) is outside the web root.
4. [ ] Enter `FTP_PASSWORD` in the `production` and `staging` environments (owner only). Never in the repo.
5. [ ] Run the workflow for `staging` first; verify `version.json`, `.htaccess` redirects, HTTPS, 404 page, security headers.
6. [ ] Mail: set `config.php` (salt, `mail_transport`), send a staging test through `/api/lead.php` and `/api/enquiry.php` to a test inbox, then prove the failure path with `mail_transport = fail` and the retry cron (`server/enquiry-retry.php`). Confirm SPF/DKIM/DMARC for the sending domain.
7. [ ] Backup before release (see `docs/runbooks/backup-restore-release-rollback.md`): mirror clone, previous upload archive, copy of `~/symplycity-private/`. **Rehearse one restore.** NOT PROVEN today.
8. [ ] Rollback: re-run the workflow with the previous commit (`ROLLBACK_SHA`, must be on `main`); rehearse on staging. NOT PROVEN.
9. [ ] Run the live smoke check and `security:probe` against staging, then production after approval.
10. [ ] Production dispatch from `main` only, through the `production` environment approval. No DNS change until the owner approves; both domains currently serve the "Launching soon" page.

Open decisions: the unapplied lead-thanks token patch for the release branch, the B1 wording on About and Publisher, rights and
attribution before any licensed media goes public (the retired credits page no longer carries attribution), and the media
QA budget failures.
