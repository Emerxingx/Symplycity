<?php
// POST /api/lead.php: the advertiser lead form (D20; lead-form-handler.md §0 v3; runbook §1.5a).
// Store first, then mail the city's publisher through the cPanel server's own mail, then 303.
// Server-only settings live in ~/symplycity-private/config.php (never in git); without them it answers 500:
//   <?php return ['salt' => '<40+ random characters>'];
// Leads and rate-limit files: ~/symplycity-private/{leads,ratelimit}/, or .../staging/{leads,ratelimit}/ off production.
declare(strict_types=1);
define('SYMPLY_LEAD', true);
require __DIR__ . '/_lead_lib.php';

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function lead_exit(int $status, string $text): never
{
    http_response_code($status);
    header('Content-Type: text/plain; charset=UTF-8');
    echo $text, "\n";
    exit;
}

function lead_redirect(string $path): never
{
    http_response_code(303);
    header('Location: ' . $path);
    exit;
}

/**
 * The lead was STORED: tell the thanks page, for this one submission only, so it may drop the visitor's saved form values (public/js/lead-thanks.js).
 * The cookie carries the random token this very form sent (field "sub"), never a constant, so another tab's or an earlier cookie cannot match
 * a different draft. A two-minute same-site cookie, no personal data. Never set for throttled or duplicate answers, the honeypot,
 * validation errors, or a lead that was only mailed and not stored.
 */
function lead_stored(string $path, string $token): never
{
    if ($token !== '') {
        setcookie('lead_ok', $token, [
            'expires' => time() + 120,
            'path' => '/',
            'secure' => !empty($_SERVER['HTTPS']),
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
    }
    lead_redirect($path);
}

/**
 * A SYMPLY_* test seam: read only under PHP's built-in test server (`php -S`) with SYMPLY_LEAD_TEST
 * set. Under Apache/LiteSpeed on cPanel it is always '', whatever the environment holds.
 */
function lead_test_env(string $name): string
{
    if (PHP_SAPI !== 'cli-server' || !getenv('SYMPLY_LEAD_TEST')) {
        return '';
    }
    return (string) getenv($name);
}

/** ~/symplycity-private, outside public_html; SYMPLY_PRIVATE_DIR overrides it in tests. */
function lead_private_dir(): ?string
{
    $candidates = [lead_test_env('SYMPLY_PRIVATE_DIR') ?: null];
    if (function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
        $candidates[] = (posix_getpwuid(posix_geteuid())['dir'] ?? '') . '/symplycity-private';
    }
    $candidates[] = (getenv('HOME') ?: '') . '/symplycity-private';
    foreach ($candidates as $dir) {
        if ($dir && $dir[0] !== '/' && !preg_match('#^[A-Za-z]:[\\\\/]#', $dir)) {
            continue;
        }
        if ($dir && is_dir($dir) && is_writable($dir)) {
            return $dir;
        }
    }
    return null;
}

/**
 * True when this salted IP hash sent 5 leads in the last hour, or the same email+message in 10 min.
 * The caller has already refused to run without a salt (an unsalted SHA-256 of an IPv4 is reversible).
 * Rate-limit files untouched for longer than the 1-hour window are deleted on every lead.
 */
function lead_throttled(string $dir, string $salt, string $email, string $message, int $now): bool
{
    @mkdir("$dir/ratelimit", 0700);
    foreach (glob("$dir/ratelimit/*.json") ?: [] as $f) {
        if ((@filemtime($f) ?: $now) < $now - 3600) {
            @unlink($f);
        }
    }
    $key = hash('sha256', $salt . '|' . ($_SERVER['REMOTE_ADDR'] ?? ''));
    $file = "$dir/ratelimit/$key.json";
    $fh = @fopen($file, 'c+');
    if ($fh === false) {
        return false;
    }
    flock($fh, LOCK_EX);
    $state = json_decode(stream_get_contents($fh) ?: '[]', true) ?: [];
    $hits = array_values(array_filter($state['hits'] ?? [], fn($t) => $t > $now - 3600));
    $sig = hash('sha256', $salt . '|' . strtolower($email) . '|' . $message);
    $dupes = array_filter($state['sigs'] ?? [], fn($t, $s) => $s === $sig && $t > $now - 600, ARRAY_FILTER_USE_BOTH);
    // 5 an hour; the test server may raise it so one handler can take many leads.
    $limit = ctype_digit(lead_test_env('SYMPLY_RATE_LIMIT')) ? (int) lead_test_env('SYMPLY_RATE_LIMIT') : 5;
    $blocked = count($hits) >= $limit || count($dupes) > 0;
    if (!$blocked) {
        $hits[] = $now;
        $sigs = array_filter($state['sigs'] ?? [], fn($t) => $t > $now - 600);
        $sigs[$sig] = $now;
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, json_encode(['hits' => $hits, 'sigs' => $sigs]));
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    return $blocked;
}

// 1. Method, size and origin.
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    lead_exit(405, 'Method not allowed');
}
// CONTENT_LENGTH first; the body itself too, for a chunked request that sends no length.
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384 || strlen((string) file_get_contents('php://input', false, null, 0, 16385)) > 16384) {
    lead_exit(413, 'Too large');
}
$self = 'https://' . ($_SERVER['HTTP_HOST'] ?? '');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$referer = $_SERVER['HTTP_REFERER'] ?? '';
$local = lead_test_env('SYMPLY_LEAD_TEST') !== ''; // the test server runs over plain http
if ($local) {
    $self = 'http://' . ($_SERVER['HTTP_HOST'] ?? '');
}
if ($origin !== '' ? $origin !== $self : !str_starts_with($referer, $self . '/')) {
    lead_exit(403, 'Forbidden');
}

// Fail closed: no private dir or no salt means no lead is taken (a bare 500, the reason in the log).
$dir = lead_private_dir();
$config = ($dir !== null && is_file("$dir/config.php")) ? (require "$dir/config.php") : [];
$salt = is_array($config) ? (string) ($config['salt'] ?? '') : '';
if ($dir === null || strlen($salt) < 16) {
    error_log('symplycity lead: refused; ~/symplycity-private/config.php is missing, unwritable or has no salt (16+ chars)');
    lead_exit(500, 'Server error');
}

$routes = require __DIR__ . '/_routes.php';
$now = time();

// Staging and production may share one cPanel account and so one private dir. The build bakes the
// target into _routes.php (`staging` is true for every target but production); no request value can
// change it. Staging leads and rate-limit files live apart, in staging/; config.php (the salt) is shared.
$staging = (bool) ($routes['staging'] ?? true);
$data = $staging ? "$dir/staging" : $dir;

// 2. Unknown fields, then the honeypot (the only silent drop).
if (lead_unknown_fields($_POST)) {
    lead_exit(400, 'Unexpected field');
}
if (trim((string) ($_POST['company_website'] ?? '')) !== '' || lead_too_many_links((string) ($_POST['message'] ?? ''))) {
    lead_redirect('/advertise/thanks/');
}

// 3. Validation: every failing field at once, as codes.
[$clean, $errors] = lead_validate($_POST, $routes);
if ($errors) {
    $back = lead_form_path((string) ($_POST['return'] ?? ''), (string) ($_POST['city'] ?? ''), $routes);
    lead_redirect($back . '?errors=' . implode(',', $errors) . '#lead-form');
}
$route = lead_route($clean, $routes);
$tags = lead_tags($clean, $route, $now);

// 4. Rate limit and duplicates: answered like a success, nothing sent.
@mkdir($data, 0700); // only once a lead has passed validation
if (lead_throttled($data, $salt, $clean['email'], $clean['message'], $now)) {
    lead_redirect(lead_thanks_path($route));
}

// 5. Store first (one JSON line per lead, mode 0600, kept LEAD_KEEP_MONTHS), then mail.
@mkdir("$data/leads", 0700);
$file = "$data/leads/" . gmdate('Y-m', $now) . '.jsonl';
$line = json_encode(lead_record($clean, $route, $tags, $now), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
$stored = file_put_contents($file, $line . "\n", FILE_APPEND | LOCK_EX) !== false;
@chmod($file, 0600);
foreach (lead_expired_files(scandir("$data/leads") ?: [], $now) as $old) {
    @unlink("$data/leads/$old");
}
if (!$stored) {
    error_log('symplycity lead: not stored (leads file not writable)');
}

[$to, $subject, $body, $headers, $text, $html] = lead_mail($clean, $route, $stored ? $tags : [...$tags, 'not-stored'], $staging, lead_hq($routes));
$spool = lead_test_env('SYMPLY_MAIL_SPOOL');
if ($spool) {
    $sent = file_put_contents($spool, json_encode(compact('to', 'subject', 'body', 'headers', 'text', 'html')) . "\n", FILE_APPEND) !== false;
} else {
    $sent = mail($to, $subject, $body, $headers, '-f' . LEAD_ENVELOPE);
}
if (!$sent) {
    // The lead is kept when stored: the visitor still gets the thanks page and HQ finds it in the
    // file and the error log. Only when nothing was kept does the form show the email card (D7).
    error_log('symplycity lead: mail() failed' . ($stored ? ' (lead stored)' : ' (lead NOT stored)'));
    if (!$stored) {
        $back = lead_form_path($clean['return'], $clean['city'], $routes);
        lead_redirect($back . '?errors=send#lead-form');
    }
}
if ($stored) {
    lead_stored(lead_thanks_path($route), lead_submission_token((string) ($_POST['sub'] ?? '')));
}
lead_redirect(lead_thanks_path($route));
