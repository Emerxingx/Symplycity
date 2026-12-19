<?php
// Retries enquiry notifications that the mail system refused (SC-CONTACT-37 MAIL). Run from cron on the server, CLI only:
//   php ~/symplycity-private/bin/enquiry-retry.php            (production data folder)
//   php ~/symplycity-private/bin/enquiry-retry.php --staging   (staging data folder)
// It reads one queued message per file from <data>/outbox/<id>.json, tries to deliver it, and on success renames it to <id>.sent so it
// is never sent twice. After ENQ_MAX_ATTEMPTS it is left as <id>.failed for a person to read; nothing is ever deleted here.
// It is NOT under public/, so it is never reachable over the web. STATUS: written without a PHP runtime; NOT YET TESTED.
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
const ENQ_HQ_EMAIL = 'info@emerxing.com'; // the one fixed recipient, same constant as public/api/enquiry.php
const ENQ_MAX_ATTEMPTS = 10;
const ENQ_ENVELOPE = 'leads@symplycity.com';

$home = getenv('HOME') ?: '';
$base = $home . '/symplycity-private';
$config = is_file("$base/config.php") ? (require "$base/config.php") : [];
$staging = in_array('--staging', $argv ?? [], true) || !(is_array($config) && ($config['production'] ?? false) === true);
$data = $staging ? "$base/staging" : $base;
$transport = is_array($config) ? (string) ($config['mail_transport'] ?? 'mail') : 'mail';
$sent = $failed = $left = 0;

foreach (glob("$data/outbox/*.json") ?: [] as $file) {
    $job = json_decode((string) file_get_contents($file), true);
    if (!is_array($job) || !isset($job['id'], $job['mail_subject'], $job['body'], $job['headers'])) {
        fwrite(STDERR, "skip unreadable $file\n");
        continue;
    }
    $id = (string) $job['id'];
    $ok = false;
    if ($transport === 'file') {
        @mkdir("$data/mailtest", 0700);
        $ok = file_put_contents("$data/mailtest/$id.eml", "To: " . ENQ_HQ_EMAIL . "\r\nSubject: {$job['mail_subject']}\r\n\r\n{$job['body']}", LOCK_EX) !== false;
    } elseif ($transport !== 'fail') {
        $ok = mail(ENQ_HQ_EMAIL, $job['mail_subject'], $job['body'], $job['headers'], '-f' . ENQ_ENVELOPE); // same Message-ID header as the first try
    }
    if ($ok) {
        rename($file, "$data/outbox/$id.sent");
        $sent++;
        continue;
    }
    $job['attempts'] = (int) ($job['attempts'] ?? 1) + 1;
    $job['last_try'] = gmdate('c');
    if ($job['attempts'] > ENQ_MAX_ATTEMPTS) {
        file_put_contents($file, json_encode($job, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
        rename($file, "$data/outbox/$id.failed");
        $failed++;
    } else {
        file_put_contents($file, json_encode($job, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
        $left++;
    }
}
echo "enquiry outbox: $sent sent, $left still queued, $failed need a person (.failed)\n";
exit($failed > 0 ? 1 : 0);
