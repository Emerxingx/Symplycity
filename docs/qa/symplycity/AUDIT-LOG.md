# Audit log

One row per assignment, handoff, checkpoint, correction cycle and final verification. Counts are cases in `coverage-matrix.csv` unless the row says otherwise; "n/c" means not yet counted. Tested = passed + failed; total = tested + blocked + untested.

| Stage and revision | Owner and reviewer | Tested / total | Passed | Failed | Blocked | Untested | Corrections and evidence | Next action |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Assignment, main 3230ee4, Dec 15 | orchestrator | n/c | n/c | n/c | n/c | n/c | Directive received. Carried over from D21: tokens, fonts and components on main; design audit 39/0/0 on 451ef06 (designer's DC rows, not the matrix); booking reveal shift fixed (#83, #85); CLS from web fonts fixed (#84) | A1 and A2 to web-dev and architect; B1 to designer; B2 to the new UI/UX agent |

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
