# Security Engineer, Round 1: symplycity.com

Prepared Dec 13, 2026 (America/Vancouver) for Avi (EmerXing Media). Planning only: no code, no deploys, no account changes.

**Inputs:** `context.md`, `brief.md`, the GitHub repo metadata, and the round-1 files from Growth (`growth.md`) and SEO (`seo.md`), which were already in this folder. I could not read the project's Dec 13 launch kit.

**Verified today:**
- The repo `Emerxingx/Symplycity` is **private** and owned by a **personal (User) account**, not an organization. That fact drives several decisions in §2 and §3.8.
- Tool versions, host plan features and the status of Canadian and US law were checked on the web. Sources are listed at the end.
- I could not fetch the gitleaks releases page (the permission request timed out): `https://github.com/gitleaks/gitleaks/releases`. Gitleaks version facts below come from the CVE record and distro changelogs.

**Assumption, per the brief to this role:** the site is static-first (Astro 6) on Netlify or Vercel. Forms, a CMS, Calendly and YouTube embeds are in scope, and Stripe may come later. Where a recommendation depends on that choice, it is marked **[If Netlify]**, **[If Vercel]**, **[If git-based CMS]** or **[If SaaS CMS]**.

---

## 0. Decisions at a glance

| # | Decision | Why | Rejected | What would change my mind |
|---|---|---|---|---|
| S1 | **The security gate runs in a clean clone in the VM's home folder**, not in the OneDrive-mounted working copy. It fails closed. | It tests exactly what is committed. Build output stays out of OneDrive, and it avoids the VM's delete block on the mounted folder (a build has to empty `dist/`). | Running in the mounted folder: it tests uncommitted files, syncs `dist/` and `node_modules` to OneDrive, and fails on deletes. | The clone moves out of OneDrive and Avi grants delete permission. Even then, I would keep the clean clone. |
| S2 | **The static gate stages (0–5) run between workflow step 3 (build) and step 4 (deploy).** The deployed-site stages (6–7) run after step 4. Step 6 (e2e) is blocked until everything is green. | A preview is on the internet. A leaked secret in `dist/` is exposed the moment it deploys, even behind a password. | Running all checks after step 4, in the order Avi listed. | Nothing. This is a reorder, not a new step (see §7, PM). |
| S3 | **Keep the repo private and upgrade the owner account to GitHub Pro.** Replace the GitHub-native scanners, which are unavailable on this plan, with free open-source ones: gitleaks, Semgrep, osv-scanner and zizmor. | On a personal account, protected branches for private repos need Pro. CodeQL and secret scanning on private repos need an organization on Team/Enterprise with paid add-ons. **[If git-based CMS]**, drafts of residents' stories live in the repo, so it cannot be public. | A public repo, which gets CodeQL, secret scanning and push protection free but would expose unpublished stories. An org with Team plus Secret Protection and Code Security, which costs too much for a team of one or two. | **[If SaaS CMS]** with no personal data in git: then the code repo can go public and use the native scanners free. |
| S4 | **No Meta Pixel, GA4 or Google Tag Manager at launch. Analytics must be cookieless.** I agree with Growth's pick of Fathom (a BC company, cookieless). Fonts are self-hosted. | No banner is needed. The third-party script surface stays small, which also keeps us SAQ A-eligible later. VPPA exposure stays at zero (US Supreme Court, Dec 9, 2026). It fits the OPC Children's Privacy Code. | GA4 (cookies, banner), GTM (anyone with GTM access can inject JavaScript outside code review), Meta Pixel. | The conditions Growth set in §5.2 are met. Then the Pixel loads only after opt-in, and **never on story, video, nomination or children-related pages**. |
| S5 | **No file uploads on public forms in phase 1.** Nomination photos are collected after the release is signed, through a private per-feature channel. | Netlify Forms gives an upload a "direct URL" without saying whether it is private, and Netlify itself recommends a third-party vault for PII uploads. Photos of children, plus EXIF GPS tags, are the most sensitive data we would hold. | Netlify Forms uploads; a public bucket; uploads through email. | More than 50 photo nominations a month (Growth's trigger). Then build signed-URL uploads to private storage (§3.6). |
| S6 | **Spam: honeypot, the host's built-in filter and server-side validation first. Cloudflare Turnstile only if needed. Never reCAPTCHA.** The newsletter uses double opt-in instead of a CAPTCHA. | It costs zero privacy and adds no third-party script at launch. Turnstile is free, mostly invisible, and Cloudflare says it uses its signals only for bot detection, not profiling. | reCAPTCHA (Google data flows and image puzzles); hCaptcha (more visible challenges on the free tier). | More than 10 spam submissions a week reaching the verified inbox, or any abuse incident. Then add Turnstile with server-side verification. |
| S7 | **Preview and e2e environments are always authenticated and `noindex`, and hold only synthetic data.** e2e is its **own host project** ("symplycity-e2e", aliased *utwebqdev*) built from branch `e2e`, holding only test keys. | Netlify deploy-preview URLs are guessable, and previews carry drafts about real people. A separate project gives separate secrets and a one-click rollback. | A public preview with only `noindex`; e2e as a branch deploy of the production project. | Avi says "utwebqdev" is an existing server. Then see §2.8, and **do not deploy until its owner and access controls are confirmed in writing**. |
| S8 | **The CMS admin is served from its own origin** (`cms.symplycity.com`), not `/admin` on the public site. **[If git-based CMS]** | Git-based CMSs keep the editor's GitHub token in browser storage for that origin. An XSS bug on any public page could then steal a token with write access to the repo. A separate origin also keeps the CMS's looser CSP away from the public CSP. | `/admin` on the main site, the default in CMS documentation. | **[If SaaS CMS]** with a vendor-hosted studio: this point is moot. |
| S9 | **The CSP is sent as an HTTP header from host config, with every script external.** Astro 6's meta-tag CSP is **not** used. | A meta-tag CSP cannot set `frame-ancestors` and has no reporting. Running a header and a meta policy together makes two policies that intersect, which is hard to reason about. A header is what ZAP and the gate test. | Astro's `security.csp` (stable since Astro 6, but it emits a `<meta>` tag on static pages). | The Developer needs several inline scripts. Then use Astro's hashes and keep `frame-ancestors` in the header. |
| S10 | **QR and short links are a static, reviewed map with an append-only code registry.** They never take a destination from a query string. | It prevents open redirects. A printed code can never be re-pointed to a stranger's domain without a reviewed change. | A function that redirects to a `?url=` parameter; a third-party shortener. | Nothing. |
| S11 | **Payments use Stripe-hosted pages only** (Payment Links, Invoices or Checkout). No card data ever touches our code, email or PDFs. | SAQ A, the smallest PCI scope. | Stripe Elements on our pages (SAQ A-EP); card numbers on agreement PDFs. | Nothing. |
| S12 | **Signed commits are not required in phase 1.** Branch protection, 2FA and the gate are required. | Signing adds key handling on the VM and in CMS commits for little gain at a team size of one or two. | Requiring signed commits now. | External or franchise publishers start committing. |

---

## 1. Threat model (STRIDE-lite)

### 1.1 Scope and assumptions
- The site is a static Astro build on a CDN host. The only server code is a small, inventoried set of functions: form handlers, `/q` and `/go` counters if built as functions, and Stripe webhooks later.
- Accounts are where a small business usually gets breached. The connected tools (GitHub, Netlify/Vercel, Google Workspace, Hostinger mail, Calendly, PandaDoc, Zapier, Meta, YouTube, the registrar) are part of the attack surface.
- People with access: Avi (owner) and Moaziz (publisher). Future editors are possible. Claude sessions act through Avi's credentials.

### 1.2 Threats by asset

Letters: **S**poofing, **T**ampering, **R**epudiation, **I**nformation disclosure, **D**enial of service, **E**levation of privilege. L/I = likelihood/impact (H/M/L).

| Asset / entry point | Main threats | L/I | Key controls (§ / gate ID) |
|---|---|---|---|
| **A1 Public pages, domain, DNS** | **T** defacement or injected script through a compromised GitHub, CMS or host account, or a malicious npm package. **S** domain or DNS hijack, look-alike domains. **I** home addresses, EXIF GPS tags in photos, or children's details published by mistake. **D** traffic floods (the CDN absorbs them). "Denial of wallet": the Netlify Free plan has a hard credit limit with no auto-recharge, so running out could stop the site (verify what happens at the cap). | M/H | MFA everywhere, registrar lock (§3.3), CSP (§3.1), gate G1–G4, EXIF check G4.12, consent check G4.14, a paid plan with auto-recharge. |
| **A2 Story nomination form** | **I** personal stories about third parties, including children, hardship or health. **S** fake nominations used to harass or dox someone ("nominate" a person with their address). **T** HTML or script in submissions shown in dashboards or emails; formula injection when exported to Google Sheets (`=IMPORTXML(...)`). **D** spam. **R** "I never nominated them." | H/H | Minimal fields with guidance text, no uploads (S5), honeypot, host spam filter, Turnstile if needed (S6), server-side length and URL limits, plain-text notifications, a `'` prefix on cells that start with `= + - @` on export, contact the nominee directly before anything else, 12-month retention (§4.2). |
| **A3 Advertiser enquiry form** | **S** a competitor impersonating a business; **T** phishing links aimed at staff; **D** spam. Mostly business contact info, which is low sensitivity. | M/M | Same form controls, and staff never click links from submissions without checking. |
| **A4 Newsletter signup** | **S** subscription bombing (bots sign victims' addresses up to many lists to bury fraud alerts); fake consent. **I** subscriber list leaks if the ESP account is compromised. **R** consent disputes under CASL. | M/M | Double opt-in, consent log (§4.4), ESP account with MFA, rate limit. |
| **A5 CMS admin** | **S** phishing or OAuth token theft. **E** an editor gains admin. **T** malicious Markdown or HTML leads to stored XSS. **I** drafts about residents. **R** "who changed this?" | M/H | Separate origin (S8), GitHub or SSO login with 2FA, roles, raw HTML disabled in Markdown, content goes through PRs and the gate, git history as the audit log. |
| **A6 Git repo and CI secrets** | **T** direct or force pushes to `main`; a compromised third-party Action (the tj-actions incident, March 2025); a malicious npm package stealing tokens at install (the Shai-Hulud worms, Sept and Nov 2025). **I** secrets in history; `.env` synced to OneDrive. **E** an over-permissive `GITHUB_TOKEN`. **R** unsigned commits (accepted, S12). | M/H | GitHub Pro branch protection, SHA-pinned Actions, `permissions: contents: read`, `npm ci --ignore-scripts`, gitleaks, osv-scanner (flags `MAL-` advisories), zizmor, no deploy tokens on the laptop (§3.9). |
| **A7 Preview and e2e environments** | **I** drafts indexed, or reached through guessable preview URLs. **S** a staging copy used as a phishing clone. **T** test submissions landing in real lists or the CRM (a CASL problem). **E** dev servers or debug endpoints exposed. **Unknown:** who owns "utwebqdev". | H/H | S7, gate G4.6 and G6, synthetic data only, test sinks for forms and Stripe test keys, §2.8. |
| **A8 Third-party scripts and embeds** (Calendly, YouTube, analytics, Turnstile, a Meta Pixel later) | **T** a supply-chain compromise of a hosted script (the polyfill.io pattern, 2024) leading to card skimming or redirects. **I** tracking and profiling: VPPA exposure for video pages with a Pixel in the US; a Pixel on pages that feature children. **D** a vendor outage. | M/H | S4, CSP allowlist, third-party inventory G4.9, click-to-load facades, Calendly as an iframe without `widget.js`, no GTM. |
| **A9 Payments** (later) | **S** fake "pay your SymplyCity invoice" links sent to advertisers. **T** tampered amounts. **I** card data (out of scope if Stripe hosts the payment page). **R** chargebacks. Spoofed webhooks. | L/H | §5: Stripe-hosted only, prices set on the server, signed webhooks, and a published statement that we never ask for card numbers by email. |
| **A10 QR and short links** (`/q/{code}`, `/go/{advertiser}`) | **T** open-redirect abuse that lends our domain to phishing; a destination quietly swapped; **an advertiser's domain lapses and an attacker buys it, so a printed QR code now sends readers to them**. **S** stickers placed over printed QR codes ("quishing"), most likely on Annual City Editions left in public places. | M/M | S10, gate G4.8, a monthly destination check (§2.5), a short human-readable URL printed beside every QR code, destinations preferring our own advertiser pages. |
| **A11 Offer codes** | **T/E** guessing or enumerating codes if there is an online validation endpoint; codes shared on coupon sites; inflated redemption counts, which corrupts a success metric. **R** disputes over whether an offer was honoured. | L/M | Phase 1: static codes per advertiser and edition, with **no** validation endpoint and redemptions reported by the advertiser. If an online claim is built later: random codes of at least 50 bits, single use, rate limits, Turnstile, a cap per email address, expiry dates. |
| **A12 Accounts** (email, social, YouTube, Calendly, Zapier, PandaDoc, Google) | **S** account takeover, the most likely real incident. **E** Zapier zaps that can read forms, Sheets and mail together. **I** PandaDoc holds releases signed for minors. | H/H | Passkeys or app-based 2FA, a password manager, no shared logins, two owners on every critical account, stored recovery codes, a quarterly review of Zapier connections. |

### 1.3 Top five risks, in order
1. **Account takeover** of GitHub, the host, the registrar, email or social accounts (A12, A1).
2. **Personal data about residents and children** leaking through forms, previews, photo metadata or drafts (A2, A7, A5).
3. **Supply-chain compromise** through npm packages, Actions or hosted scripts (A6, A8).
4. **Compliance failures** that cost trust or money: CASL email, unlabelled paid features, a tracking pixel (§4).
5. **QR and redirect abuse** on print that lasts 12 months (A10).

---

## 2. The security gate

### 2.1 What "make sure site server not running" means, concretely

| # | Meaning | How we test it |
|---|---|---|
| a | No **local** dev or preview server is left running after the build: Astro `dev`/`preview`, Vite, `netlify dev`, `vercel dev`, `decap-server`, `python -m http.server`, or Node with `--inspect`. | G5.1–G5.3 (Linux VM) and G5.4 (Windows host). |
| b | No dev server was **deployed**: no Vite client, `/@fs/` paths, dev toolbar or `localhost` URLs in the build output, and the host does not answer dev paths. | G4.3, G6.4 |
| c | No **unexpected server endpoints** on the hosts: every function, edge function or on-demand route is in an inventory. | G4.13 |
| d | No **debug exposure**: source maps, `.env`, `.git`, config files or directory listings. | G4.1, G4.2, G6.4, G6.5 |
| e | **Admin routes protected**, and **preview and e2e sites password-protected and `noindex`**; production never `noindex`. | G4.6, G4.7, G6.1, G6.2 |

### 2.2 Where the gate sits in Avi's workflow

| Avi's step | What runs |
|---|---|
| 1. Pull `main`, rebase | G0 (branch, rebase and lock-file sanity) |
| 2. Push the feature branch | A pre-push hook scans the outgoing commits for secrets (G2.4); CI starts the jobs in §2.5 |
| 3. Build locally | `scripts/security-gate.sh --stage static` runs G0–G5 in a clean clone. **Blocking.** |
| 4. Deploy | The host builds a **protected preview** from the branch (no deploy token, §3.9) |
| 5. Run security checks | `scripts/security-gate.sh --stage deployed --url <preview>` runs G6 and G7 (CI must be green, including ZAP on the preview). **Blocking.** |
| 6. Deploy to e2e (utwebqdev) | Merge or fast-forward to branch `e2e`; the `symplycity-e2e` project builds. Then the post-deploy G6 probes and ZAP run against the e2e URL. A failure rolls e2e back to its last good deploy. |
| 7. (Proposed) Production | After QA signs off on e2e: merge to `main`. Production probes run (G6 with `--expect-public`, no `noindex`). |

**Exit codes:** 0 = PASS, 1 = FAIL, 2 = ERROR (a tool or the network was unavailable). **ERROR blocks**, so the gate fails closed. A documented fallback is allowed: if a binary can't be downloaded on the VM, the gate requires the same CI job to be green for this commit (G7).

### 2.3 What runs where

The VM has node 22, npm, npx, python3 and git. It has no docker, gh, trivy, semgrep or gitleaks.

| Tool | Local VM | GitHub Actions | Decision and reason |
|---|---|---|---|
| `npm ci --ignore-scripts`, `npm audit`, `npm audit signatures`, `npm query` | ✅ | ✅ | Built into npm 10. Fast. |
| **lockfile-lint** (4.x, a pinned **devDependency**, run with `npx --no-install`) | ✅ | ✅ | It catches lockfiles that point to non-registry or HTTP hosts. Pinning it as a devDependency avoids `npx --yes` downloading unpinned code at gate time. |
| **gitleaks ≥ 8.30.1** (binary to `$HOME/.local/bin`, checksum verified) | ✅ | ✅ | It scans history and the build output. Version 8.30.1 fixes CVE-2026-63728 (template injection that can leak environment variables). **Don't use custom report templates.** Betterleaks (MIT, by gitleaks' original author, v1.0, said to accept gitleaks configs unchanged) is the fallback if gitleaks stops shipping fixes. |
| **secretlint** (pinned devDependency) | Fallback only | — | Used only if the VM's egress allowlist blocks GitHub release downloads (which are served from `*.githubusercontent.com`). |
| **osv-scanner v2** (binary; v2.6.0 was the latest I could confirm) | ✅ if the download works | ✅ (`google/osv-scanner-action`) | It adds OSV data, including **malicious-package (`MAL-`) advisories**, on top of npm audit. |
| **Semgrep CE** (`pip install --user semgrep==<pinned>` if PyPI is reachable) | Optional | ✅ (`semgrep/semgrep` image, pinned by digest) | Replaces CodeQL, which is unavailable on this private personal repo. Opengrep (an open-source fork) is the fallback if Semgrep's rule licensing becomes a problem. |
| **zizmor** (GitHub Actions static analysis) | — | ✅ | Finds template injection, broad permissions and unpinned actions in our workflows. |
| **OWASP ZAP baseline** (`zaproxy/action-baseline`, pinned to a commit SHA) | — (no docker) | ✅ on the preview, e2e, and production (weekly) | Passive scan only, so it is safe against live hosts. I could not confirm the current release tag. Pin the SHA of the latest release when the workflow is added. |
| **Dependabot** (alerts, security updates, version updates) | — | ✅ (free on private repos) | Since July 2026, version updates wait a default cooldown before opening PRs, which blunts fresh malicious releases. |
| **CodeQL, GitHub secret scanning, push protection** | — | ❌ not available on this repo | They need a public repo, or an org on Team/Enterprise with GitHub Code Security / Secret Protection. Re-enable if S3 changes. |
| Gate scripts (`scripts/security/*.py`, standard library only) | ✅ | ✅ | Python 3.10 standard library only: no pip on the VM, and nothing new to trust. |

### 2.4 The checks

Notation: `$W` = the clean clone (`$HOME/gate/$SHA`), `$OUT` = build output (`$W/dist`), `$T` = `DEPLOY_TARGET` (`preview` | `e2e` | `production`). The commands are exact. The Python checkers are named, and their logic is described in words.

#### G0. Preconditions (step 1)
| ID | Check | Command | Pass rule |
|---|---|---|---|
| G0.1 | Not on `main`, rebased, clean tree | `git rev-parse --abbrev-ref HEAD`; `git fetch origin main -q && git merge-base --is-ancestor origin/main HEAD`; `git status --porcelain` | Branch ≠ `main`; the ancestor test exits 0; status is empty. |
| G0.2 | No stale git lock files (caused by the mounted-folder delete block) | `find .git -name '*.lock' -print` | No output. |
| G0.3 | Toolchain | `node -p "process.versions.node"`; `npm -v`; `test -f package-lock.json` | Node major is 24 or 26, or **22 only until 2027-03-31** (Node 22 reaches end of life on Apr 30, 2027). npm ≥ 10. The lockfile exists. |
| G0.4 | Clean-room clone | `git clone -q --no-hardlinks "$REPO" "$W" && git -C "$W" checkout -q "$SHA"` | Exit 0. Every later stage runs in `$W`. |

#### G1. Dependencies and supply chain (step 3)
| ID | Check | Command | Pass rule |
|---|---|---|---|
| G1.1 | Reproducible install with no lifecycle scripts | `npm ci --ignore-scripts --no-audit --no-fund` | Exit 0. |
| G1.2 | Packages that want install scripts are on an allowlist | `npm query ':attr(scripts, [preinstall]), :attr(scripts, [install]), :attr(scripts, [postinstall])'`, compared with `security/allowed-install-scripts.txt` | Every name is on the allowlist (each entry has a reason). Allowed packages are built with `npm rebuild <name>`. |
| G1.3 | Lockfile integrity | `npx --no-install lockfile-lint --path package-lock.json --type npm --allowed-hosts npm --validate-https --validate-integrity --validate-package-names` | Exit 0. |
| G1.4 | Known vulnerabilities | `npm audit --omit=dev --audit-level=high` **and** `npm audit --audit-level=critical` | Both exit 0: no high or critical issue in runtime dependencies, and no critical issue anywhere (build tools run on our machines). |
| G1.5 | Registry signatures and provenance | `npm audit signatures` | Exit 0. |
| G1.6 | OSV, including malicious packages | `osv-scanner scan source -L package-lock.json --format json --output reports/osv.json`, then `python3 scripts/security/osv_gate.py reports/osv.json` | FAIL on any `MAL-*` ID, or any group with `max_severity` ≥ 7.0 that is not in `osv-scanner.toml` ignores (each ignore has a reason and an `ignoreUntil` date at most 30 days out). |

#### G2. Secrets (steps 2 and 3)
| ID | Check | Command | Pass rule |
|---|---|---|---|
| G2.1 | Secrets anywhere in git history | `gitleaks git --redact --no-banner --exit-code 1 --report-format json --report-path reports/gitleaks-git.json .` | Exit 0. Every accepted false positive is a fingerprint in `.gitleaksignore` with a comment. |
| G2.2 | Secret-type files tracked in git | `git ls-files \| grep -E '(^\|/)(\.env(\..+)?\|.*\.(pem\|key\|p12\|pfx\|jks)\|id_(rsa\|ed25519)\|credentials.*\.json\|service-account.*\.json\|\.npmrc\|\.netrc)$' \| grep -v '\.env\.example$'` | No output. |
| G2.3 | `.gitignore` covers the dangerous paths | `git check-ignore -q .env .env.local dist/x node_modules/x .netlify/x .vercel/x reports/x` | Exit 0. |
| G2.4 | Pre-push hook installed | `git config core.hooksPath` = `.githooks`, and `.githooks/pre-push` runs `gitleaks git --redact --no-banner --exit-code 1 --log-opts="origin/main..HEAD" .` (or `secretlint` on the changed files as the fallback) | Present. **Warn**, don't fail, on a fresh machine. |

#### G3. Code rules (step 3, plus CI)
| ID | Check | Command | Pass rule |
|---|---|---|---|
| G3.1 | Project grep rules | `git grep -nE '<pattern>' -- src public` for each rule in `security/grep-rules.txt`, minus `security/allowlist.txt` | Zero unallowlisted hits. Rules: `set:html`, `innerHTML\s*=`, `dangerouslySetInnerHTML`, `\beval\(`, `new Function\(`; `youtube\.com/embed` (must be `youtube-nocookie.com`); `connect\.facebook\.net\|fbq\(`; `googletagmanager\.com`; `google\.com/recaptcha`; `unpkg\.com\|cdn\.jsdelivr\.net` (no runtime CDN scripts); `http://` outside localhost and XML namespaces; `PUBLIC_[A-Z_]*(SECRET\|TOKEN\|PASSWORD\|PRIVATE)`; `assets\.calendly\.com/assets/external/widget\.js`. |
| G3.2 | SAST (CI; local if Semgrep is installed) | `semgrep scan --config p/javascript --config p/typescript --config security/semgrep/ --metrics=off --error` | Exit 0. The custom rules cover Astro `set:html`, `postMessage` listeners without an origin check, and redirect targets built from request input. |
| G3.3 | Workflow security (CI) | `zizmor --min-severity medium .github/workflows` | Exit 0. |

#### G4. Build output (step 3, after `DEPLOY_TARGET=$T npm run build`)
| ID | Check | Command | Pass rule |
|---|---|---|---|
| G4.1 | No source maps | `find "$OUT" -name '*.map' -print -quit`; `grep -rIl 'sourceMappingURL=' "$OUT"` | Both empty. |
| G4.2 | No secrets, dotfiles or junk | `find "$OUT" \( -name '.env*' -o -name '*.pem' -o -name '*.key' -o -name '.git' -o -name '.DS_Store' -o -name 'desktop.ini' -o -name 'Thumbs.db' -o -name '*.bak' -o -name '*.orig' -o -name '*.swp' -o -name '*.log' -o -name 'package*.json' \) -not -path '*/.well-known/*'` | Empty. `desktop.ini` matters because the repo sits on Windows and OneDrive. |
| G4.3 | No dev-server leftovers | `grep -rIlE '/@vite/client\|/@fs/\|/@id/\|__vite_ping\|astro-dev-toolbar\|localhost:[0-9]+\|127\.0\.0\.1' "$OUT"` | Empty. |
| G4.4 | No secret values in bundles | `gitleaks dir --redact --no-banner --exit-code 1 "$OUT"`; `python3 scripts/security/env_leak.py "$OUT" security/secret-env-names.txt` (greps the output for the **value** of each named secret in the current environment; prints names only) | Both exit 0. |
| G4.5 | Required security files | `python3 scripts/security/required_files.py "$OUT"` | `/.well-known/security.txt` exists with `Contact:`, and `Expires:` at least 30 days in the future. `robots.txt` exists. The headers config (`_headers`/`netlify.toml` **[If Netlify]**, `vercel.json` **[If Vercel]**) sets every header in §3.1. |
| G4.6 | `noindex` in both directions (agrees with SEO's D13/T5) | `python3 scripts/security/noindex_guard.py "$OUT" --target "$T"` | Not production: every HTML page has `<meta name="robots" content="noindex…">`, the headers config sets `X-Robots-Tag: noindex, nofollow` on `/*`, robots.txt disallows `/`, and there is no sitemap. Production: no page outside `security/noindex-allowlist.txt` carries `noindex`, and the sitemap exists. |
| G4.7 | CMS admin bundle **[If git-based CMS]** (checked in the `cms` project build) | `python3 scripts/security/cms_guard.py <cms-out>` | `noindex` is set. The CMS script is self-hosted (no `https://` script `src`). The config has an approved `backend:` with no `test-repo`. No tokens (G4.4 also covers this). |
| G4.8 | QR and redirect lint | `python3 scripts/security/redirects_guard.py "$OUT" security/redirect-hosts.txt security/qr-registry.csv` | Every destination is HTTPS, and every external host is on the allowlist. No placeholder or splat appears in an external host. No rule takes its destination from the query string. Every `/q/` code is in the registry. **The registry is append-only**: a code's destination **host** can change only with a `reassigned_by` and date column filled in. |
| G4.9 | Third-party origin inventory, and CSP consistency | `python3 scripts/security/third_party.py "$OUT" security/third-party-origins.txt` | The origins in `script`, `iframe`, `img`, `link[rel=stylesheet\|preload]`, `source` and `form[action]` are a subset of the allowlist **and** of the CSP in the headers config. No `http://`. Plain `<a href>` links are exempt. |
| G4.10 | Inline scripts | Same script | Every inline `<script>` (other than `type="application/ld+json"`) has its SHA-256 listed in the CSP `script-src`. Target: zero inline scripts, one allowed (for example, a theme toggle). |
| G4.11 | Forms | `python3 scripts/security/forms_guard.py "$OUT"` | Each form uses `method=post` and a same-origin or allowlisted `action`. A honeypot field is present. There is **no `type=file`** in phase 1. **No consent or newsletter checkbox has `checked`** (CASL). The required notice text is present (§4.3, step 1). |
| G4.12 | No GPS in images | `python3 scripts/security/exif_gps.py "$OUT" "$W/public"` (reads the JPEG APP1/Exif segment for tag 0x8825 and the PNG `eXIf` chunk; standard library only) | Zero files with GPS data. Images processed by Astro's pipeline are re-encoded and lose their metadata, but files in `public/` and CMS uploads are copied as is. |
| G4.13 | Endpoint inventory | `python3 scripts/security/endpoints.py "$W"` (lists `netlify/functions/*`, `netlify/edge-functions/*`, `api/*` and Astro routes with `prerender = false`) | Matches `security/endpoints.txt`, where each entry has an owner, a purpose and a review date. Nothing unlisted. |
| G4.14 | Consent metadata on stories | `python3 scripts/security/consent_guard.py "$W/src/content"` | Every published story about a `person`, `family` or `organization` has `consent.releaseId`. If `minorsPresent: true`, it also has `consent.guardianReleaseId`. No field named like `homeAddress`. A street-address pattern in a person or family story is a **FAIL**; in a business story it is a **WARN**. |

#### G5. "No site server running" (start and end of every gate run)
| ID | Check | Command (Linux VM) | Pass rule |
|---|---|---|---|
| G5.1 | No listeners on dev, preview or inspector ports | `ss -H -ltn '( sport = :3000 or sport = :4321 or sport = :4322 or sport = :5173 or sport = :6006 or sport = :8080 or sport = :8081 or sport = :8888 or sport = :9229 or sport = :24678 )'` | Empty. (4321 Astro, 5173 Vite, 8888 `netlify dev`, 3000 `vercel dev`, 8081 `decap-server`, 6006 Storybook, 9229 Node inspector, 24678 Vite HMR.) |
| G5.2 | No dev-server processes | `pgrep -af -u "$(id -u)" -- '(astro\|vite\|netlify\|vercel\|decap-server\|http-server\|live-server\|wrangler)( .*)?(dev\|preview\|serve)\|python3? -m http\.server\|node .*--inspect'` (the script drops its own PID) | Empty. The script **lists, it does not kill**. With `--stop`, it sends SIGTERM only to PIDs whose `/proc/<pid>/cwd` is inside `$W` or the repo. |
| G5.3 | No dev server set to listen on the LAN | `grep -nE '"(dev\|preview)":\s*".*--host' package.json` | Empty, or the line is allowlisted with a reason. |
| G5.4 | **Windows host** (if Avi ran a server in PowerShell) | `Get-NetTCPConnection -State Listen -LocalPort 3000,4321,4322,5173,6006,8080,8081,8888,9229 -ErrorAction SilentlyContinue`; `Get-CimInstance Win32_Process -Filter "Name='node.exe'" \| Select ProcessId,CommandLine` | No listeners, and no `node.exe` whose command line contains `astro`/`vite`/`netlify`/`vercel` with `dev\|preview`. This is a checklist item: the VM cannot see Windows processes. |

#### G6. Deployed site probes (step 5 on the preview; step 6 on e2e; step 7 on production)
`python3 scripts/security/probe.py --url "$TARGET_URL" --target "$T"`. The auth value comes from `GATE_PREVIEW_AUTH` in the environment, never from the repo. Standard-library HTTP only.

| ID | Check | Pass rule |
|---|---|---|
| G6.1 | Access control | Preview and e2e: an unauthenticated `GET /` returns **401** (or a 302 to the host's login page). Production: 200. |
| G6.2 | Robots | Preview and e2e: the `X-Robots-Tag` header contains `noindex`. Production: absent on HTML. |
| G6.3 | Security headers | Every header in §3.1 is present with the expected value (compared with `security/expected-headers.json`). HSTS is checked on custom domains only. |
| G6.4 | Sensitive and dev paths | `/.env`, `/.git/HEAD`, `/.git/config`, `/package.json`, `/package-lock.json`, `/netlify.toml`, `/vercel.json`, `/astro.config.mjs`, `/src/`, `/node_modules/`, `/.vscode/`, `/@vite/client`, `/__vite_ping`, `/server-status`, and five `/_astro/*.js.map` URLs from the build manifest all return **404**. |
| G6.5 | No directory listing | `GET /_astro/`, `/images/`, `/uploads/` return 404, and no body contains `Index of`. |
| G6.6 | TLS and redirects | `http://` gets a 301 to `https://` on the same host. The certificate validates without `-k`. |
| G6.7 | Open-redirect probes | `/q/zz-test?url=https://evil.example`, `/q/%2F%2Fevil.example`, `/go/x?to=https://evil.example` and `//evil.example/%2e%2e` never return a `Location` header pointing to a host outside the allowlist. |
| G6.8 | Form abuse (preview and e2e only, against **test sinks**) | A filled honeypot is rejected or silently dropped (never stored as verified). A 1 MB body is rejected. With Turnstile on, a missing token gets 400/403. |
| G6.9 | Cookies | No `Set-Cookie` from our origin on public pages, except the host's auth cookie on previews. Any cookie has `Secure`, `HttpOnly` (unless documented) and `SameSite=Lax` or `Strict`. |
| G6.10 | Information leaks | No `X-Powered-By`. No version numbers in `Server`. No stack traces on a forced 404 or 405. |

#### G7. CI status for this commit (step 5, before step 6)
| ID | Check | Command | Pass rule |
|---|---|---|---|
| G7.1 | All required workflows are green for `HEAD` | `curl -fsS -H "Authorization: Bearer $GH_STATUS_TOKEN" "https://api.github.com/repos/Emerxingx/Symplycity/actions/runs?head_sha=$SHA&per_page=50"`, then `python3 scripts/security/ci_gate.py` | The latest run of each of `deps`, `secrets`, `sast`, `workflow-lint`, `build-output` and `zap-preview` has `conclusion == "success"`. The token is a fine-grained PAT for **this repo only**, with *Actions: read* and *Metadata: read*, a 90-day expiry, and it is stored in the VM home (mode 600), never in the mounted folder. |
| G7.2 | Waivers are current | `python3 scripts/security/waivers.py security/waivers.yml` | No waiver has expired. Each has an ID, a reason, an owner and an expiry at most 30 days out. |

### 2.5 GitHub Actions (CI)
- **Workflow `security.yml`**, triggered on `pull_request`, pushes to `main` and `e2e`, and a weekly `schedule`:
  - Top level: `permissions: contents: read`.
  - Every action is **pinned to a full commit SHA**, and checkout uses `persist-credentials: false`.
  - No `pull_request_target`.
  - Jobs: `deps` (G1), `secrets` (gitleaks over full history, `fetch-depth: 0`), `sast` (Semgrep container), `workflow-lint` (zizmor), `build-output` (build, then G4 with `--target preview`).
- **Workflow `zap.yml`**, triggered on `deployment_status` when `state == success`:
  - Target: `environment_url`.
  - `zaproxy/action-baseline` with `rules_file_name: .zap/rules.tsv`, `cmd_options: -a`, `fail_action: true`, `allow_issue_writing: false`.
  - **[If Netlify]** auth comes from `ZAP_AUTH_HEADER_VALUE: Basic …` plus `ZAP_AUTH_HEADER_SITE: <preview host>`, so the credential is never sent to third-party hosts.
  - **[If Vercel]**: `ZAP_AUTH_HEADER: x-vercel-protection-bypass` with the bypass secret.
  - If the host posts only commit statuses, use `on: status` and work out the preview URL. The Developer confirms which applies on the first PR.
  - `rules.tsv` FAIL list: 10038 (no CSP), 10020 (anti-clickjacking), 10021 (nosniff), 10035 (HSTS, custom domains only), 10010/10011/10054 (cookie flags), 10098 (CORS), 90022 (error disclosure).
  - WARN list: 10055 (CSP weaknesses), 10202 (anti-CSRF on static forms), 10017 (cross-domain script inclusion; it is expected for allowlisted origins, and G4.9 is the check that decides).
  - IGNORE list: 10096, 10109, 10049, 10015.
- **Weekly schedule on `main`**:
  - `deps` and osv-scanner.
  - ZAP baseline against **production**. It is passive, so this is safe.
  - security.txt expiry.
  - **QR and `/go` destination check:** every registered external destination resolves over TLS, returns 2xx/3xx, and its final host still equals the registered host. A failure opens an issue and points the code at a SymplyCity fallback page until someone reviews it.
- **Dependabot:**
  - `npm` weekly. Minor and patch updates for dev dependencies are grouped; security updates are ungrouped.
  - `github-actions` weekly, which keeps the pinned SHAs current.
  - The default cooldown stays on.
- **Branch protection on `main` and `e2e`** (needs GitHub Pro, S3):
  - Require a PR.
  - Require the status checks above, plus `zap-preview` for `main`.
  - Require linear history (this matches the rebase workflow).
  - Block force pushes and deletions. Do not allow bypass.
  - No required approvals while Avi is the only maintainer, because you cannot approve your own PR.
  - Add a CODEOWNERS review when a second developer joins.
- **Actions settings:**
  - Allow only owner actions and a short allowlist: `actions/checkout`, `actions/setup-node`, `google/osv-scanner-action`, `zaproxy/action-baseline`.
  - Turn on "Require actions to be pinned to a full-length commit SHA".
  - Default `GITHUB_TOKEN` permissions set to read-only.

### 2.6 `scripts/security-gate.sh`: outline (no code)
```
usage: security-gate.sh --stage static|deployed [--target preview|e2e|production] [--url URL] [--stop]
 0. set strict mode; record start time, SHA, target; mkdir reports/ (git-ignored)
 1. G5 process/port check (pre)               -> FAIL fast if a dev server is running
 2. G0 preconditions; clean clone into $HOME/gate/$SHA (G0.4)
 3. ensure tools: node/npm versions; gitleaks >=8.30.1 and osv-scanner in ~/.local/bin
      (download from GitHub releases + sha256 verify; on download failure mark "CI-FALLBACK")
 4. --stage static:
      G1 deps -> G2 secrets -> G3.1 grep rules (G3.2 if semgrep present)
      DEPLOY_TARGET=$target npm run build  (in clean clone; no server started)
      G4.1..G4.14 build-output checks
 5. --stage deployed:
      require --url; G6.1..G6.10 probes; G7.1 CI status; G7.2 waivers
      (CI-FALLBACK items from step 3 must be green in G7.1)
 6. G5 process/port check (post)
 7. write reports/security-gate-$SHA.json + one-line-per-check summary table;
    exit 0 PASS / 1 FAIL / 2 ERROR
 Step-6 helper (deploy-e2e.sh) refuses to push to `e2e` unless
 reports/security-gate-$SHA.json for HEAD exists with stage=deployed and result=PASS.
```
Target run time: under 3 minutes for `static` and under 1 minute for `deployed`, not counting CI.

### 2.7 Waivers and failures
- A failing check can only be waived in `security/waivers.yml`: check ID, item, reason, owner, and an expiry at most 30 days out. The waiver file needs the same PR review as code.
- Severity SLAs for dependency issues: critical within 48 hours, high within 7 days, medium in the next release.

### 2.8 If "utwebqdev" turns out to be a self-managed server
The name reads like a corporate naming scheme (web, QA, dev). **Before any deploy:**
1. Confirm who owns the server and who administers it, **in writing**. If it belongs to a third party or an employer, we need their authorization and a data-handling agreement.
2. Confirm that only 80 and 443 are open to the internet. SSH should be key-only, from an allowlist or through a VPN. Automatic security updates should be on.
3. Add these to G6:
   - Directory listing off (nginx `autoindex off`, Apache `-Indexes`).
   - `server_tokens off`.
   - TLS 1.2+ only.
   - No `.git` in the web root.
   - The site is served as static files, **with no Node or dev server process behind it**.
   - Port probes with a Python socket connect to the top 20 ports, against our own host only.

Until then, S7 holds: e2e is the `symplycity-e2e` host project, aliased `utwebqdev.symplycity.com`.

---

## 3. Hardening baseline

### 3.1 HTTP security headers (production, all pages)

| Header | Value | Notes |
|---|---|---|
| `Content-Security-Policy` | See the starter below | Header only (S9). |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | **Preload only after 60 days of clean operation** and a check that every `*.symplycity.com` host serves HTTPS. Preload is hard to undo. Set the header explicitly rather than relying on the host's default. |
| `X-Content-Type-Options` | `nosniff` | |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | **Do not use `no-referrer` or `same-origin`.** YouTube embeds fail with "Error 153" when the referrer is stripped. |
| `Permissions-Policy` | `accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=(), autoplay=(self "https://www.youtube-nocookie.com"), encrypted-media=(self "https://www.youtube-nocookie.com"), fullscreen=(self "https://www.youtube-nocookie.com"), picture-in-picture=(self "https://www.youtube-nocookie.com")` | Don't blanket-deny autoplay, encrypted-media, fullscreen or picture-in-picture, or the YouTube player breaks. The iframe's `allow` attribute must list the same features. |
| `Cross-Origin-Opener-Policy` | `same-origin` | On the CMS origin, use `same-origin-allow-popups` if its login uses an OAuth popup. |
| `X-Frame-Options` | `DENY` | Legacy backup for `frame-ancestors`. |
| `X-Robots-Tag` | `noindex, nofollow` on **every** response in preview and e2e, and on the CMS origin | Production: only on edition PDFs and media-kit PDFs (SEO's D5). |

**Starter CSP (production):**
```
default-src 'self';
script-src 'self' https://cdn.usefathom.com [https://challenges.cloudflare.com if Turnstile];
style-src 'self' 'unsafe-inline';
img-src 'self' data: https://i.ytimg.com;
font-src 'self';
connect-src 'self' [analytics beacon origin as documented by Fathom];
frame-src https://www.youtube-nocookie.com https://calendly.com [https://challenges.cloudflare.com if Turnstile];
form-action 'self' [https://checkout.stripe.com only if a form POST redirects to Checkout];
frame-ancestors 'none';
base-uri 'self';
object-src 'none';
manifest-src 'self';
worker-src 'self';
upgrade-insecure-requests
```
- **Analytics:** add the exact origins Fathom documents. G4.9 and QA's browser tests confirm them.
- **Styles:** `style-src 'unsafe-inline'` is a known compromise, because Astro inlines small stylesheets. Backlog item: set Astro's `inlineStylesheets: 'never'` and drop `'unsafe-inline'` in phase 2.
- **Scripts:** keep them external (Vite `assetsInlineLimit: 0` for scripts). One inline script is allowed by hash.
- **Reporting:** no CSP reporting endpoint in phase 1 (privacy and cost). QA's Playwright suite fails on any `securitypolicyviolation` event instead.
- **Previews:** host preview toolbars (the Netlify Drawer, the Vercel Toolbar) must be turned off on **e2e**, so that CSP results there match production.
- **[If Netlify]:** check how overlapping `_headers` rules combine. Two CSP headers become two policies, and the stricter one wins. Serving the CMS from its own origin (S8) avoids needing a route-level CSP override.

### 3.2 Third-party embeds and scripts

| Item | Decision | CSP impact |
|---|---|---|
| **YouTube** | A **click-to-load facade** with a poster we host (I agree with Growth's video player decision). After the click, it loads an iframe from `www.youtube-nocookie.com`. The privacy notice says that privacy-enhanced mode still stores data once a video plays. | `frame-src` youtube-nocookie. `img-src i.ytimg.com` only if we don't self-host the posters. |
| **Calendly** (`/book`) | A plain `<iframe src="https://calendly.com/<event>?embed_domain=symplycity.com&embed_type=Inline&utm_…">`. A first-party script adds the UTMs. **No `widget.js`**: it runs third-party code on our origin, and users report it needs `unsafe-inline`/`unsafe-eval`. Any `message` listener (for Fathom's booking event) must check `event.origin === "https://calendly.com"`. | `frame-src https://calendly.com`. |
| **Analytics** | Fathom (cookieless), or the host's server-side analytics. No GA4. **No GTM, ever.** | `script-src` and `connect-src` for the vendor. |
| **Fonts** | Montserrat, self-hosted (Astro 6 Fonts API), replacing the prototype's Google Fonts. | `font-src 'self'`. |
| **Turnstile** | Only if S6 triggers. | `script-src` and `frame-src challenges.cloudflare.com`. |
| **Meta Pixel / CAPI** | Not at launch (S4). If Growth's trigger is met: opt-in only, never on story, video, nomination or children-related pages, and Global Privacy Control respected. | It would add `connect.facebook.net` to `script-src`, and only on the allowed routes. |
| **Social embeds** (Instagram/Facebook) | Don't embed them. Use a static card that links out. Growth also noted that Meta's embed script loads tracking. | None. |

### 3.3 Domain, DNS and email
- **Registrar:**
  - 2FA, registrar lock and auto-renew on symplycity.com and emerxingmedia.com.
  - Two people with access.
  - DNSSEC if both the registrar and the DNS host support it.
- **CAA records:** restrict which certificate authorities can issue for the domain. **First check which CA each host uses**, or certificate renewal will break.
- **Email authentication:**
  - If symplycity.com sends no mail: publish `v=spf1 -all`, a null MX and DMARC `p=reject`.
  - Once the newsletter ESP sends from it: set up DKIM through the ESP, start DMARC at `p=quarantine`, then move to `p=reject`.
  - Do the same for emerxing.com (Hostinger).
- **Takeover checks:** subdomain takeover is caught by the weekly check that every CNAME points at a live project we own.

### 3.4 Cookie policy
- **Launch state: no non-essential cookies, so no banner** (see §4.5 for the legal basis). The privacy page lists what can store data:
  - the host's auth cookie (previews only);
  - Calendly, inside its iframe on `/book`;
  - YouTube, after a click;
  - Turnstile, if added.
- **Any first-party cookie we ever set:**
  - the `__Host-` prefix, `Secure`, `HttpOnly` (unless JavaScript must read it), `SameSite=Lax`, `Path=/`, and no `Domain` attribute;
  - a lifetime of 13 months or less;
  - a listing in the privacy page.
- **Consent choices:** stored in `localStorage`, not in a cookie.
- **UTMs:** first-touch UTMs live in `sessionStorage` (Growth §5.3). That is acceptable and disclosed.

### 3.5 Forms: spam and abuse (S6)
- **[If Netlify Forms]:**
  - The `netlify-honeypot` attribute.
  - Akismet filtering, which is always on.
  - Do **not** turn on Netlify's built-in reCAPTCHA.
- **Server-side validation** (a function, or the form service's rules):
  - Field lengths: name ≤ 100, message ≤ 3,000.
  - At most 2 URLs in free text.
  - Email syntax.
  - A `community` dropdown checked against an enum.
- **Notifications are plain text.** Exports to Sheets escape cells that start with `=`, `+`, `-` or `@`.
- **Rate limit:** about 5 submissions per IP per 10 minutes per form, using the host's WAF or rate-limit feature if the chosen plan has one (**[If Vercel]**: a WAF custom rule; **[If Netlify]**: check plan availability). Otherwise Turnstile is the brake.
- **Turnstile, when triggered:** managed or invisible mode, **verified server-side** through `siteverify` from a function. Never trust the client.
- **Newsletter:** double opt-in, which is the anti-bot control and the CASL evidence at the same time. Confirmation links expire after 7 days.
- **Test sinks:** preview and e2e forms post to a test inbox and a test list (G6.8). They never feed production.

### 3.6 File uploads (S5)
- **Phase 1: no `type=file` on public forms.** G4.11 enforces this.
  - The nomination form asks for a description and contact details only.
  - Photos come **after** the release, through a private channel for that one feature: a Drive folder shared only with that person's account, or the e-sign tool's attachment request if PandaDoc supports one (to verify).
- **Phase 2, if triggered:**
  - The browser uploads **directly to private object storage** through a short-lived pre-signed URL issued by a function. A Canadian region is preferred. There are no public buckets, and files are never served from the `symplycity.com` origin.
  - Allowed types: JPEG, PNG, WebP, HEIC, verified by **magic bytes**. No SVG, PDF or archives.
  - Limits: 10 MB per file, 5 files, and Turnstile on the form.
  - Every image is **re-encoded** (sharp) on ingest. This strips EXIF, GPS data included, and neutralizes polyglot files.
  - Only editors can access the files. Unused originals are deleted after 90 days.
  - Before publishing, G4.12 catches anything that slipped through.
- **Editorial uploads in the CMS** are covered by G4.12. Editors also get a checklist item: "location data off on your phone camera for shoots at people's homes".

### 3.7 CMS authentication
- **[If git-based CMS]** (Decap or Sveltia):
  - Editors sign in with **their own GitHub accounts** with 2FA (GitHub requires 2FA for code contributors). Passkeys are preferred.
  - Content changes go through the editorial workflow as **PRs**, so the gate and branch protection apply to content too.
  - The CMS bundle is **self-hosted and pinned**, not loaded from unpkg.
  - It runs on its own origin (S8).
  - Raw HTML in Markdown is disabled for editors, and any `set:html` gets sanitized input.
  - **Avoid Netlify Git Gateway for new work.** Netlify reversed the deprecation of Netlify Identity in Feb 2026, but a forum report says Git Gateway itself stays deprecated (security fixes only). I haven't confirmed that in Netlify's docs.
- **[If SaaS CMS]:**
  - SSO through Google Workspace or GitHub, with 2FA **enforced at the identity provider**.
  - Roles: only Avi is admin; editors can't change the schema or webhooks.
  - A private dataset or space.
  - The build reads with a **read-only token** that exists only at build time and never ships to the client.
  - The webhook that triggers builds carries a secret.
  - The schema requires the consent fields G4.14 checks (agrees with SEO's request for consent flags in the content model).

### 3.8 GitHub settings (S3)
- **Upgrade the `Emerxingx` account to GitHub Pro.** Branch protection on private repos needs it. Historically it cost about US$4 a month; confirm the current price.
- **Branch protection and Actions settings** as in §2.5.
- **Dependabot alerts and security updates:** on.
- **Secret scanning and CodeQL are not available on this repo.** The gate's gitleaks and Semgrep cover the gap.
- **2FA:** required on every account that can push. Review the security log monthly.
- **Signed commits:** not required (S12).
- **Business continuity:** a second owner. Personal accounts can't share ownership, so plan an org move when the team grows. Also a monthly `git bundle` backup to a restricted Drive folder (§6).

### 3.9 Deploy tokens and secrets
- **No deploy tokens on the laptop or the VM.**
  - Every deploy goes through the host's Git integration. The host's GitHub App is installed on **this repo only**.
  - Step 4 (preview) and step 6 (e2e) are pushes, not CLI deploys.
- **If a CLI deploy from Actions is ever needed:**
  - **[If Netlify]**: a personal access token with an expiry date, stored as a GitHub secret and rotated every 90 days. As far as I know, Netlify tokens can't be scoped to one site (verify), which is why we avoid them.
  - **[If Vercel]**: a token scoped to the team, with an expiry.
- **The VM's GitHub credential:** a fine-grained PAT for **this repo only**.
  - Permissions: *Contents RW*, *Pull requests RW*, *Actions read*.
  - A 90-day expiry.
  - Stored in the VM home with mode 600, never inside the OneDrive folder.
- **Secrets inventory** (`security/secret-env-names.txt`, names only): Turnstile secret, Stripe restricted key, webhook secrets, CMS read token, form-handler keys.
  - All live in host environment variables, **scoped by context** (production / preview / e2e project).
  - **e2e holds only test keys.**
  - Nothing secret is named `PUBLIC_*`. With Astro's `astro:env`, secrets are declared `context: "server", access: "secret"`.
  - `.env.example` is committed. Real `.env` files never sit in OneDrive.
  - **[If Netlify]**: the Personal and Pro plans also have "smart secret detection" in build output, which adds a second net on top of G4.4.
- **Rotation:** every 90 days, and right away after any suspected exposure, a departing person, or a G2/G4.4 failure.

### 3.10 Preview and e2e protection (S7)

| Host | Decision | Why |
|---|---|---|
| **[If Netlify]** | An **edge-function Basic-Auth guard**. It runs in every non-production context and in the `symplycity-e2e` project, reads its credential from an environment variable at runtime, compares in constant time, and adds `X-Robots-Tag`. Pro's "Previews only" password can be added on top for people. | Netlify's password protection exists only on Pro, and I found no documented bypass for automation tools. Basic-Auth in `_headers` would put the password in the repo and the build output. An edge guard works on any plan and lets ZAP and Playwright send an `Authorization` header. |
| **[If Vercel]** | Vercel Authentication on all deployments of the e2e project and on previews, plus *Protection Bypass for Automation* for ZAP and Playwright. Password Protection is a US$20/month add-on per project on Pro, and isn't needed. | Vercel Authentication is included on all plans. **The Hobby plan is for non-commercial use, so this site needs Pro.** The docs section that says so was collapsed when I checked; confirm it. |

Both hosts: synthetic data only, test form sinks, Stripe test mode, and G6.1/G6.2 on every deploy.

### 3.11 QR short links and offer codes (S10)
- **`/q/{code}` (SEO and Growth agree on this route):**
  - A static map compiled at build time from `security/qr-registry.csv`: code, destination, owner, date and reassignment fields.
  - A 302 to the registered destination, with UTMs added at build time.
  - **No query-string destinations. Unknown codes get a 404 page with search**, never a redirect.
  - Scans are counted through the landing page's analytics (`utm_medium=qr`). If a counting function is built, it stores no IP address (as Growth requires) and has its own rate limit.
- **`/go/{advertiser}`:**
  - Same rules. The destination host must be in `redirect-hosts.txt`, which the weekly check verifies (§2.5).
  - Prefer pointing QR codes at our **advertiser page**, which links out. Then a lapsed advertiser domain only changes one link on our site.
- **Print:**
  - A short human-readable URL (for example `symplycity.com/q/mm2703`) next to every QR code, so readers can see the domain.
  - Annual City Editions in public places get a one-line notice: "All our codes start with symplycity.com".
- **Offer codes:** see A11. **No online validation endpoint in phase 1.**

---

## 4. Privacy and compliance (mark: ⚖ = verify with counsel)

### 4.1 Which law applies to which data

| Data | Whose | Law today | Notes |
|---|---|---|---|
| Story nominations (nominator and nominee) | BC residents | **BC PIPA**. A federal order exempts BC PIPA organizations from PIPEDA Part 1 for collection, use and disclosure **within BC**. | PIPA excludes collection "for journalistic, artistic or literary purposes". BC's own guidance says the media stay responsible for unrelated purposes such as marketing. Paid features, the newsletter and analytics are commercial, so **don't rely on the exclusion**: use consent and releases. ⚖ |
| Featured people's releases, photos, minors | BC residents | BC PIPA plus contract law (the release) | Minors: see §4.3. ⚖ |
| Advertiser enquiries | Business owners | Mostly outside PIPA's "personal information": PIPA excludes **contact information** used to reach someone at their place of business. A sole proprietor's home details are still personal information. | **CASL** still applies to every commercial email (§4.4). ⚖ |
| Newsletter subscribers | Residents | BC PIPA + **CASL** | Double opt-in plus a consent log. |
| Analytics | Visitors | Cookieless aggregates are unlikely to be personal information. | Disclosed anyway. |
| Anything crossing provincial or national borders (visitors or advertisers outside BC, future Alberta or US titles; data disclosed out of province for consideration) | Anyone | **PIPEDA** for those flows. Later: Alberta PIPA, Quebec Law 25, US state laws. | US processors (Netlify/Vercel, Stripe, ESP, Fathom's infrastructure): we stay accountable, and the privacy notice must say data may be processed outside Canada. ⚖ |

**Watch list:**
- **Bill C-36, the *Protecting Privacy and Consumer Data Act*.**
  - Tabled Jun 15, 2026. Per LegisInfo, still at **second reading**, with the last debate on Nov 30, 2026. (Growth's file says "first reading": that is now out of date.)
  - It would replace PIPEDA Part 1.
  - It treats **minors' (under 18) information as sensitive**.
  - Its business-activity and legitimate-interest exceptions **don't apply** to "influencing the individual's behaviour or decisions". In practice, that means express consent for ad tracking.
  - Penalties up to the greater of $10M or 3% of global revenue (higher for offences), and a private right of action.
  - **Design to it now**; it costs us little.
- **OPC Children's Privacy Code** (final, Oct 20, 2026; not binding, but the OPC will likely apply it).
  - It covers PIPEDA-regulated online services that are **likely to be accessed by children**, meaning under 18.
  - Requirements: privacy-protective defaults, **no profiling or targeted ads**, and parental consent generally under 13.
  - Our story pages featuring children are exactly the case it describes. That is one more reason for S4.
- **Breach notification:**
  - BC PIPA **has no mandatory** breach reporting today. OIPC BC encourages voluntary reports.
  - PIPEDA requires reporting to the OPC and notifying individuals when there is a "real risk of significant harm", and keeping **a record of every breach for 24 months**.
  - **Policy: run every breach to the PIPEDA standard** (§6).
- **PIPA basics we must meet now:**
  - Name a **privacy officer**. Avi, with Moaziz as backup.
  - Written policies.
  - Answer access and correction requests within the statutory 30-day window.
  - Keep personal information that was **used to make a decision about the person for at least one year** after the decision. This applies to nomination decisions. ⚖

### 4.2 Data inventory and retention

| Record | System | Retention | Deletion |
|---|---|---|---|
| Nomination (not selected) | Form backend, then export | Backend copy: **30 days** (export, then delete; Netlify itself recommends regular export and deletion). Export: **12 months** after the decision (PIPA's one-year minimum). | Delete the export row. If the nominee was never contacted, nothing is kept. |
| Nomination (selected) and feature file | Restricted Drive folder | While the story is published, plus 2 years | The raw interview and unused photos go **12 months after publication**. |
| Signed releases (adults, guardians) | PandaDoc, plus a PDF in the feature folder | **While the content is in use, plus 6 years** (proof of consent) ⚖ | Kept as evidence, even after a takedown. |
| Advertiser enquiries (no deal) | CRM or Sheet | 24 months after last contact | Purge every quarter. |
| Advertiser contracts and payments | PandaDoc, Stripe, books | 6 years after the tax year (CRA books-and-records rule) ⚖ | |
| Newsletter subscriber and consent log | ESP | While subscribed. Consent evidence (form version, timestamp, confirmation) kept **at least 3 years after the last message** ⚖ | Unsubscribing suppresses the address; it is not deleted until the evidence period ends. |
| Spam submissions | Form backend | 30 days | Automatic or monthly purge. |
| Analytics | Fathom | Aggregates only | n/a |
| Preview and e2e data | Synthetic only | n/a | Never real people. |
| Breach log | Restricted doc | 24 months minimum | |

### 4.3 Consent and release flow for featured people
1. **Nomination form.**
   - The nominator says how they know the nominee.
   - An **unticked** box: "I've asked the person, or I understand SymplyCity will contact them first."
   - On-form guidance: *don't include children's names, health details or any home address*.
   - A notice of purpose, retention and the privacy officer's contact (G4.11 checks it is there).
2. **Contact the nominee directly**, not through the nominator. No reply in 30 days means deletion.
3. **Release through PandaDoc**, one template per subject type. It covers:
   - **Media**: print, web, social, YouTube, search indexing.
   - **AI training**: our position per SEO's D14.
   - **Duration and territory.**
   - **Location detail**: neighbourhood only, never a street.
   - **Faces**: whether children's faces may be shown.
   - **Quote review.**
   - **Withdrawal**: future uses can be withdrawn. Printed copies cannot be recalled, and the release says so.
   - **Takedown SLA**: web within 1 business day (SEO proposes 24 hours), social and YouTube within 3 business days.
4. **Minors**, meaning **under 19 in BC** (the age of majority; a minor's signature on a release is weak):
   - A **parent or guardian signs**.
   - Children aged about 13 and up also give a **recorded assent** (OPC Code: from 13 they consent for themselves to *online data processing*; the release is a separate contract question). ⚖
   - What we publish: first name only, no school combined with age, no routines or regular locations, and **no geotags** (G4.12).
   - Other children in a photo need their own release, or they are cropped or blurred.
5. **The CMS blocks publishing** without `releaseId`, and without `guardianReleaseId` when minors appear (G4.14).
6. **UGC:** Growth's `/share/release` idea should be a **PandaDoc template**, not a home-made web form. The e-sign audit trail is the evidence.

### 4.4 CASL (newsletter and advertiser email)
- **Express consent request** (newsletter, and the optional box on other forms):
  - an **unticked** checkbox (the CRTC says a pre-checked box isn't consent), or a form whose only purpose is subscribing;
  - the purpose;
  - who is asking ("EmerXing Media, publisher of SYMPLY CITY");
  - a mailing address and a phone number, email or web address;
  - a statement that consent can be withdrawn.
- **Every commercial email**, including **one-to-one sales emails from Hostinger**, carries:
  - the sender's identity and mailing address (a P.O. box is acceptable; it must stay valid for 60 days after sending);
  - a contact method;
  - a working **unsubscribe**, live for at least 60 days and honoured within **10 business days**.
- **Advertiser prospecting:**
  - The **conspicuous-publication** route applies only if the business published the address itself, didn't say "no unsolicited messages", and the message is relevant to their business role. **Log the source URL and date** for each prospect.
  - Implied consent lasts **6 months after an inquiry** and **2 years after a purchase or contract**.
  - Otherwise, get express consent by phone or in person and **record it**.
  - **No bought lists.**
- **Penalties:** up to $10M per violation for a business. Directors and officers can be personally liable.
- **The CASL footer:** I could not find it in `brief.md`. It may be in the launch kit, which I can't read here. Check it against the bullets above, especially the mailing address, the unsubscribe and "sent on behalf of" wording.

### 4.5 Privacy policy and cookie consent
- **Privacy policy** (a plain-language page at `/privacy`, which is the sitemap's "Privacy and consent"):
  - who we are and the privacy officer's contact;
  - what we collect, per form;
  - purposes;
  - consent and how to withdraw it;
  - service providers, and **processing outside Canada**;
  - retention (§4.2);
  - safeguards;
  - access and correction rights;
  - complaints to OIPC BC or the OPC;
  - children;
  - analytics and embeds (§3.4);
  - CASL;
  - the editorial-purposes note.
- **Does Canada require a cookie banner?**
  - **No law specifically requires one.** PIPEDA and PIPA require **meaningful consent** that fits the sensitivity.
  - The OPC accepts **opt-out** consent for behavioural advertising only if the purposes are obvious and not buried, notice comes at or before collection, opting out is easy, immediate and persistent, the data is non-sensitive, and it is deleted or de-identified quickly.
  - The OPC treats a banner as one way to give notice, not a requirement. It says not to track children, and not to use tracking people cannot decline, such as fingerprinting.
  - **Quebec** (Law 25) requires identifying, locating or profiling technology to be **off by default** for businesses subject to it ⚖.
  - With S4, we set nothing non-essential, so **no banner**.
  - If a Pixel is ever added, use **opt-in** through a simple equal-choice prompt. That satisfies Quebec, C-36's direction and US opt-out laws at once.

### 4.6 Labelling paid content
- **Ad Standards Canada:**
  - **Clause 2** of the Canadian Code of Advertising Standards forbids presenting an ad in a format that hides that it is an ad.
  - **Clause 7** requires testimonials to be genuine, current and based on real experience. Growth's testimonial rules already follow this.
  - The **Influencer Marketing Disclosure Guidelines** (updated Oct 2025) require clear, prominent disclosure of material connections inside the content itself.
- **Decisions:**
  - Web label: **"Paid partner content"**, shown above the headline, on the listing card, in the share image (Growth already does this) and in the page metadata.
  - Plain "Partner content" is ambiguous to many readers ⚖. Growth's "Founding Partner · paid" fits.
  - **Paid covers and features (the Hometown Headliner)** may be "told as a story", but they must still carry a visible **"Paid feature"** label in print, on the web and on social. A paid story told without disclosure is exactly what Clause 2 forbids. ⚖
  - **Advertiser promotion on SymplyCity's social pages** is paid. The first line says so (for example "#ad · Partner Spotlight"), and Meta's paid-partnership label is used where available. This agrees with Growth.
  - Use "Sponsored by X" only when the sponsor had **no control** over the content.

### 4.7 Before the first US title (⚖ all of it)
- **FTC:**
  - Deceptively formatted ads (the 2015 policy). The FTC's native-advertising guidance prefers "Ad", "Advertisement" or "Sponsored advertising content", and calls vaguer terms ambiguous. **Partner content needs a stronger label in the US.**
  - The **Endorsement Guides** (16 CFR 255, revised 2023).
  - The **Consumer Reviews and Testimonials Rule** (16 CFR 465, in force since Oct 2024, with civil penalties).
- **CAN-SPAM:** an opt-out model, a physical postal address, opt-outs honoured within 10 business days, no deceptive headers. **Following CASL everywhere also satisfies it.**
- **State privacy laws:** 24 states have comprehensive laws as of mid-2026, with varying thresholds. Many require honouring **Global Privacy Control**. Build GPC support in before any US launch.
- **VPPA:** in *Salazar v. Paramount* (Dec 9, 2026), the Supreme Court held unanimously that a **newsletter subscriber** can be a "consumer" under the VPPA. A site with video pages, a newsletter and a Meta Pixel is now an easier target. That is one more reason for S4.
- **Children:**
  - COPPA, if any part of the site is ever child-directed.
  - YouTube's "made for kids" setting must be chosen correctly. Featuring children doesn't by itself make content child-directed.

---

## 5. Payments (if Stripe is added)
- **Scope:** Stripe-hosted **Payment Links**, **Invoices** (with the hosted invoice page) or **Checkout** (redirect), plus the **Customer Portal** for 12/24/36-month subscriptions. Card data goes straight to Stripe, so our scope is **SAQ A**.
- **SAQ A eligibility today:**
  - Since Jan 2025, the PCI Council removed requirements 6.4.3 and 11.6.1 (payment-page script controls) from SAQ A.
  - Instead, the merchant must confirm its site **is not susceptible to attacks from scripts** that could affect its e-commerce systems.
  - **Our evidence:** the strict CSP (§3.1), no third-party scripts on pages that link to payment, the third-party inventory (G4.9), and gate reports kept for 12 months.
  - Check with Stripe or the acquirer which validation they need.
- **Order of preference:**
  1. **Payment Links or Invoices created in the Stripe dashboard.** Zero code and zero keys in our stack.
  2. **Checkout Sessions created by a function**, only if we need dynamic prices:
     - a **restricted key** (`rk_…`) with only Checkout write permission;
     - prices looked up on the server from Stripe Price IDs, never from the client;
     - `success_url` and `cancel_url` on our domain;
     - `form-action` in the CSP includes `https://checkout.stripe.com` if a form POST redirects there.
- **Webhooks** (only if needed; first try Stripe's own emails or a Zapier Stripe trigger, which needs no code):
  - Verify `Stripe-Signature` against the **raw body** with the endpoint secret, with a 5-minute timestamp tolerance.
  - Accept only an allowlist of event types.
  - **Store event IDs so each event is processed once.**
  - Re-fetch the object from the API before acting on it.
  - Return 2xx quickly.
  - Keep separate test and live endpoints, and secrets per context.
  - List the endpoint in G4.13.
- **Never** take card numbers on PDFs, by email, over the phone into notes, or in forms. Memory says existing advertiser agreements use recurring card payments. **If any current agreement PDF has fields for card numbers, retire those fields** and move to Stripe-hosted subscriptions. Card data in PDFs and email puts the business in full PCI scope.
- **Anti-phishing:**
  - Invoices come only from Stripe's domain.
  - The site and the agreement both say: "We never ask for card details by email or phone."
- **Pre-authorized bank debits** (Stripe ACSS): the mandate wording follows Payments Canada rules. Stripe's hosted flow handles it ⚖.

---

## 6. Incident basics
- **People and alerts:**
  - Incident lead: **Avi**. Backup: **Moaziz**.
  - Create `security@symplycity.com`, forwarding to both. It is the address in security.txt.
  - Alerts go to that alias (and to Slack on plans that support host Slack notifications):
    - GitHub: Dependabot, failed Actions, security log;
    - host deploy failures;
    - a free external uptime monitor (5-minute checks on `/`, `/advertise`, `/book`, `/nominate`);
    - spam spikes on the form backend;
    - the weekly QR destination check.
- **Playbooks:**
  - **Defacement, injected script or hijacked redirect:**
    - **Roll back first.**
      - **[If Netlify]**: open Deploys, pick the last good deploy, choose *Publish deploy*, then **lock publishing** until fixed.
      - **[If Vercel]**: *Instant Rollback* to the last good production deployment (plan limits apply), and don't promote new builds until fixed.
    - Then rotate secrets, review git and CMS users and the GitHub security log, and fix forward through the gate.
  - **Personal data exposure** (forms, photos, a preview):
    - Contain: protect or disable the preview or form, and delete the exposed copies.
    - Assess the real risk of significant harm.
    - If PIPEDA applies or the risk is real: **notify the OPC and the affected people**. Report to OIPC BC voluntarily.
    - Record it in the breach log (24 months).
  - **Account takeover:** recover with the stored codes, revoke sessions and tokens, check forwarding rules (email), OAuth apps and Zapier connections, and tell advertisers if invoices or links could have been spoofed.
  - **Vulnerable dependency:** follow the §2.7 SLAs.
- **Backups:**
  - Code and git-based content: GitHub, plus a **monthly `git bundle`** to a restricted Drive folder.
  - SaaS CMS: a weekly export.
  - Forms: the 30-day export (§4.2).
  - DNS: a zone export after every change.
  - Host settings as code (headers and redirects in the repo).
  - Recovery codes for GitHub, the hosts, the registrar, Google, Meta and the ESP: in a **shared password-manager vault** for Avi and Moaziz.
- **`/.well-known/security.txt`** (RFC 9116):
  - `Contact: mailto:security@symplycity.com`
  - `Expires:` at most 12 months ahead. G4.5 fails 30 days before it lapses.
  - `Preferred-Languages: en`
  - `Canonical: https://symplycity.com/.well-known/security.txt`
  - `Policy: https://symplycity.com/security`: a short page that welcomes good-faith reports, offers no bounty, and asks people not to access others' data or test with DoS.
- **After any incident:** a one-page review within 5 business days. Add a gate check if one would have caught it.

---

## 7. Challenges for other roles

**Architect**
1. **The repo is private, on a personal account.** Without GitHub Pro there is no branch protection. Whatever the plan, there is no CodeQL or secret scanning on a private repo. Confirm S3 (Pro plus OSS scanners), or choose a SaaS CMS and make the code repo public.
2. **The host plan is a security decision.**
   - **Vercel Hobby is for non-commercial use**, so a Vercel site needs Pro (US$20 per developer).
   - **Netlify password protection is Pro-only** (US$20/month flat, unlimited members). If you stay on Free, the S7 edge guard is required.
   - Netlify Free has a **hard credit limit with no auto-recharge**. Check what happens to a live site at the cap ("denial of wallet").
   - The team's current plan slug is `nf_team_dev`. Confirm in Billing which tier that is.
3. **Move the clone out of OneDrive** (for example `C:\dev\Symplycity`). OneDrive syncs `.env` files and build output, and git lock files keep breaking. The gate works around this, but it shouldn't have to.
4. **Node:** Astro 6 needs Node 22 or later. **Node 22 reaches end of life on Apr 30, 2027**, so build on Node 24 (maintenance until Apr 2028) or 26 (LTS). Upgrade the VM's Node before Apr 2027.
5. **CMS:** if git-based, put it on its own origin (S8) with GitHub auth and no new Git Gateway. Self-host the bundle.
6. **CSP delivery:** I chose a header CSP with external scripts (S9). Confirm Astro's `assetsInlineLimit` and `inlineStylesheets` settings work with it.
7. **e2e** should be a separate project (S7), not a branch deploy of production.

**Developer**
- No `set:html` on CMS content without sanitizing it. Raw HTML in Markdown is off.
- YouTube through a facade. Calendly through a plain iframe with an origin-checked `message` listener.
- Redirects as data (§3.11). Images through Astro's pipeline (it strips EXIF), not `public/`.
- Server-side validation and formula escaping on every form path.
- Every function goes into `security/endpoints.txt`.

**QA**
- Playwright runs against the protected e2e with the auth header or bypass, and fails on CSP violations and console errors.
- G6 probes run on every e2e deploy.
- **Fixtures must never contain real residents' or children's photos or names.**

**Growth / CMO / SMM**
- Agreed: Fathom, no Pixel, no GA4, no banner, no uploads at launch.
- **But** `/go` and `/q` counting must not become open redirects (S10). If counting needs a function, it goes through review.
- Paid covers and features need a **"Paid feature"** label even when "told as a story" (§4.6).
- `/share/release` should be a PandaDoc template (§4.3).
- Bill C-36 has moved to second reading; please update your §5.3.
- Social accounts (Meta Business, YouTube Brand Account): two admins, 2FA, no shared personal logins. Taking over the pages that promote every advertiser would hit the whole revenue base.

**SEO**
- Agreed on D13/T5. G4.6 enforces `noindex` in both directions, and G6.2 checks it after deploy.
- Please add the `/q/` 404 behaviour for unknown codes, and make the PDF `noindex` part of the header config that G4.5 checks.

**PM**
1. **Reorder Avi's workflow:** the static gate runs between "build" and "deploy" (S2).
2. Add these tasks:
   - GitHub Pro.
   - A host plan decision.
   - **An MFA and recovery-code sweep across every connected account.**
   - Registrar lock, DMARC and CAA.
   - The `security@` alias and security.txt.
   - The privacy page.
   - PandaDoc release templates (adult, guardian, business, UGC).
   - Counsel review (§4 ⚖ list).
   - Retiring card-number fields on agreements, if any.
3. **Get Avi to define "utwebqdev"** (owner, location, purpose). Until then, nothing deploys there (§2.8).

**Researcher / Reviewer**
- Confirm with Ad Standards or counsel the exact label wording ("Paid partner content" and "Paid feature").
- Confirm the current GitHub Pro price.
- Confirm Fathom's exact CSP origins.
- Confirm whether Netlify posts GitHub `deployment_status` events for deploy previews.

### Verify with counsel (⚖), consolidated
1. Does the journalistic/literary exclusion cover any of our editorial processing, given that some features are paid?
2. Release wording for minors (under 19), teen assent, takedown limits for print, and AI-training language.
3. Retention periods: releases (6 years after use), PIPA's one-year rule as applied to nomination decisions, CASL evidence (3 years), CRA records.
4. The "Paid partner content" and "Paid feature" labels under Ad Standards Clause 2 and the Competition Act, and the US label before expansion.
5. Notice wording for cross-border processing, and whether any PIPEDA flows exist at launch.
6. Quebec Law 25 exposure if Quebec residents subscribe.
7. Pre-authorized debit mandate wording if bank debits are offered.

---

## Sources (checked Dec 13, 2026)
- GitHub plans (protected branches on private repos need Pro): https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- CodeQL on private repos needs Team/Enterprise with Code Security: https://docs.github.com/en/code-security/how-tos/scan-code-for-vulnerabilities/troubleshooting/troubleshooting-analysis-errors/cannot-enable-codeql-in-a-private-repository
- Secret scanning on private repos needs org-owned repos with Secret Protection: https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
- GitHub pricing (repository rules on private repos are Team+; environment secrets): https://github.com/pricing
- Actions SHA-pinning and blocking policy (Aug 2025): https://github.blog/changelog/2025-08-15-github-actions-policy-now-supports-blocking-and-sha-pinning-actions/
- Dependabot default cooldown (Jul 2026): https://github.blog/changelog/2026-07-14-dependabot-version-updates-introduce-default-package-cooldown/
- GitHub supply-chain guidance after Shai-Hulud: https://github.blog/2025-12-23-strengthening-supply-chain-security-preparing-for-the-next-malware-campaign/ ; CISA npm alert: https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem
- Gitleaks CVE-2026-63728 (fixed in 8.30.1): https://mend.io/vulnerability-database/CVE-2026-63728/ ; openSUSE changelog: https://src.opensuse.org/pool/gitleaks/src/branch/factory/gitleaks.changes ; Betterleaks: https://www.aikido.dev/blog/betterleaks-gitleaks-successor , https://cybersecuritynews.com/betterleaks-tool/
- osv-scanner releases: https://github.com/google/osv-scanner/releases ; lockfile-lint: https://www.npmjs.com/package/lockfile-lint
- Node.js end-of-life dates: https://endoflife.date/nodejs ; release schedule: https://nodejs.org/en/blog/announcements/evolving-the-nodejs-release-schedule
- Astro 6 (CSP API stable, Node 22+): https://astro.build/blog/astro-6 ; CSP delivered as a meta tag on static pages: https://docs.astro.build/en/reference/configuration-reference/
- Netlify password protection on credit plans: https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/ ; plans: https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/ , https://www.netlify.com/pricing/
- Netlify Forms (8 MB limit; PII uploads → VGS): https://docs.netlify.com/manage/forms/setup/ ; submissions and deletion: https://docs.netlify.com/manage/forms/submissions/ ; spam filters: https://docs.netlify.com/manage/forms/spam-filters/
- Netlify Identity reversal (Feb 2026) and the Git Gateway status: https://answers.netlify.com/t/netlify-identity-is-staying-feb-2026-reversal-what-changed-whos-affected-and-how-to-proceed/162733
- Vercel deployment protection pricing: https://vercel.com/docs/deployment-protection/usage-and-pricing ; Hobby plan: https://vercel.com/docs/plans/hobby ; fair use: https://vercel.com/docs/limits/fair-use-guidelines
- YouTube Error 153 and Referrer-Policy: https://til.simonwillison.net/youtube/fixing-153-embed
- Calendly embed CSP discussion: https://community.calendly.com/api-webhook-help-61/content-security-policy-calendly-requires-unsafe-capabilities-2021
- Turnstile privacy addendum: https://www.cloudflare.com/turnstile-privacy-policy/ ; Fathom (Conva Ventures Inc., Victoria, BC): https://usefathom.com/imprint
- PCI SAQ A update: https://blog.pcisecuritystandards.org/important-updates-announced-for-merchants-validating-to-self-assessment-questionnaire-a
- Bill C-36 status: https://www.parl.ca/legisinfo/en/bill/45-1/C-36 ; summary: https://gowlingwlg.com/insights-resources/articles/2026/understanding-bill-c36
- Breach reporting under BC PIPA vs PIPEDA (2026): https://www.mccarthy.ca/en/insights/publications/navigating-the-legislative-landscape-on-data-breaches-2026-data-breach-insights-part-3
- OPC Children's Privacy Code (Oct 2026): https://gowlingwlg.com/en/insights-resources/articles/2026/canada-childrens-privacy-code
- OPC guidelines on online behavioural advertising: https://www.priv.gc.ca/en/privacy-topics/advertising-and-marketing/behaviouraltargeted-advertising/gl_ba_1112/
- BC PIPA exclusions: https://www2.gov.bc.ca/gov/content/employment-business/business/managing-a-business/protect-personal-information/exclusions ; BC exemption order from PIPEDA (SOR/2004-220): https://www.laws.justice.gc.ca/PDF/SOR-2004-220.pdf
- CASL FAQ (CRTC): https://crtc.gc.ca/eng/com500/faq500.htm ; regulations: https://laws-lois.justice.gc.ca/eng/regulations/sor-2012-36/FullText.html
- Ad Standards Code (Clauses 1, 2, 7): https://adstandards.ca/code/the-code/ ; influencer guidelines update: https://www.bennettjones.com/Insights/Blogs/2025/12/Canadian-Code-of-Advertising-Standards-for-Influencer-Marketing
- FTC Reviews and Testimonials Rule Q&A: https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers ; CAN-SPAM guide: https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business ; native advertising guide (not re-fetched today): https://www.ftc.gov/business-guidance/resources/native-advertising-guide-businesses
- VPPA, *Salazar v. Paramount* (Dec 2026): https://www.mayerbrown.com/en/insights/publications/2026/12/supreme-court-holds-that-any-purchaser-or-subscriber-of-a-video-providers-goods-or-services-is-a-consumer-eligible-to-file-suit-under-the-video-privacy-protection-act
- US state privacy laws (24 states, mid-2026): https://www.bytebacklaw.com/2026/06/u-s-state-privacy-law-landscape-expands-to-24-states-what-the-latest-legislative-wave-means-for-businesses/
- security.txt: RFC 9116, https://www.rfc-editor.org/rfc/rfc9116
- **Not retrievable today:** https://github.com/gitleaks/gitleaks/releases (the permission request timed out).
