<?php
// POST /api/lead.php: the advertiser lead form (D20; lead-form-handler.md §0 v3; runbook §1.5a).
// Store first, then mail the city's publisher through the cPanel server's own mail, then 303.
// Server-only settings live in ~/symplycity-private/config.php (never in git):
//   <?php return ['salt' => '<random string>'];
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

/** ~/symplycity-private, outside public_html; SYMPLY_PRIVATE_DIR overrides it for tests. */
function lead_private_dir(): ?string
{
    $candidates = [getenv('SYMPLY_PRIVATE_DIR') ?: null];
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

/** True when this salted IP hash sent 5 leads in the last hour, or the same email+message in 10 min. */
function lead_throttled(?string $dir, string $salt, string $email, string $message, int $now): bool
{
    if ($dir === null) {
        return false;
    }
    @mkdir("$dir/ratelimit", 0700);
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
    // 5 an hour; tests (SYMPLY_LEAD_TEST only) may raise it so one test server can take many leads.
    $limit = getenv('SYMPLY_LEAD_TEST') && ctype_digit((string) getenv('SYMPLY_RATE_LIMIT')) ? (int) getenv('SYMPLY_RATE_LIMIT') : 5;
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
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384) {
    lead_exit(413, 'Too large');
}
$self = 'https://' . ($_SERVER['HTTP_HOST'] ?? '');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$referer = $_SERVER['HTTP_REFERER'] ?? '';
$local = (bool) getenv('SYMPLY_LEAD_TEST'); // tests run over plain http on 127.0.0.1
if ($local) {
    $self = 'http://' . ($_SERVER['HTTP_HOST'] ?? '');
}
if ($origin !== '' ? $origin !== $self : !str_starts_with($referer, $self . '/')) {
    lead_exit(403, 'Forbidden');
}

$routes = require __DIR__ . '/_routes.php';
$now = time();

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
$dir = lead_private_dir();
$config = ($dir !== null && is_file("$dir/config.php")) ? (require "$dir/config.php") : [];
if (lead_throttled($dir, (string) ($config['salt'] ?? ''), $clean['email'], $clean['message'], $now)) {
    lead_redirect(lead_thanks_path($route));
}

// 5. Store first (one JSON line per lead, mode 0600, kept LEAD_KEEP_MONTHS), then mail.
$staging = (bool) ($routes['staging'] ?? true);
$stored = false;
if ($dir !== null) {
    @mkdir("$dir/leads", 0700);
    $file = "$dir/leads/" . gmdate('Y-m', $now) . '.jsonl';
    $line = json_encode(lead_record($clean, $route, $tags, $now), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $stored = file_put_contents($file, $line . "\n", FILE_APPEND | LOCK_EX) !== false;
    @chmod($file, 0600);
    foreach (lead_expired_files(scandir("$dir/leads") ?: [], $now) as $old) {
        @unlink("$dir/leads/$old");
    }
}
if (!$stored) {
    error_log('symplycity lead: not stored (private dir missing or not writable)');
}

[$to, $subject, $body, $headers, $text, $html] = lead_mail($clean, $route, $stored ? $tags : [...$tags, 'not-stored'], $staging, lead_hq($routes));
$spool = getenv('SYMPLY_MAIL_SPOOL');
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
lead_redirect(lead_thanks_path($route));
