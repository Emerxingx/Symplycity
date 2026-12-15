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

/** Allow-listed fields: [max length, required]. Anything else is rejected. */
function lead_fields(): array
{
    return [
        'name' => [100, true],
        'business' => [150, true],
        'email' => [254, true],
        'phone' => [20, true],
        'postal' => [10, true],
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
    ];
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

/**
 * Validates a POST body. Returns [clean values, error codes]. Codes are field names, or
 * "<field>-format" / "<field>-length"; never input values.
 */
function lead_validate(array $post, array $routes): array
{
    $clean = [];
    $errors = [];
    foreach (lead_fields() as $field => [$max, $required]) {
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
    if ($clean['phone'] !== '' && !preg_match('/^[0-9 +().-]{7,20}$/', $clean['phone'])) {
        $errors[] = 'phone-format';
    }
    if ($clean['postal'] !== '') {
        $p = lead_postal($clean['postal']);
        if ($p === null) {
            $errors[] = 'postal-format';
        } else {
            $clean['postal'] = $p;
        }
    }
    if ($clean['city'] !== '' && $clean['city'] !== 'other' && !isset($routes['cities'][$clean['city']])) {
        $errors[] = 'city-format';
    }
    $clean['consent'] = $clean['consent'] === 'yes' ? 'yes' : 'no';
    return [$clean, array_values(array_unique($errors))];
}

/** HQ: settings contact email from the route table, else the built-in address. */
function lead_hq(array $routes): string
{
    $email = (string) ($routes['hq']['email'] ?? '');
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false ? $email : LEAD_HQ_EMAIL;
}

/**
 * The route for a valid lead: the chosen city, else the longest postal prefix match (a 5-digit ZIP
 * before its 3-digit prefix; a CA FSA is 3 characters), else HQ.
 */
function lead_route(array $clean, array $routes): array
{
    $cities = $routes['cities'] ?? [];
    $slug = $clean['city'];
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
    if ($route['slug'] === null) {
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
function lead_thanks_path(array $route): string
{
    return $route['slug'] === null ? '/advertise/thanks/' : "/{$route['slug']}/advertise/thanks/";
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
function lead_form_path(string $return, string $city, array $routes): string
{
    if ($return === '/advertise/') {
        return $return;
    }
    if (preg_match('#^/([a-z0-9-]{1,60})/advertise/$#', $return, $m) && isset($routes['cities'][$m[1]])) {
        return $return;
    }
    return isset($routes['cities'][$city]) ? "/$city/advertise/" : '/advertise/';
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

/** The notification email: [to, subject, body, headers]. Recipients come only from the route table. */
function lead_mail(array $clean, array $route, array $tags, bool $staging, string $hq = LEAD_HQ_EMAIL): array
{
    $to = $staging ? $hq : $route['email'];
    $where = $route['slug'] === null ? 'new market' : $route['name'];
    $subject = ($staging ? '[STAGING] ' : '') . ($route['slug'] === null ? '[new market] ' : '')
        . 'New advertiser enquiry: ' . lead_header_value($clean['business']) . " ($where)";
    $lines = [
        "A business asked about advertising with SymplyCity.",
        '',
        "Name:      {$clean['name']}",
        "Business:  {$clean['business']}",
        "Email:     {$clean['email']}",
        "Phone:     {$clean['phone']}",
        "Postal:    {$clean['postal']}",
        "City:      " . ($clean['city'] === 'other' ? 'Other' : $clean['city']) . " (routed to: $where)",
        "Marketing consent: {$clean['consent']}" . ($clean['consent_v'] !== '' ? " (text {$clean['consent_v']})" : ''),
        '',
        'Message:',
        $clean['message'] !== '' ? $clean['message'] : '(none)',
        '',
    ];
    $utm = array_filter([
        'source' => $clean['utm_source'],
        'medium' => $clean['utm_medium'],
        'campaign' => $clean['utm_campaign'],
        'content' => $clean['utm_content'],
    ]);
    if ($utm) {
        $lines[] = 'Campaign: ' . implode(', ', array_map(fn($k, $v) => "$k=$v", array_keys($utm), $utm));
    }
    if ($tags) {
        $lines[] = 'Tags: ' . implode(', ', $tags);
    }
    $lines[] = 'Reply to this email to answer them directly.';
    $headers = [
        'From' => LEAD_FROM,
        'Reply-To' => lead_header_value($clean['email']),
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => '8bit',
    ];
    if (!$staging && $route['email'] !== $hq) {
        $headers['Cc'] = $hq;
    }
    return [$to, mb_encode_mimeheader($subject, 'UTF-8'), implode("\r\n", $lines) . "\r\n", $headers];
}

/** The stored record: form fields, UTC time, routing and tags. No IP, no user agent. */
function lead_record(array $clean, array $route, array $tags, int $now): array
{
    $record = $clean;
    unset($record['company_website'], $record['t'], $record['return']);
    return ['at' => gmdate('Y-m-d\TH:i:s\Z', $now), 'routed' => $route['slug'] ?? 'hq', 'tags' => $tags] + $record;
}
