<?php
// Owner password check, sessions, CSRF and failed-attempt throttling (issue #117). Everything is stored under the private
// state folder in the account home, outside every web root. Nothing here ever returns or logs a password, hash or session id.
declare(strict_types=1);

if (!defined('SC_CMS')) {
    http_response_code(404);
    exit;
}

/** One place for the hashing parameters, so the setup script, the login and the rehash check agree. */
function sc_hash_algo(): string|int
{
    return defined('PASSWORD_ARGON2ID') && in_array('argon2id', password_algos(), true) ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
}

function sc_hash_options(string|int|null $algo = null): array
{
    $algo ??= sc_hash_algo();
    return $algo === PASSWORD_BCRYPT ? ['cost' => 12] : ['memory_cost' => 65536, 'time_cost' => 4, 'threads' => 1];
}

function sc_make_hash(string $password): string
{
    $algo = sc_hash_algo();
    return password_hash($password, $algo, sc_hash_options($algo));
}

/** The owner record {username, hash, created}, or null when it is missing or malformed (a log code says which). */
function sc_owner_record(): ?array
{
    $raw = sc_read_private(SC_OWNER_FILE);
    if ($raw === null) {
        return null;
    }
    $rec = json_decode($raw, true);
    if (!is_array($rec) || !is_string($rec['username'] ?? null) || !is_string($rec['hash'] ?? null)) {
        sc_log('owner_record_invalid');
        return null;
    }
    if (!str_starts_with($rec['hash'], '$argon2id$') && !str_starts_with($rec['hash'], '$2y$')) {
        sc_log('owner_hash_invalid');
        return null;
    }
    return $rec;
}

// ---- throttling ------------------------------------------------------------------------------------------------------

const SC_THROTTLE_WINDOW = 900;
const SC_THROTTLE_IP_FREE = 5;      // failures from one address before it is locked
const SC_THROTTLE_GLOBAL_FREE = 40; // failures from everyone before every sign-in waits
const SC_THROTTLE_IP_CAP = 900;
const SC_THROTTLE_GLOBAL_CAP = 600;

/** Seconds a counter with these failure times still locks for (0 = not locked). Backoff doubles per extra failure. */
function sc_lock_remaining(array $fails, int $now, int $free, int $base, int $cap): int
{
    $fails = array_values(array_filter($fails, static fn($t) => is_int($t) && $t > $now - SC_THROTTLE_WINDOW));
    $n = count($fails);
    if ($n < $free) {
        return 0;
    }
    $wait = min($cap, $base * (2 ** min(20, $n - $free)));
    return max(0, (int) (max($fails) + $wait - $now));
}

function sc_throttle_paths(string $ip): ?array
{
    $dir = sc_state_dir('throttle');
    if ($dir === null) {
        return null;
    }
    return ['ip' => $dir . '/ip-' . hash('sha256', $ip) . '.json', 'global' => $dir . '/global.json', 'dir' => $dir];
}

/** Seconds the caller must wait before a password is even checked (0 = go ahead). Fails closed if state is unusable. */
function sc_throttle_wait(string $ip): int
{
    $p = sc_throttle_paths($ip);
    if ($p === null) {
        sc_log('throttle_state_unusable');
        return 60;
    }
    $now = sc_now();
    $read = static function (string $f): array {
        $d = is_file($f) ? json_decode((string) @file_get_contents($f), true) : [];
        return is_array($d['fails'] ?? null) ? $d['fails'] : [];
    };
    return max(
        sc_lock_remaining($read($p['ip']), $now, SC_THROTTLE_IP_FREE, 15, SC_THROTTLE_IP_CAP),
        sc_lock_remaining($read($p['global']), $now, SC_THROTTLE_GLOBAL_FREE, 20, SC_THROTTLE_GLOBAL_CAP),
    );
}

function sc_throttle_fail(string $ip): void
{
    $p = sc_throttle_paths($ip);
    if ($p === null) {
        return;
    }
    $now = sc_now();
    $add = static function (array $d) use ($now): array {
        $f = array_values(array_filter($d['fails'] ?? [], static fn($t) => is_int($t) && $t > $now - SC_THROTTLE_WINDOW));
        $f[] = $now;
        return ['fails' => array_slice($f, -200)];
    };
    sc_locked_update($p['ip'], $add);
    sc_locked_update($p['global'], $add);
    // Tidy: drop counters untouched for an hour (bounded work).
    $seen = 0;
    foreach (glob($p['dir'] . '/ip-*.json') ?: [] as $f) {
        if (++$seen > 300) {
            break;
        }
        if (@filemtime($f) < time() - 3600) {
            @unlink($f);
        }
    }
}

function sc_throttle_clear(string $ip): void
{
    $p = sc_throttle_paths($ip);
    if ($p !== null) {
        @unlink($p['ip']);
    }
}

// ---- sessions --------------------------------------------------------------------------------------------------------

function sc_valid_token(string $t): bool
{
    return preg_match('/^[a-f0-9]{64}$/', $t) === 1;
}

function sc_session_file(string $id): ?string
{
    $dir = sc_state_dir('sessions');
    return $dir === null || !sc_valid_token($id) ? null : $dir . '/' . hash('sha256', $id) . '.json';
}

/** Creates a session and returns [id, csrf]. The id is only ever in the cookie; the file name is its hash. */
function sc_session_create(): ?array
{
    $dir = sc_state_dir('sessions');
    if ($dir === null) {
        return null;
    }
    // Sweep expired sessions (bounded) so abandoned files do not pile up.
    $now = sc_now();
    $seen = 0;
    foreach (glob($dir . '/*.json') ?: [] as $f) {
        if (++$seen > 300) {
            break;
        }
        $s = json_decode((string) @file_get_contents($f), true);
        if (!is_array($s) || ($s['created'] ?? 0) + SC_SESSION_ABSOLUTE < $now || ($s['last'] ?? 0) + SC_SESSION_IDLE < $now) {
            @unlink($f);
        }
    }
    $id = bin2hex(random_bytes(32));
    $csrf = bin2hex(random_bytes(32));
    $file = sc_session_file($id);
    if ($file === null || !sc_write_atomic($file, (string) json_encode(['created' => $now, 'last' => $now, 'csrf' => $csrf]))) {
        return null;
    }
    return [$id, $csrf];
}

/** The live session for the request's cookie as ['id'=>, 'csrf'=>], or null (expired sessions are deleted). */
function sc_session_load(): ?array
{
    $id = sc_cookie_in(SC_COOKIE_SESSION);
    $file = sc_session_file($id);
    if ($file === null || !is_file($file)) {
        return null;
    }
    $s = json_decode((string) @file_get_contents($file), true);
    $now = sc_now();
    if (!is_array($s) || !is_int($s['created'] ?? null) || !is_int($s['last'] ?? null) || !is_string($s['csrf'] ?? null)) {
        @unlink($file);
        return null;
    }
    if ($s['created'] + SC_SESSION_ABSOLUTE <= $now || $s['last'] + SC_SESSION_IDLE <= $now) {
        @unlink($file);
        sc_log('session_expired');
        return null;
    }
    if ($now - $s['last'] >= 30) {
        $s['last'] = $now;
        sc_write_atomic($file, (string) json_encode($s));
    }
    return ['id' => $id, 'csrf' => $s['csrf']];
}

function sc_session_destroy(string $id): void
{
    $file = sc_session_file($id);
    if ($file !== null) {
        @unlink($file);
    }
}

function sc_session_cookie(string $id, int $expires): array
{
    return ['name' => SC_COOKIE_SESSION, 'value' => $id, 'expires' => $expires];
}

/** A state-changing request needs the session's CSRF token in a header (API) or a field (form), compared in constant time. */
function sc_csrf_ok(array $session, string $given): bool
{
    return sc_valid_token($given) && hash_equals($session['csrf'], $given);
}

// ---- login -----------------------------------------------------------------------------------------------------------

/**
 * Checks a login attempt. Returns ['ok'=>true, 'session'=>[id, csrf]] or ['ok'=>false, 'status'=>int, 'wait'=>int].
 * Equal work for a wrong ID and a wrong password: the stored hash is always verified, and the ID is compared in constant time.
 */
function sc_login(string $username, string $password, string $ip): array
{
    $wait = sc_throttle_wait($ip);
    if ($wait > 0) {
        sc_log('login_throttled');
        return ['ok' => false, 'status' => 429, 'wait' => $wait];
    }
    $rec = sc_owner_record();
    if ($rec === null) {
        sc_log('login_not_configured');
        return ['ok' => false, 'status' => 503, 'wait' => 0];
    }
    $userOk = hash_equals(sc_cfg('username'), $username) && hash_equals($rec['username'], $username);
    $passOk = password_verify($password, $rec['hash']);
    if (!($userOk && $passOk)) {
        sc_throttle_fail($ip);
        sc_log('login_failed');
        return ['ok' => false, 'status' => 401, 'wait' => 0];
    }
    sc_throttle_clear($ip);
    if (password_needs_rehash($rec['hash'], sc_hash_algo(), sc_hash_options())) {
        $rec['hash'] = sc_make_hash($password);
        $home = sc_home();
        if ($home !== null) {
            sc_write_atomic($home . '/' . SC_OWNER_FILE, (string) json_encode($rec));
            sc_log('owner_hash_upgraded');
        }
    }
    $session = sc_session_create();
    if ($session === null) {
        sc_log('session_create_failed');
        return ['ok' => false, 'status' => 503, 'wait' => 0];
    }
    sc_log('login_ok');
    return ['ok' => true, 'session' => $session];
}

/** The signed-in session for this request, or null. */
function sc_require_session(): ?array
{
    return sc_session_load();
}
