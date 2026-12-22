# CMS owner login (issue #117)

Scope: `https://cms.symplycity.com` (Sveltia CMS 5.8.0, pinned in `cms/sveltia.lock.json`, never patched). The editor signs in with a SymplyCity login ID and password (`Avi`) on a page this repository ships. There is no "Sign in with GitHub" button, no access-token field and no provider screen. No GitHub credential ever reaches the browser: a same-origin PHP proxy holds a GitHub App installation token and talks to GitHub for the browser.

## 1. Feasibility answer (STEP A)

**Verdict: FEASIBLE with the pinned Sveltia 5.8.0 unmodified**, using only `config.yml` and one small same-origin script. Read from the verified tarball's source maps (`dist/sveltia-cms.js.map` and `dist/chunks/{git,workflow}.js.map`).

1. **`api_root` and `graphql_api_root`.** Both are honoured by the `github` backend, and the parser requires them to be absolute `http(s)` URLs (a relative URL is a config error, `URL_OPTIONS`). The REST base is built by `normalizeRestBaseURL`: a non-default root has a trailing `/api`, `/api/v3` or `/api/graphql` stripped and `/api/v3` appended. So `api_root: https://cms.symplycity.com/api` gives REST base `https://cms.symplycity.com/api/v3`. `normalizeGraphQLBaseURL` keeps a root that already ends in `/graphql`, so `graphql_api_root: https://cms.symplycity.com/api/graphql` is used as is. Every request is `fetch(base + path)` with no `credentials` option, i.e. same-origin cookies are sent. The `Authorization: token <placeholder>` header is always set by Sveltia, and the proxy ignores it.
2. **What the editorial workflow calls** (`publish_mode: editorial_workflow`, `direct_publish: false`, branch prefix `cms/`, label prefix `sveltia-cms/`). Enumerated from the bundle and encoded as the proxy allowlist in `cms/server/lib/_github.php` and `_gql.php`:
   - REST: `GET /user`; `GET /repos/O/R`; `GET .../git/trees/{ref}[?recursive=1]`; `GET .../contents/{path}?ref=`; `GET .../git/blobs/{sha}`; `GET .../branches/{branch}`; `GET .../compare/{a}...{b}?per_page=1`; `GET .../pulls[?state&head&base]`; `GET .../pulls/{n}`, `/files`, `/reviews`; `POST .../pulls` (head `cms/*`, base `main`); `POST .../issues/{n}/labels`; `PATCH .../issues/{n}` (labels only); `PUT .../pulls/{n}/merge` (publish); `PATCH` and `DELETE .../git/refs/heads/cms/*`.
   - GraphQL (all through one endpoint): reads under `repository(owner,name)` (default branch, refs, `ref/target/history`, `object(expression|oid)` blobs and trees, pull requests with labels and files, `refUpdateRule.viewerCanPush`, commit statuses, deployments, check runs); mutations `createRef` (branch creation), `createCommitOnBranch` (every save and upload), `convertPullRequestToDraft`, `markPullRequestReadyForReview`, `enablePullRequestAutoMerge`, `disablePullRequestAutoMerge`. Queries are built dynamically with aliases (`content_3: object(oid: "...")`) and per-path fragments, so the proxy parses them with a real GraphQL tokenizer and validates the tree against a field allowlist instead of matching text.
   - Not used here and denied: forks, `repository_dispatch`, git-data writes (blobs, trees, commits), review approval and dismissal, `node(id:)`, introspection.
3. **How Sveltia decides it is signed in.** At start `signInAutomatically()` reads `localStorage['sveltia-cms.user']` (shape `{ "backendName": "github", "token": "<string>" }`; it ignores a value whose `backendName` differs from the configured backend). It then calls `backend.signIn({ token, auto: true })`, which does one `GET /user` and builds the account from `id, login, name, html_url, avatar_url`. It never calls GitHub directly, so the **proxy answers `GET /user` itself** with a fixed profile for `Avi`; an installation token could not call `/user` anyway. A failed `/user` or data load (401, 403 or 404) clears the cache and shows Sveltia's own sign-in screen. The proxy therefore also answers `GET /repos/O/R` with `permissions.push: true` (Sveltia refuses an account whose repository response lacks `permissions.push`).
4. **Skipping Sveltia's login screen.** The admin shell (`app.html`, served only after the PHP session check) loads `owner-session.js` before the bundle. It stores the non-secret placeholder `{backendName:"github", token:"sc-session"}` in `localStorage`, adds the per-session CSRF header to state-changing `/api/` calls, sends the browser to `/` on any 401 from `/api/`, and turns Sveltia's sign-out (which writes an empty user record) into `POST /auth/logout`. Sveltia's own screen is never the front door: an unauthenticated visit to `/` is served the PHP login page by `index.php`. No `CMS_MANUAL_INIT`, no `auth_methods` hack and no bundle patch are needed.
5. **Cleanest design that keeps 5.8.0 unmodified:** config (`api_root`, `graphql_api_root`) + this one script + PHP. Details in section 2.

What this does NOT prove (no GitHub or host contact was allowed): that the real GitHub App installation token is accepted for every call in the list, that GitHub's `GET /repos/O/R` includes permissions for an installation token (the proxy supplies them itself), and a real-browser run of Sveltia against the proxy. See section 8.

Codex review (SC-CMS-ID-117-QA) is folded in: routes are exactly `/api/v3/*` and `/api/graphql` (item 1); `GET /user` is answered by the proxy with only `{login: "Avi"}`-style local data and is never forwarded (item 2); `direct_publish` stays `false`, GraphQL commits and ref changes are allowed only on `cms/*` branches and never on `main`, and writes only under `src/content/` and `src/assets/media/` (item 3); the setup script runs on Linux and Windows PHP 8.4 (item 4, section 5); logout, a refused session and the sign-in page clear cached user state, IndexedDB and Cache Storage (item 5, section 3).

## 2. Design

Files: `cms/server/` (PHP, copied to `dist-cms` by an explicit allowlist, `SERVER_FILES` in `scripts/build-cms.mjs`), `cms/assets/owner-*.js` and `login.css`.

- `/` (`index.php`): a signed-in session gets the admin shell (`app.html` with the session's CSRF token in a meta tag); anyone else gets the sign-in page. `index.html` is a static stub with no admin code, shown only if PHP is not running.
- `POST /auth/login`, `POST /auth/logout`, `/api/v3/*` and `/api/graphql` (the proxy).
- State and secrets live in the account home, outside every web root (see section 5): `~/.symplycity-cms-owner.json`, `~/.symplycity-cms-github.json`, `~/.symplycity-cms-github-app.pem`, `~/.symplycity-cms-state/` (sessions, throttle counters, the installation token cache), all 0600/0700 and written atomically.
- Session: cookie `__Host-sc_cms` (Secure, HttpOnly, SameSite=Strict, Path=/; Strict was kept because the flow, a same-site form post and redirect, works under it). 256-bit random id, stored server-side by its SHA-256 name; absolute 8 h and idle 60 min expiry; a new id on every login (fixation) and the presented one is deleted. CSRF: sign-in uses a double-submit token (`__Host-sc_login` cookie and hidden field) plus Origin/Fetch-Metadata checks; the API and logout need the session's token in `X-CSRF-Token`.
- Login: `password_verify` against the stored hash is always run (a wrong ID costs the same as a wrong password), the ID is compared exactly and in constant time (`Avi`), the answer is one generic message, the hash is upgraded when the algorithm or cost changes (Argon2id when PHP has it, else bcrypt cost 12).
- Throttling: per address 5 free failures per 15 minutes, then 15 s doubling to 15 minutes; globally 40 failures per 15 minutes, then 20 s doubling to 10 minutes. While locked the password is not even checked (429, `Retry-After`). A global lock lets an attacker delay the owner by at most 10 minutes; that trade was chosen over letting guessing continue. The address is `REMOTE_ADDR` only (no forwarded headers are trusted).
- Proxy: requires a session; state-changing calls need the CSRF header and same-origin; allowlisted REST routes and GraphQL shapes only (section 1); fixed upstream host with TLS verification, no redirects, 60 s/120 s timeouts, 256 KiB REST and 20 MiB GraphQL request caps, 25 MiB response cap; only a fixed header set goes upstream (the browser's `Authorization`, `Cookie` and everything else are dropped); only content type and numeric rate-limit headers come back. GraphQL is parsed by a real tokenizer and checked field by field; unknown fields, arguments, directives, fragments, subscriptions, second operations, other repositories and branch or path targets outside the rules are refused (403, one fixed event code in the log, no query text). `GET /repos/O/R` returns a small subset with `permissions.push: true` because Sveltia refuses an account without it. Publishing (`PUT .../merge`) first reads the pull request and refuses anything that is not a `cms/*` branch of this repository into `main`. REST errors become fixed generic messages (no upstream text); GraphQL errors keep `message` (300 characters), `type` and `path` because Sveltia reads them (for example STALE_DATA and "already exists"). 401 and 403 from GitHub are never passed as 401, so a credential problem cannot look like a sign-out.
- Token: a JWT (RS256, issued 30 s in the past, valid 9 minutes) exchanges for an installation token limited to this one repository with contents:write, pull_requests:write, metadata:read. It is cached in the private state folder until 5 minutes before expiry. The client secret is never used.

## 3. Flow and browser state

Visit `/` -> sign-in page -> POST `/auth/login` -> 303 to `/` with the cookie -> shell loads `owner-clear.js`, `owner-session.js`, the pinned bundle. `owner-session.js` stores the non-secret placeholder user, adds the CSRF header to `/api/` writes, and on a 401 from `/api/` or Sveltia's sign-out (it writes an empty user record) calls `POST /auth/logout`, runs `scClearLocal()` and returns to `/`. `scClearLocal()` removes every `sveltia-cms*` key (the placeholder user), deletes all IndexedDB databases (Sveltia's cached repository files and drafts) and Cache Storage. The sign-in page runs the same clearing, so an idle or absolute expiry that is discovered on the next visit also leaves nothing behind. The PHP tests prove the server side (cookie dead, API 401); the clearing code is covered by static tests and has not been run in a real browser (section 8).

## 4. Threat model

| Threat | Control |
|---|---|
| Brute force, credential stuffing | per-address and global backoff, 14-character minimum, Argon2id or bcrypt 12, generic errors, equal work for unknown IDs |
| CSRF | sign-in double-submit + Origin/Fetch-Metadata; session token header for API and logout; SameSite=Strict |
| Fixation, hijack, replay | new id at login, server-side session, HttpOnly Secure `__Host-` cookie, 8 h/60 min expiry, logout deletes the server session |
| SSRF, path smuggling through the proxy | upstream URL built from a validated path; fixed host; no redirects; `..`, `//`, `%2f`, `%5c`, `%2e`, `%00`, `@`, absolute URLs and control characters refused; other repositories refused |
| GraphQL abuse | tokenizer + field/argument allowlist, one operation, size and depth caps, repository variables pinned, writes limited to `cms/*` branches and `src/content`/`src/assets/media` paths |
| Token leakage | token and key only on the server, never in a response, header or log (static test); fixed event codes only |
| XSS | no inline script, CSP `script-src 'self'`, escaped output, no user data in pages except fixed messages |
| Clickjacking | `frame-ancestors 'none'`, X-Frame-Options DENY |
| Stolen session cookie | whoever holds it can edit `cms/*` branches until expiry or logout; main stays protected by the pull-request flow and branch rules |

## 5. Owner setup (private; nothing here goes through chat, Git or CI)

1. GitHub App: use the approved App installed on `Emerxingx/Symplycity` only, with Contents and Pull requests read/write and Metadata read. Generate a private key (`.pem`).
2. On the hosting account, in the account home (the folder that CONTAINS `public_html`, not inside it):
   - `~/.symplycity-cms-github-app.pem`: paste the key with the cPanel File Manager editor (not `echo`, which lands in shell history).
   - `~/.symplycity-cms-github.json`: `{"app_id":"<App ID>","installation_id":"<Installation ID>"}` (digits only).
   - `chmod 600` both. The code refuses a file that is a symlink, readable by group or others, owned by someone else, empty, oversized or inside a web root.
3. After the next `deploy-cms` run, create the password in a cPanel Terminal or SSH session. The script is uploaded with the site as `lib/setup-owner.php` (the web server denies it):
   - Linux, interactive: `php ~/public_html/cms/lib/setup-owner.php` (typed twice with echo off through `stty`).
   - Linux, if `stty` is unavailable: `read -rs PW; printf '%s' "$PW" | php setup-owner.php --stdin; unset PW` (`printf` is a shell builtin, so the password is not in the process list).
   - Windows PHP 8.4 (for example a local rehearsal): `php setup-owner.php` uses a PowerShell secure prompt; or pipe one line to `php setup-owner.php --stdin`. Windows has no POSIX modes: restrict the folder to your account with `icacls` (grant yourself only, remove inheritance). The script's mode checks apply on Linux.
   - It refuses to overwrite without `--rotate`, refuses a location inside a document root, accepts no password argument, prints only "saved", and writes `~/.symplycity-cms-owner.json` (`{username, hash, created}`, 0600).
4. Verify without printing: `ls -l ~/.symplycity-cms-*` shows `-rw-------`; `php -r 'echo json_decode(file_get_contents(getenv("HOME")."/.symplycity-cms-owner.json"),true)["username"];'` prints `Avi`. Never `cat` the key or the owner file.
5. Rotate the password: `php setup-owner.php --rotate` (also ends every session). Revoke access: delete `~/.symplycity-cms-owner.json` (sign-in fails closed) and/or rotate or revoke the App key in GitHub and replace the `.pem`; delete `~/.symplycity-cms-state/github-token.json` to drop the cached token.
6. Deploy (`deploy-cms`), then visit `https://cms.symplycity.com/`: the sign-in page; `/lib/_core.php`, `/lib/setup-owner.php` and `/app.html` must answer 403/404.

## 6. Hosting dependencies

PHP 8.4 for `cms.symplycity.com`; extensions curl, openssl, json, hash (mbstring is checked in CI but not used); Argon2id is used when PHP has it, else bcrypt 12 (`sodium` is not needed); a home directory above `public_html` that PHP can write to (for `.symplycity-cms-state`); `mod_rewrite` and `mod_headers`; `AllowOverride` for `.htaccess`. cPanel may write its PHP handler (`AddHandler`/`SetHandler`) into the `.htaccess` the deploy replaces: if `/index.php` is shown as text after a deploy, restore that handler line from the backup under `.backups/<stamp>/.htaccess` and tell the repo owner so it can be added to the build. `post_max_size` must allow image uploads (a 20 MiB cap is enforced here; PHP's own limit may be lower). Sveltia's GitHub status banner and avatar images stay blocked by CSP.

## 7. Tests and CI

`php tests/php/run.php` (172 assertions at the time of writing: setup script, login, throttle, expiry, fixation, rehash, logout, token minting and cache, proxy allow and deny, GraphQL allow and deny with Sveltia's own queries, the editorial-workflow sequence against a mock, filtered responses); `tests/unit/cms-owner-login.test.ts` (static guards and build output); CI job `cms-owner-php`. `deploy-cms.yml` gained one build-step file check (`index.php`, `app.html`, `lib/_core.php`).

## 8. Not proven

- Nothing was run against GitHub or the host: the real installation token being accepted for every listed call, GitHub's real error shapes, and rate-limit behaviour.
- No real browser run: Sveltia 5.8.0 starting from the placeholder user and the proxy, every screen of the editorial workflow, the sign-out interception, and `scClearLocal()`. `getBaseURLs` derives "view on GitHub" links from `api_root`, so those links may point at the CMS origin.
- Apache: the `FilesMatch` grant/deny order, the rewrites, and whether the host's PHP handler survives the upload.
- POSIX permission checks (0600, owner, group/other) only run on Linux; the local Windows run skipped them, so CI is their first run. The `stty` and PowerShell hidden prompts were not exercised.
- Timing equality is only checked loosely (same work, not a statistical test). PHP's `post_max_size` on the host.
- Auto-merge mutations are allowed (needed if `main` requires checks) and apply to any pull-request node id in the repository; the session holder is the owner.
