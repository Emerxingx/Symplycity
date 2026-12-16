# Audit log

One row per assignment, handoff, checkpoint, correction cycle and final verification. Counts are cases in `coverage-matrix.csv` unless the row says otherwise; "n/c" means not yet counted. Tested = passed + failed; total = tested + blocked + untested.

| Stage and revision | Owner and reviewer | Tested / total | Passed | Failed | Blocked | Untested | Corrections and evidence | Next action |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Assignment, main 3230ee4, Dec 15 | orchestrator | n/c | n/c | n/c | n/c | n/c | Directive received. Carried over from D21: tokens, fonts and components on main; design audit 39/0/0 on 451ef06 (designer's DC rows, not the matrix); booking reveal shift fixed (#83, #85); CLS from web fonts fixed (#84) | A1 and A2 to web-dev and architect; B1 to designer; B2 to the new UI/UX agent |
| A2 accepted, matrix 3da949e (main 3230ee4 + #86, #87) | architect / UI/UX | 4 / 631 (12 excluded) | 1 | 3 | 36 | 591 | Round 2 answers UI/UX's 17 change requests; fails: DEF-ARCH-1 (sitemap), DEF-ARCH-2 (footer links), D7-09 (404 Nominate goes to /contact/) | QA results via gen_matrix.py; fixtures build (test/0-content-fixtures) |
| Checkpoint B closed for B3 and the D7 spec, 8cb85a9 | UI/UX + designer / architect + web-dev | 3 / 3 reviews | 3 | 0 | 0 | 0 | Designer, architect and web-dev AGREE; 9 designer role corrections applied. Still open and isolated: B1 Broadsheet gaps (designer) and B2 rendered evidence (16 cases blocked by load); no B3 decision rests on them | Web-dev builds D7; designer finishes B1 after Reel 06 |
| Defects added | QA / web-dev | — | — | — | — | — | DEF-WEB-1 tagline initial Ys not #BC0000 (fix on feat/0-d6-reader-book-sitemap, uncommitted); `.kicker` renders #333 not #BC0000 on light grounds (designer); D7-09 | Web-dev commits after its load-gated checks |
| A1 baseline, main 3230ee4 | web-dev / orchestrator | local test:security 62 | 61 | 0 | 0 | 1 skipped (php check; 6 lead.php suites skip locally, run in CI security.yml) | No pre-existing failures. CI on the push of 3230ee4 covers verify, preview:smoke (dist audit), test:e2e Chromium, check:servers (ci.yml) and test:security with PHP, gitleaks, S0-S5 (security.yml); run IDs to cite when GitHub responds. Not covered: WebKit and Firefox e2e (QA matrix). Log: web-dev notes a1-test-security-3230ee4.log | Cite CI run IDs |
| #86 merged, main 40e5edb | web-dev, release-eng / QA | CI 12 checks | 9 | 0 | 0 | 3 neutral | All checks passed, no conflicts; QA PASS on e16d0da (smoke-live 19/19). Live S6.11 on staging needs Avi's curl | Avi's staging curl |

## Exclusions

| Surface | Reason |
| --- | --- |
| Advertiser portal | Does not exist; not to be built (directive §3D; D21 §5) |
| Publisher portal | Phase 4 in ADR-0004; not built |
| Search, events, directories, Trusted Advisors, newsletter, reader accounts | Do not exist; recorded as missing features, not built |

## Open dependencies on Avi

- 4 publisher facts for `/become-a-publisher/` (D4, C1 publisher task).
- Privacy notice approval and its 7 questions (D6).
- One staging test lead (D2), and the staging `curl` for `/nominate/` after PR #86 deploys (D6).
- Production approval naming the SHA, after M14.
