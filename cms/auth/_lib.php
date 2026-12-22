<?php
// CMS sign-in with GitHub (issue #114; docs/cms/GITHUB-LOGIN.md). Shared logic for auth/index.php and auth/callback.php.
// Ships ONLY in the admin build (dist-cms/auth/), never in the main site. The handlers return a response array
// ['status', 'headers', 'cookies', 'body'] and an emitter prints it, so the PHP test runner (tests/php/run.php) can drive
// every path with an injected HTTP transport and clock, no network. The GitHub App client secret is read from one
// file outside the document root and is never logged, echoed or sent to the browser. A direct request gets a 404.
declare(strict_types=1);
if (!defined('SYMPLY_CMS_AUTH')) {
    http_response_code(404);
    exit;
}

const CMS_AUTH_ORIGIN = 'https://cms.symplycity.com';
const CMS_AUTH_HOST = 'cms.symplycity.com';
const CMS_AUTH_CLIENT_ID = 'Iv23lig06yFK7iSRVKgP'; // public GitHub App client ID
const CMS_AUTH_REDIRECT_URI = 'https://cms.symplycity.com/auth/callback';
const CMS_AUTH_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const CMS_AUTH_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const CMS_AUTH_SECRET_FILE = '.symplycity-cms-client-secret'; // in the account home, outside public_html
const CMS_AUTH_STATE_DIR = '.symplycity-cms-auth-state'; // one-use state records, outside public_html
const CMS_AUTH_COOKIE = '__Host-sc_cms_auth';
const CMS_AUTH_TTL = 600; // seconds a sign-in attempt stays valid
const CMS_AUTH_MAX_STATES = 500; // refuse new attempts past this many live records
const CMS_AUTH_MAX_BODY = 4096;

/** Log a short event code only. Never a token, code, secret, verifier or upstream text. */
function cms_auth_log(array $env, string $event): void
{
    $log = $env['log'] ?? null;
    if (is_callable($log)) {
        $log($event);
        return;
    }
    error_log('symplycity-cms-auth ' . $event);
}

/** Every response carries these. COOP is deliberately absent: auth/.htaccess unsets the site-wide header so the popup keeps its opener. */
function cms_auth_response(int $status, string $contentType, string $body, array $cookies = [], array $extra = []): array
{
    return [
        'status' => $status,
        'headers' => $extra + [
            'Content-Type' => $contentType,
            'Cache-Control' => 'no-store',
            'Pragma' => 'no-cache',
            'X-Content-Type-Options' => 'nosniff',
            'Referrer-Policy' => 'no-referrer',
            'X-Robots-Tag' => 'noindex, nofollow',
        ],
        'cookies' => $cookies,
        'body' => $body,
    ];
}

function cms_auth_clear_cookie(): string
{
    return CMS_AUTH_COOKIE . '=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax';
}

function cms_auth_set_cookie(string $value): string
{
    return CMS_AUTH_COOKIE . '=' . $value . '; Max-Age=' . CMS_AUTH_TTL . '; Path=/; Secure; HttpOnly; SameSite=Lax';
}

/** Plain failure for the start and refresh endpoints: a status and a fixed text, nothing from upstream. */
function cms_auth_fail(int $status, array $cookies = []): array
{
    return cms_auth_response($status, 'text/plain; charset=UTF-8', "Sign-in is not available.\n", $cookies);
}

function cms_auth_json_fail(int $status): array
{
    return cms_auth_response($status, 'application/json', '{"error":"request_failed"}');
}

/** The popup page for a failed sign-in: a generic message, no GitHub text. */
function cms_auth_error_page(int $status): array
{
    $message = 'authorization:github:error:' . json_encode(
        ['provider' => 'github', 'error' => 'Sign-in failed. Close this window and try again.'],
        JSON_UNESCAPED_SLASHES,
    );
    return cms_auth_page($status, (string) $message, [cms_auth_clear_cookie()]);
}

/**
 * The popup page. The message sits in a data attribute and /auth/callback.js (same origin, static) posts it to the
 * opener with the exact origin, so the page has no inline script and the CSP stays script-src 'self'.
 */
function cms_auth_page(int $status, string $message, array $cookies): array
{
    $attr = htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
    $html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
        . '<title>SymplyCity.com CMS</title></head><body>'
        . '<p id="sc-auth" data-message="' . $attr . '">Signing you in. You can close this window.</p>'
        . '<script src="/auth/callback.js"></script></body></html>';
    return cms_auth_response($status, 'text/html; charset=UTF-8', $html, $cookies);
}

/** Null when the server can run the flow, else a short event code (fail closed). */
function cms_auth_preflight(array $env): ?string
{
    $has = $env['has_ext'] ?? 'extension_loaded';
    foreach (['curl', 'json', 'hash'] as $ext) {
        if (!$has($ext)) {
            return 'missing_ext_' . $ext;
        }
    }
    $fn = $env['has_fn'] ?? 'function_exists';
    foreach (['hash_hkdf', 'hash_hmac', 'random_bytes', 'hash_equals'] as $name) {
        if (!$fn($name)) {
            return 'missing_fn';
        }
    }
    return null;
}

/** The request must be HTTPS to the fixed host. */
function cms_auth_check_request(array $env): ?string
{
    if (($env['https'] ?? false) !== true) {
        return 'not_https';
    }
    if (($env['host'] ?? '') !== CMS_AUTH_HOST) {
        return 'bad_host';
    }
    return null;
}

/** True when $path is $dir or inside it (both already resolved). */
function cms_auth_inside(string $path, string $dir): bool
{
    $dir = rtrim($dir, '/\\');
    return $dir !== '' && ($path === $dir || str_starts_with($path, $dir . DIRECTORY_SEPARATOR) || str_starts_with($path, $dir . '/'));
}

/**
 * The account home: the passwd entry and $HOME must both resolve and agree. A test passes 'home' directly; the
 * production environment builder never does. Null when it cannot be established.
 */
function cms_auth_home(array $env): ?string
{
    if (isset($env['home']) && is_string($env['home'])) {
        $real = realpath($env['home']);
        return $real === false ? null : $real;
    }
    $found = [];
    if (function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
        $pw = posix_getpwuid(posix_geteuid());
        if (is_array($pw) && is_string($pw['dir'] ?? null) && $pw['dir'] !== '') {
            $found[] = $pw['dir'];
        }
    }
    $envHome = getenv('HOME');
    if (is_string($envHome) && $envHome !== '') {
        $found[] = $envHome;
    }
    if ($found === []) {
        return null;
    }
    $real = array_map(static fn (string $p): string|false => realpath($p), $found);
    if (in_array(false, $real, true) || count(array_unique($real)) !== 1) {
        return null;
    }
    return $real[0];
}

/** The resolved document root, or null when it is unknown (realpath('') would be the working directory). */
function cms_auth_docroot(array $env): ?string
{
    $root = $env['docroot'] ?? '';
    $real = is_string($root) && $root !== '' ? realpath($root) : false;
    return $real === false ? null : $real;
}

/** A private path under the home that must not lie inside the document root. */
function cms_auth_private_path(array $env, string $name): ?string
{
    $home = cms_auth_home($env);
    $docroot = cms_auth_docroot($env);
    if ($home === null || $docroot === null || cms_auth_inside($home, $docroot) || cms_auth_inside($docroot, $home . DIRECTORY_SEPARATOR . $name)) {
        return null;
    }
    return $home . DIRECTORY_SEPARATOR . $name;
}

/**
 * The one trimmed client secret, or null (fail closed, no reason given). Checks: path from the account home,
 * a regular non-symlink readable file, outside the document root, no group/other permissions where the OS
 * reports them, printable ASCII of sane length.
 */
function cms_auth_secret(array $env): ?string
{
    $path = cms_auth_private_path($env, CMS_AUTH_SECRET_FILE);
    if ($path === null || is_link($path) || !is_file($path) || !is_readable($path)) {
        return null;
    }
    $real = realpath($path);
    $docroot = cms_auth_docroot($env);
    if ($real === false || $docroot === null || cms_auth_inside($real, $docroot)) {
        return null;
    }
    if (PHP_OS_FAMILY !== 'Windows') {
        $perms = fileperms($path);
        if ($perms === false || ($perms & 0077) !== 0) {
            return null;
        }
    }
    $handle = fopen($path, 'rb');
    if ($handle === false) {
        return null;
    }
    $raw = fread($handle, 513);
    fclose($handle);
    if (!is_string($raw)) {
        return null;
    }
    $secret = trim($raw);
    return preg_match('/^[\x21-\x7e]{16,128}$/', $secret) === 1 ? $secret : null;
}

function cms_auth_b64(string $raw): string
{
    return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
}

function cms_auth_unb64(string $text): ?string
{
    if (preg_match('/^[A-Za-z0-9_-]*$/', $text) !== 1) {
        return null;
    }
    $raw = base64_decode(strtr($text, '-_', '+/'), true);
    return $raw === false ? null : $raw;
}

/** A signing key derived from the client secret, so there is no second secret to manage. */
function cms_auth_key(string $secret): string
{
    return hash_hkdf('sha256', $secret, 32, 'symplycity-cms-auth-cookie-v1');
}

function cms_auth_sign(array $payload, string $key): string
{
    $body = cms_auth_b64((string) json_encode($payload, JSON_UNESCAPED_SLASHES));
    return $body . '.' . cms_auth_b64(hash_hmac('sha256', $body, $key, true));
}

function cms_auth_unsign(string $cookie, string $key): ?array
{
    $parts = explode('.', $cookie);
    if (count($parts) !== 2 || strlen($cookie) > 512) {
        return null;
    }
    $sig = cms_auth_unb64($parts[1]);
    if ($sig === null || !hash_equals(hash_hmac('sha256', $parts[0], $key, true), $sig)) {
        return null;
    }
    $json = cms_auth_unb64($parts[0]);
    $data = $json === null ? null : json_decode($json, true);
    return is_array($data) ? $data : null;
}

/** The private folder of one-use state records (0700), created on first use. */
function cms_auth_state_dir(array $env): ?string
{
    $dir = cms_auth_private_path($env, CMS_AUTH_STATE_DIR);
    if ($dir === null || is_link($dir)) {
        return null;
    }
    if (!is_dir($dir) && !mkdir($dir, 0700) && !is_dir($dir)) {
        return null;
    }
    return is_writable($dir) ? $dir : null;
}

function cms_auth_state_file(string $dir, string $state): string
{
    return $dir . DIRECTORY_SEPARATOR . hash('sha256', $state) . '.json';
}

/** Removes expired records and says how many remain. */
function cms_auth_state_sweep(string $dir, int $now): int
{
    $left = 0;
    foreach (glob($dir . DIRECTORY_SEPARATOR . '*.json') ?: [] as $file) {
        $mtime = filemtime($file);
        if ($mtime !== false && $mtime < $now - CMS_AUTH_TTL) {
            unlink($file);
        } else {
            $left++;
        }
    }
    return $left;
}

/** Stores the verifier for a state; false on any failure. */
function cms_auth_state_put(string $dir, string $state, string $verifier, int $now): bool
{
    $file = cms_auth_state_file($dir, $state);
    $json = json_encode(['v' => $verifier, 'e' => $now + CMS_AUTH_TTL]);
    if (!is_string($json) || file_put_contents($file, $json, LOCK_EX) === false) {
        return false;
    }
    chmod($file, 0600);
    return true;
}

/** Atomically takes a state record: the first caller gets the verifier, every later one gets null (one use). */
function cms_auth_state_take(string $dir, string $state, int $now): ?string
{
    $file = cms_auth_state_file($dir, $state);
    $mine = $file . '.' . bin2hex(random_bytes(6)) . '.used';
    if (!is_file($file) || !rename($file, $mine)) {
        return null;
    }
    $handle = fopen($mine, 'rb');
    $raw = $handle === false ? false : stream_get_contents($handle, 4096);
    if ($handle !== false) {
        fclose($handle);
    }
    unlink($mine);
    $data = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($data) || !is_string($data['v'] ?? null) || !is_int($data['e'] ?? null) || $data['e'] < $now) {
        return null;
    }
    return $data['v'];
}

/** Default HTTP transport: POST a form to GitHub over verified TLS, no redirects, short timeouts. */
function cms_auth_curl_post(string $url, array $form): ?array
{
    if (!str_starts_with($url, 'https://github.com/')) {
        return null;
    }
    $ch = curl_init($url);
    if ($ch === false) {
        return null;
    }
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query($form, '', '&', PHP_QUERY_RFC3986),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_HTTPHEADER => ['Accept: application/json', 'User-Agent: symplycity-cms-auth'],
    ]);
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    unset($ch);
    return is_string($body) ? ['status' => $status, 'body' => $body] : null;
}

/** One token request to GitHub; the normalised token fields, or null on anything unexpected. */
function cms_auth_exchange(array $env, array $form): ?array
{
    $http = $env['http'] ?? 'cms_auth_curl_post';
    $res = $http(CMS_AUTH_TOKEN_URL, $form);
    if (!is_array($res) || ($res['status'] ?? 0) !== 200 || !is_string($res['body'] ?? null) || strlen($res['body']) > 65536) {
        return null;
    }
    $data = json_decode($res['body'], true);
    $shape = '/^[A-Za-z0-9_.-]{10,512}$/';
    if (!is_array($data) || isset($data['error']) || !is_string($data['access_token'] ?? null) || preg_match($shape, $data['access_token']) !== 1) {
        return null;
    }
    $out = ['access_token' => $data['access_token'], 'token_type' => 'bearer'];
    if (isset($data['refresh_token'])) {
        if (!is_string($data['refresh_token']) || preg_match($shape, $data['refresh_token']) !== 1) {
            return null;
        }
        $out['refresh_token'] = $data['refresh_token'];
    }
    if (isset($data['expires_in']) && is_int($data['expires_in']) && $data['expires_in'] > 0) {
        $out['expires_in'] = $data['expires_in'];
    }
    return $out;
}

/** GET /auth/index.php: the popup's first request. Sets the one-use state and sends the browser to GitHub. */
function cms_auth_start(array $env): array
{
    $now = ($env['now'] ?? 'time')();
    $random = $env['random'] ?? 'random_bytes';
    if (($why = cms_auth_preflight($env)) !== null || ($why = cms_auth_check_request($env)) !== null) {
        cms_auth_log($env, 'start_' . $why);
        return cms_auth_fail(500);
    }
    $site = $env['sec_fetch_site'] ?? '';
    if ($site !== '' && !in_array($site, ['same-origin', 'none'], true)) {
        cms_auth_log($env, 'start_cross_site');
        return cms_auth_fail(403);
    }
    $secret = cms_auth_secret($env);
    $dir = cms_auth_state_dir($env);
    if ($secret === null || $dir === null) {
        cms_auth_log($env, 'start_not_configured');
        return cms_auth_fail(500);
    }
    if (cms_auth_state_sweep($dir, $now) >= CMS_AUTH_MAX_STATES) {
        cms_auth_log($env, 'start_busy');
        return cms_auth_fail(503);
    }
    $state = bin2hex($random(16));
    $verifier = cms_auth_b64($random(48));
    $challenge = cms_auth_b64(hash('sha256', $verifier, true));
    if (!cms_auth_state_put($dir, $state, $verifier, $now)) {
        cms_auth_log($env, 'start_store');
        return cms_auth_fail(500);
    }
    $cookie = cms_auth_sign(['s' => $state, 'e' => $now + CMS_AUTH_TTL], cms_auth_key($secret));
    $query = http_build_query([
        'client_id' => CMS_AUTH_CLIENT_ID,
        'redirect_uri' => CMS_AUTH_REDIRECT_URI,
        'state' => $state,
        'code_challenge' => $challenge,
        'code_challenge_method' => 'S256',
    ], '', '&', PHP_QUERY_RFC3986);
    return cms_auth_response(302, 'text/plain; charset=UTF-8', '', [cms_auth_set_cookie($cookie)], ['Location' => CMS_AUTH_AUTHORIZE_URL . '?' . $query]);
}

/** GET /auth/callback: GitHub sends the browser back. Checks the state, exchanges the code, hands the token to the opener. */
function cms_auth_callback(array $env): array
{
    $now = ($env['now'] ?? 'time')();
    if (($why = cms_auth_preflight($env)) !== null || ($why = cms_auth_check_request($env)) !== null) {
        cms_auth_log($env, 'callback_' . $why);
        return cms_auth_error_page(500);
    }
    $query = is_array($env['query'] ?? null) ? $env['query'] : [];
    $code = $query['code'] ?? null;
    $state = $query['state'] ?? null;
    if (isset($query['error'])) {
        cms_auth_log($env, 'callback_denied');
        return cms_auth_error_page(400);
    }
    if (!is_string($code) || preg_match('/^[A-Za-z0-9_-]{1,256}$/', $code) !== 1
        || !is_string($state) || preg_match('/^[0-9a-f]{32}$/', $state) !== 1) {
        cms_auth_log($env, 'callback_bad_params');
        return cms_auth_error_page(400);
    }
    $secret = cms_auth_secret($env);
    $dir = cms_auth_state_dir($env);
    if ($secret === null || $dir === null) {
        cms_auth_log($env, 'callback_not_configured');
        return cms_auth_error_page(500);
    }
    $signed = cms_auth_unsign((string) ($env['cookie'] ?? ''), cms_auth_key($secret));
    if ($signed === null || !is_string($signed['s'] ?? null) || !hash_equals($signed['s'], $state)
        || !is_int($signed['e'] ?? null) || $signed['e'] < $now) {
        cms_auth_log($env, 'callback_state_cookie');
        return cms_auth_error_page(400);
    }
    $verifier = cms_auth_state_take($dir, $state, $now);
    if ($verifier === null) {
        cms_auth_log($env, 'callback_state_used_or_expired');
        return cms_auth_error_page(400);
    }
    $token = cms_auth_exchange($env, [
        'client_id' => CMS_AUTH_CLIENT_ID,
        'client_secret' => $secret,
        'code' => $code,
        'redirect_uri' => CMS_AUTH_REDIRECT_URI,
        'code_verifier' => $verifier,
    ]);
    if ($token === null) {
        cms_auth_log($env, 'callback_exchange_failed');
        return cms_auth_error_page(502);
    }
    $payload = ['provider' => 'github', 'token' => $token['access_token']];
    if (isset($token['refresh_token'])) {
        $payload['refreshToken'] = $token['refresh_token'];
    }
    $message = 'authorization:github:success:' . json_encode($payload, JSON_UNESCAPED_SLASHES);
    return cms_auth_page(200, $message, [cms_auth_clear_cookie()]);
}

/** POST /auth/index.php with JSON {grant_type: refresh_token, client_id, refresh_token}: what Sveltia sends to renew a token. Same origin only. */
function cms_auth_refresh(array $env): array
{
    if (($why = cms_auth_preflight($env)) !== null || ($why = cms_auth_check_request($env)) !== null) {
        cms_auth_log($env, 'refresh_' . $why);
        return cms_auth_json_fail(500);
    }
    if (($env['origin'] ?? '') !== CMS_AUTH_ORIGIN || (($env['sec_fetch_site'] ?? '') !== '' && $env['sec_fetch_site'] !== 'same-origin')) {
        cms_auth_log($env, 'refresh_bad_origin');
        return cms_auth_json_fail(403);
    }
    if (!str_starts_with(strtolower((string) ($env['content_type'] ?? '')), 'application/json')) {
        return cms_auth_json_fail(415);
    }
    $raw = (string) ($env['body'] ?? '');
    $data = strlen($raw) <= CMS_AUTH_MAX_BODY ? json_decode($raw, true) : null;
    if (!is_array($data) || ($data['grant_type'] ?? null) !== 'refresh_token' || ($data['client_id'] ?? null) !== CMS_AUTH_CLIENT_ID
        || !is_string($data['refresh_token'] ?? null) || preg_match('/^[A-Za-z0-9_.-]{10,512}$/', $data['refresh_token']) !== 1) {
        cms_auth_log($env, 'refresh_bad_body');
        return cms_auth_json_fail(400);
    }
    $secret = cms_auth_secret($env);
    if ($secret === null) {
        cms_auth_log($env, 'refresh_not_configured');
        return cms_auth_json_fail(500);
    }
    $token = cms_auth_exchange($env, [
        'client_id' => CMS_AUTH_CLIENT_ID,
        'client_secret' => $secret,
        'grant_type' => 'refresh_token',
        'refresh_token' => $data['refresh_token'],
    ]);
    if ($token === null) {
        cms_auth_log($env, 'refresh_failed');
        return cms_auth_json_fail(401);
    }
    return cms_auth_response(200, 'application/json', (string) json_encode($token, JSON_UNESCAPED_SLASHES));
}

/** Request context from the web server. 'home', 'http', 'now', 'random' and 'log' are test seams and are never set here. */
function cms_auth_env_from_globals(): array
{
    $server = $_SERVER;
    $https = (($server['HTTPS'] ?? '') !== '' && strtolower((string) $server['HTTPS']) !== 'off') || ($server['SERVER_PORT'] ?? '') === '443';
    $cookie = $_COOKIE[CMS_AUTH_COOKIE] ?? '';
    $body = '';
    if (($server['REQUEST_METHOD'] ?? '') === 'POST') {
        $read = file_get_contents('php://input', false, null, 0, CMS_AUTH_MAX_BODY + 1);
        $body = is_string($read) ? $read : '';
    }
    return [
        'method' => strtoupper((string) ($server['REQUEST_METHOD'] ?? '')),
        'https' => $https,
        'host' => strtolower((string) ($server['HTTP_HOST'] ?? '')),
        'docroot' => (string) ($server['DOCUMENT_ROOT'] ?? ''),
        'origin' => (string) ($server['HTTP_ORIGIN'] ?? ''),
        'sec_fetch_site' => strtolower((string) ($server['HTTP_SEC_FETCH_SITE'] ?? '')),
        'content_type' => (string) ($server['CONTENT_TYPE'] ?? ''),
        'query' => $_GET,
        'cookie' => is_string($cookie) ? $cookie : '',
        'body' => $body,
    ];
}

/** Routes by script: 'index' answers GET (start) and POST (refresh); 'callback' answers GET only. */
function cms_auth_handle(array $env, string $script): array
{
    $method = $env['method'] ?? '';
    if ($script === 'index' && $method === 'GET') {
        return cms_auth_start($env);
    }
    if ($script === 'index' && $method === 'POST') {
        return cms_auth_refresh($env);
    }
    if ($script === 'callback' && $method === 'GET') {
        return cms_auth_callback($env);
    }
    return cms_auth_response(405, 'text/plain; charset=UTF-8', "Method not allowed.\n", [], ['Allow' => $script === 'index' ? 'GET, POST' : 'GET']);
}

function cms_auth_emit(array $response): never
{
    http_response_code($response['status']);
    foreach ($response['headers'] as $name => $value) {
        header($name . ': ' . $value);
    }
    foreach ($response['cookies'] as $cookie) {
        header('Set-Cookie: ' . $cookie, false);
    }
    echo $response['body'];
    exit;
}
