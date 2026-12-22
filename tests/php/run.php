<?php
// Dependency-free offline tests for the CMS owner login and GitHub proxy (issue #117). Usage: php tests/php/run.php
// No network, no real credentials: GitHub is a mock transport, the password and the App key are throwaway values generated here
// and never written outside a temp folder that is deleted at the end. Exit 0 = all passed. CI job: cms-owner-php.
declare(strict_types=1);

define('SC_CMS', true);
define('SC_CMS_TEST', true);
$GLOBALS['SC_TEST'] = [];
require __DIR__ . '/../../cms/server/lib/_boot.php';
require __DIR__ . '/../../cms/server/lib/setup-owner.php';

$pass = 0;
$fail = [];
function ok(bool $c, string $name): void
{
    global $pass, $fail;
    $c ? $pass++ : $fail[] = $name;
}
function rrm(string $d): void
{
    if (!is_dir($d)) {
        return;
    }
    foreach (scandir($d) ?: [] as $f) {
        if ($f !== '.' && $f !== '..') {
            is_dir("$d/$f") && !is_link("$d/$f") ? rrm("$d/$f") : @unlink("$d/$f");
        }
    }
    @rmdir($d);
}
function set(array $o): void
{
    $GLOBALS['SC_TEST'] = $o + $GLOBALS['SC_TEST'];
}
function unset_(string ...$ks): void
{
    foreach ($ks as $k) {
        unset($GLOBALS['SC_TEST'][$k]);
    }
}
/** Runs a handler and returns its SC_Response. */
function call(string $fn): SC_Response
{
    try {
        $fn();
    } catch (SC_Response $r) {
        return $r;
    }
    throw new RuntimeException('handler did not respond');
}
function cookie_of(SC_Response $r, string $name): ?string
{
    foreach ($r->cookies as $c) {
        if ($c['name'] === $name) {
            return $c['value'];
        }
    }
    return null;
}

$win = sc_is_windows();
$base = sys_get_temp_dir() . '/sc-owner-test-' . bin2hex(random_bytes(6));
$home = $base . '/home';
mkdir($home, 0700, true);
$PASS = 'T-' . bin2hex(random_bytes(14)); // throwaway
$logs = [];
set(['home' => $home, 'https' => true, 'host' => 'cms.symplycity.com', 'ip' => '203.0.113.9', 'now' => 1800000000, 'log_sink' => function ($c) use (&$logs) { $logs[] = $c; }]);

// ---- setup script ----------------------------------------------------------------------------------------------------
$mem = fn(string $s) => (function () use ($s) { $h = fopen('php://memory', 'w+'); fwrite($h, $s); rewind($h); return $h; })();
[$code, $msg] = sc_setup(['x', '--home=' . $home, '--stdin'], $mem($PASS . "\n"));
ok($code === 0, 'setup creates the owner file');
ok(!str_contains($msg, $PASS), 'setup prints no secret');
$ownerFile = $home . '/' . SC_OWNER_FILE;
$rec = json_decode((string) file_get_contents($ownerFile), true);
ok(is_array($rec) && $rec['username'] === 'Avi' && (str_starts_with($rec['hash'], '$argon2id$') || str_starts_with($rec['hash'], '$2y$')), 'record has username and a strong hash');
ok(!str_contains((string) file_get_contents($ownerFile), $PASS), 'file holds no plain password');
if (!$win) {
    ok((fileperms($ownerFile) & 0777) === 0600, 'owner file is mode 0600');
}
[$code] = sc_setup(['x', '--home=' . $home, '--stdin'], $mem("another-long-password-123\n"));
ok($code === 1 && password_verify($PASS, json_decode((string) file_get_contents($ownerFile), true)['hash']), 'no overwrite without --rotate');
[$code] = sc_setup(['x', '--home=' . $home, '--stdin', 'password123456789'], $mem("x\n"));
ok($code === 2, 'a password argument is refused');
[$code] = sc_setup(['x', '--home=' . $home . '/public_html/cms', '--stdin'], $mem("long-enough-password-1\n"));
ok($code === 1, 'refuses a target inside public_html');
mkdir($base . '/docroot', 0700);
set(['web_roots' => [$base . '/docroot']]);
[$code] = sc_setup(['x', '--home=' . $base . '/docroot', '--stdin'], $mem("long-enough-password-1\n"));
ok($code === 1, 'refuses a target inside a document root');
unset_('web_roots');
[$code] = sc_setup(['x', '--home=' . $home, '--stdin', '--rotate'], $mem("short\n"));
ok($code === 1, 'rejects a short password');
ok(sc_setup(['x', '--home=' . $home . '2', '--stdin'], $mem("long-enough-password-1\n"))[0] === 1, 'refuses a missing home');

// ---- login -----------------------------------------------------------------------------------------------------------
function login_page(): array
{
    unset_('cookies', 'post', 'headers');
    set(['method' => 'GET']);
    $r = call('sc_handle_front');
    return [cookie_of($r, SC_COOKIE_LOGIN), $r];
}
function do_login(string $user, string $pass, ?string $csrfCookie = null, ?string $csrfField = null, array $extraCookies = [], array $headers = ['origin' => 'https://cms.symplycity.com', 'sec-fetch-site' => 'same-origin']): SC_Response
{
    [$tok] = login_page();
    $tok = $csrfCookie ?? $tok;
    set(['method' => 'POST', 'cookies' => [SC_COOKIE_LOGIN => $tok] + $extraCookies, 'post' => ['csrf' => $csrfField ?? $tok, 'username' => $user, 'password' => $pass], 'headers' => $headers]);
    return call('sc_handle_login');
}
[$tok, $page] = login_page();
ok($page->status === 200 && str_contains($page->body, 'Login ID') && !stripos($page->body, 'github') && !stripos($page->body, 'token') && !str_contains($page->body, 'https://'), 'front door shows the login page without provider UI or external requests');
ok(str_contains($page->headers['Content-Security-Policy'], "frame-ancestors 'none'") && $page->headers['Cache-Control'] === 'no-store' && $page->headers['X-Content-Type-Options'] === 'nosniff' && $page->headers['Referrer-Policy'] === 'no-referrer' && $page->headers['Cross-Origin-Opener-Policy'] === 'same-origin' && $page->headers['X-Frame-Options'] === 'DENY', 'security headers present');
ok(!isset($page->headers['Access-Control-Allow-Origin']), 'no CORS header');

$r = do_login('Avi', $PASS);
ok($r->status === 303 && $r->headers['Location'] === '/', 'login success redirects to /');
$sid = cookie_of($r, SC_COOKIE_SESSION);
ok(is_string($sid) && preg_match('/^[a-f0-9]{64}$/', $sid) === 1, 'session cookie issued');
ok($r->cookies[0]['name'] === '__Host-sc_cms', 'cookie has the __Host- prefix');
// admin front door with session
set(['method' => 'GET', 'cookies' => [SC_COOKIE_SESSION => $sid], 'headers' => []]);
file_put_contents($base . '/app.html', '<!doctype html><meta name="sc-csrf" content="__SC_CSRF__">');
set(['app_html' => $base . '/app.html']);
$front = call('sc_handle_front');
ok($front !== null && $front->status === 200 && preg_match('/name="sc-csrf" content="[a-f0-9]{64}"/', $front->body) === 1, 'signed-in front door serves the admin shell with the csrf meta tag');
$sessFiles = glob($home . '/' . SC_STATE_DIR . '/sessions/*.json') ?: [];
ok(count($sessFiles) === 1 && !str_contains($sessFiles[0], $sid), 'session file is named by a hash of the id');

$logs = [];
$r = do_login('Avi', 'wrong-password-xxxxxxx');
ok($r->status === 401 && str_contains($r->body, 'Sign-in failed') && cookie_of($r, SC_COOKIE_SESSION) === null, 'wrong password: generic failure, no session');
$r2 = do_login('avi', $PASS);
$r3 = do_login('Nobody', $PASS);
ok($r2->status === 401 && $r3->status === 401 && preg_replace('/value="[a-f0-9]{64}"/', '', $r->body) === preg_replace('/value="[a-f0-9]{64}"/', '', $r3->body) && preg_replace('/value="[a-f0-9]{64}"/', '', $r->body) === preg_replace('/value="[a-f0-9]{64}"/', '', $r2->body), 'case-sensitive ID; unknown ID and wrong password look identical');
// timing path: both a wrong ID and a wrong password hit password_verify (same work). Measure loosely.
$t0 = microtime(true);
do_login('Nobody', 'x' . $PASS);
$tU = microtime(true) - $t0;
$t0 = microtime(true);
do_login('Avi', 'x' . $PASS);
$tP = microtime(true) - $t0;
ok($tU > 0.4 * $tP && $tP > 0.4 * $tU, 'unknown user and wrong password take comparable time');
set(['ip' => '203.0.113.10']); // fresh address: the failures above would otherwise lock this one
// CSRF
$r = do_login('Avi', $PASS, null, str_repeat('a', 64));
ok($r->status === 403 && cookie_of($r, SC_COOKIE_SESSION) === null, 'login with a wrong csrf field is rejected');
set(['method' => 'POST', 'cookies' => [], 'post' => ['csrf' => '', 'username' => 'Avi', 'password' => $PASS], 'headers' => ['origin' => 'https://cms.symplycity.com']]);
ok(call('sc_handle_login')->status === 403, 'login without csrf is rejected');
$r = do_login('Avi', $PASS, null, null, [], ['origin' => 'https://evil.example', 'sec-fetch-site' => 'cross-site']);
ok($r->status === 403, 'cross-site login post is rejected');
// fixation
$old = $sid;
$r = do_login('Avi', $PASS, null, null, [SC_COOKIE_SESSION => $old]);
$new = cookie_of($r, SC_COOKIE_SESSION);
ok($new !== null && $new !== $old && !is_file($home . '/' . SC_STATE_DIR . '/sessions/' . hash('sha256', $old) . '.json'), 'session id changes on login and the old one dies (fixation)');
$sid = (string) $new;
ok(is_array(sc_session_load_with($sid)), 'new session is live');
function sc_session_load_with(string $id): ?array
{
    set(['cookies' => [SC_COOKIE_SESSION => $id]]);
    return sc_session_load();
}
// expiry
$t = sc_now();
set(['now' => $t + 3500]);
ok(sc_session_load_with($sid) !== null, 'session is live just before the idle limit (activity refreshes it)');
set(['now' => $t + 3500 + 3601]);
ok(sc_session_load_with($sid) === null, 'idle 60 minutes expires the session');
set(['now' => $t]);
$r = do_login('Avi', $PASS);
$sid = (string) cookie_of($r, SC_COOKIE_SESSION);
for ($i = 1; $i <= 8; $i++) {
    set(['now' => $t + $i * 3000]);
    sc_session_load_with($sid);
}
set(['now' => $t + 8 * 3600 + 5]);
ok(sc_session_load_with($sid) === null, 'absolute 8 hours expires an active session');
set(['now' => $t]);
// logout
$r = do_login('Avi', $PASS);
$sid = (string) cookie_of($r, SC_COOKIE_SESSION);
$csrf = (string) json_decode((string) file_get_contents($home . '/' . SC_STATE_DIR . '/sessions/' . hash('sha256', $sid) . '.json'), true)['csrf'];
set(['method' => 'POST', 'cookies' => [SC_COOKIE_SESSION => $sid], 'post' => [], 'headers' => ['origin' => 'https://cms.symplycity.com']]);
ok(call('sc_handle_logout')->status === 403 && sc_session_load() !== null, 'logout without csrf is refused and the session survives');
set(['headers' => ['origin' => 'https://cms.symplycity.com', 'x-csrf-token' => $csrf]]);
$r = call('sc_handle_logout');
ok($r->status === 303 && $r->cookies[0]['expires'] === 1 && sc_session_load_with($sid) === null, 'logout destroys the session and clears the cookie');
// rehash
$weak = password_hash($PASS, PASSWORD_BCRYPT, ['cost' => 4]);
file_put_contents($ownerFile, json_encode(['username' => 'Avi', 'hash' => $weak, 'created' => 'x']));
$r = do_login('Avi', $PASS);
$after = json_decode((string) file_get_contents($ownerFile), true)['hash'];
ok($r->status === 303 && $after !== $weak && !password_needs_rehash($after, sc_hash_algo(), sc_hash_options()) && password_verify($PASS, $after), 'weak hash is upgraded on login');

// ---- throttle --------------------------------------------------------------------------------------------------------
set(['ip' => '198.51.100.7', 'now' => 1800100000]);
for ($i = 0; $i < 5; $i++) {
    do_login('Avi', 'bad-password-' . $i);
}
$r = do_login('Avi', $PASS);
ok($r->status === 429 && isset($r->headers['Retry-After']) && cookie_of($r, SC_COOKIE_SESSION) === null, 'sixth attempt is locked even with the right password');
set(['now' => 1800100000 + 20]);
ok(do_login('Avi', 'bad-again')->status === 401, 'after the wait the attempt is checked again');
set(['now' => 1800100000 + 20 + 25]);
ok(do_login('Avi', $PASS)->status === 429, 'backoff doubled after another failure');
set(['now' => 1800100000 + 20 + 25 + 40]);
ok(do_login('Avi', $PASS)->status === 303, 'right password works once the backoff passes');
set(['ip' => '198.51.100.8', 'now' => 1800200000]);
for ($i = 0; $i < 40; $i++) {
    set(['ip' => '192.0.2.' . ($i + 1)]);
    do_login('Avi', 'bad-' . $i);
}
set(['ip' => '192.0.2.200']);
ok(do_login('Avi', $PASS)->status === 429, 'global failure counter locks every address');
set(['now' => 1800200000 + 1000]);
ok(do_login('Avi', $PASS)->status === 303, 'global lock is bounded');
set(['now' => 1800300000, 'ip' => '203.0.113.9']);

// ---- App token and proxy ---------------------------------------------------------------------------------------------
$cnf = getenv('SC_TEST_OPENSSL_CNF') ?: dirname(PHP_BINARY) . '/extras/ssl/openssl.cnf';
$opts = ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA];
$k = @openssl_pkey_new($opts) ?: (is_file($cnf) ? openssl_pkey_new($opts + ['config' => $cnf]) : false);
if ($k === false) {
    $fail[] = 'could not generate a throwaway RSA key (set SC_TEST_OPENSSL_CNF)';
    goto done;
}
openssl_pkey_export($k, $pem, null, is_file($cnf) ? ['config' => $cnf] : []);
$pubPem = openssl_pkey_get_details($k)['key'];
file_put_contents($home . '/' . SC_GITHUB_KEY_FILE, $pem);
file_put_contents($home . '/' . SC_GITHUB_CONFIG_FILE, json_encode(['app_id' => '123456', 'installation_id' => '7654321']));
if (!$win) {
    chmod($home . '/' . SC_GITHUB_KEY_FILE, 0600);
    chmod($home . '/' . SC_GITHUB_CONFIG_FILE, 0600);
}
$calls = [];
$mockToken = 'ghs_MOCKinstallationTOKEN0123456789';
$mintCount = 0;
$prState = ['head' => 'cms/pages-site/about', 'base' => 'main', 'repo' => 'Emerxingx/Symplycity'];
$mock = function (string $method, string $url, array $headers, ?string $body, int $timeout, int $max) use (&$calls, &$mintCount, $mockToken, &$prState): array {
    $calls[] = compact('method', 'url', 'headers', 'body');
    $json = fn(int $s, mixed $d, array $h = []) => ['status' => $s, 'headers' => ['content-type' => 'application/json'] + $h, 'body' => (string) json_encode($d)];
    if (str_contains($url, '/access_tokens')) {
        $mintCount++;
        return $json(201, ['token' => $mockToken, 'expires_at' => gmdate('Y-m-d\TH:i:s\Z', sc_now() + 3600)]);
    }
    $path = substr($url, strlen('https://api.github.com'));
    if ($path === '/graphql') {
        $q = (string) (json_decode((string) $body, true)['query'] ?? '');
        if (str_contains($q, 'createRef')) {
            return $json(200, ['data' => ['createRef' => ['ref' => ['name' => 'cms/pages-site/about']]]]);
        }
        if (str_contains($q, 'createCommitOnBranch')) {
            return $json(200, ['data' => ['createCommitOnBranch' => ['commit' => ['oid' => str_repeat('b', 40)]]]]);
        }
        if (str_contains($q, 'STALEBOGUS')) {
            return $json(200, ['errors' => [['message' => 'X', 'type' => 'STALE_DATA', 'path' => ['a'], 'extensions' => ['secret' => 'no']]], 'token' => 'leak']);
        }
        return $json(200, ['data' => ['repository' => ['defaultBranchRef' => ['name' => 'main']]]]);
    }
    if ($path === '/repos/Emerxingx/Symplycity') {
        return $json(200, ['name' => 'Symplycity', 'full_name' => 'Emerxingx/Symplycity', 'private' => true, 'default_branch' => 'main', 'owner' => ['login' => 'Emerxingx', 'type' => 'User'], 'secret_field' => 'x', 'permissions' => ['push' => false]], ['x-ratelimit-remaining' => '4999', 'set-cookie' => 'a=b', 'x-github-request-id' => 'zz']);
    }
    if (preg_match('#/pulls/(\d+)$#', $path) && $method === 'GET') {
        return $json(200, ['head' => ['ref' => $prState['head'], 'repo' => ['full_name' => $prState['repo']]], 'base' => ['ref' => $prState['base']], 'labels' => []]);
    }
    if ($method === 'POST' && str_ends_with($path, '/pulls')) {
        return $json(201, ['number' => 7, 'node_id' => 'PR_kwDOabc123']);
    }
    if ($method === 'DELETE') {
        return ['status' => 204, 'headers' => [], 'body' => ''];
    }
    if (str_contains($path, '/boom')) {
        return ['status' => 500, 'headers' => [], 'body' => 'Authorization: Bearer ' . $mockToken . ' stack trace'];
    }
    return $json(200, ['ok' => true, 'path' => $path]);
};
set(['http' => $mock, 'now' => 1800300000]);

// JWT and token cache
$jwt = sc_gh_jwt('123456', $pem);
[$h, $c, $s] = explode('.', (string) $jwt);
$claims = json_decode(base64_decode(strtr($c, '-_', '+/')), true);
$sig = base64_decode(strtr($s, '-_', '+/'));
ok(json_decode(base64_decode(strtr($h, '-_', '+/')), true) === ['alg' => 'RS256', 'typ' => 'JWT'], 'JWT header is RS256');
ok($claims['iss'] === '123456' && $claims['exp'] - sc_now() === 540 && $claims['iat'] <= sc_now(), 'JWT claims: issuer, 9-minute expiry, issued in the past');
ok(openssl_verify("$h.$c", $sig, $pubPem, OPENSSL_ALGO_SHA256) === 1, 'JWT signature verifies with the public key');
$t1 = sc_gh_token();
$t2 = sc_gh_token();
ok($t1 === $mockToken && $t2 === $mockToken && $mintCount === 1, 'installation token is minted once and cached');
$mintBody = json_decode((string) $calls[0]['body'], true);
ok($mintBody['repositories'] === ['Symplycity'] && str_starts_with($calls[0]['headers']['Authorization'], 'Bearer ') && !str_contains($calls[0]['url'], 'client_secret'), 'mint request is scoped to the one repository and uses the App JWT');
set(['now' => 1800300000 + 3600 - 200]);
sc_gh_token();
ok($mintCount === 2, 'token is refreshed 5 minutes before it expires');
set(['now' => 1800300000]);
$tokenCache = (string) file_get_contents($home . '/' . SC_STATE_DIR . '/github-token.json');
ok(str_contains($tokenCache, $mockToken) && !str_contains(implode('', $logs), $mockToken), 'token only in the private cache, never in a log');

// proxy helpers
function api(string $method, string $uri, ?string $body = null, ?string $sid = null, array $headers = [], ?string $csrf = null): SC_Response
{
    global $sidLive, $csrfLive;
    $sid ??= $sidLive;
    $csrf ??= $csrfLive;
    $h = $headers + ['sec-fetch-site' => 'same-origin', 'authorization' => 'token sc-session'];
    if ($method !== 'GET' && $method !== 'DELETE' || $method === 'DELETE') {
        $h += ['x-csrf-token' => (string) $csrf, 'origin' => 'https://cms.symplycity.com'];
    }
    set(['method' => $method, 'uri' => $uri, 'cookies' => $sid === '' ? [] : [SC_COOKIE_SESSION => $sid], 'headers' => $h, 'body' => $body ?? '']);
    return call('sc_handle_api');
}
$r = do_login('Avi', $PASS);
$sidLive = (string) cookie_of($r, SC_COOKIE_SESSION);
$csrfLive = (string) json_decode((string) file_get_contents($home . '/' . SC_STATE_DIR . '/sessions/' . hash('sha256', $sidLive) . '.json'), true)['csrf'];
$R = '/api/v3/repos/Emerxingx/Symplycity';
$calls = [];
ok(api('GET', '/api/v3/user', null, '')->status === 401, 'proxy: no cookie is denied');
ok(api('GET', '/api/v3/user', null, str_repeat('c', 64))->status === 401, 'proxy: forged cookie is denied');
ok(api('GET', '/api/v3/user', null, 'not-a-token')->status === 401, 'proxy: malformed cookie is denied');
set(['now' => 1800300000 + 3700]);
ok(api('GET', '/api/v3/user')->status === 401, 'proxy: expired (idle) cookie is denied');
set(['now' => 1800300000]);
$r = do_login('Avi', $PASS);
$sidLive = (string) cookie_of($r, SC_COOKIE_SESSION);
$csrfLive = (string) json_decode((string) file_get_contents($home . '/' . SC_STATE_DIR . '/sessions/' . hash('sha256', $sidLive) . '.json'), true)['csrf'];
$calls = [];
$u = api('GET', '/api/v3/user');
$uj = json_decode($u->body, true);
ok($u->status === 200 && $uj['login'] === 'Avi' && count($calls) === 0 && array_keys($uj) === array_keys(sc_gh_user_profile()), 'GET /user is answered locally with only the local identity, never forwarded');
$r = api('GET', $R);
$rj = json_decode($r->body, true);
ok($r->status === 200 && $rj['permissions']['push'] === true && !isset($rj['secret_field']) && !isset($r->headers['Set-Cookie']) && !isset($r->headers['X-Github-Request-Id']) && ($r->headers['X-Ratelimit-Remaining'] ?? '') === '4999', 'repo answer is a filtered subset; only safe upstream headers pass');
$last = end($calls);
ok($last['headers']['Authorization'] === 'Bearer ' . $mockToken && !str_contains(json_encode($calls), 'sc-session'), 'upstream gets the installation token; the browser Authorization header is ignored and never forwarded');
ok(array_keys($last['headers']) === ['Authorization', 'Accept', 'User-Agent', 'X-GitHub-Api-Version'] && str_starts_with($last['url'], 'https://api.github.com/'), 'only fixed headers go upstream, to the fixed host');
ok(!str_contains($r->body, $mockToken) && !str_contains(json_encode($r->headers), $mockToken), 'token never in a response');
foreach (['/git/trees/main?recursive=1', '/contents/src/content/pages/site/home.json?ref=cms%252Fpages-site%252Fabout', '/git/blobs/' . str_repeat('a', 40), '/branches/main', '/pulls?state=open&head=cms/x&base=main', '/pulls/7', '/pulls/7/files?per_page=100', '/pulls/7/reviews?per_page=100&page=1', '/compare/main...abc123?per_page=1'] as $p) {
    ok(api('GET', $R . $p)->status === 200, 'allowed GET ' . $p);
}
// denied requests
$deny = [
    ['GET', '/api/v3/repos/Other/Symplycity'], ['GET', '/api/v3/repos/Emerxingx/Other/contents/x'], ['GET', '/api/v3/repos/emerxingx/symplycity'],
    ['GET', '/api/v3/orgs/x/repos'], ['GET', '/api/v3/user/repos'], ['GET', '/api/v3/repos/Emerxingx/Symplycity/actions/secrets'],
    ['GET', $R . '/contents/../../../Other/x'], ['GET', $R . '/contents/%2e%2e/x'], ['GET', $R . '/contents/a%2fb'], ['GET', $R . '/contents/a%5cb'],
    ['GET', $R . '//contents/x'], ['GET', $R . '/contents/x@evil'], ['GET', '/api/v3/https://evil.example/x'], ['GET', '/api/v3/' . 'repos/Emerxingx/Symplycity/contents/x%00'],
    ['GET', $R . "/contents/x\r\nX-Evil: 1"], ['GET', $R . '/contents/x?ref=main&access_token=zzz'], ['GET', $R . '/pulls?state=open;rm'], ['GET', '/api/v4/user'],
    ['GET', '/api/graphql/../v3/user'], ['HEAD', $R], ['OPTIONS', $R], ['TRACE', $R],
    ['POST', $R . '/dispatches'], ['POST', $R . '/git/blobs'], ['POST', $R . '/git/commits'], ['POST', $R . '/forks'], ['PUT', $R . '/contents/src/content/x.json'],
    ['DELETE', $R], ['DELETE', $R . '/git/refs/heads/main'], ['PATCH', $R . '/git/refs/heads/main'], ['DELETE', $R . '/git/refs/heads/cms/../main'],
    ['POST', '/api/v3/repos/Emerxingx/Symplycity/pulls/7/reviews'], ['PUT', $R . '/pulls/7/reviews/1/dismissals'], ['PATCH', $R],
];
foreach ($deny as [$m, $uri]) {
    $body = in_array($m, ['POST', 'PUT', 'PATCH'], true) ? '{"x":1}' : null;
    $before = count($calls);
    $r = api($m, $uri, $body);
    ok($r->status === 403 && count($calls) === $before, "denied {$m} " . substr(addcslashes($uri, "\r\n"), 0, 70));
}
$json = fn(array $a) => (string) json_encode($a);
$pr = ['title' => 'Update', 'head' => 'cms/pages-site/about', 'base' => 'main', 'draft' => true, 'body' => 'x'];
ok(api('POST', $R . '/pulls', $json($pr))->status === 201, 'open a pull request from a cms branch');
ok(api('POST', $R . '/pulls', $json(['head' => 'main'] + $pr))->status === 403, 'pull request from main denied');
ok(api('POST', $R . '/pulls', $json(['head' => 'fork:cms/x'] + $pr))->status === 403, 'pull request from a fork denied');
ok(api('POST', $R . '/pulls', $json(['base' => 'release'] + $pr))->status === 403, 'pull request to another base denied');
ok(api('POST', $R . '/issues/7/labels', $json(['labels' => ['sveltia-cms/draft']]))->status === 200, 'labels allowed');
ok(api('PATCH', $R . '/issues/7', $json(['labels' => ['sveltia-cms/pending_review']]))->status === 200, 'label update allowed');
ok(api('PATCH', $R . '/issues/7', $json(['labels' => ['x'], 'state' => 'closed']))->status === 403, 'issue update with other fields denied');
ok(api('PATCH', $R . '/git/refs/heads/cms/pages-site/about', $json(['sha' => str_repeat('a', 40), 'force' => true]))->status === 200, 'cms branch reset allowed');
ok(api('DELETE', $R . '/git/refs/heads/cms/pages-site/about')->status === 204, 'cms branch delete allowed');
$calls = [];
ok(api('PUT', $R . '/pulls/7/merge', $json(['merge_method' => 'squash', 'commit_title' => 't', 'sha' => str_repeat('a', 40)]))->status === 200 && end($calls)['method'] === 'PUT', 'publish: merge of a cms pull request allowed (squash)');
$prState['head'] = 'dependabot/npm/x';
$calls = [];
ok(api('PUT', $R . '/pulls/7/merge', $json(['merge_method' => 'squash']))->status === 403 && count(array_filter($calls, fn($c) => $c['method'] === 'PUT')) === 0, 'merge of a non-cms pull request denied');
$prState['head'] = 'cms/pages-site/about';
$prState['base'] = 'develop';
ok(api('PUT', $R . '/pulls/7/merge', $json(['merge_method' => 'squash']))->status === 403, 'merge into another base denied');
$prState['base'] = 'main';
$err = api('GET', $R . '/boom');
// the mock only 500s for /boom paths that pass policy; /boom is not allowed, so use a router detour: force status via mock state
set(['http' => function ($m, $u, $h, $b, $t, $x) use ($mock, $mockToken) {
    return str_contains($u, '/branches/') ? ['status' => 500, 'headers' => [], 'body' => 'Bearer ' . $mockToken . ' trace'] : $mock($m, $u, $h, $b, $t, $x);
}]);
$err = api('GET', $R . '/branches/main');
ok($err->status === 502 && !str_contains($err->body, $mockToken) && !str_contains($err->body, 'trace'), 'upstream error: generic body, raw text never echoed');
set(['http' => fn() => ['status' => 0, 'headers' => [], 'body' => '']]);
$err = api('GET', $R . '/branches/main');
ok($err->status === 502 && str_contains($err->body, 'could not complete'), 'transport failure maps to 502');
set(['http' => $mock]);
// csrf and cross-site
ok(api('POST', $R . '/pulls', $json($pr), null, ['x-csrf-token' => ''])->status === 403, 'state-changing call without csrf header denied');
ok(api('POST', $R . '/pulls', $json($pr), null, ['x-csrf-token' => str_repeat('0', 64)])->status === 403, 'wrong csrf header denied');
ok(api('POST', $R . '/pulls', $json($pr), null, ['origin' => 'https://evil.example'])->status === 403, 'cross-origin post denied');
ok(api('GET', $R . '/pulls/7', null, null, ['sec-fetch-site' => 'cross-site'])->status === 403, 'cross-site GET denied');
ok(api('POST', $R . '/pulls', str_repeat('x', 300000))->status === 413, 'oversize REST body denied');
ok(api('POST', $R . '/pulls', '[1,2]')->status === 403, 'non-object REST body denied');

// GraphQL
$OWNER = ['owner' => 'Emerxingx', 'repo' => 'Symplycity'];
$Q = [
    'defaultBranch' => ['query($owner: String!, $repo: String!) { repository(owner: $owner, name: $repo) { defaultBranchRef { name } } }', $OWNER],
    'branchAccess' => ['query($owner: String!, $repo: String!, $qualifiedName: String!) { repository(owner: $owner, name: $repo) { ref(qualifiedName: $qualifiedName) { refUpdateRule { viewerCanPush } } } }', $OWNER + ['qualifiedName' => 'refs/heads/main']],
    'lastCommit' => ['query($owner: String!, $repo: String!, $branch: String!) { repository(owner: $owner, name: $repo) { ref(qualifiedName: $branch) { target { ... on Commit { history(first: 1) { nodes { oid message } } } } } } }', $OWNER + ['branch' => 'main']],
    'batch' => ['query($owner: String!, $repo: String!, $branch: String!) { repository(owner: $owner, name: $repo) { content_0: object(oid: "' . str_repeat('a', 40) . '") { ... on Blob { text isTruncated } } history_1: ref(qualifiedName: $branch) { target { ... on Commit { history(first: 1, path: "src/content/pages/site/home.json") { nodes { author { name email user { id: databaseId login } } } } } } } } }', $OWNER + ['branch' => 'main']],
    'dirSha' => ['query($owner: String!, $repo: String!, $expression: String!) { repository(owner: $owner, name: $repo) { object(expression: $expression) { oid } } }', $OWNER + ['expression' => 'main:src/content']],
    'prList' => ['query($owner: String!, $repo: String!) { repository(owner: $owner, name: $repo) { pullRequests(states: OPEN labels: ["sveltia-cms/draft","sveltia-cms/pending_review"] first: 100 orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { id number title url body isDraft isCrossRepository baseRefName createdAt updatedAt headRefName headRefOid author { login avatarUrl ... on User { name email databaseId } } labels(first: 20) { nodes { name } } files(first: 100) { nodes { path changeType } } } } } }', $OWNER],
    'openPr' => ['query($owner: String!, $repo: String!, $branch: String!) { repository(owner: $owner, name: $repo) { pullRequests(headRefName: $branch, states: OPEN, first: 10) { nodes { number isCrossRepository } } } }', $OWNER + ['branch' => 'cms/pages-site/about']],
    'branchBase' => ['query($forkOwner: String! $forkRepo: String! $owner: String! $repo: String! $branch: String!) { fork: repository(owner: $forkOwner, name: $forkRepo) { id ref(qualifiedName: $branch) { name } defaultBranchRef { name } } base: repository(owner: $owner, name: $repo) { ref(qualifiedName: $branch) { target { oid } } } }', $OWNER + ['forkOwner' => 'Emerxingx', 'forkRepo' => 'Symplycity', 'branch' => 'refs/heads/main']],
    'deploy' => ['query($owner: String!, $repo: String!) { repository(owner: $owner, name: $repo) { commit_0: object(oid: "' . str_repeat('c', 40) . '") { ... on Commit { status { contexts { context state targetUrl description } } deployments(last: 10, orderBy: { field: CREATED_AT, direction: ASC }) { nodes { environment latestStatus { state environmentUrl description } } } checkSuites(last: 10) { nodes { checkRuns(last: 20) { nodes { name status conclusion detailsUrl summary } } } } } } } }', $OWNER],
    'mergeReady' => ['query($owner: String!, $repo: String!, $number: Int!) { repository(owner: $owner, name: $repo) { pullRequest(number: $number) { id state merged mergeStateStatus reviewDecision viewerCanEnableAutoMerge autoMergeRequest { enabledAt } commits(last: 1) { nodes { commit { statusCheckRollup { state } } } } } } }', $OWNER + ['number' => 7]],
    'createRef' => ['mutation($input: CreateRefInput!) { createRef(input: $input) { ref { name } } }', ['input' => ['repositoryId' => 'R_kgDOabc123', 'name' => 'refs/heads/cms/pages-site/about', 'oid' => str_repeat('d', 40)]]],
    'commit' => ['mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid committedDate file_0: file(path: "src/content/pages/site/about.json") { oid } } } }', ['input' => ['branch' => ['repositoryNameWithOwner' => 'Emerxingx/Symplycity', 'branchName' => 'cms/pages-site/about'], 'expectedHeadOid' => str_repeat('e', 40), 'fileChanges' => ['additions' => [['path' => 'src/content/pages/site/about.json', 'contents' => base64_encode('{}')], ['path' => 'src/assets/media/site/a.png', 'contents' => 'AAAA']], 'deletions' => [['path' => 'src/content/pages/site/old.json']]], 'message' => ['headline' => 'content(cms): update', 'body' => 'x']]]],
    'draft' => ['mutation($input: MarkPullRequestReadyForReviewInput!) { markPullRequestReadyForReview(input: $input) { pullRequest { isDraft } } }', ['input' => ['pullRequestId' => 'PR_kwDOabc123']]],
    'automerge' => ['mutation($input: EnablePullRequestAutoMergeInput!) { enablePullRequestAutoMerge(input: $input) { clientMutationId } }', ['input' => ['pullRequestId' => 'PR_kwDOabc123', 'mergeMethod' => 'SQUASH', 'expectedHeadOid' => str_repeat('a', 40)]]],
];
foreach ($Q as $name => [$q, $vars]) {
    $r = api('POST', '/api/graphql', json_encode(['query' => $q, 'variables' => $vars]));
    ok($r->status === 200, "graphql allowed: Sveltia query '{$name}'");
}
$gqlDeny = function (string $name, string $q, array $vars) {
    $before = count($GLOBALS['calls']);
    $r = api('POST', '/api/graphql', json_encode(['query' => $q, 'variables' => $vars === [] ? new stdClass() : $vars]));
    ok($r->status === 403 && count($GLOBALS['calls']) === $before, "graphql denied: {$name}");
};
$rq = fn(string $inner, string $head = 'query($owner: String!, $repo: String!)') => "$head { repository(owner: \$owner, name: \$repo) { $inner } }";
$gqlDeny('introspection', '{ __schema { types { name } } }', []);
$gqlDeny('type introspection', '{ __type(name: "Query") { name } }', []);
$gqlDeny('viewer', '{ viewer { login } }', []);
$gqlDeny('node lookup', 'query($id: ID!) { node(id: $id) { id } }', ['id' => 'x']);
$gqlDeny('other repo var', $Q['defaultBranch'][0], ['owner' => 'Other', 'repo' => 'x']);
$gqlDeny('other repo literal', '{ repository(owner: "Other", name: "x") { id } }', []);
$gqlDeny('alias smuggling', '{ ok: repository(owner: "Emerxingx", name: "Symplycity") { id } evil: repository(owner: "Other", name: "x") { id } }', []);
$gqlDeny('unknown field', $rq('secrets { name }'), $OWNER);
$gqlDeny('unknown scalar', $rq('isPrivate'), $OWNER);
$gqlDeny('forks', $rq('forks(first: 1) { nodes { id } }'), $OWNER);
$gqlDeny('unknown argument', $rq('ref(qualifiedName: "main", evil: 1) { name }'), $OWNER);
$gqlDeny('directive', $rq('id @include(if: true)'), $OWNER);
$gqlDeny('fragment definition', 'query { repository(owner: "Emerxingx", name: "Symplycity") { ...F } } fragment F on Repository { id }', []);
$gqlDeny('two operations', $Q['defaultBranch'][0] . ' ' . $Q['defaultBranch'][0], $OWNER);
$gqlDeny('subscription', 'subscription { x }', []);
$gqlDeny('block string', $rq('object(expression: """main""") { oid }'), $OWNER);
$gqlDeny('delete ref mutation', 'mutation($input: DeleteRefInput!) { deleteRef(input: $input) { clientMutationId } }', ['input' => ['refId' => 'x']]);
$gqlDeny('merge mutation', 'mutation($input: MergePullRequestInput!) { mergePullRequest(input: $input) { clientMutationId } }', ['input' => ['pullRequestId' => 'PR_x']]);
$gqlDeny('two mutations', 'mutation($a: CreateRefInput!, $b: CreateRefInput!) { createRef(input: $a) { ref { name } } r2: createRef(input: $b) { ref { name } } }', ['a' => [], 'b' => []]);
$gqlDeny('literal mutation input', 'mutation { createRef(input: {repositoryId: "R_abc12345", name: "refs/heads/cms/x", oid: "' . str_repeat('a', 40) . '"}) { ref { name } } }', []);
$c = $Q['commit'];
$mut = fn(callable $f) => $f($c[1]);
$v = $c[1];
$v['input']['branch']['branchName'] = 'main';
$gqlDeny('commit straight to main', $c[0], $v);
$v = $c[1];
$v['input']['branch']['branchName'] = 'cms/../main';
$gqlDeny('commit to a traversal branch', $c[0], $v);
$v = $c[1];
$v['input']['branch']['repositoryNameWithOwner'] = 'Other/Repo';
$gqlDeny('commit to another repository', $c[0], $v);
$v = $c[1];
$v['input']['fileChanges']['additions'][0]['path'] = '.github/workflows/ci.yml';
$gqlDeny('commit writes outside content', $c[0], $v);
$v = $c[1];
$v['input']['fileChanges']['additions'][0]['path'] = 'src/content/../../package.json';
$gqlDeny('commit path traversal', $c[0], $v);
$v = $c[1];
$v['input']['branch'] = ['repositoryId' => 'R_abc12345', 'branchName' => 'cms/x'];
$gqlDeny('commit by repositoryId', $c[0], $v);
$v = $c[1];
$v['input']['extra'] = 1;
$gqlDeny('commit with an unknown input key', $c[0], $v);
$v = $Q['createRef'][1];
$v['input']['name'] = 'refs/heads/main';
$gqlDeny('createRef on main', $Q['createRef'][0], $v);
$v['input']['name'] = 'refs/tags/cms/x';
$gqlDeny('createRef as a tag', $Q['createRef'][0], $v);
$gqlDeny('oversize query', $rq(str_repeat('id ', 250000)), $OWNER);
$gqlDeny('undeclared variable', $rq('id'), $OWNER + ['extra' => 'x']);
$r = api('POST', '/api/graphql', json_encode(['query' => $Q['defaultBranch'][0], 'variables' => $OWNER, 'extensions' => ['x' => 1]]));
ok($r->status === 403, 'graphql denied: extra envelope key');
ok(api('GET', '/api/graphql')->status === 403, 'graphql GET denied');
ok(api('POST', '/api/graphql', json_encode(['query' => $Q['defaultBranch'][0], 'variables' => $OWNER]), null, ['x-csrf-token' => ''])->status === 403, 'graphql without csrf denied');
ok(api('POST', '/api/graphql', json_encode(['query' => $Q['defaultBranch'][0], 'variables' => $OWNER]), '')->status === 401, 'graphql without a session denied');
set(['http' => function ($m, $u, $h, $b, $t, $x) use ($mock) {
    return str_contains((string) $b, 'defaultBranchRef') ? ['status' => 200, 'headers' => [], 'body' => (string) json_encode(['errors' => [['message' => str_repeat('m', 500), 'type' => 'STALE_DATA', 'path' => ['a'], 'extensions' => ['code' => 'secret']]], 'token' => 'leak', 'data' => null])] : $mock($m, $u, $h, $b, $t, $x);
}]);
$r = api('POST', '/api/graphql', json_encode(['query' => $Q['defaultBranch'][0], 'variables' => $OWNER]));
$rj = json_decode($r->body, true);
ok(!isset($rj['token']) && !isset($rj['errors'][0]['extensions']) && strlen($rj['errors'][0]['message']) === 300 && $rj['errors'][0]['type'] === 'STALE_DATA', 'graphql response keeps only data and trimmed errors');
set(['http' => $mock]);

// "actual editor access": Sveltia's editorial-workflow sequence, end to end against the mock, in order
$calls = [];
$seq = [
    ['GET', '/api/v3/user'], ['GET', $R], ['G', 'defaultBranch'], ['G', 'branchAccess'], ['G', 'lastCommit'], ['GET', $R . '/git/trees/main?recursive=1'],
    ['G', 'batch'], ['G', 'prList'], ['G', 'branchBase'], ['G', 'createRef'], ['G', 'commit'], ['POST', $R . '/pulls', $pr], ['POST', $R . '/issues/7/labels', ['labels' => ['sveltia-cms/draft']]],
    ['G', 'draft'], ['PATCH', $R . '/issues/7', ['labels' => ['sveltia-cms/pending_review']]], ['G', 'mergeReady'],
    ['PUT', $R . '/pulls/7/merge', ['merge_method' => 'squash', 'commit_title' => 'x', 'sha' => str_repeat('a', 40)]], ['DELETE', $R . '/git/refs/heads/cms/pages-site/about'],
];
$allOk = true;
foreach ($seq as $step) {
    $r = $step[0] === 'G' ? api('POST', '/api/graphql', json_encode(['query' => $Q[$step[1]][0], 'variables' => $Q[$step[1]][1]])) : api($step[0], $step[1], isset($step[2]) ? json_encode($step[2]) : null);
    $allOk = $allOk && $r->status >= 200 && $r->status < 300;
}
ok($allOk, 'an authenticated session completes the editorial-workflow sequence (read, branch, commit, PR, status, publish, cleanup)');
$upstreamAuth = array_unique(array_map(fn($c) => $c['headers']['Authorization'] ?? '', $calls));
ok($upstreamAuth === ['Bearer ' . $mockToken], 'every upstream call carried the installation token and nothing else');

// logout really ends proxy access
set(['method' => 'POST', 'cookies' => [SC_COOKIE_SESSION => $sidLive], 'headers' => ['origin' => 'https://cms.symplycity.com', 'x-csrf-token' => $csrfLive]]);
call('sc_handle_logout');
ok(api('GET', '/api/v3/user')->status === 401, 'after logout the proxy refuses the old cookie');

// build output and client-side state
$js = (string) file_get_contents(__DIR__ . '/../../cms/assets/owner-session.js') . (string) file_get_contents(__DIR__ . '/../../cms/assets/owner-clear.js');
ok(str_contains($js, 'localStorage.removeItem') && str_contains($js, 'indexedDB.deleteDatabase') && str_contains($js, 'caches.delete') && str_contains($js, "/auth/logout"), 'client script clears local user state, IndexedDB and caches and calls logout');
ok(!preg_match('/Access-Control-Allow-Origin|postMessage\s*\(\s*[^)]*[\'"]\*[\'"]/', implode('', array_map('file_get_contents', glob(__DIR__ . '/../../cms/server/{lib/,auth/,api/,}*.php', GLOB_BRACE)))), 'no CORS header and no postMessage wildcard in the PHP');

done:
rrm($base);
echo "php tests: {$pass} passed, " . count($fail) . " failed" . ($win ? " (Windows: POSIX mode checks skipped)" : '') . "\n";
foreach ($fail as $f) {
    echo "  FAIL: {$f}\n";
}
exit($fail === [] ? 0 : 1);
