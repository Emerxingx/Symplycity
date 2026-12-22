<?php
// Shared core for the CMS owner login and GitHub proxy (issue #117). Loaded only by the entry points and the CLI setup script.
// Never web-reachable: lib/.htaccess denies everything and the guard below stops a direct request.
declare(strict_types=1);

if (!defined('SC_CMS')) {
    http_response_code(404);
    exit;
}

const SC_OWNER_FILE = '.symplycity-cms-owner.json';
const SC_GITHUB_CONFIG_FILE = '.symplycity-cms-github.json';
const SC_GITHUB_KEY_FILE = '.symplycity-cms-github-app.pem';
const SC_STATE_DIR = '.symplycity-cms-state';
const SC_COOKIE_SESSION = '__Host-sc_cms';
const SC_COOKIE_LOGIN = '__Host-sc_login';
const SC_SESSION_ABSOLUTE = 8 * 3600;
const SC_SESSION_IDLE = 3600;
// Keep equal to CMS_CSP in scripts/build-cms.mjs (tests/unit/cms-owner-login.test.ts checks it).
const SC_CMS_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; frame-src blob:; connect-src 'self' blob: data:; manifest-src 'self' blob:; worker-src 'self' blob:; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

/** Test-only overrides. They exist only when a test harness defined SC_CMS_TEST before loading this file; no entry point does. */
function sc_test(string $key, mixed $default = null): mixed
{
    return defined('SC_CMS_TEST') ? ($GLOBALS['SC_TEST'][$key] ?? $default) : $default;
}

function sc_cfg(string $key): string
{
    $defaults = [
        'host' => 'cms.symplycity.com',
        'owner' => 'Emerxingx',
        'repo' => 'Symplycity',
        'branch' => 'main',
        'username' => 'Avi',
        'upstream' => 'https://api.github.com',
    ];
    return (string) sc_test('cfg_' . $key, $defaults[$key]);
}

function sc_now(): int
{
    return (int) sc_test('now', time());
}

/** Fixed event codes only (never a variable's value): lower-case words, so nothing secret can be logged by mistake. */
function sc_log(string $code): void
{
    if (preg_match('/^[a-z0-9_]{3,48}$/', $code) !== 1) {
        $code = 'bad_event_code';
    }
    $sink = sc_test('log_sink');
    if (is_callable($sink)) {
        $sink($code);
        return;
    }
    error_log('sc-cms event=' . $code);
}

/** True when $path is $dir or inside it (both resolved lexically; the caller passes realpaths where it can). */
function sc_inside(string $path, string $dir): bool
{
    $p = rtrim(str_replace('\\', '/', $path), '/') . '/';
    $d = rtrim(str_replace('\\', '/', $dir), '/') . '/';
    return $d !== '/' && str_starts_with($p, $d);
}

function sc_is_windows(): bool
{
    return DIRECTORY_SEPARATOR === '\\';
}

/** The account home: the passwd entry and $HOME must agree. Null when it cannot be determined safely. */
function sc_home(): ?string
{
    $override = sc_test('home');
    if (is_string($override)) {
        return rtrim($override, '/\\');
    }
    $env = getenv('HOME') ?: (sc_is_windows() ? getenv('USERPROFILE') : false);
    $pw = null;
    if (function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
        $info = posix_getpwuid(posix_geteuid());
        $pw = is_array($info) ? ($info['dir'] ?? null) : null;
    }
    $candidates = array_values(array_filter([$env, $pw], static fn($v) => is_string($v) && $v !== ''));
    if ($candidates === []) {
        return null;
    }
    if (count($candidates) === 2 && rtrim($candidates[0], '/') !== rtrim($candidates[1], '/')) {
        return null;
    }
    return rtrim($candidates[0], '/');
}

/** Web roots a private file must never live in: the folder this code is served from and the server's document root. */
function sc_web_roots(): array
{
    $roots = [];
    foreach ([dirname(__DIR__), $_SERVER['DOCUMENT_ROOT'] ?? ''] as $r) {
        if (is_string($r) && $r !== '') {
            $roots[] = realpath($r) ?: $r;
        }
    }
    $extra = sc_test('web_roots');
    return is_array($extra) ? array_merge($roots, $extra) : $roots;
}

/** Refuses a path inside any web root, or under a folder with a conventional web-root name. */
function sc_path_is_private(string $path): bool
{
    foreach (sc_web_roots() as $root) {
        if (sc_inside($path, $root)) {
            return false;
        }
    }
    foreach (explode('/', str_replace('\\', '/', $path)) as $part) {
        if (in_array(strtolower($part), ['public_html', 'htdocs', 'httpdocs', 'www', 'wwwroot'], true)) {
            return false;
        }
    }
    return true;
}

/** True when a file is readable by nobody but its owner (always true where POSIX modes do not exist). */
function sc_mode_private(string $path): bool
{
    if (sc_is_windows()) {
        return true;
    }
    $perms = @fileperms($path);
    return $perms !== false && ($perms & 0077) === 0;
}

/**
 * Reads a private file from the account home. Refuses a missing file, a symlink, group/other access, another owner,
 * and anything inside a web root. Returns null (and logs a code) rather than ever returning part of a bad file.
 */
function sc_read_private(string $name, int $maxBytes = 16384): ?string
{
    $home = sc_home();
    if ($home === null) {
        sc_log('home_unresolved');
        return null;
    }
    $path = $home . '/' . $name;
    if (!sc_path_is_private($path)) {
        sc_log('private_file_in_webroot');
        return null;
    }
    if (is_link($path) || !is_file($path)) {
        sc_log('private_file_missing');
        return null;
    }
    if (!sc_mode_private($path)) {
        sc_log('private_file_mode');
        return null;
    }
    if (!sc_is_windows() && function_exists('posix_geteuid') && @fileowner($path) !== posix_geteuid()) {
        sc_log('private_file_owner');
        return null;
    }
    $size = @filesize($path);
    if ($size === false || $size < 1 || $size > $maxBytes) {
        sc_log('private_file_size');
        return null;
    }
    $data = @file_get_contents($path);
    return is_string($data) ? $data : null;
}

/** The private state directory (0700), with its sub-folders, created on first use. Null if it cannot be made safely. */
function sc_state_dir(string $sub = ''): ?string
{
    $home = sc_home();
    if ($home === null) {
        return null;
    }
    $base = $home . '/' . SC_STATE_DIR;
    if (!sc_path_is_private($base)) {
        sc_log('state_dir_in_webroot');
        return null;
    }
    $dir = $sub === '' ? $base : $base . '/' . $sub;
    if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
        sc_log('state_dir_unwritable');
        return null;
    }
    return $dir;
}

/** Atomic write: a temp file in the same folder (0600), then rename. Never leaves a half-written file. */
function sc_write_atomic(string $path, string $data): bool
{
    $old = umask(0077);
    $tmp = $path . '.' . bin2hex(random_bytes(6)) . '.tmp';
    $ok = @file_put_contents($tmp, $data, LOCK_EX) === strlen($data);
    if ($ok && !sc_is_windows()) {
        @chmod($tmp, 0600);
    }
    $ok = $ok && @rename($tmp, $path);
    if (!$ok) {
        @unlink($tmp);
    }
    umask($old);
    return $ok;
}

/** Read-modify-write of a JSON file under an exclusive lock. $fn receives the decoded array and returns the new one. */
function sc_locked_update(string $path, callable $fn): ?array
{
    $old = umask(0077);
    $fh = @fopen($path, 'c+');
    umask($old);
    if ($fh === false) {
        return null;
    }
    $result = null;
    if (flock($fh, LOCK_EX)) {
        $raw = stream_get_contents($fh);
        $data = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
        $new = $fn(is_array($data) ? $data : []);
        rewind($fh);
        ftruncate($fh, 0);
        fwrite($fh, json_encode($new));
        fflush($fh);
        flock($fh, LOCK_UN);
        $result = $new;
    }
    fclose($fh);
    if (!sc_is_windows()) {
        @chmod($path, 0600);
    }
    return $result;
}

function sc_client_ip(): string
{
    $ip = (string) sc_test('ip', $_SERVER['REMOTE_ADDR'] ?? '');
    return filter_var($ip, FILTER_VALIDATE_IP) !== false ? $ip : 'unknown';
}

function sc_request_is_https(): bool
{
    $override = sc_test('https');
    if ($override !== null) {
        return (bool) $override;
    }
    $https = $_SERVER['HTTPS'] ?? '';
    return ($https !== '' && strtolower((string) $https) !== 'off') || (string) ($_SERVER['SERVER_PORT'] ?? '') === '443';
}

function sc_host_ok(): bool
{
    $host = strtolower((string) sc_test('host', $_SERVER['HTTP_HOST'] ?? ''));
    $host = preg_replace('/:443$/', '', $host) ?? '';
    return $host === sc_cfg('host');
}

/** The security headers every PHP response carries. */
function sc_headers(string $csp = SC_CMS_CSP): array
{
    return [
        'Cache-Control' => 'no-store',
        'Pragma' => 'no-cache',
        'X-Content-Type-Options' => 'nosniff',
        'Referrer-Policy' => 'no-referrer',
        'Cross-Origin-Opener-Policy' => 'same-origin',
        'Cross-Origin-Resource-Policy' => 'same-origin',
        'X-Frame-Options' => 'DENY',
        'Content-Security-Policy' => $csp,
        'X-Robots-Tag' => 'noindex, nofollow',
        'Strict-Transport-Security' => 'max-age=31536000',
    ];
}

/**
 * Sends a response and ends the request. In a test the response is thrown as an SC_Response so the runner can inspect it.
 * $cookies is a list of [name, value, expires, ...] arrays handled by sc_cookie().
 */
function sc_send(int $status, string $body, string $type, array $extra = [], array $cookies = []): never
{
    $headers = sc_headers() + ['Content-Type' => $type];
    foreach ($extra as $k => $v) {
        $headers[$k] = $v;
    }
    if (defined('SC_CMS_TEST')) {
        throw new SC_Response($status, $headers, $body, $cookies);
    }
    http_response_code($status);
    header_remove('X-Powered-By');
    foreach ($headers as $k => $v) {
        header($k . ': ' . $v);
    }
    foreach ($cookies as $c) {
        setcookie($c['name'], $c['value'], [
            'expires' => $c['expires'],
            'path' => '/',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
    }
    echo $body;
    exit;
}

final class SC_Response extends RuntimeException
{
    public function __construct(public int $status, public array $headers, public string $body, public array $cookies)
    {
        parent::__construct('response');
    }
}

function sc_json(int $status, mixed $data, array $extra = [], array $cookies = []): never
{
    sc_send($status, (string) json_encode($data, JSON_UNESCAPED_SLASHES), 'application/json; charset=utf-8', $extra, $cookies);
}

function sc_html(int $status, string $html, array $extra = [], array $cookies = []): never
{
    sc_send($status, $html, 'text/html; charset=utf-8', $extra, $cookies);
}

function sc_redirect(string $path, array $cookies = []): never
{
    sc_send(303, '', 'text/plain; charset=utf-8', ['Location' => $path], $cookies);
}

/** Every entry point starts here: HTTPS only, the right host, no leaked PHP version. */
function sc_boot(): void
{
    umask(0077);
    if (!sc_request_is_https()) {
        sc_json(400, ['message' => 'HTTPS is required.']);
    }
    if (!sc_host_ok()) {
        sc_json(400, ['message' => 'Bad request.']);
    }
}

function sc_header_in(string $name): string
{
    $override = sc_test('headers');
    if (is_array($override)) {
        return (string) ($override[strtolower($name)] ?? '');
    }
    return (string) ($_SERVER['HTTP_' . strtoupper(str_replace('-', '_', $name))] ?? '');
}

function sc_method(): string
{
    return strtoupper((string) sc_test('method', $_SERVER['REQUEST_METHOD'] ?? 'GET'));
}

function sc_cookie_in(string $name): string
{
    $override = sc_test('cookies');
    if (is_array($override)) {
        return (string) ($override[$name] ?? '');
    }
    return (string) ($_COOKIE[$name] ?? '');
}

/** Same-origin check for requests that change state: Origin (or Referer) and Fetch Metadata, when the browser sent them. */
function sc_same_origin(): bool
{
    $self = 'https://' . sc_cfg('host');
    $origin = sc_header_in('Origin');
    if ($origin !== '') {
        if ($origin !== $self) {
            return false;
        }
    } else {
        $ref = sc_header_in('Referer');
        if ($ref !== '' && !str_starts_with($ref, $self . '/')) {
            return false;
        }
    }
    $site = sc_header_in('Sec-Fetch-Site');
    return $site === '' || $site === 'same-origin';
}

function sc_body(int $max): ?string
{
    $override = sc_test('body');
    if (is_string($override)) {
        return strlen($override) <= $max ? $override : null;
    }
    $len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($len > $max) {
        return null;
    }
    $raw = file_get_contents('php://input', false, null, 0, $max + 1);
    return is_string($raw) && strlen($raw) <= $max ? $raw : null;
}

/**
 * One HTTPS request to the fixed upstream. Returns ['status'=>int, 'headers'=>array(lower-case name => value), 'body'=>string].
 * status 0 means a transport failure. Tests replace the transport with SC_TEST['http'].
 */
function sc_http(string $method, string $url, array $headers, ?string $body, int $timeout, int $maxBytes): array
{
    $mock = sc_test('http');
    if (is_callable($mock)) {
        return $mock($method, $url, $headers, $body, $timeout, $maxBytes);
    }
    if (!str_starts_with($url, sc_cfg('upstream') . '/') || !function_exists('curl_init')) {
        return ['status' => 0, 'headers' => [], 'body' => ''];
    }
    $out = '';
    $respHeaders = [];
    $ch = curl_init($url);
    $lines = [];
    foreach ($headers as $k => $v) {
        $lines[] = $k . ': ' . $v;
    }
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $lines,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_MAXREDIRS => 0,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_HEADERFUNCTION => static function ($c, $line) use (&$respHeaders) {
            $p = explode(':', $line, 2);
            if (count($p) === 2) {
                $respHeaders[strtolower(trim($p[0]))] = trim($p[1]);
            }
            return strlen($line);
        },
        CURLOPT_WRITEFUNCTION => static function ($c, $chunk) use (&$out, $maxBytes) {
            $out .= $chunk;
            return strlen($out) > $maxBytes ? 0 : strlen($chunk);
        },
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    }
    $ok = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return $ok === false ? ['status' => 0, 'headers' => [], 'body' => ''] : ['status' => $status, 'headers' => $respHeaders, 'body' => $out];
}
