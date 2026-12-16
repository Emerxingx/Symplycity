# Portal functional contracts and security requirements (Dec 16, 2026)

Status: **specification plus development-only prototypes. No portal is built or live.**

## Assessment of ADR-0004
- Decision: publisher, advertiser and head-office portals are a separate Laravel 12 + Filament 4 app (PHP 8.4, MySQL)
  in its own repository (`Emerxingx/symplycity-portal`) at `portal.symplycity.com`, in Phase 4.
- Found locally: **no portal repository exists** under `C:\dev` (checked `symplycity`, `symplycity-p05`,
  `symplycity-s02`, `symplycity-planning`). The only portal code is the external audit's Node prototype
  (`external-audit/SymplyCity-360/portal`, 688 lines: local server, revision control, scheduling). It is a review
  aid and must not be exposed publicly.
- Blocked here: no PHP or Composer on this machine, and creating the remote repository is an outside action. Installing
  them globally is not permitted. A project-local PHP binary would need a download that the owner has not approved.

## What exists in this repository
- `src/lib/portal/authz.ts`: deny-by-default `can(user, action, resource)`; roles `hq_admin`, `publisher`,
  `advertiser`; community and advertiser separation; `visible()` for list endpoints.
- `src/lib/portal/proofs.ts`: proof state machine, only the current proof version is approvable, append-only history,
  deadline checks, caller-supplied clock.
- `tests/unit/portal.test.ts`: 16 tests pin the above. These are the executable contract the Laravel policies must match.
- `/portal-preview/` (development only): publisher, advertiser and head-office interface prototypes on fixture data,
  an in-browser proof sandbox that runs the real rules, and a permission matrix computed from `can()`.
  There is no sign-in, storage or server.

## Required in the real portal (not built)
| Area | Requirement |
|---|---|
| Authentication | Unique accounts, password hashing, enforced TOTP MFA for head office and publishers, recovery by email link, lockout and rate limits, session expiry and rotation |
| Authorisation | Port `can()` to Laravel policies one-to-one; every query scoped by community or advertiser; tests prove advertiser A never reads advertiser B and publisher X never reads city Y |
| Audit | Append-only audit table for sign-ins, permission changes, proof transitions, exports |
| Publisher workspace | Publications, issue planning and deadlines, editorial calendar, story nominations, advertisers, enquiries, campaigns, artwork and proofs, media library, notifications, reports |
| Advertiser workspace | Profile, campaigns, creative brief, ad specifications, artwork upload, proof preview, revision requests, approval, schedule, history, support requests, settings; invoices only where integrated |
| Head office | All communities, user and role admin, approvals before anything public, lead routing and exports, backups, retention |
| Files | Type and size allow-list, server-side re-encode, private storage outside the web root, signed URLs, virus scan where available |
| Data | Canadian privacy review (PIPEDA); the host is in the United States, which the privacy policy must state; retention and deletion procedure |
| No fabrication | No invented campaign metrics, finances or transactions |

## Open decisions for the owner
1. Approve a project-local PHP/Composer download for development, or run portal work only in CI.
2. Create the `symplycity-portal` repository (outside action).
3. Hosting and data-residency choice (ADR-0004 lists Directus on Fly Toronto as the in-Canada option).
