<?php
// POST /api/enquiry.php: the Contact Us and Become a Publisher enquiry forms (owner directive Dec 17).
// Same rules as lead.php: validate on the server, store first, mail through the cPanel server's own mail,
// and show the thanks page ONLY after the enquiry was stored or mailed. Every other outcome (bad input, bot trap,
// link filter, rate limit, no storage and no mail) is answered with a page that says nothing was sent.
// Server-only settings live in ~/symplycity-private/config.php (never in git; shared with lead.php):
//   <?php return ['salt' => '<40+ random characters>'];
// Enquiries and rate-limit files: ~/symplycity-private/{enquiries,ratelimit}/ (staging/ off production).
// Delivery (SC-CONTACT-37 MAIL): three honest outcomes. (1) stored and handed to the mail system: /enquiry/thanks/. (2) stored but the mail
// system refused it: the message is queued in <data>/outbox/ for server/enquiry-retry.php (cron, CLI only) and the visitor sees
// /enquiry/saved/, which says the team has not been emailed yet. (3) neither: an error page, never thanks. A mail() success means the
// local mail system accepted it, not that an inbox received it. config.php may set 'mail_transport' to 'file' (write .eml files under
// <data>/mailtest/, no mail leaves the server) or 'fail' (always refuse, to test the queue); a request can never choose it.
// STATUS: written without a PHP runtime available; NOT YET TESTED. See docs/runbooks/enquiry-handler.md.
declare(strict_types=1);

const ENQ_HQ_EMAIL = 'info@emerxing.com';
const ENQ_FROM = 'SymplyCity enquiries <leads@symplycity.com>';
const ENQ_ENVELOPE = 'leads@symplycity.com';
const ENQ_KEEP_MONTHS = 12;
const ENQ_LIMIT_PER_HOUR = 5;

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

/** Same expression as PHONE_PATTERN in src/lib/phone.ts (a unit test keeps them identical). */
const PHONE_RE = '/^(?:(?:\+?1[ .\-]*)?(?:\([ .\-]*[2-9](?:[02-9][0-9]|1[02-9])[ .\-]*\)|[2-9](?:[02-9][0-9]|1[02-9]))[ .\-]*[2-9](?:[02-9][0-9]|1[02-9])[ .\-]*[0-9]{4}|\+(?=(?:[ .\-\(\)]*[0-9]){8,15}[ .\-\(\)]*$)[ .\-]*[2-9](?:[ .\-]*[0-9]|[ .\-]*\([ .\-]*[0-9]+[ .\-]*\))*[ .\-]*)$/';

/** "+16045550100" for a valid North American number, "+442079460958" for another country, null when invalid. Mirrors
 *  normalizePhone() in src/lib/phone.ts: +1 numbers follow the North American rules, a (0) trunk group is dropped. */
function symply_phone_normalize(string $raw): ?string
{
    $t = trim($raw);
    if (!preg_match(PHONE_RE, $t)) {
        return null;
    }
    $plus = str_starts_with($t, '+');
    if ($plus) {
        $t = preg_replace('/\(\s*0\s*\)/', '', $t, 1);
    }
    $digits = preg_replace('/\D/', '', $t);
    if (!$plus) {
        return strlen($digits) === 11 ? '+' . $digits : '+1' . $digits;
    }
    return '+' . $digits;
}

/** Canonical postal code: "V2X 1A1" or "12345" / "12345-6789"; null when neither shape. Mirrors lead_postal() in _lead_lib.php and normalizePostal() in src/lib/postal.ts. */
function enq_postal(string $raw): ?string
{
    $p = strtoupper(preg_replace('/\s+/', '', $raw) ?? '');
    if (preg_match('/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/', $p)) {
        return substr($p, 0, 3) . ' ' . substr($p, 3);
    }
    if (preg_match('/^\d{5}(-\d{4})?$/', $p)) {
        return $p;
    }
    return null;
}

/** Allow-listed fields per kind: [max length, required]. Any other field name is refused. */
function enq_fields(string $kind): array
{
    $common = ['kind' => [12, true], 'return' => [40, false], 'privacy' => [3, true], 'company_website' => [200, false], 'email' => [254, true],
        'phone' => [30, true], // required callback number with area code (owner decision Dec 18, SC-PA-01D)
        'postal' => [10, true]]; // required on every business form (owner decision Dec 18, SC-FORM-15)
    if ($kind === 'publisher') {
        return $common + [
            'full_name' => [100, true], 'city' => [100, true], 'background' => [2000, false], 'additional' => [2000, false],
        ];
    }
    return $common + [
        'full_name' => [100, true], 'community' => [100, false], 'enquiry_type' => [40, true], 'message' => [2000, true],
    ];
}

function enq_page(int $status, string $title, string $body): never
{
    http_response_code($status);
    header('Content-Type: text/html; charset=UTF-8');
    $t = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
    echo "<!doctype html><html lang=\"en-CA\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        . "<meta name=\"robots\" content=\"noindex\"><title>$t | SymplyCity</title></head><body style=\"font:18px/1.5 Georgia,serif;max-width:40rem;margin:3rem auto;padding:0 1rem\">"
        . "<h1>$t</h1>$body</body></html>\n";
    exit;
}

function enq_redirect(string $path): never
{
    http_response_code(303);
    header('Location: ' . $path);
    exit;
}

function enq_private_dir(): ?string
{
    $c = [];
    if (function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
        $c[] = (posix_getpwuid(posix_geteuid())['dir'] ?? '') . '/symplycity-private';
    }
    $c[] = (getenv('HOME') ?: '') . '/symplycity-private';
    foreach ($c as $dir) {
        if ($dir !== '' && $dir[0] === '/' && is_dir($dir) && is_writable($dir)) {
            return $dir;
        }
    }
    return null;
}

function enq_clean_header(string $v): string
{
    return mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $v) ?? ''), 0, 200, 'UTF-8');
}

/** Hand one message to the mail system, or to a test transport chosen only by the server's config.php. true = accepted (not 'in an inbox'). */
function enq_deliver(string $transport, string $data, string $id, string $subject, string $body, array $headers): bool
{
    if ($transport === 'fail') {
        return false;
    }
    if ($transport === 'file') {
        @mkdir("$data/mailtest", 0700);
        $eml = "To: " . ENQ_HQ_EMAIL . "\r\nSubject: $subject\r\n" . implode("\r\n", array_map(fn($k, $v) => "$k: $v", array_keys($headers), $headers)) . "\r\n\r\n$body";
        return file_put_contents("$data/mailtest/$id.eml", $eml, LOCK_EX) !== false;
    }
    return mail(ENQ_HQ_EMAIL, $subject, $body, $headers, '-f' . ENQ_ENVELOPE);
}

function enq_throttled(string $dir, string $salt, int $now): bool
{
    @mkdir("$dir/ratelimit", 0700);
    $file = "$dir/ratelimit/" . hash('sha256', $salt . '|' . ($_SERVER['REMOTE_ADDR'] ?? '')) . '.enq.json';
    $fh = @fopen($file, 'c+');
    if ($fh === false) {
        return false;
    }
    flock($fh, LOCK_EX);
    $hits = json_decode(stream_get_contents($fh) ?: '[]', true) ?: [];
    $hits = array_values(array_filter($hits, fn($t) => $t > $now - 3600));
    $blocked = count($hits) >= ENQ_LIMIT_PER_HOUR;
    if (!$blocked) {
        $hits[] = $now;
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, json_encode($hits));
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    return $blocked;
}

// 1. Method, size, origin.
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    enq_page(405, 'Method not allowed', '<p>This address only accepts the enquiry forms.</p>');
}
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384) {
    enq_page(413, 'Too large', '<p>That message is too long. Please shorten it, or email us.</p>');
}
$self = 'https://' . ($_SERVER['HTTP_HOST'] ?? '');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$referer = $_SERVER['HTTP_REFERER'] ?? '';
if ($origin !== '' ? $origin !== $self : !str_starts_with($referer, $self . '/')) {
    enq_page(403, 'Forbidden', '<p>This form can only be sent from our own pages.</p>');
}

// 2. Fail closed without a private folder and salt (the reason goes to the log, not the visitor).
$dir = enq_private_dir();
$config = ($dir !== null && is_file("$dir/config.php")) ? (require "$dir/config.php") : [];
$salt = is_array($config) ? (string) ($config['salt'] ?? '') : '';
if ($dir === null || strlen($salt) < 16) {
    error_log('symplycity enquiry: refused; ~/symplycity-private/config.php is missing, unwritable or has no salt');
    enq_page(500, 'We could not take your message', '<p>Please email <a href="mailto:' . ENQ_HQ_EMAIL . '">' . ENQ_HQ_EMAIL . '</a> instead.</p>');
}

// 3. Allow-list, honeypot, validation. Every failing field is listed.
$kind = ($_POST['kind'] ?? '') === 'publisher' ? 'publisher' : 'contact';
$allowed = enq_fields($kind);
if (array_diff(array_keys($_POST), array_keys($allowed))) {
    enq_page(400, 'Unexpected field', '<p>The form did not match what we expect. Please go back and try again.</p>');
}
$return = ($_POST['return'] ?? '') === '/become-a-publisher/' ? '/become-a-publisher/' : '/contact/'; // never an open redirect
if (trim((string) ($_POST['company_website'] ?? '')) !== '') {
    // A bot filled the hidden field. Dropped, but never confirmed: the answer says nothing was sent.
    enq_page(422, 'We could not accept this message', '<p>Nothing was sent. If you are a person, please email <a href="mailto:' . ENQ_HQ_EMAIL . '">' . ENQ_HQ_EMAIL . '</a> instead.</p>');
}
$clean = [];
$problems = [];
foreach ($allowed as $name => [$max, $required]) {
    if ($name === 'company_website') {
        continue;
    }
    $value = trim((string) ($_POST[$name] ?? ''));
    if (is_array($_POST[$name] ?? null) || mb_strlen($value, 'UTF-8') > $max) {
        $problems[] = "$name is too long or not text";
        $value = '';
    }
    if ($required && $value === '') {
        $problems[] = "$name is required";
    }
    $clean[$name] = $value;
}
if (($clean['email'] ?? '') !== '' && !filter_var($clean['email'], FILTER_VALIDATE_EMAIL)) {
    $problems[] = 'email is not a valid address';
}
if (($clean['phone'] ?? '') !== '') {
    $phone = symply_phone_normalize($clean['phone']);
    if ($phone === null) {
        $problems[] = 'phone must include the area code for a 10-digit number, or start with + and the country code';
    } else {
        $clean['phone'] = $phone; // one stored and mailed form: +16045550100
    }
}
if (($clean['postal'] ?? '') !== '') {
    $postal = enq_postal($clean['postal']);
    if ($postal === null) {
        $problems[] = 'postal code must be a valid postal code, for example V2X 1A1';
    } else {
        $clean['postal'] = $postal; // one stored and mailed form: V2X 1A1
    }
}
if (($clean['privacy'] ?? '') !== 'yes') {
    $problems[] = 'privacy consent is required';
}
if (preg_match_all('#https?://|www\.#i', implode(' ', $clean)) > 3) {
    // Link spam: dropped, and honestly answered (nothing was sent).
    enq_page(422, 'We could not accept this message', '<p>Nothing was sent: the message has too many web links. Please remove some, or email <a href="mailto:' . ENQ_HQ_EMAIL . '">' . ENQ_HQ_EMAIL . '</a>.</p>');
}
if ($problems) {
    $li = implode('', array_map(fn($p) => '<li>' . htmlspecialchars($p, ENT_QUOTES, 'UTF-8') . '</li>', array_unique($problems)));
    enq_page(422, 'Please check your details', "<p>Nothing was sent. Please go back and fix:</p><ul>$li</ul><p><a href=\"$return\">Back to the form</a></p>");
}

// 4. Rate limit: refused with HTTP 429 and Retry-After; the page says nothing was sent (never a thanks page).
$now = time();
$staging = !(isset($config['production']) && $config['production'] === true);
$data = $staging ? "$dir/staging" : $dir;
@mkdir($data, 0700);
if (enq_throttled($data, $salt, $now)) {
    header('Retry-After: 3600');
    enq_page(429, 'Please try again later', '<p>Nothing was sent. Too many messages came from this connection. Please try again in an hour, or email <a href="mailto:' . ENQ_HQ_EMAIL . '">' . ENQ_HQ_EMAIL . '</a>.</p>');
}

// 5. Store first (one JSON line, mode 0600), then mail.
@mkdir("$data/enquiries", 0700);
$file = "$data/enquiries/" . gmdate('Y-m', $now) . '.jsonl';
$id = bin2hex(random_bytes(8)); // the reference shared by the stored line, the mail and any queued retry (one message, never two)
$record = ['id' => $id, 'at' => gmdate('c', $now), 'kind' => $kind] + array_diff_key($clean, ['kind' => 1, 'return' => 1, 'privacy' => 1]);
$stored = file_put_contents($file, json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX) !== false;
@chmod($file, 0600);
$cutoff = gmdate('Y-m', strtotime('-' . ENQ_KEEP_MONTHS . ' months', $now));
foreach (scandir("$data/enquiries") ?: [] as $old) {
    if (preg_match('/^(\d{4}-\d{2})\.jsonl$/', $old, $m) && $m[1] < $cutoff) {
        @unlink("$data/enquiries/$old");
    }
}

$subject = ($staging ? '[STAGING] ' : '') . ($kind === 'publisher' ? 'Publisher enquiry: ' : 'Contact enquiry: ')
    . enq_clean_header($kind === 'publisher' ? $clean['city'] : $clean['enquiry_type'] . (($clean['community'] ?? '') !== '' ? ' (' . $clean['community'] . ')' : ''));
$lines = [$kind === 'publisher' ? 'Someone is interested in publishing SymplyCity in their city.' : 'A message from the Contact Us form.', ''];
foreach ($record as $k => $v) {
    if ($k !== 'id' && $k !== 'at' && $k !== 'kind' && $v !== '') {
        $lines[] = ucfirst(str_replace('_', ' ', $k)) . ': ' . $v;
    }
}
$lines[] = '';
$lines[] = 'Reference: ' . $id;
$lines[] = 'Reply to this email to answer them directly.';
$headers = [
    'From' => ENQ_FROM,
    'Reply-To' => enq_clean_header($clean['email']),
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Message-ID' => '<' . $id . '@enquiry.symplycity.com>', // a retry reuses it, so a duplicate is recognisable
];
$body = implode("\r\n", $lines) . "\r\n";
$transport = is_array($config) ? (string) ($config['mail_transport'] ?? 'mail') : 'mail';
$sent = enq_deliver($transport, $data, $id, mb_encode_mimeheader($subject, 'UTF-8'), $body, $headers);
if (!$sent) {
    error_log('symplycity enquiry: mail refused' . ($stored ? ' (stored, queued for retry)' : ' (NOT stored)'));
    if ($stored) {
        // Durable queue: one file per message, mode 0600, picked up by server/enquiry-retry.php. Nothing here says the team was emailed.
        @mkdir("$data/outbox", 0700);
        $job = ['id' => $id, 'mail_subject' => mb_encode_mimeheader($subject, 'UTF-8'), 'body' => $body, 'headers' => $headers, 'attempts' => 1, 'queued' => gmdate('c', $now)];
        $queued = @file_put_contents("$data/outbox/$id.json", json_encode($job, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX) !== false;
        @chmod("$data/outbox/$id.json", 0600);
        if (!$queued) {
            error_log('symplycity enquiry: could not queue the notification; it is only in the enquiries file');
        }
    }
}
if (!$stored && !$sent) {
    // Nothing was kept and nothing was sent: never say thanks.
    enq_page(500, 'We could not take your message', '<p>Please email <a href="mailto:' . ENQ_HQ_EMAIL . '">' . ENQ_HQ_EMAIL . '</a> instead.</p>');
}
enq_redirect($sent ? '/enquiry/thanks/' : '/enquiry/saved/');
