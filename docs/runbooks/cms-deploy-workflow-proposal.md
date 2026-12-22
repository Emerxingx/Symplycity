# Proposal: independent CMS deploy workflow (cms.symplycity.com)

Status: PROPOSAL written 2026-12-21 for SC-GODADDY-CMS-01. **Not a workflow.** The YAML below lives in this document, not in
`.github/workflows/`, so it cannot run. Nothing was uploaded, pushed, or changed in any account, DNS or hosting setting. It
follows ADR-0004 (admin is a static app on its own origin, never `/admin` on the public site) and the existing public deploy
(`.github/workflows/deploy.yml`). Reviewed and enabled only by the owner.

## Design in one paragraph

A second, independent workflow `deploy-cms.yml`. It builds `dist-cms/` (pinned Sveltia bundle verified by sha512 integrity,
generated `config.yml`, `index.html`, `.htaccess` with the admin CSP and noindex), proves the CMS config against the unit tests,
then uploads over FTPS to **one isolated folder**: the FTP account `deploy@cms.symplycity.com`, locked by cPanel to the
`cms.symplycity.com` document root, separate from both the staging and production site accounts. It is manual only, runs through
a GitHub environment `cms` that needs the owner's approval, never deletes remote files, takes a backup first, and is followed
by a smoke check. No credential is ever in a file: the FTP password is an environment secret entered only by the owner.

## What it needs from the owner (not done, listed so nothing is assumed)

1. Create the cPanel subdomain `cms.symplycity.com` with its own document root and AutoSSL (ADR-0004 section 11 step 1).
2. Create an FTP account `deploy@cms.symplycity.com` restricted to that folder.
3. In GitHub create the environment `cms`, add the owner as required reviewer, restrict it to the `main` branch, add the secret
   `CMS_FTP_PASSWORD`. (The host name is not secret and matches `deploy.yml`.)
4. Sign-in method: editors use a personal GitHub token until the optional OAuth client exists (ADR-0004 PR 8, a GitHub OAuth
   App registered by the owner). Do not enable OAuth in this workflow.

## Proposed workflow

```yaml
# deploy-cms: build dist-cms/ and upload it to the isolated cms.symplycity.com folder. Manual, owner-approved, non-destructive.
name: deploy-cms
on:
  workflow_dispatch:
    inputs:
      rollback_sha:
        description: Rollback only - full SHA of an earlier main commit whose admin build to redeploy (blank = main HEAD)
        type: string
        default: ''
permissions:
  contents: read
concurrency:
  group: deploy-cms
  cancel-in-progress: false
jobs:
  deploy-cms:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    environment: cms # required reviewer: the owner; restricted to main
    env:
      FTP_HOST: p3plzcpnl507070.prod.phx3.secureserver.net
      FTP_USER: deploy@cms.symplycity.com
      ROLLBACK_SHA: ${{ inputs.rollback_sha }}
    steps:
      - name: Main only
        run: |
          [ "$GITHUB_REF" = "refs/heads/main" ] || { echo "::error::the CMS deploys from main only"; exit 1; }
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with: { persist-credentials: false, fetch-depth: 0 }
      - name: Check out the rollback commit (must be an earlier commit of main)
        if: env.ROLLBACK_SHA != ''
        run: |
          [[ "$ROLLBACK_SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "::error::full 40-character SHA required"; exit 1; }
          git merge-base --is-ancestor "$ROLLBACK_SHA" "$GITHUB_SHA" || { echo "::error::not an earlier commit of main"; exit 1; }
          git checkout --detach "$ROLLBACK_SHA"
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with: { node-version-file: .nvmrc } # no dependency cache
      - run: npm ci --ignore-scripts
      - name: CMS config, scope and drift tests
        run: npx vitest run tests/unit/cms-config.test.ts tests/unit/cms-scope.test.ts tests/unit/cms-drift.test.ts tests/unit/cms-pages.test.ts
      - name: Build the admin (bundle integrity verified, fails closed)
        run: npm run build:cms
      - name: Check the output
        run: |
          test -f dist-cms/index.html && test -f dist-cms/config.yml && test -f dist-cms/.htaccess
          grep -q 'X-Robots-Tag "noindex, nofollow"' dist-cms/.htaccess
          grep -q "Content-Security-Policy" dist-cms/.htaccess
          printf '{"sha":"%s"}\n' "${ROLLBACK_SHA:-$GITHUB_SHA}" > dist-cms/cms-version.json
      - name: Install lftp
        run: sudo apt-get update -qq && sudo apt-get install -y -qq lftp
      - name: Back up what is there now (kept 30 days as a workflow artifact)
        env: { LFTP_PASSWORD: ${{ secrets.CMS_FTP_PASSWORD }} }
        run: |
          [ -n "$LFTP_PASSWORD" ] || { echo "::error::CMS_FTP_PASSWORD is not set"; exit 1; }
          mkdir -p cms-backup
          lftp -c "set cmd:fail-exit false; set ftp:ssl-force true; set ssl:verify-certificate true; \
            open -u $FTP_USER --env-password ftp://$FTP_HOST; mirror --parallel=2 --no-perms ./ cms-backup/"
      - uses: actions/upload-artifact@v4 # pin to a full SHA when enabling
        with: { name: cms-backup-${{ github.run_id }}, path: cms-backup, retention-days: 30, if-no-files-found: ignore }
      - name: Upload over FTPS (certificate verified, NO delete)
        env: { LFTP_PASSWORD: ${{ secrets.CMS_FTP_PASSWORD }} }
        run: |
          lftp -c "set cmd:fail-exit true; set ftp:ssl-force true; set ftp:ssl-protect-data true; \
            set ssl:verify-certificate true; set net:max-retries 3; \
            open -u $FTP_USER --env-password ftp://$FTP_HOST; \
            mirror --reverse --parallel=4 --no-perms --exclude-glob .well-known/ --exclude-glob cgi-bin/ --exclude-glob .ftpquota dist-cms/ ./"
      - name: Smoke check
        run: |
          set -e
          base=https://cms.symplycity.com
          [ "$(curl -s -o /dev/null -w '%{http_code}' $base/)" = 200 ]
          [ "$(curl -s -o /dev/null -w '%{http_code}' $base/config.yml)" = 200 ]
          curl -sI $base/ | grep -qi '^x-robots-tag: noindex'
          curl -sI $base/ | grep -qi '^content-security-policy:'
          curl -s $base/cms-version.json | grep -q "${ROLLBACK_SHA:-$GITHUB_SHA}"
          [ "$(curl -s -o /dev/null -w '%{http_code}' https://www.symplycity.com/admin/)" != 200 ] # never an admin on the public site
```

## Why it is safe

| Concern | Control |
| --- | --- |
| Credentials | Only `secrets.CMS_FTP_PASSWORD`, entered by the owner in the `cms` environment. No password, token or key in any file or log; `lftp --env-password`. |
| Isolation | Own FTP account locked to the cms folder; cannot reach the public site or the private data folder. Own concurrency group, own environment. |
| Approval | `environment: cms` with the owner as required reviewer; `workflow_dispatch` only (no push or schedule trigger); main only. |
| Non-destructive | `mirror --reverse` with **no `--delete`**: stale files may remain, nothing is removed; clean-up is a separate manual step. |
| Supply chain | `npm ci --ignore-scripts`, pinned action SHAs, no dependency cache, Sveltia bundle pinned by sha512 and re-verified at build, fonts self-hosted, CSP `default-src 'self'`. |
| Content gates | The four CMS unit suites must pass before anything is built or uploaded. |
| Search/indexing | `X-Robots-Tag noindex, nofollow` checked at build and in the smoke check. |

## Rollback and recovery

1. **Redeploy an earlier admin:** run the workflow with `rollback_sha` set to an earlier commit of `main` (same guard as the public
   deploy); the smoke check confirms `cms-version.json` shows that commit.
2. **Restore the previous files:** download the `cms-backup-<run id>` artifact from the failed run and upload it by hand through
   cPanel File Manager (the workflow never deletes, so a partial upload leaves old files in place).
3. **Emergency off:** the owner disables the cms subdomain in cPanel or revokes the FTP account; editing then stops, the public
   site is unaffected (it is built from Git, not from the admin).

## What is not proven (honest status)

- Nothing here has run. `scripts/build-cms.mjs` runs locally (CMS admin built in `dist-cms/`, integrity verified) and the CMS unit
  suites pass, but there is no GitHub environment, FTP account or subdomain yet.
- The upload action, the backup mirror and the smoke commands are untested against the real host; `lftp` flags are copied from the
  working public workflow and should be rehearsed on a throwaway folder first.
- Editors still need a GitHub account with write access (or the optional OAuth client) to sign in; `auth_methods: ['token']`
  means a personal access token is pasted into the admin until OAuth exists. A signed-in editorial-workflow pull request has not
  been demonstrated.
- The private portal (`portal.symplycity.com`, ADR-0004) is separate and out of scope here.
- The `upload-artifact` step is shown unpinned; pin it to a full commit SHA when the workflow is enabled.
