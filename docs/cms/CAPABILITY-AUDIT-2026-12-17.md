# CMS and administration capability audit (Dec 17, 2026)

Read-only audit of the worktree by a subagent, spot-checked by the orchestrator. Nothing was run in a CMS. Statuses: OPERATIONAL, PARTIAL, OUTSTANDING.

**Headline.** Sveltia config is generated (`cms/config.mjs` -> `dist-cms/config.yml`); there is no `public/admin` and no hosted CMS yet. The only working route today is local mode (`npm run cms:local`), then commit, push and PR by the editor. Backend is GitHub with token auth and `editorial_workflow`; every change needs a rebuild and a deploy (production deploy is a manual, reviewed run). `.github/cms-scope.json` lists only the owner.

| # | Function | Status | Gap |
|---|---|---|---|
| 1 | Create, modify, duplicate, publish pages | PARTIAL | CMS block pages work (accessibility, standards, links). About, Advertise, Contact, Mission and Vision, Become a Publisher, Communities, Magazines, FAQ are coded `.astro`. Duplicate not configured. |
| 2 | Add cities and magazines | PARTIAL | `cities` collection (Head Office only) creates a city record with fixed country, locale, currency and colourway; the page set, rail card and routes for a new city are still the `npm run new-city` script plus a release. Not shown working signed in. |
| 3 | Upload monthly and annual editions | PARTIAL | `editions` collection records cover, description, articles, advertisers and status (draft, in review, scheduled, published, unpublished) with a visibility rule; **not wired to the rail** (owner-approved baseline), and PDF upload is disabled (SC-ED-PDF-01, SC-PDF-DEPLOY-01). No flipbook. |
| 4 | Create and publish articles | PARTIAL | Per-city `stories-<city>` collection shaped by the story schema (plain Markdown body, consent and paid-label gates apply). Not shown publicly: the story route is development-only until stories launch (D07). |
| 5 | Photos and videos | PARTIAL | Image widget (alt, credit, focus) and video file widget exist. Editor must also add a row in `docs/media/register.csv`. |
| 6 | Navigation, banners, buttons, links | PARTIAL | Banners and button targets editable. Menu, footer and link register are code. |
| 7 | SEO and AEO metadata | PARTIAL | Per-page SEO on CMS pages, plus a `seo-overrides` collection (Head Office only) for coded pages. Mission, About and Contact text is editable in `site-data`; Advertise and Become a Publisher text is not yet. No AEO fields. |
| 8 | Social links | PARTIAL (config only) | Editable in CMS collection `site-data` > Official social accounts (owner only), validated by `social.ts` at build. Not demonstrated through a signed-in admin; the unused `social` key in settings was removed (deprecated). |
| 9 | Advertising and publisher enquiries | PARTIAL | Two separate things. (a) **Site data:** the city list and its fields, including `lead_email`, status and publisher fields, are now a Head Office-only CMS collection (`cities`), as are the printed link codes (`links`); config-tested, not shown working signed in. (b) **City routing at runtime:** which handler receives which city's enquiry is written at deploy time by `scripts/write-lead-routes.mjs`, not by the CMS, and the handlers `lead.php` and `enquiry.php` are untested without PHP (D03/D15 blocked). Changing a recipient is therefore a content change plus a release, not a live setting. |
| 10 | Users, roles, approvals | PARTIAL | Editorial workflow exists; users are GitHub accounts invited by the owner; required checks and code-owner rules not enforced yet (GitHub plan cost). |
| 11 | Preview, schedule, publish, roll back | PARTIAL | Preview not run. Pages and editions can be Scheduled with a date; staging rebuilds daily, production changes only on a manual release. Rollback via `deploy.yml` `rollback_sha` or git revert, documented but unrehearsed (`docs/runbooks/backup-restore-release-rollback.md`). |

## Feasible inside the existing architecture (priority order)
1. CMS file collections for existing validated files. DONE: settings, social, navigation, team. STILL TO DO: `cities` (publisher lead_email, status) and `links`.
2. Data-driven navigation and footer (one JSON file; keep the approved masthead and Menu).
3. Move About, Advertise, Contact, Mission and Vision, Become a Publisher copy into CMS entries while keeping coded templates.
4. `seo-overrides` collection read by `seo.ts`.
5. Magazine and edition collections with PDF upload; wire the reader.
6. Stories collection.
7. `scheduled` status and publish date for pages.

## Owner-blocked (not buildable by agents)
Hosted CMS address, OAuth app (optional), GitHub plan and required checks, real Sveltia preview, editor invitations, production deploy approval.

## Update (Dec 17, later): what was implemented and checked
- Menu and footer links are now data (`src/data/navigation.json`, validated by `navigationSchema` in `src/lib/nav.ts`) and have a CMS entry (Site settings > Menu and footer links, owner only). A unit test checks every address points at a built page. Row 6 moves from "code" to PARTIAL-OPERATIONAL for navigation; banners and buttons were already editable.
- CMS collections `site-data` (settings, navigation, social accounts) and `team` added, owner-only per `scripts/check-cms-scope.mjs`. Row 8 (social links) becomes editable in the CMS; row 9 recipients remain in `cities/*.json` (still not a collection).
- The real Sveltia admin was loaded (`scripts/serve-cms.mjs`, port 4329, then stopped). It first REJECTED the configuration (a null default on a city field); fixed and a test added. After the fix the admin shows its sign-in screen ("Work with Local Repository" / access token). Editing a record through the admin was NOT demonstrated: local repository mode needs a native folder picker that automation cannot operate. Treat rows 1 to 11 as read from code unless marked above.
- Automatic wording gate added to `scripts/dist-audit.mjs` (rule `wording`): fails a build whose public text names the United States, mentions ZIP codes, or claims a "first edition" or "the first community/city/title/magazine".
