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
