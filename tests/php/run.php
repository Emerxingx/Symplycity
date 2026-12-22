<?php
// Dependency-free test runner for cms/auth/_lib.php (issue #114). Usage: php tests/php/run.php
// No network and no real credentials: GitHub is a mocked transport, the clock and randomness are injected, and the
// "secret" is a throwaway string written to a temporary account home. Exit 0 = all passed. CI job: cms-auth-php.
declare(strict_types=1);
define('SYMPLY_CMS_AUTH', true);
require __DIR__ . '/../../cms/auth/_lib.php';

$GLOBALS['t_pass'] = 0;
$GLOBALS['t_fail'] = [];

function t_ok(bool $cond, string $name): void
{
    if ($cond) {
        $GLOBALS['t_pass']++;
    } else {
        $GLOBALS['t_fail'][] = $name;
    }
}

function t_rm(string $dir): void
{
    if (!is_dir($dir)) {
        return;
    }
    foreach (scandir($dir) ?: [] as $f) {
        if ($f === '.' || $f === '..') {
            continue;
        }
        $p = $dir . '/' . $f;
        is_dir($p) && !is_link($p) ? t_rm($p) : unlink($p);
    }
    rmdir($dir);
}

const T_SECRET = 'test-only-client-secret-0123456789abcdef';
define('T_NOW', time()); // a clock near the real one: state files get real mtimes, and the sweep compares them with 'now'
$GLOBALS['t_rand'] = 0;

/** Deterministic "random" bytes: the n-th call returns different, reproducible bytes of the length asked for. */
function t_rand_bytes(int $n, int $len): string
{
    return substr(str_repeat(hash('sha256', 'r' . $n, true), 3), 0, $len);
}

/** A fresh account: <tmp>/home with public_html/cms as the document root and the secret file (0600). */
function t_account(bool $withSecret = true, int $mode = 0600): array
{
    $base = sys_get_temp_dir() . '/cms-auth-test-' . bin2hex(random_bytes(6));
    mkdir($base . '/home/public_html/cms', 0700, true);
    if ($withSecret) {
        file_put_contents($base . '/home/' . CMS_AUTH_SECRET_FILE, T_SECRET . "\n");
        chmod($base . '/home/' . CMS_AUTH_SECRET_FILE, $mode);
    }
    return ['base' => $base, 'home' => $base . '/home', 'docroot' => $base . '/home/public_html/cms'];
}

/** Request context with the mocks; $calls collects what the fake GitHub received. */
function t_env(array $acct, array $over = [], ?array &$calls = null, ?array $reply = null): array
{
    $calls = [];
    $reply ??= ['status' => 200, 'body' => json_encode(['access_token' => 'ghu_AccessToken0123456789', 'refresh_token' => 'ghr_RefreshToken0123456789', 'expires_in' => 28800, 'token_type' => 'bearer'])];
    return $over + [
        'method' => 'GET', 'https' => true, 'host' => CMS_AUTH_HOST, 'home' => $acct['home'], 'docroot' => $acct['docroot'],
        'origin' => '', 'sec_fetch_site' => 'same-origin', 'content_type' => '', 'query' => [], 'cookie' => '', 'body' => '',
        'now' => static fn (): int => T_NOW,
        'random' => static function (int $len): string { $GLOBALS['t_rand']++; return t_rand_bytes($GLOBALS['t_rand'], $len); },
        'log' => static function (string $e): void {},
        'http' => static function (string $url, array $form) use (&$calls, $reply): ?array { $calls[] = ['url' => $url, 'form' => $form]; return $reply; },
    ];
}

/** Runs start and returns [state, cookie value, Location] from its response. */
function t_start(array $acct): array
{
    $res = cms_auth_start(t_env($acct));
    parse_str((string) parse_url($res['headers']['Location'] ?? '', PHP_URL_QUERY), $q);
    $cookie = '';
    if (isset($res['cookies'][0]) && preg_match('/^' . preg_quote(CMS_AUTH_COOKIE, '/') . '=([^;]*)/', $res['cookies'][0], $m)) {
        $cookie = $m[1];
    }
    return [$q['state'] ?? '', $cookie, $res, $q];
}

function t_clean(array $res, string ...$never): bool
{
    $all = json_encode($res) ?: '';
    foreach ($never as $s) {
        if ($s !== '' && str_contains($all, $s)) {
            return false;
        }
    }
    return true;
}

// ---- start -----------------------------------------------------------------------------------------------------------------
$a = t_account();
$GLOBALS['t_rand'] = 0;
[$state, $cookie, $res, $q] = t_start($a);
t_ok($res['status'] === 302, 'start redirects');
t_ok(str_starts_with($res['headers']['Location'], CMS_AUTH_AUTHORIZE_URL . '?'), 'start goes to github authorize');
t_ok(($q['client_id'] ?? '') === CMS_AUTH_CLIENT_ID, 'start client_id');
t_ok(($q['redirect_uri'] ?? '') === 'https://cms.symplycity.com/auth/callback', 'start exact redirect_uri');
t_ok(preg_match('/^[0-9a-f]{32}$/', $state) === 1, 'start state is 32 hex');
t_ok(($q['code_challenge_method'] ?? '') === 'S256', 'start S256');
$verifier = cms_auth_b64(t_rand_bytes(2, 48)); // the second random() call of the first start
t_ok(($q['code_challenge'] ?? '') === cms_auth_b64(hash('sha256', $verifier, true)), 'start challenge is S256 of the stored verifier');
t_ok(!isset($q['scope']) && !isset($q['client_secret']), 'start sends no scope and no secret');
t_ok(str_contains($res['cookies'][0], 'Secure') && str_contains($res['cookies'][0], 'HttpOnly') && str_contains($res['cookies'][0], 'SameSite=Lax') && str_starts_with($res['cookies'][0], '__Host-'), 'start cookie attributes');
t_ok($res['headers']['Cache-Control'] === 'no-store' && $res['headers']['Referrer-Policy'] === 'no-referrer' && $res['headers']['X-Content-Type-Options'] === 'nosniff' && $res['headers']['Pragma'] === 'no-cache', 'start headers');
t_ok(!isset($res['headers']['Access-Control-Allow-Origin']), 'start has no CORS header');
t_ok(is_file(cms_auth_state_file($a['home'] . '/' . CMS_AUTH_STATE_DIR, $state)), 'start stored one state record outside the document root');
t_ok(cms_auth_start(t_env($a, ['https' => false]))['status'] === 500, 'start refuses plain http');
t_ok(cms_auth_start(t_env($a, ['host' => 'evil.example']))['status'] === 500, 'start refuses another host');
t_ok(cms_auth_start(t_env($a, ['sec_fetch_site' => 'cross-site']))['status'] === 403, 'start refuses cross-site');
t_ok(cms_auth_handle(t_env($a, ['method' => 'DELETE']), 'index')['status'] === 405, 'index refuses other methods');
t_ok(cms_auth_handle(t_env($a, ['method' => 'POST']), 'callback')['status'] === 405, 'callback is GET only');

// ---- callback --------------------------------------------------------------------------------------------------------------
$cb = static fn (array $acct, string $st, string $ck, string $code = 'abc123', ?array &$calls = null, ?array $reply = null, array $over = []): array
    => cms_auth_callback(t_env($acct, ['query' => ['code' => $code, 'state' => $st], 'cookie' => $ck] + $over, $calls, $reply));

$res = $cb($a, $state, $cookie, 'abc123', $calls);
t_ok($res['status'] === 200, 'callback success status');
preg_match('/data-message="([^"]*)"/', $res['body'], $m);
$msg = html_entity_decode($m[1] ?? '', ENT_QUOTES | ENT_HTML5);
t_ok(str_starts_with($msg, 'authorization:github:success:'), 'callback posts the success message');
$json = json_decode(substr($msg, strlen('authorization:github:success:')), true);
t_ok(($json['token'] ?? '') === 'ghu_AccessToken0123456789' && ($json['refreshToken'] ?? '') === 'ghr_RefreshToken0123456789' && ($json['provider'] ?? '') === 'github', 'callback message carries token and refresh token');
t_ok(str_contains($res['body'], '/auth/callback.js') && !str_contains($res['body'], '<script>'), 'callback page has no inline script');
t_ok(str_contains($res['cookies'][0], 'Max-Age=0'), 'callback clears the cookie');
t_ok(count($calls) === 1 && $calls[0]['url'] === CMS_AUTH_TOKEN_URL, 'callback made one request to the GitHub token endpoint');
t_ok(($calls[0]['form']['client_secret'] ?? '') === T_SECRET && ($calls[0]['form']['code_verifier'] ?? '') === $verifier && ($calls[0]['form']['code'] ?? '') === 'abc123' && ($calls[0]['form']['redirect_uri'] ?? '') === CMS_AUTH_REDIRECT_URI, 'callback sent secret, verifier, code and redirect_uri to GitHub');
t_ok(!str_contains($res['body'], T_SECRET) && !str_contains($res['body'], $verifier), 'callback page never holds the secret or verifier');

// replay: the same state and cookie a second time
$res2 = $cb($a, $state, $cookie, 'abc123', $calls2);
t_ok($res2['status'] === 400 && $calls2 === [], 'replayed state fails before any GitHub call');
t_ok(str_contains($res2['body'], 'authorization:github:error:'), 'replay answers with the error message');

// invalid, missing, mismatched, expired
[$s2, $c2] = t_start($a);
t_ok($cb($a, str_repeat('0', 32), $c2, 'abc', $cc)['status'] === 400 && $cc === [], 'unknown state fails');
t_ok($cb($a, 'nothex', $c2, 'abc', $cc)['status'] === 400, 'malformed state fails');
t_ok(cms_auth_callback(t_env($a, ['query' => ['code' => 'abc'], 'cookie' => $c2]))['status'] === 400, 'missing state fails');
t_ok(cms_auth_callback(t_env($a, ['query' => ['state' => $s2], 'cookie' => $c2]))['status'] === 400, 'missing code fails');
t_ok($cb($a, $s2, '', 'abc', $cc)['status'] === 400 && $cc === [], 'missing cookie fails');
t_ok($cb($a, $s2, $c2 . 'x', 'abc', $cc)['status'] === 400, 'tampered cookie fails');
[$s3, $c3] = t_start($a);
t_ok($cb($a, $s2, $c3, 'abc', $cc)['status'] === 400, 'cookie for another state fails');
t_ok($cb($a, $s3, $c3, 'abc', $cc, null, ['now' => static fn (): int => T_NOW + CMS_AUTH_TTL + 5])['status'] === 400 && $cc === [], 'expired state fails');
[$s4, $c4] = t_start($a);
t_ok(cms_auth_callback(t_env($a, ['query' => ['error' => 'access_denied', 'error_description' => 'GH TEXT', 'state' => $s4], 'cookie' => $c4]))['status'] === 400, 'GitHub error fails');
t_ok(cms_auth_callback(t_env($a, ['https' => false, 'query' => ['code' => 'a', 'state' => $s4], 'cookie' => $c4]))['status'] === 500, 'callback refuses plain http');

// exchange failures leak nothing
[$s5, $c5] = t_start($a);
$bad = $cb($a, $s5, $c5, 'abc', $cc, ['status' => 200, 'body' => json_encode(['error' => 'bad_verification_code', 'error_description' => 'UPSTREAM TEXT ' . T_SECRET])]);
t_ok($bad['status'] === 502 && t_clean($bad, 'UPSTREAM TEXT', 'bad_verification_code', T_SECRET, 'ghu_'), 'upstream error is generic and clean');
t_ok(str_contains($bad['body'], 'authorization:github:error:'), 'failed exchange posts the error message');
[$s6, $c6] = t_start($a);
t_ok($cb($a, $s6, $c6, 'abc', $cc, ['status' => 500, 'body' => 'x'])['status'] === 502, 'upstream 500 fails');
[$s7, $c7] = t_start($a);
t_ok($cb($a, $s7, $c7, 'abc', $cc, ['status' => 200, 'body' => 'not json'])['status'] === 502, 'non-JSON upstream fails');
[$s8, $c8] = t_start($a);
t_ok($cb($a, $s8, $c8, 'abc', $cc, null, ['http' => static fn (string $u, array $f): ?array => null])['status'] === 502, 'transport failure fails');

// ---- refresh ---------------------------------------------------------------------------------------------------------------
$good = ['method' => 'POST', 'origin' => CMS_AUTH_ORIGIN, 'content_type' => 'application/json', 'sec_fetch_site' => 'same-origin',
    'body' => json_encode(['grant_type' => 'refresh_token', 'client_id' => CMS_AUTH_CLIENT_ID, 'refresh_token' => 'ghr_OldRefresh0123456789'])];
$res = cms_auth_refresh(t_env($a, $good, $calls));
$out = json_decode($res['body'], true);
t_ok($res['status'] === 200 && ($out['access_token'] ?? '') === 'ghu_AccessToken0123456789' && ($out['refresh_token'] ?? '') === 'ghr_RefreshToken0123456789' && ($out['token_type'] ?? '') === 'bearer' && ($out['expires_in'] ?? 0) === 28800, 'refresh success body');
t_ok(($calls[0]['form']['grant_type'] ?? '') === 'refresh_token' && ($calls[0]['form']['client_secret'] ?? '') === T_SECRET && ($calls[0]['form']['refresh_token'] ?? '') === 'ghr_OldRefresh0123456789', 'refresh sent the grant to GitHub with the secret');
t_ok(!str_contains($res['body'], T_SECRET) && !isset($res['headers']['Access-Control-Allow-Origin']) && $res['headers']['Cache-Control'] === 'no-store', 'refresh response has no secret, no CORS, no cache');
foreach (['https://evil.example', '', 'http://cms.symplycity.com', 'https://cms.symplycity.com.evil.example', 'null'] as $o)
    t_ok(cms_auth_refresh(t_env($a, ['origin' => $o] + $good, $cc))['status'] === 403 && $cc === [], 'refresh refuses Origin ' . $o);
t_ok(cms_auth_refresh(t_env($a, ['sec_fetch_site' => 'cross-site'] + $good, $cc))['status'] === 403, 'refresh refuses cross-site');
t_ok(cms_auth_refresh(t_env($a, ['content_type' => 'text/plain'] + $good))['status'] === 415, 'refresh needs JSON');
t_ok(cms_auth_refresh(t_env($a, ['body' => 'nope'] + $good))['status'] === 400, 'refresh refuses a bad body');
t_ok(cms_auth_refresh(t_env($a, ['body' => json_encode(['grant_type' => 'authorization_code', 'client_id' => CMS_AUTH_CLIENT_ID, 'refresh_token' => 'ghr_OldRefresh0123456789'])] + $good))['status'] === 400, 'refresh refuses another grant');
t_ok(cms_auth_refresh(t_env($a, ['body' => json_encode(['grant_type' => 'refresh_token', 'client_id' => 'Iv0other', 'refresh_token' => 'ghr_OldRefresh0123456789'])] + $good))['status'] === 400, 'refresh refuses another client_id');
t_ok(cms_auth_refresh(t_env($a, ['body' => str_repeat('a', CMS_AUTH_MAX_BODY + 1)] + $good))['status'] === 400, 'refresh refuses a big body');
$fail = cms_auth_refresh(t_env($a, $good, $cc, ['status' => 200, 'body' => json_encode(['error' => 'bad_refresh_token', 'error_description' => 'UPSTREAM'])]));
t_ok($fail['status'] === 401 && t_clean($fail, 'UPSTREAM', 'bad_refresh_token', T_SECRET) && $fail['body'] === '{"error":"request_failed"}', 'refresh failure is generic');
t_ok(cms_auth_refresh(t_env($a, ['https' => false] + $good))['status'] === 500, 'refresh refuses plain http');

// ---- fail closed -----------------------------------------------------------------------------------------------------------
$none = t_account(false);
t_ok(cms_auth_secret(t_env($none)) === null, 'absent secret file reads as null');
t_ok(cms_auth_start(t_env($none))['status'] === 500, 'start fails closed without the secret');
t_ok(cms_auth_refresh(t_env($none, $good))['status'] === 500, 'refresh fails closed without the secret');
$ng = cms_auth_callback(t_env($none, ['query' => ['code' => 'abc', 'state' => str_repeat('a', 32)], 'cookie' => 'x.y']));
t_ok($ng['status'] === 500 && t_clean($ng, T_SECRET), 'callback fails closed without the secret, with no detail');

$empty = t_account(false);
file_put_contents($empty['home'] . '/' . CMS_AUTH_SECRET_FILE, " \n");
chmod($empty['home'] . '/' . CMS_AUTH_SECRET_FILE, 0600);
t_ok(cms_auth_secret(t_env($empty)) === null, 'empty secret file is refused');
$long = t_account(false);
file_put_contents($long['home'] . '/' . CMS_AUTH_SECRET_FILE, str_repeat('a', 600));
chmod($long['home'] . '/' . CMS_AUTH_SECRET_FILE, 0600);
t_ok(cms_auth_secret(t_env($long)) === null, 'too-long secret file is refused');
$spaced = t_account(false);
file_put_contents($spaced['home'] . '/' . CMS_AUTH_SECRET_FILE, "two words 0123456789abcdef\n");
chmod($spaced['home'] . '/' . CMS_AUTH_SECRET_FILE, 0600);
t_ok(cms_auth_secret(t_env($spaced)) === null, 'a secret with spaces is refused');

if (PHP_OS_FAMILY !== 'Windows') {
    $wide = t_account(true, 0644);
    t_ok(cms_auth_secret(t_env($wide)) === null, 'a world-readable secret file is refused');
    $link = t_account(false);
    file_put_contents($link['base'] . '/real-secret', T_SECRET);
    chmod($link['base'] . '/real-secret', 0600);
    symlink($link['base'] . '/real-secret', $link['home'] . '/' . CMS_AUTH_SECRET_FILE);
    t_ok(cms_auth_secret(t_env($link)) === null, 'a symlinked secret file is refused');
}
// A secret inside the document root is refused: make the account home the document root itself.
$inside = t_account();
t_ok(cms_auth_secret(t_env($inside, ['docroot' => $inside['home']])) === null, 'a secret inside the document root is refused');
t_ok(cms_auth_secret(t_env($inside, ['docroot' => ''])) === null, 'an unknown document root is refused');
t_ok(cms_auth_secret(t_env($inside)) === T_SECRET, 'the good account reads the secret (trimmed)');

// missing extensions or functions
foreach (['curl', 'json', 'hash'] as $ext) {
    $res = cms_auth_start(t_env($a, ['has_ext' => static fn (string $e): bool => $e !== $ext]));
    t_ok($res['status'] === 500 && t_clean($res, T_SECRET), 'start fails closed without ext ' . $ext);
    t_ok(cms_auth_callback(t_env($a, ['has_ext' => static fn (string $e): bool => $e !== $ext, 'query' => ['code' => 'a', 'state' => $state]]))['status'] === 500, 'callback fails closed without ext ' . $ext);
    t_ok(cms_auth_refresh(t_env($a, ['has_ext' => static fn (string $e): bool => $e !== $ext] + $good))['status'] === 500, 'refresh fails closed without ext ' . $ext);
}
t_ok(cms_auth_start(t_env($a, ['has_fn' => static fn (string $f): bool => $f !== 'hash_hkdf']))['status'] === 500, 'start fails closed without hash_hkdf');
t_ok(cms_auth_preflight(['has_ext' => static fn (string $e): bool => true]) === null, 'preflight passes when everything is there');

// signing
$key = cms_auth_key(T_SECRET);
t_ok(strlen($key) === 32 && $key !== T_SECRET, 'HKDF key is 32 bytes');
t_ok(cms_auth_unsign(cms_auth_sign(['s' => 'x'], $key), $key) === ['s' => 'x'], 'sign and unsign round trip');
t_ok(cms_auth_unsign(cms_auth_sign(['s' => 'x'], $key), str_repeat('k', 32)) === null, 'wrong key fails');
t_ok(cms_auth_unsign('nodot', $key) === null && cms_auth_unsign('a.b.c', $key) === null, 'malformed cookies fail');

// the busy cap
$busy = t_account();
$dir = cms_auth_state_dir(t_env($busy));
for ($i = 0; $i < CMS_AUTH_MAX_STATES; $i++) {
    file_put_contents($dir . '/' . hash('sha256', (string) $i) . '.json', '{}');
    touch($dir . '/' . hash('sha256', (string) $i) . '.json', T_NOW);
}
t_ok(cms_auth_start(t_env($busy))['status'] === 503, 'start refuses when too many attempts are open');
t_ok(cms_auth_state_sweep($dir, T_NOW + CMS_AUTH_TTL + 60) === 0, 'sweep removes expired records');

foreach ([$a, $none, $empty, $long, $spaced, $inside, $busy] as $acct) {
    t_rm($acct['base']);
}
foreach (['wide', 'link'] as $v) {
    if (isset($$v)) {
        t_rm($$v['base']);
    }
}

echo $GLOBALS['t_pass'], " passed, ", count($GLOBALS['t_fail']), " failed\n";
foreach ($GLOBALS['t_fail'] as $name) {
    echo "FAIL: ", $name, "\n";
}
exit($GLOBALS['t_fail'] === [] ? 0 : 1);
