# CLAUDE.md

Read `AGENTS.md` first (rules, commands, gates, hot files). The full plan and every decision is in
`docs/HANDOFF.md`; where a planning report and the handoff disagree, the handoff wins.


Layout, spacing, type and media standards for every new page or city: `docs/design/GLOBAL-DESIGN-SYSTEM.md`.
Passing tests is not visual approval.

Media production standards (photography, video, graphics, focal points, media workflow): `docs/design/MEDIA-PRODUCTION-STANDARDS.md`,
with the owner's complete directive (Sections 27-42) in `docs/design/MEDIA-PRODUCTION-DIRECTIVE-27-42.md`. Read both before touching
images, video or covers. Photos are edited once from masters kept outside the repo; run `npm run media:qa` after a build.

OWNER-APPROVED DESIGN BASELINE (Dec 17, 2026; masthead part SUPERSEDED Dec 18, see next paragraph): the Discover our magazines showcase keeps its approved
layout. Read `docs/design/OWNER-APPROVED-DESIGN-BASELINE.md` before touching the header, the magazine rail or cards, and run
`npx playwright test visual-baseline nav` after any CSS or component change. Agent design preferences never override it.

OWNER DIRECTIVE SC-NAV-28 (Dec 19, supersedes SC-NAV-01, the five fixed labels, the no-hamburger rule and SC-UX-23): the masthead is one desktop row from 76em (moved from 72em Dec 20 so the full row fits and the mark never stacks): logo (linked Home), Magazines, Communities, Advertise,
Publish, About, Search and one brand-red Contact action, from `src/data/navigation.json` via `primaryNav()` in `src/lib/nav.ts`. Every label is a direct link; secondary choices open from a separate adjacent
button (`public/js/nav.js`: one open at a time, Escape with focus return, outside-click close). Below 76em a single bar (brand left, Search and Menu right, 72-84 px) opens a vertical panel with Home and Contact; no JS
leaves the panel open. Home floats the bar over the hero (scrim, light lockup backing) and turns solid and compact after scrolling; interior pages are solid and sticky. Logo, red Y, tagline, hero video/poster,
rail and footer are unchanged. Guards: `tests/e2e/nav.spec.ts`, `tests/e2e/masthead.spec.ts`. The two old masthead/menu screenshot tests stay skipped (snapshots kept, never regenerated) until the owner approves new captures.

OWNER CORRECTION (Dec 17): the Latest edition announcement strip is removed everywhere (above the masthead and inside Discover our
magazines). Never restore or relocate it during audits or redesigns; the showcase layout is the approved baseline.

OWNER DECISION (Dec 17): the Discover our magazines marquee (MODE B) is APPROVED for production; MODE A (static grid) stays as the
reversible fallback. Config in `src/lib/rail-mode.ts` (`RAIL_DEFAULT`). Do not remove MODE A.

OWNER DIRECTIVE (Dec 17): portal-wide page architecture. No one narrow article template for every page; pick the family for the visitor's
goal (see `docs/design/PAGE-ARCHITECTURE-INVENTORY-2026-12-17.md`, benchmark in `REFERENCE-BENCHMARK-2026-12-17.md`). Commercial pages need
a real hero, structured sections, approved media and a clear next action; never invent fees, territories, training, circulation or outcomes.
Render at 1440/820/390 (`RENDER_EVIDENCE=<folder> npx playwright test render-evidence`) and judge the picture, not just the tests.

OWNER DIRECTIVE (Dec 17): incremental live preview. The owner's preview is `http://127.0.0.1:4322/` (an `astro dev` process started from this worktree; never stop,
replace or move it, and run automated tests on other ports such as 4323). Every finished visible change must be visible there at the next checkpoint, with the page
URL given to the owner, before/after renders (`render-evidence`), and the git revision. Code, docs, a green build or green tests do not make a visible requirement
complete: it must be rendered in that preview, inspected, and independently verified by Codex. Before reporting, confirm the server's working directory
(`Get-NetTCPConnection -LocalPort 4322`, then the process command line) matches the worktree being edited.

OWNER DIRECTIVE (Dec 18): global form design system. Every form uses `.sc-form` + `src/styles/forms.css` (rules in `docs/design/GLOBAL-DESIGN-SYSTEM.md`, "Form design system"):
single column, max 560 px, 48 px controls, persistent labels, no unnecessary fields (the callback Phone with area code is required on the three public forms, owner decision Dec 18 SC-PA-01D), contextual action labels, no success state unless the
server handled the request. Run `npx playwright test forms` after any form change and render at 320/390/768/1440.

OWNER DIRECTIVE (Dec 18): visual regression correction. Functional tests and HTTP 200 are not visual acceptance. Shared page CSS (`src/styles/page.css`) is loaded by `Base.astro`; never depend on a child
component to import a stylesheet a page uses. Cover rows cap at 280 px. After any CSS or component change run `npx playwright test layout-integrity visual-baseline forms` and render and look at the page at ALL required widths: 320, 390, 768, 1024, 1280, 1440, 1920 plus the intermediate breakpoints where a fixed slot fails (1265-1272). A different set needs a documented equivalent check. First-pass captures stay separate from approved baselines.
Details: `docs/design/GLOBAL-DESIGN-SYSTEM.md`, "Visual regression enforcement". Never regenerate baselines merely to pass.
