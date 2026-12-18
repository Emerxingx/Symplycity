# Post-launch operability audit and plan (owner directive, Dec 17, 2026)

Directive: "MANDATORY POST-LAUNCH OPERABILITY, CMS, PAGE MANAGEMENT AND MULTI-CITY EXPANSION ARCHITECTURE" (19 sections plus final acceptance).
This file is the section-by-section classification. It builds on `CAPABILITY-AUDIT-2026-12-17.md` (CMS) and ADR-0003 and ADR-0004.
Evidence is source and unit tests plus one real load of the admin sign-in screen. **Nothing below was demonstrated through a signed-in admin, a database, a portal or a deployed environment.** Nothing is production-ready.

Classes: OPERATIONAL (works and was checked), PARTIAL, FRONTEND DEMO (screens on fixture data), PLANNED (design only), NOT IMPLEMENTED, BLOCKED (needs an owner decision, account, money or an environment).

## Headline for the owner
The public website is a static site. Content lives in files in the Git repository. Today the only way to change the live site is: edit in the CMS (Sveltia) or in code, review a change request on GitHub, then run a deploy. That path needs GitHub accounts and the hosted CMS address, neither of which exists yet. So **the requirement "the owner never depends on GitHub, terminals or developers" is NOT met today.** Closing it needs (a) a hosted CMS sign-in the owner can use, (b) a one-click publish path, and (c) for users, roles, portals and enquiry management, a real backend. ADR-0004 already chose the free route for (c): PHP 8.4 and MySQL on the existing hosting plan (Laravel 12 with Filament 4). It has not been started, and it needs the owner's go-ahead because it adds accounts, personal data in Canada-or-US storage, and ongoing work.

## 02/03 CMS and page management
| Capability | Class | Evidence and gap |
|---|---|---|
| Admin configuration (Sveltia, GitHub backend, review workflow) | PARTIAL | `cms/config.mjs` builds `dist-cms/config.yml`; the real admin loads and shows its sign-in. No hosted copy; no signed-in edit demonstrated. |
| Edit homepage content, banners, CMS block pages | PARTIAL | Collections exist and are schema-checked. Not exercised through the admin. |
| Edit About, Advertise, Contact, Mission and Vision, Publisher copy | NOT IMPLEMENTED | Coded pages. Needs copy moved into CMS entries. |
| Create a page | PARTIAL | CMS block pages only, from a list of approved blocks. |
| Duplicate a page | NOT IMPLEMENTED | Sveltia can duplicate an entry; not enabled and untested. |
| Unpublish or delete | PARTIAL | Pages have a draft status; delete is a Git change. Untested. |
| Schedule | NOT IMPLEMENTED | Only banner dates. A static site also needs a timed rebuild to publish on schedule. |
| Draft, preview, approval | PARTIAL | Review workflow is configured. Preview not run; "Ready" approval needs a second GitHub user. |
| Revision history and rollback | PARTIAL | Git history, and `deploy.yml` can redeploy an earlier commit. No owner-friendly restore screen. |
| Navigation, footer, social, settings, team | PARTIAL | Now data and CMS collections (owner only). Unit-tested; not edited in a live admin. |
| SEO and metadata | PARTIAL | CMS pages only. Coded pages use `seo.ts`. No answer-engine fields. |
| Permissions | PARTIAL | Owner-only scope check in CI (`check-cms-scope.mjs`). Repository-wide write for editors; no per-city enforcement in the CMS (ADR-0004). |

## 04/05 Page builder and templates
| Capability | Class | Evidence and gap |
|---|---|---|
| Structured component builder | PARTIAL | CMS block pages use a typed block list with drag reorder (Sveltia list). Approved blocks only; no arbitrary HTML. Reorder not demonstrated. |
| Visual responsive preview | NOT IMPLEMENTED | Sveltia previews are not wired to the site styles. Real preview = the staging build. |
| Templates: corporate, commercial, publisher, city, community, edition, article, profile, event, video, campaign, FAQ, contact | PARTIAL | Corporate, commercial, publisher, FAQ, contact, city and edition pages exist as coded templates; articles, profiles, events, video and campaign are not templates yet. See `PAGE-ARCHITECTURE-INVENTORY-2026-12-17.md`. |
| New pages inherit nav, brand, accessibility and SEO | OPERATIONAL (CMS block pages) | Shared layout; build gates (titles, descriptions, canonical, axe tests). |
| Protect branding and owner-approved components | PARTIAL | Brand and layout are code; the CMS exposes no brand fields. Block set is a closed list. |

## 06/07 Cities and editions
| Capability | Class | Evidence and gap |
|---|---|---|
| Create a city through the CMS | NOT IMPLEMENTED | `npm run new-city` (command line) then a pull request. No `cities` collection. |
| City data (routing, status) | PARTIAL | `src/content/cities/*.json`, validated; not editable in the CMS. |
| Editions: cover, month, type, status, links | PARTIAL | Homepage rail editions editable. |
| PDF upload, digital reader, associated articles and advertisers | NOT IMPLEMENTED | The reader reads a development fixture. Rights decisions on real issues are open (ITD-D01). |
| Editions automatically feed gallery, rail, directory, archive, search | PARTIAL | Rail and archive read the same data; search index is built from code lists. Not generalised to new cities. |
| Release scheduling, unpublish, archives | NOT IMPLEMENTED | |

## 08/09/10 Head Office, publisher and advertiser portals
| Capability | Class | Evidence and gap |
|---|---|---|
| Authenticated Head Office admin, users, roles, audit log, reporting | NOT IMPLEMENTED | No application, no database. ADR-0004 plans Laravel and Filament. |
| Publisher portal with per-publication isolation | FRONTEND DEMO | `/portal-preview/*` on fixture data, dev-only, no login. |
| Advertiser portal (campaigns, artwork, invoices, payments) | FRONTEND DEMO | Same. No contracts, billing or payments exist. |
| Commercial enquiry management | PARTIAL | Handlers `lead.php` and `enquiry.php` store files and email. Not run (no PHP here). No inbox or status screen. |
| Sign-in pages | Out by owner decision until portals are integrated. | |

## 11 Digital asset management
PARTIAL. Originals live outside the repo; website derivatives are generated by the media scripts; `docs/media/register.csv` records rights; the CMS image widget holds alt text, credit and focus point. No media library screen with versions, approval states, audio, PDFs or permissions. Originals are preserved (never modified).

## 12 Hosting and deployment
- Current plan (ADR-0003): GoDaddy shared hosting, static files plus PHP. `deploy.yml` uploads over FTPS; `main` goes to staging, production is a manual, approved run. ADR-0003 defines staging.symplycity.com (noindex, Basic Auth) and symplycity.com as separate cPanel sites with separate FTP accounts. I have not checked that either exists or works.
- ADR-0004 facts: the plan has 1 CPU and 1 GB RAM, so a Node-based CMS is not viable. PHP 8.4 and MySQL are available at no extra cost. The server is in the US (privacy notice must say so; public pages must still say only "British Columbia and Canada" where we describe our territory).
- PLANNED, not built: a Laravel and Filament admin on the same plan for users, roles, enquiries, advertisers and audit. Alternatives (paid CMS tiers, other hosts) are listed with costs in ADR-0004. **No purchase or deploy has been made or will be made without the owner.**
- Backups, disaster recovery, CDN, monitoring: `uptime.yml` checks the site. No backup or restore procedure has been written or tested. NOT IMPLEMENTED.

## 13/14/15 Workflow, integrations, security
| Area | Class | Evidence |
|---|---|---|
| Version control, branches, commit and branch rules, CI gates, security gate, unit and browser tests | OPERATIONAL | `.github/workflows`, commitlint, branch-name check, 926 unit and 331 browser tests (Dec 17). |
| Independent Codex audit | OPERATIONAL (process) | `C:\dev\symplycity-planning\coordination`. |
| Staging deploy, owner approval, production deploy, rollback | PARTIAL | Workflow exists; never run in this session (no deploys allowed). Rollback by commit. |
| Database migrations | NOT IMPLEMENTED | No database. |
| Social accounts | PARTIAL | Register and data file exist; account access and posting are separate owner steps. |
| Email, forms | PARTIAL | PHP `mail()` on the host; untested. |
| GoHighLevel, payments, analytics, flipbook reader, media storage | PLANNED/NOT IMPLEMENTED | No integration code. No paid or live service activated. Site policy: no Google Analytics. |
| Owner-controlled hosting, repository, accounts | BLOCKED (owner) | Ownership of the repo, hosting and accounts must be confirmed by the owner. |
| Role-based access enforced by a backend | NOT IMPLEMENTED | The only enforced rule is CI scope on Git changes. Portal screens do not enforce anything. |
| Exports and restore | PARTIAL | Content is files in Git (full export by cloning). No database, so none to export. Restore drill not done. |

## 16 Mandatory demonstrations (none may be claimed without a real run)
| # | Demonstration | Status | What is needed |
|---|---|---|---|
| 1 | Create a corporate page in the CMS | NOT DEMONSTRATED | Signed-in admin (hosted or local with a folder picker). |
| 2 | Edit an existing corporate page | NOT DEMONSTRATED | Same; About and similar pages are coded, so only CMS pages qualify today. |
| 3 | Reorder components | NOT DEMONSTRATED | Same. |
| 4 | Upload and replace a photograph | NOT DEMONSTRATED | Same, plus the register row rule. |
| 5 | Create a city publication | NOT POSSIBLE in the CMS | Needs a `cities` collection; today it is a command. |
| 6 | Create a monthly edition | NOT DEMONSTRATED | Rail editions only; no edition page or PDF. |
| 7 | Publish to public preview | NOT DEMONSTRATED | A preview or staging site. |
| 8 | Showcase updates automatically | PARTIAL | Rail reads the data; show with a test edition. |
| 9 | Create and publish an article | NOT POSSIBLE | No articles collection or public route. |
| 10 | Configure verified social links | NOT DEMONSTRATED | Collection exists (owner only); needs admin. |
| 11 to 14 | Publisher and advertiser users, restricted | NOT POSSIBLE | Needs the backend application. |
| 15 | Process a test enquiry | NOT DEMONSTRATED | Needs PHP (see `docs/runbooks/enquiry-handler-staging-test.md`). |
| 16 | Preview and approve unpublished content | NOT DEMONSTRATED | Needs two GitHub users and the hosted admin. |
| 17 | Restore a previous revision | NOT DEMONSTRATED | Git revert or deploy of an earlier commit. |
| 18 | Backup and recovery | NOT DEMONSTRATED | No procedure yet. |
| 19 | Controlled release through staging | NOT DEMONSTRATED | A staging site and approval to run the deploy. |

## Plan, in dependency order
Phase A (agents can do now, no new accounts): CMS `cities`, `links` and `seo-overrides` collections; coded page copy into CMS entries; edition collection with PDF field; articles collection and public route; page duplicate and a scheduled status with a timed rebuild; per-city scope check extended; owner operating manual (draft below); backup and restore runbook; release and rollback runbook; hosting evaluation refresh.
Phase B (needs the owner): hosted CMS address and GitHub sign-in; GitHub plan and required checks; PHP staging site; confirmation of repository, hosting and account ownership; decision to start the Laravel and Filament application (ADR-0004) with its data location and privacy wording; payments and billing provider choice; flipbook reader choice.
Phase C (needs Phase B): backend application with Head Office, publisher and advertiser roles, audit log and reports; migrate enquiries into it; replace `/portal-preview` with the real portals; run the 19 demonstrations; Codex verifies each one; only then consider a production-readiness recommendation.

## Owner operating manual: status
`docs/runbooks/cms-editing.md` (75 lines) covers editing through the CMS. The full manual in section 18 cannot be finished honestly until Phase B exists, because most steps (hosted login, approvals, users, backups, staging release) do not exist yet. Each chapter will be written as its feature is demonstrated, not before.

## Independent verification
Codex to inspect this file against the code and issue directives. Status: PENDING. No requirement here is closed.
