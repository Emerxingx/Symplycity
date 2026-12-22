# Sign in with GitHub on the CMS admin (issue #114)

Status: built and unit-tested offline. The PHP has NOT been run on any machine used to write it (no PHP installed there); CI job `cms-auth-php` is the first run. Nothing here has been tried against GitHub or the host.

Scope: `https://cms.symplycity.com` (Sveltia CMS 5.8.0, pinned in `cms/sveltia.lock.json`) gets a "Sign in with GitHub" button next to the existing Access Token login. A same-origin PHP client in `cms/auth/` does the OAuth work for a private GitHub App (client ID `Iv23lig06yFK7iSRVKgP`, only `Emerxingx/Symplycity`, Contents and Pull requests read/write, Metadata read, expiring user tokens, exact callback `https://cms.symplycity.com/auth/callback`).

## 1. What Sveltia 5.8.0 actually does (read from the pinned bundle)

Read from `dist/sveltia-cms.js` of the verified tarball. Minified names omitted.

- GitHub backend keys: `base_url` (default `https://api.netlify.com`), `auth_endpoint` (default `auth`), `app_id`, `auth_type` (`''` or `additions` only), `auth_scope`, `include_credentials`, `auth_methods` (`oauth`, `token`).
- **No PKCE of its own for GitHub.** Config validation rejects `auth_type: pkce` for GitHub (`github_pkce_unsupported`). PKCE exists in the bundle only for GitLab/Gitea/Forgejo. So the server must do PKCE (this design does).
- **Default mode = the Netlify/Decap popup protocol.** `window.open("<base_url>/<auth_endpoint>?provider=github&site_id=<hostname>&scope=repo,user", "auth", 600x800)`. Both ends have slashes trimmed and joined with one `/`.
- **Handshake.** The opener listens for `message` events and accepts one only if `event.source` is the popup window and `event.origin` equals the origin of that start URL. `authorizing:github` from the popup is answered with `popup.postMessage('authorizing:github', event.origin)`. Any other string must match `^authorization:github:(success|error):(.+)`; the group is JSON. `success` needs a `token` key; the JSON Sveltia itself produces is `{provider, token, refreshToken}` (key `refreshToken`, camelCase). `error` JSON is `{provider, error, errorCode?}`. After the message the opener closes the popup. Popup-closed detection polls `popup.closed` every second.
- **Refresh.** When the stored account has a `refreshToken`, Sveltia POSTs `Content-Type: application/json`, `Accept: application/json` with body `{"grant_type":"refresh_token","client_id":"<app_id>","refresh_token":"..."}` and reads `access_token` (required), `refresh_token` (optional, replaces the old one), and optionally `user`/`git`. No credentials are sent (`include_credentials` false).
- **Where the refresh POST goes.** `tokenURL = authURL.replace('/authorize', tokenPath)`. In default mode the auth URL is `<base_url>/<auth_endpoint>` with no `/authorize`, so the replace does nothing and the refresh POST goes to **the same URL as the popup start**. `tokenPath` (`/access_token`) is only used in `auth_type: additions` mode (Sveltia's hosted service), not here.

Contradictions with the directive: (1) the refresh grant is not at an `/access_token` path, it is a POST to the auth endpoint itself; (2) Sveltia does no PKCE for GitHub, so the server generates the verifier and challenge, and the callback is a server-rendered popup page, not an SPA route. Both are handled below. A third consequence: `auth_endpoint: 'auth'` would make `/auth` a directory, and Apache's trailing-slash redirect (301) turns a POST into a GET, so the refresh would fail. The config therefore uses `auth_endpoint: 'auth/index.php'` (a file; no redirect).

## 2. Flow

```
Sveltia (cms.symplycity.com)                 /auth/index.php            github.com              /auth/callback
   | window.open(/auth/index.php?provider=github...)  |                       |                       |
   |------------------------------------------------>| state, PKCE S256 verifier; store verifier   |
   |                                                  | server-side (one-use), state in signed cookie|
   |                                                  |-- 302 authorize?client_id&redirect_uri&state&code_challenge -->|
   |                                                  |                       | user signs in, allows |
   |                                                  |                       |-- 302 ?code&state --->|
   |                                                  |                       |   cookie == state? take state record (once)
   |                                                  |                       |<-- POST access_token (client_secret, code, code_verifier, redirect_uri) --
   |<-- popup page (no inline script) loads /auth/callback.js --------------------------------------------|
   |<-- popup posts 'authorizing:github' to opener (exact origin); opener echoes it; popup posts          |
   |    'authorization:github:success:{"provider","token","refreshToken"}' to exact origin; closes         |
   | later: POST /auth/index.php {grant_type:refresh_token,...}  (Origin must be https://cms.symplycity.com) -> {access_token, refresh_token, expires_in, token_type}
```

Files (all under `cms/auth/`, copied into `dist-cms/auth/` by `scripts/build-cms.mjs`, never into the main site): `index.php` (GET start, POST refresh), `callback.php` (served at `/auth/callback` by a rewrite), `_lib.php` (all logic, refuses direct access), `callback.js` (popup half of the handshake). The build also writes `auth/.htaccess`.

## 3. Threat model

| Threat | Control |
|---|---|
| State fixation / login CSRF | State is 128 random bits, bound to the browser by a signed `__Host-` cookie (HMAC-SHA256, key derived from the client secret with HKDF) and to a server record; the callback needs cookie, query state and record to agree. |
| Replay | The state record is taken with an atomic `rename`; the second callback finds nothing and fails before any GitHub call. TTL 10 minutes, expired records swept, at most 500 live. GitHub also makes codes single-use. |
| Code interception | PKCE S256: the verifier never leaves the server; GitHub binds the code to the challenge. |
| Open redirect | `redirect_uri` is a constant. Nothing from the request is placed in a Location header. |
| Token leakage | Secrets and tokens are never logged (only fixed event codes), never in a URL, never cached (`no-store`, `Pragma: no-cache`), `Referrer-Policy: no-referrer`. The token reaches the browser only inside one HTML attribute on a same-origin popup page, then `postMessage` to the exact origin. Errors are generic; upstream text is dropped. |
| Refresh abuse | POST only, `Origin` must equal `https://cms.symplycity.com`, `Sec-Fetch-Site` must be `same-origin` when sent, JSON only, 4 KB cap, `client_id` must match. No CORS headers at all. |
| COOP / opener | The admin page is served with `Cross-Origin-Opener-Policy: same-origin-allow-popups` (the old `same-origin` severed the opener when the popup went to github.com). `auth/.htaccess` unsets COOP for the popup's own pages. |
| postMessage origin | Sender: target origin is the literal `https://cms.symplycity.com`, never `*`. Receiver (in `callback.js`): checks `event.origin` and `event.source === window.opener` before replying. Sveltia checks origin and source on its side. |
| XSS on the callback page | No inline script. CSP for `auth/`: `default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. The message is HTML-attribute-escaped (`ENT_QUOTES`). Deviation: the directive suggested a nonce/hash inline script; an external same-origin script is stricter. |
| Cookie injection from the parent domain | `__Host-` prefix (Secure, Path=/, no Domain). Deviation: not path-scoped, because `__Host-` requires `Path=/`; the cookie is HMAC-signed and only ever read by `/auth/callback`. |
| Secret exposure | Read from `~/.symplycity-cms-client-secret` outside the document root only; see section 4. `dist-cms` contains no secret. |
| Host / scheme confusion | HTTPS required (no `X-Forwarded-*` trust), `Host` must be `cms.symplycity.com`. |
| Dependency failure | If `curl`, `json`, `hash` or a needed function is missing, or the secret is unusable, the endpoints answer a generic error and log one event code. |

## 4. Owner setup (the secret never goes through chat, Git or CI)

1. **Create the secret file on the hosting account** (cPanel File Manager or SSH, as the account that serves cms.symplycity.com): path `~/.symplycity-cms-client-secret`, i.e. in the account home, NOT under any `public_html`. Content: the GitHub App client secret, one line. Paste it directly into the editor; do not run `echo secret > file` (it lands in shell history).
2. `chmod 600 ~/.symplycity-cms-client-secret`; owner = the account user. The code refuses the file if group/other can read it, if it is a symlink, empty, longer than 128 characters, or contains spaces.
3. **Verify without printing it:** `ls -l ~/.symplycity-cms-client-secret` shows `-rw-------`; `wc -c < ~/.symplycity-cms-client-secret` shows a plausible length (a GitHub client secret is 40 characters plus the newline). Never `cat` it.
4. **Account home vs document root.** The code finds the home from the account's passwd entry and `$HOME`, which must agree, then requires the document root not to contain the file. The directive said to resolve from the document root's parent; on GoDaddy the cms folder may sit under `public_html`, whose parent is not the home, so this uses the account home. Confirm that the home really is the directory above `public_html`.
5. **State records** are written to `~/.symplycity-cms-auth-state/` (created 0700 on first use, short-lived files, no secrets). The account must be able to create it.
6. **PHP version and extensions** (cPanel, MultiPHP Manager for `cms.symplycity.com`: PHP 8.4; Select PHP Version / MultiPHP INI Editor): `curl`, `json`, `hash`, `mbstring` enabled; `allow_url_fopen` is not needed. `posix` is optional.
7. **PHP must execute under `/auth/` and nowhere else.** After the next `deploy-cms` run: `https://cms.symplycity.com/auth/index.php` must answer (a redirect to github.com, or a short "Sign-in is not available." with 500 if not yet configured); `https://cms.symplycity.com/auth/_lib.php` must be 403/404; `https://cms.symplycity.com/auth/` must not list files; no `.php` other than the two entry points is served. If PHP source ever comes back as text, stop: the handler line is missing (see "Hosting steps", item 3).
8. **First-login smoke** (in a private window): open `https://cms.symplycity.com/`, choose "Sign in with GitHub", confirm the popup shows GitHub's authorize page for the app (not an OAuth App), approve, popup closes, the editor loads and shows your name. Then sign out and use "Sign in using access token" once to confirm the fallback. Leave the editor open past the token's expiry (8 hours) or call refresh by waiting; confirm no sign-out.
9. **Rotate:** in the GitHub App settings generate a new client secret, overwrite the file (step 1-2), then delete the old secret in GitHub. The cookie key is derived from the secret, so rotating logs out in-flight attempts only (10 minutes). **Revoke:** delete the file (the endpoints then fail closed) and revoke the secret in GitHub; to cut a leaked user token, revoke the app's authorization in the user's GitHub settings.
10. **Do-not-sync list:** `.symplycity-cms-client-secret` and `.symplycity-cms-auth-state/` live in the account home. They must never be in Git, `dist-cms/`, a backup under `.backups/`, a workflow, or any chat or log. `AUTH_FILES` in `scripts/build-cms.mjs` is an explicit allowlist and `tests/unit/cms-auth.test.ts` fails if the build, the `.htaccess` files, the workflows or `cms-sync.sh` mention the secret file.

## 5. Hosting steps, in order

1. Confirm the cms account's PHP is 8.4 with the extensions in 4.6.
2. Create the secret file (4.1-4.3). Confirm the GitHub App's callback is exactly `https://cms.symplycity.com/auth/callback` and the app is installed on `Emerxingx/Symplycity` only.
3. Merge this change, then run `deploy-cms` (manual, main, `cms` environment). The upload replaces `.htaccess`; cPanel may have written its PHP handler line (`AddHandler`/`SetHandler`) into the old file. If after the deploy `/auth/index.php` is served as text or downloads, re-add the account's handler line to `.htaccess` (copy it from the backup under `.backups/<stamp>/.htaccess`) and tell the repo owner so the build can include it. If cPanel uses PHP-FPM through the virtual host instead, nothing is needed.
4. Run the checks in 4.7, then the first-login smoke (4.8).
5. Keep the token login as fallback until the smoke passes twice.

## 6. Not proven

- The PHP has never been executed (no PHP here). `tests/php/run.php` and the `php -l` step run in CI job `cms-auth-php`; a green run is the first proof, and it uses a mocked GitHub.
- No real GitHub round trip: PKCE parameter acceptance by a GitHub App, the response fields of a real expiring-token exchange, and the refresh grant are written to GitHub's documented behaviour, not observed.
- COOP in a real browser: that `same-origin-allow-popups` on the admin plus no COOP on the `auth/` pages keeps `window.opener` through github.com and back (it depends on GitHub's own COOP headers).
- Apache behaviour: `FilesMatch` allow/deny merging between the root and `auth/.htaccess`, the `/auth/callback` rewrite, `Header always unset`, and whether the host's PHP handler survives the upload.
- Account-home resolution on this GoDaddy account (4.4), and that PHP can create `~/.symplycity-cms-auth-state`.
- No rate limiting beyond the 500-live-attempt cap.
