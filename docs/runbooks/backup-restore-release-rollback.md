# Backup, restore, release and rollback

Status: written from the repository, the deploy workflow (`.github/workflows/deploy.yml`) and the enquiry handler
runbook. **Nothing here has been rehearsed.** No restore, release or rollback was run in this session (no push, no
deploy, no staging access). Each section says what is not proven. Phase A row 9, 2026-12-18.

## What holds what

| Thing | Where it lives | Backed up by |
| --- | --- | --- |
| Pages, stories, editions, links, settings, copy | JSON/Markdown under `src/content` and `src/data` in Git (GitHub) | Every clone of the repository; GitHub itself |
| Photographs and logos used on the site | `src/assets/media/<city>/`, `public/` in Git | Same. Photo masters are kept **outside** the repo (media standards): back those up separately |
| The built site | `dist/`, rebuilt from Git by the deploy workflow | Not backed up; rebuilt from any commit |
| Enquiries and leads | One JSON line each in `~/symplycity-private/enquiries/` on the GoDaddy account (kept 12 months) and the `info@emerxing.com` mailbox | **Not in Git.** Needs a hosting-side backup (cPanel Backup) that no one has set up or verified |
| Handler config (`config.php`, salt) | `~/symplycity-private/config.php` on the hosting account | **Not in Git.** Copy it into the owner's password manager; losing the salt only resets the rate limit |
| Secrets (FTP password, tokens) | GitHub environment secrets | Re-entered by the owner; never stored in the repo |
| Magazine PDFs | None published. Uploads are off | n/a |

## Backup (Git content)

1. Keep at least two copies of the repository outside GitHub: `git clone --mirror <repo> site-YYYY-MM-DD.git`
   on the owner's computer and on an external drive. A mirror holds every branch, tag and the full history.
2. Refresh monthly and before any release: `git remote update` inside the mirror.
3. Photo masters: copy the masters folder to the same two places. Masters are never edited in place.
4. Export enquiries monthly from `~/symplycity-private/enquiries/` (cPanel File Manager, download) and keep them
   private; they hold personal data.

Not proven: no mirror exists yet, no enquiry export has been done, no cPanel backup schedule has been checked.

## Restore

- **A page, story or setting changed by mistake:** in GitHub, open the file's history, pick the earlier version,
  and commit it back (or `git revert <commit>`). The CMS editor shows the same history when signed in. Then release.
- **The repository lost:** `git clone site-YYYY-MM-DD.git restored`, add it as a new GitHub repository, re-enter the
  environment secrets, re-protect `main` (see the repository setup notes) and run the deploy workflow to staging first.
- **The site folder on the host lost or damaged:** run the deploy workflow; it uploads a full rebuilt `dist/`
  (`mirror --reverse --delete`), so the folder becomes exactly that build. Folders the workflow excludes
  (`.well-known/`, `cgi-bin/`) and the private folder above the web root are not touched by it and are **not**
  restored by it.
- **Enquiries lost:** only from a cPanel backup or an earlier export. Not recoverable from Git.

## Release

Staging deploys on every push to `main` and once a day (08:10 UTC). A **production** release is a manual run of the
`deploy` workflow with target `production`, from `main`, through the `production` environment whose required reviewer
is the owner; a live smoke check follows (`scripts/smoke-live.mjs`, confirms `/version.json` shows the released commit).

Before asking for a production run:

1. Staging shows the change, checked at phone, tablet and desktop widths.
2. `npm run verify` is green on the release commit and the build gates G1–G9 passed.
3. The owner has approved anything marked owner-gated (rights, claims, PDFs).
4. **Magazine PDFs:** none may be in the output. `scripts/dist-audit.mjs` (rule `pdf`) fails on any PDF not listed in
   `src/data/approved-pdfs.json`, which stays empty until the owner authorizes a release.

**Open gap SC-PDF-DEPLOY-01 (P0 before any release that could contain a PDF):** the deploy workflow builds and uploads
without running the dist audit, and `preview-smoke` is not on that path. Until the workflow runs a trusted PDF check
on the staged and production artifacts, and on a rollback artifact, before transfer, uploads stay disabled and the
approval list stays empty. Tests needed offline: a synthetic unapproved PDF stops before transfer; clean output
passes. Approval must later bind to the file's checksum and an eligible edition revision with current rights.

Scheduled pages: a page with status Scheduled and a publish date is included in the first build on or after that
day (Vancouver time). Staging rebuilds daily so it appears there on the day. **Production changes only when a
production release is run**, so a scheduled page reaches the live site at the next release on or after its date.

## Rollback

1. Find the last good commit on `main` (the version shown in `/version.json` before the bad release, or the
   workflow run history).
2. Run the `deploy` workflow on `main`, target `production`, with `rollback_sha` set to that full 40-character commit.
   The workflow refuses a value that is not a full SHA, is not an earlier commit of `main`, or targets staging.
3. The owner approves in the `production` environment. The workflow rebuilds that commit, uploads it, checks
   `/version.json` shows the rollback commit, and runs the live smoke check.
4. Then fix forward in Git (`git revert` the bad commit) so `main` and the live site agree again.

**Rollback warning (SC-ROLLBACK-01).** The workflow rebuilds the old commit against **today's date**, not the original
release date. A page that was Scheduled for a day after the original release, but on or before today, is live in the
rebuild even though it was absent from the output the owner approved. So a rollback is not a copy of the old site.

Verification before any transfer (not automated; the workflow is not changed and the production clock is not frozen):

1. Keep an approved release manifest for every production release: the list of public URLs, the sitemap, the search
   index, withdrawn items and the rights status of every asset, as built and approved.
2. Build the rollback commit and compare it with that manifest: visible URLs, sitemap entries, search entries,
   withdrawals and current asset rights.
3. **Stop on any unexpected difference** (an extra page, a missing withdrawal, an asset whose rights have lapsed) and ask
   the owner; do not transfer.
4. Offline regression: `tests/unit/cms-pages.test.ts` ("a rollback rebuilds against today's date") shows one scheduled
   record absent on the day before its date and present on and after it.

Not built: the manifest and the comparison tool. Until they exist, a rollback of a release that contained scheduled
pages needs a manual comparison.

What a rollback does not undo: enquiries received meanwhile, anything outside the web root, DNS or hosting changes.

Not proven: the rollback path has never been run against a real site from this environment; the smoke check is
tested only against its own fixtures.

## Who does what

- The owner approves production runs, enters secrets and decides rights questions.
- Nobody deploys from a laptop; the workflow is the only path.
- Owner independence from GitHub (a CMS the owner can use without Git knowledge, with persistent drafts and
  server-side permissions) is **OP01, still open**: today the CMS saves to GitHub and needs a GitHub sign-in.
