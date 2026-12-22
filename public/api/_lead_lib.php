<?php
// Lead-form handler logic (D20; design: lead-form-handler.md §0 v3). Pure functions, no I/O except
// where named. Included by lead.php only: a direct request gets a 404.
declare(strict_types=1);
if (!defined('SYMPLY_LEAD')) {
    http_response_code(404);
    exit;
}

const LEAD_HQ_EMAIL = 'info@emerxing.com';
const LEAD_FROM = 'SymplyCity leads <leads@symplycity.com>';
const LEAD_ENVELOPE = 'leads@symplycity.com';
const LEAD_KEEP_MONTHS = 12;
const LEAD_MIN_SECONDS = 4;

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

/** The Contact form's subjects (LeadForm.astro posts the same keys; a unit test keeps them identical). */
const CONTACT_TOPICS = [
    'general' => 'General question',
    'story' => 'A local story',
    'magazine' => 'Magazine and distribution',
    'advertising' => 'Advertising',
    'publishing' => 'Becoming a publisher',
    'other' => 'Something else',
];

/** True for the general Contact form; every other POST is the advertiser form. */
function lead_is_contact(array $post): bool
{
    return ($post['form'] ?? '') === 'contact';
}

/**
 * Allow-listed fields: [max length, required]. Anything else is rejected. The Contact form asks for a subject and a
 * message in place of a business name.
 */
function lead_fields(bool $contact = false): array
{
    $fields = [
        'name' => [100, true],
        'business' => [150, true],
        'email' => [254, true],
        'phone' => [30, true], // required callback number with area code (owner decision Dec 18, SC-PA-01D); structure-checked and normalised below
        'postal' => [10, true], // required (owner decision Dec 18, SC-FORM-15); shape-checked and normalised below
        'city' => [60, true],
        'message' => [2000, false],
        'consent' => [3, false],
        'consent_v' => [20, false],
        'company_website' => [200, false],
        't' => [20, false],
        'return' => [80, false],
        'utm_source' => [100, false],
        'utm_medium' => [100, false],
        'utm_campaign' => [100, false],
        'utm_content' => [100, false],
        'form' => [10, false],
        'topic' => [20, false],
    ];
    if ($contact) {
        $fields['business'] = [150, false];
        $fields['topic'] = [20, true];
        $fields['message'] = [2000, true];
    }
    return $fields;
}

/** Unknown field names in a POST body (the handler answers 400). */
function lead_unknown_fields(array $post): array
{
    return array_values(array_diff(array_keys($post), array_keys(lead_fields())));
}

/** Canonical postal code: "V2X 1A1" or "12345" / "12345-6789"; null when neither format. */
function lead_postal(string $raw): ?string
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

function lead_known_city(string $slug, array $routes): bool
{
    return isset($routes['cities'][$slug]) || isset($routes['hqCities'][$slug]);
}

/**
 * Validates a POST body. Returns [clean values, error codes]. Codes are field names, or
 * "<field>-format" / "<field>-length"; never input values.
 */
function lead_validate(array $post, array $routes): array
{
    $clean = [];
    $errors = [];
    foreach (lead_fields(lead_is_contact($post)) as $field => [$max, $required]) {
        $v = $post[$field] ?? '';
        $v = is_string($v) ? trim(str_replace("\0", '', $v)) : '';
        if ($v === '') {
            if ($required) {
                $errors[] = $field;
            }
            $clean[$field] = '';
            continue;
        }
        if (mb_strlen($v, 'UTF-8') > $max || !mb_check_encoding($v, 'UTF-8')) {
            $errors[] = "$field-length";
            $clean[$field] = '';
            continue;
        }
        $clean[$field] = $v;
    }
    if ($clean['email'] !== '' && filter_var($clean['email'], FILTER_VALIDATE_EMAIL) === false) {
        $errors[] = 'email-format';
    }
    if ($clean['phone'] !== '') {
        $phone = symply_phone_normalize($clean['phone']);
        if ($phone === null) {
            $errors[] = 'phone-format';
        } else {
            $clean['phone'] = $phone; // one stored and mailed form: +16045550100
        }
    }
    if ($clean['postal'] !== '') {
        $p = lead_postal($clean['postal']);
        if ($p === null) {
            $errors[] = 'postal-format';
        } else {
            $clean['postal'] = $p;
        }
    }
    if ($clean['city'] !== '' && $clean['city'] !== 'other' && !lead_known_city($clean['city'], $routes)) {
        $errors[] = 'city-format';
    }
    if (lead_is_contact($post) && $clean['topic'] !== '' && !isset(CONTACT_TOPICS[$clean['topic']])) {
        $errors[] = 'topic-format';
    }
    $clean['consent'] = $clean['consent'] === 'yes' ? 'yes' : 'no';
    return [$clean, array_values(array_unique($errors))];
}

/**
 * The ONLY recipient of a lead notification (owner decision, Dec 18, SC-FORM-14C): the built-in head-office address.
 * It is a constant, not read from the route table, the settings or the request, so no city, publisher entry or
 * posted value can change where a notification goes. $routes stays in the signature for the callers.
 */
function lead_hq(array $routes): string
{
    return LEAD_HQ_EMAIL;
}

/**
 * The route for a valid lead: the chosen city, else the longest postal prefix match (a 5-digit ZIP
 * before its 3-digit prefix; a CA FSA is 3 characters), else HQ.
 */
function lead_route(array $clean, array $routes): array
{
    $cities = $routes['cities'] ?? [];
    $slug = $clean['city'];
    // An explicit HQ-managed city takes precedence over another city's postal match.
    if (isset($routes['hqCities'][$slug])) {
        return ['slug' => null, 'hq_city' => $slug, 'name' => 'HQ / ' . $routes['hqCities'][$slug],
            'email' => lead_hq($routes), 'booking_url' => (string) ($routes['hq']['booking_url'] ?? '')];
    }
    if ($slug === 'other' || !isset($cities[$slug])) {
        $slug = null;
        $p = str_replace(' ', '', $clean['postal']);
        $best = 0;
        foreach ($cities as $s => $c) {
            foreach ($c['prefixes'] ?? [] as $prefix) {
                $prefix = strtoupper(str_replace(' ', '', (string) $prefix));
                if ($prefix !== '' && strlen($prefix) > $best && str_starts_with($p, $prefix)) {
                    $slug = $s;
                    $best = strlen($prefix);
                }
            }
        }
    }
    if ($slug === null) {
        $hq = $routes['hq'] ?? [];
        return ['slug' => null, 'email' => lead_hq($routes), 'name' => 'SymplyCity HQ', 'booking_url' => (string) ($hq['booking_url'] ?? '')];
    }
    $c = $cities[$slug];
    return ['slug' => $slug, 'email' => $c['email'], 'name' => $c['name'], 'booking_url' => $c['booking_url'] ?? ''];
}

/** Tags stored and mailed with the lead. */
function lead_tags(array $clean, array $route, int $now): array
{
    $tags = [];
    if ($route['slug'] === null && !isset($route['hq_city']) && !lead_is_contact($clean)) {
        $tags[] = 'new-market';
    }
    if ($clean['t'] === '' || !ctype_digit($clean['t'])) {
        $tags[] = 'nojs';
    } elseif ($now - intdiv((int) $clean['t'], 1000) < LEAD_MIN_SECONDS) {
        $tags[] = 'fast';
    }
    return $tags;
}

/** One header value: no CR, LF or other control characters, at most 200 characters. */
function lead_header_value(string $v): string
{
    return mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $v) ?? ''), 0, 200, 'UTF-8');
}

/** Where the visitor goes next. */
function lead_thanks_path(array $route, bool $contact = false): string
{
    if ($contact) {
        return '/contact/thanks/';
    }
    // An HQ-managed city (no publisher yet) still has its own advertise and thanks pages.
    $slug = $route['slug'] ?? ($route['hq_city'] ?? null);
    return $slug === null ? '/advertise/thanks/' : "/$slug/advertise/thanks/";
}

/** True when the message carries more than 3 links: dropped silently, like the honeypot. */
function lead_too_many_links(string $message): bool
{
    return preg_match_all('#https?://|www\.#i', $message) > 3;
}

/**
 * The form page for an error redirect: the hidden `return` path when it is exactly /advertise/ or
 * /<known city>/advertise/ (never anything else, so no open redirect), else from the chosen city.
 */
function lead_form_path(string $return, string $city, array $routes, bool $contact = false): string
{
    if ($contact) {
        return '/contact/';
    }
    if ($return === '/advertise/') {
        return $return;
    }
    $local = $routes['localPages'] ?? [];
    if (preg_match('#^/([a-z0-9-]{1,60})/advertise/$#', $return, $m) && lead_known_city($m[1], $routes) && in_array($m[1], $local, true)) {
        return $return;
    }
    return lead_known_city($city, $routes) && in_array($city, $local, true) ? "/$city/advertise/" : '/advertise/';
}

/** Lead files older than LEAD_KEEP_MONTHS whole months, by their YYYY-MM name (purged by the handler). */
function lead_expired_files(array $names, int $now): array
{
    $cutoff = gmdate('Y-m', strtotime('-' . LEAD_KEEP_MONTHS . ' months', $now));
    return array_values(array_filter(
        $names,
        fn($n) => preg_match('/^(\d{4}-\d{2})\.jsonl$/', $n, $m) && $m[1] < $cutoff,
    ));
}

/** HTML-escapes one value for the email body. */
function lead_h(string $v): string
{
    return htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
}

/**
 * The branded HTML part (D21): plain table layout, inline styles only, no images, no external fonts.
 * DM Sans for the interface and Source Serif 4 for headings when the reader has them installed,
 * otherwise Arial and Georgia. Every visitor value is escaped.
 */
function lead_html(array $rows, string $message, string $where, string $email, string $name, array $meta, string $title = 'New advertiser enquiry'): string
{
    $sans = "'DM Sans', Arial, Helvetica, sans-serif";
    $serif = "'Source Serif 4', Georgia, 'Times New Roman', serif";
    $red = '<span style="color:#BC0000">y</span>';
    $mark = "S{$red}mpl{$red}Cit{$red}.com";
    $cells = '';
    foreach ($rows as $label => $value) {
        $cells .= '<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #E2E2E2;color:#6F6F6F;'
            . "font:14px/1.4 $sans;white-space:nowrap;vertical-align:top\">" . lead_h($label) . '</td>'
            . '<td style="padding:8px 0;border-bottom:1px solid #E2E2E2;color:#000000;'
            . "font:15px/1.4 $sans\">" . lead_h($value) . "</td></tr>\n";
    }
    $metaHtml = '';
    foreach ($meta as $label => $value) {
        $metaHtml .= "<p style=\"margin:0 0 4px;color:#6F6F6F;font:13px/1.4 $sans\">" . lead_h($label) . ': ' . lead_h($value) . "</p>\n";
    }
    $mailto = 'mailto:' . rawurlencode($email);
    return '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' . lead_h($title) . '</title></head>'
        . "\n<body style=\"margin:0;padding:0;background:#F5F5F5\">\n"
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F5F5"><tr><td align="center" style="padding:24px 12px">' . "\n"
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-top:4px solid #BC0000">' . "\n"
        . "<tr><td style=\"padding:20px 24px;border-bottom:1px solid #E2E2E2;font:700 22px/1.2 $sans;color:#000000;letter-spacing:-0.01em\">$mark</td></tr>\n"
        . "<tr><td style=\"padding:24px\">\n"
        . "<p style=\"margin:0 0 4px;color:#BC0000;font:700 12px/1.4 $sans;letter-spacing:0.08em;text-transform:uppercase\">" . lead_h($title) . "</p>\n"
        . "<h1 style=\"margin:0 0 16px;color:#000000;font:700 26px/1.15 $serif;letter-spacing:-0.01em\">" . lead_h($name) . "</h1>\n"
        . "<p style=\"margin:0 0 16px;color:#333333;font:16px/1.55 $serif\">City context: " . lead_h($where) . ".</p>\n"
        . "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\">\n$cells</table>\n"
        . "<h2 style=\"margin:24px 0 8px;color:#000000;font:700 18px/1.2 $serif\">Message</h2>\n"
        . "<p style=\"margin:0 0 24px;color:#333333;font:16px/1.55 $serif\">" . nl2br(lead_h($message), false) . "</p>\n"
        . "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\"><tr><td style=\"background:#BC0000\">"
        . "<a href=\"" . lead_h($mailto) . "\" style=\"display:inline-block;padding:12px 20px;color:#FFFFFF;font:700 15px/1 $sans;text-decoration:none\">Reply to " . lead_h($name) . "</a>"
        . "</td></tr></table>\n"
        . ($metaHtml !== '' ? "<div style=\"margin-top:24px\">\n$metaHtml</div>\n" : '')
        . "</td></tr>\n"
        . "<tr><td style=\"padding:16px 24px;background:#111111;color:#FFFFFF;font:13px/1.5 $sans\">SymplyCity.com lead notification. Replying answers the enquirer directly.</td></tr>\n"
        . "</table>\n</td></tr></table>\n</body></html>\n";
}

/**
 * The notification email: [to, subject, body, headers, text, html]. multipart/alternative with a
 * plain-text part and the branded HTML part, both base64 (no line-length limits from the message).
 * Recipients come only from the route table.
 */
function lead_mail(array $clean, array $route, array $tags, bool $staging, string $hq = LEAD_HQ_EMAIL): array
{
    // Every notification goes to head office, in production and staging alike; the city only adds context (SC-FORM-14C).
    $to = $hq;
    $contact = lead_is_contact($clean);
    $title = $contact ? 'New contact message' : 'New advertiser enquiry';
    $newMarket = !$contact && $route['slug'] === null && !isset($route['hq_city']);
    $topic = $contact ? CONTACT_TOPICS[$clean['topic']] : '';
    $where = $newMarket ? 'new market' : $route['name'];
    $subject = ($staging ? '[STAGING] ' : '') . ($newMarket ? '[new market] ' : '')
        . "$title: " . ($contact ? "$topic, from " . lead_header_value($clean['name']) : lead_header_value($clean['business']) . " ($where)");
    $city = ($clean['city'] === 'other' ? 'Other' : $clean['city']) . " (city context: $where)";
    $rows = [
        'Name' => $clean['name'],
        ...($contact ? ['About' => $topic] : ['Business' => $clean['business']]),
        'Email' => $clean['email'],
        'Phone' => $clean['phone'],
        'Postal' => $clean['postal'] !== '' ? $clean['postal'] : '(not given)',
        'City' => $city,
    ];
    $message = $clean['message'] !== '' ? $clean['message'] : '(none)';
    $utm = array_filter([
        'source' => $clean['utm_source'],
        'medium' => $clean['utm_medium'],
        'campaign' => $clean['utm_campaign'],
        'content' => $clean['utm_content'],
    ]);
    $meta = [];
    if ($utm) {
        $meta['Campaign'] = implode(', ', array_map(fn($k, $v) => "$k=$v", array_keys($utm), $utm));
    }
    if ($tags) {
        $meta['Tags'] = implode(', ', $tags);
    }
    $lines = [$contact ? 'Someone wrote to SymplyCity.com through the Contact page.' : 'A business asked about advertising with SymplyCity.com.', ''];
    foreach ($rows as $label => $value) {
        $lines[] = str_pad("$label:", 19) . $value;
    }
    array_push($lines, '', 'Message:', $message, '');
    foreach ($meta as $label => $value) {
        $lines[] = "$label: $value";
    }
    $lines[] = 'Reply to this email to answer them directly.';
    $text = implode("\r\n", $lines) . "\r\n";
    $html = lead_html($rows, $message, $where, $clean['email'], $clean['name'], $meta, $title);

    $boundary = 'lead-' . bin2hex(random_bytes(12));
    $part = fn(string $type, string $content) => "--$boundary\r\n"
        . "Content-Type: $type; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($content), 76, "\r\n");
    $body = $part('text/plain', $text) . $part('text/html', $html) . "--$boundary--\r\n";
    $headers = [
        'From' => LEAD_FROM,
        'Reply-To' => lead_header_value($clean['email']),
        'MIME-Version' => '1.0',
        'Content-Type' => "multipart/alternative; boundary=\"$boundary\"",
    ];
    return [$to, mb_encode_mimeheader($subject, 'UTF-8'), $body, $headers, $text, $html];
}

/** The stored record: form fields, UTC time, routing and tags. No IP, no user agent. */
function lead_record(array $clean, array $route, array $tags, int $now): array
{
    $record = $clean;
    // No marketing permission is recorded: the form no longer asks for one (SC-FORM-14B).
    if (lead_is_contact($clean)) {
        unset($record['business']);
    } else {
        unset($record['form'], $record['topic']);
    }
    unset($record['company_website'], $record['t'], $record['return'], $record['consent'], $record['consent_v']);
    return ['at' => gmdate('Y-m-d\TH:i:s\Z', $now), 'routed' => $route['slug'] ?? 'hq', 'tags' => $tags] + $record;
}
