# Runbook: editing content in the CMS (draft; applies once ADR-0004 PRs 2–5 and 7 land)

Who: owner (Avi), editors, city publishers. Tool: Sveltia CMS at `https://cms.symplycity.com` (after Avi creates
the subdomain, ADR-0004 §11). The public site is never edited directly: every save becomes a pull request.

## Now: local-repository mode (until `cms.symplycity.com` exists)
Decided in ADR-0004 §13: until Avi creates the subdomain, the CMS runs only on the editor's own computer, against a
clone of the repo. No token is needed, because nothing talks to GitHub from the browser.
1. In your clone, on a new branch `cms/<collection>/<slug>` from `main`: `npm run cms:local`. It builds the admin
   and serves it at `http://127.0.0.1:4329/` until you press Ctrl+C.
2. Open it in Chrome or Edge (they support folder access) → "Work with Local Repository" → pick the clone's folder.
3. Edit and save. Files change on disk only. Then `npm run verify`, commit, push the branch and open a PR as usual.
   Stop the server (Ctrl+C) when you're done.

## Later: sign in on `cms.symplycity.com`
Every editor and publisher signs in with their own **fine-grained** personal access token that is
**repo-only** and **expires**. Never use a classic token, a token for all repositories, or one with no expiry.
1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate. Repository access: only
   `Emerxingx/Symplycity`. Permissions: Contents **Read and write**, Pull requests **Read and write**, and
   nothing else. Expiry ≤ 90 days; make a new one when it expires.
2. Keep the token in your password manager only (never in a file, chat, email or OneDrive).
3. Open the CMS → "Sign In with Token" → paste. Sign out on shared computers.

## Make a change
1. Pick your city's group (for example "Maple Meadows: Stories"). Publishers edit only their own city;
   the `cms-scope` check fails a PR that touches another city.
2. Fill every required field. Images need alt text (or "decorative"). There are no price fields: rates always say
   "Ask us".
3. Pages: add blocks with "Add", drag to reorder. The first block must be the hero.
4. Save → **Draft** (a draft pull request `cms/<collection>/<slug>` opens). Set **In review** when done.
5. Someone else reviews and sets **Ready** (you can't approve your own entry).
6. Checks run (gates G1–G9, security, commit messages, `cms-scope`). A red check names the gate: fix the entry
   and save again.
7. Avi approves as code owner and publishes (merges). Staging updates within minutes.
8. Production: Avi runs the deploy workflow with target `production` after checking staging.

## People, advertisers and offers (Lane B)
- Featured people: a signed release covering web is required (G1); minors need guardian consent; first names only
  for minors; never a home address, phone or email.
- Advertisers: `signed` needs the PandaDoc document ID (`agreement_ref`); the name shows only with the public-name
  opt-in. Contacts and agreed prices never go in the CMS.
- Offers: `confirmed_in_writing_on` is required before an offer is published.

## Timing
Banners and offers switch on and off by date only when the site is next built (a publish or a deploy).

## Adding a city publisher (owner)
Agents never do the GitHub, account or settings steps below: they are Avi's.

**Before the first publisher or editor (once).** Nobody is in `.github/cms-scope.json` today; add no one
until all three hold:
1. `cms-scope` is a required status check in the main ruleset (ADR-0004 §11 step 4). Until then it only reports.
2. The main ruleset requires code-owner review, so CODEOWNERS (Avi) actually gates merges. This needs GitHub
   Pro on this private repo (D-02, a cost).
3. Commit identity can't be borrowed. `cms-scope` trusts each commit's author and committer login, which a plain
   `git push` can set to anyone's email; CMS commits are signed by GitHub for the signed-in user and are safe.
   Either require verified commits, or limit CMS users to `cms/*` branches with a ruleset (may also need Pro).

**Per publisher.** The city exists first (`npm run new-city -- --id … --name … --place … --country …
--region … --timezone … --prefixes …`, one reviewed PR).
1. Avi collects the publisher's GitHub username, confirms they use two-factor sign-in, and records the
   agreement and training outside the repo. No home address, personal phone or personal email ever goes in.
2. One reviewed PR adds the login under `"publishers": { "<city-id>": ["<login>"] }` in `.github/cms-scope.json`,
   and the city's `publisher` block: `display_name`, a business `lead_email`, and a calendly.com `booking_url`, so
   advertiser leads reach them.
3. After that PR merges, Avi invites the login to the repo with **Write**. Inviting before the scope entry
   exists would leave their first pushes unchecked.
4. The publisher signs in with their own fine-grained, repo-only, expiring token (see "Later: sign in").
5. Their first change is one draft page in their city's group. Check that the PR's `cms-scope` check names them
   and their city and passes; Avi reviews and publishes.

**Offboarding.** Avi removes the collaborator and asks them to revoke their token (it expires within 90 days
anyway). One reviewed PR removes the login from `cms-scope.json`: their open `cms/*` PRs then fail the check
(an unknown login fails any PR a publisher or editor took part in), so close or redo them. Point the city's
`publisher` block at the new publisher, or remove it so leads go to HQ (decision D20).

## Validation record, Dec 18 2026 (SC-UX-09-CMS; Claude, not independent)
What was checked, in an isolated context (rebuilt `dist-cms/` from the pinned, integrity-checked Sveltia 5.8.0 tarball already in the local cache; served on 127.0.0.1:4329 by this agent and stopped; no sign-in, no token, no GitHub call, nothing published):
- `dist-cms/config.yml` was stale (Dec 17 23:05, older than `cms/config.mjs`). Rebuilt at 09:06 Dec 18; the 86 CMS unit tests (config, pages, scope) pass against the source config.
- The admin loads at 390, 768 and 1440 px with no horizontal overflow and shows only "Work with Local Repository" and "Sign In Using Access Token", titled SymplyCity CMS with the mark. Console errors are the CSP deliberately blocking Sveltia's unpkg update check and the GitHub status banner; nothing else. At 320 px the page text was empty at capture time (the bundle had not painted); not re-checked, so 320 is UNVERIFIED.
- Source config: GitHub backend, `main`, token sign-in, `editorial_workflow` with `direct_publish: false` (every save is a draft pull request, review, then merge), squash merges, commit messages `content(cms): ...`.

What this does NOT prove (blockers, owner/agent split):
1. Signed-in editing, role restrictions, draft to approval and revision restore need a real token and a repo: not exercised (no credentials, no live publishing, by rule). Roles today are `.github/cms-scope.json` (empty by design) plus code-owner review; nobody but the owner can publish.
2. An owner-friendly path with no Git or terminal does NOT exist yet: local mode needs `npm run cms:local` and a clone; the hosted mode needs `cms.symplycity.com` (an owner/account step) and a fine-grained token per editor, and GitHub OAuth later. An agent can run the local mode for the owner; the owner cannot do it alone today.
3. City and edition update, covers, menus, social, metadata and preview are editable collections in `cms/config.mjs` (cities via `npm run new-city`, a reviewed PR; editions and the rail via `home` data, navigation via `navigation.json`), but those flows were checked only as schema, not by saving an entry.
4. Rollback and recovery: a bad publish is reverted by reverting its merge commit on `main` (GitHub "Revert" button, one click, then redeploy), per `backup-restore-release-rollback.md`; restore drills were not run.
Next for the CMS row: an agent-run local-repository session (no token) saving a test edit on a throwaway branch, which needs a folder pick in Chrome and is not automatable headless here.
