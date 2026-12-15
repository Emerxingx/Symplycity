# ADR-0003: GoDaddy Deluxe hosting instead of Netlify for the main site (amends A7, A9, A12, A20, RC1)

- Status: accepted by Avi, Dec 14, 2026 (issue #13)
- Amends: HANDOFF §6.1 A7/A9/A12/A20 and §6.7 RC1 (Netlify Pro, previews, Netlify DNS)

## Context
P-06 planned the main site on Netlify Pro ($20/mo) for password-protected per-PR previews, with
symplycity.com's nameservers moved to Netlify DNS. Avi already pays for a GoDaddy Deluxe (cPanel,
Apache) plan that hosts his other sites, and chose to use it instead.

## Decision
- symplycity.com and staging.symplycity.com are cPanel websites (`public_html/<host>`). DNS stays at
  GoDaddy and is pointed at the hosting only when the real site is ready.
- `.github/workflows/deploy.yml` builds with every gate and mirrors `dist/` over FTPS (lftp,
  certificate verified, no third-party action). `main` goes to staging on every push; production is
  a manual run from `main` through the `production` environment, which Avi approves.
- One FTP account per site, each locked to its own folder, so a leaked staging login cannot change
  production. Passwords are environment secrets (`FTP_PASSWORD`) entered only by Avi.
- `src/lib/htaccess.ts` replaces Netlify's headers, redirects and preview password: security headers
  (tested against `security/expected-headers.json`), one-hop https + apex → www, 404 for dotfiles and
  index-less folders, and on staging `X-Robots-Tag: noindex` plus Basic Auth from the cPanel
  Directory Privacy password file.
- The maplemeadows bridge (P-01) stays a Netlify Free project; it needs none of the above.

## Consequences
- No per-PR previews: changes are reviewed on staging after merge. RC1's Netlify password page and
  `NETLIFY_PREVIEW_PASSWORD` no longer apply; probes log in to staging with Basic Auth.
- No Netlify Forms or Functions: the forms phase must choose another way (open).
- Rollback is a re-run of the workflow on an earlier commit (minutes, not instant).
- `deployTarget()` keeps its Netlify branch for the bridge and for safety; on GitHub Actions
  `DEPLOY_TARGET` decides (`preview` for staging, `production`).
- Netlify DNS records (SPF `-all`, null MX, DMARC reject) move to GoDaddy DNS when DNS is pointed.
