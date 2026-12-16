# SymplyCity.com orchestrator directive: QA home

This folder holds the evidence for Avi's *Global colour theme and typography implementation* directive (SymplyCity-Orchestrator.md, received Dec 15, 2026). It continues the D21 Broadsheet work, whose design records stay in `docs/design/`.

## Resume note (update at every checkpoint)

- **Last verified revision:** main `3230ee4`, Dec 15, 2026. CI green and staging deploy passing; the design audit was 39 pass, 0 fail, 0 blocked on `451ef06`.
- **Final decision:** **PARTIAL.** Stages A–D are open, and the work items in `WORK-ITEMS.csv` are not all closed.
- **Production:** not deployed. Production needs M14 plus Avi's approval naming the SHA.

## Files

| File | What | Owner |
| --- | --- | --- |
| `AUDIT-LOG.md` | Progress updates in the directive's table format, one row per checkpoint or correction cycle | orchestrator |
| `WORK-ITEMS.csv` | Every work item: ID, owner, reviewer, files, dependencies, acceptance test, evidence path, status | orchestrator |
| `coverage-matrix.csv` | Route pattern × test URL × template × role × state × viewport × engine, with expected, actual and status | architect (rows), QA (results) |
| `reference-map.md` | Reference-to-component map for Broadsheet, Best Version Media and N2, per page family | UI/UX (business), designer (visual) |
| `defects.csv` | Every failure: ID, severity, owner, shared cause, fix SHA, retest evidence | QA |

Existing records this folder builds on (not moved):
- `docs/design/BROADSHEET-REFERENCE-ANALYSIS.md`: measured Broadsheet values.
- `docs/design/d21-expected-values.json`: the reviewed expected values the audits assert against.
- `docs/design/ROUTE-INVENTORY.csv` and `tests/fixtures/urls.json`: the route inventory.
- `docs/design/screenshots/` (with `before/`): before-and-after evidence.
- `docs/design/PROGRESS.md`: the D21 phase log.

## Rules carried from the directive and from Avi

- Statuses are mutually exclusive: **tested = passed + failed**; **total = tested + blocked + untested**. A skipped case is never counted as passed. Exclusions are listed separately, each with its reason.
- Never weaken a test, widen a tolerance or hide a finding to get a pass.
- No live enquiries, charges, publishing or production deploys without Avi's explicit approval. Reference sites are read only, and no external form is submitted.
- No invented features, metrics, rates or business offerings. Missing features are recorded as missing, not built.
- Preserve **SymplyCity.com** and **Your City. Your Community. Your Story.** exactly, and keep URLs, redirects, SEO metadata and integrations unchanged.
- Sensitive output (leads, credentials, personal data) never goes in this folder or in version control.

## Reproduction commands

Run from a worktree of `Emerxingx/Symplycity` with Node 22:

- `npm run verify`: lint, CSS lint, format, types, unit tests and build.
- `npm run test:security`: the security gate's own tests.
- `npm run test:e2e`: Playwright (page audit, axe, booking facade). The browsers come from the shared `ms-playwright` cache.
- `npm run check:servers`: proves that no dev or preview server is left running.
