# D21 progress log (Broadsheet-inspired theme)

The persistent checklist. The orchestrator updates it at every phase. It goes into the repo as `docs/design/PROGRESS.md` in the final docs PR.

## Checklist

| Phase | What | Owner | Status |
|---|---|---|---|
| 0 | Rollback tag `pre-broadsheet-theme` at fa923d2 (pushed) | orchestrator | done, Dec 15 |
| 0 | D21 brief written; all agents briefed; visual designer is lead (Avi's assignment) | orchestrator | done, Dec 15 |
| 1 | Codebase inspection | architect / designer | done, Dec 15 |
| 2 | Broadsheet analysis, verified computed CSS → BROADSHEET-REFERENCE-ANALYSIS.md | designer | done, Dec 15 (Brisbane, Perth, Adelaide, hover and tablet listed as not verified) |
| 3 | Route and component inventory → ROUTE-INVENTORY.csv | architect / QA | drafted Dec 15 (architect: 7 live pages and 3 machine routes; R1 planned pages and N/A features listed); QA columns pending |
| 4 | Baseline screenshots from pre-broadsheet-theme | QA | in progress |
| 5 | T1: tokens, fonts, base styles | web-dev | spec and files approved by the architect, Dec 15; build pending |
| 6 | T2: brand centralisation and wordmark; components updated | web-dev / writer | assets approved, Dec 15 (red seal, wordmark, lockups); build pending |
| 7 | Pages and templates adopt the system (M3, M5–M9, Advertise, CMS admin, OG, favicon, email) | web-dev / CMS / media / release | pending |
| 8 | Responsive tests (15 widths, 3 engines) | QA | pending |
| 9 | Design compliance audit (audit:* scripts) | QA | pending |
| 10–11 | Fix and retest loop | web-dev / QA | pending |
| 12 | Build, lint, types and full suite green | all | pending |
| 13 | Final reports and scorecard | orchestrator / QA | pending |

## Decisions
- Design docs approved by the architect, Dec 15: inverse primary button white on #111; one focus style (2 px with 2 px offset); fonts 90 kB or less per launch page, italic lazy-loaded; `--city-accent` fixed to brand red; error colour #900000.
- D21a (architect, accepted):
  - dark mode dropped for v1 (`color-scheme: light`);
  - no display font; labels use DM Sans 700, uppercase;
  - variable latin fonts, 90 kB or less in total;
  - the stricter of spec 06 and D21 performance wins;
  - contrast rules: input borders #6F6F6F, footer muted text #A7A8AB on #111, wordmark white on dark, links keep their underline on hover.
- Docs PR: the orchestrator opens it separately from T1 and T2.
- QA: WebKit and Firefox allowed locally; screenshots in the repo are before and after at 360/768/1280/1920 in Chromium, with the full matrix as a CI artifact.

## Avi's answers
- Dec 15: the seal's gold becomes #BC0000. The orchestrator recoloured the seal SVG (original kept as seal-gold-original.svg); the designer regenerates the marks and the media producer the favicons.
