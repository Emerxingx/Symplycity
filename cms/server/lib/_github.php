<?php
// The restricted GitHub proxy (issue #117): the GitHub App installation token, the REST allowlist, the GraphQL pass-through and the
// response filter. The browser never sees the token, the App key or any GitHub credential. Deny by default; a denial logs one fixed
// event code and answers a generic body.
declare(strict_types=1);

if (!defined('SC_CMS')) {
    http_response_code(404);
    exit;
}

const SC_GH_REST_BODY_MAX = 262144;
const SC_GH_GQL_BODY_MAX = 20971520;
const SC_GH_RESPONSE_MAX = 26214400;

// ---- App installation token ------------------------------------------------------------------------------------------

function sc_b64url(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

/** RS256 JWT for the App: issued 30 s in the past (clock drift), valid for 9 minutes from now. */
function sc_gh_jwt(string $appId, string $pem): ?string
{
    $key = @openssl_pkey_get_private($pem);
    if ($key === false) {
        sc_log('app_key_invalid');
        return null;
    }
    $now = sc_now();
    $data = sc_b64url((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT'])) . '.'
        . sc_b64url((string) json_encode(['iat' => $now - 30, 'exp' => $now + 540, 'iss' => $appId]));
    $sig = '';
    if (!openssl_sign($data, $sig, $key, OPENSSL_ALGO_SHA256)) {
        sc_log('app_jwt_sign_failed');
        return null;
    }
    return $data . '.' . sc_b64url($sig);
}

/** The App settings {app_id, installation_id} from the private file, or null. */
function sc_gh_app_config(): ?array
{
    $raw = sc_read_private(SC_GITHUB_CONFIG_FILE, 2048);
    $c = $raw === null ? null : json_decode($raw, true);
    foreach (['app_id', 'installation_id'] as $k) {
        if (!is_array($c) || !is_scalar($c[$k] ?? null) || preg_match('/^[0-9]{1,20}$/', (string) $c[$k]) !== 1) {
            sc_log('app_config_invalid');
            return null;
        }
    }
    return ['app_id' => (string) $c['app_id'], 'installation_id' => (string) $c['installation_id']];
}

/** The installation token, from the private cache until 5 minutes before it expires, else freshly minted. Null on any failure. */
function sc_gh_token(): ?string
{
    $dir = sc_state_dir();
    if ($dir === null) {
        return null;
    }
    $minted = null;
    $state = sc_locked_update($dir . '/github-token.json', function (array $cur) use (&$minted) {
        if (is_string($cur['token'] ?? null) && is_int($cur['expires'] ?? null) && $cur['expires'] - 300 > sc_now()) {
            $minted = $cur['token'];
            return $cur;
        }
        $cfg = sc_gh_app_config();
        $pem = sc_read_private(SC_GITHUB_KEY_FILE, 8192);
        if ($cfg === null || $pem === null || !str_contains($pem, 'PRIVATE KEY-----')) {
            sc_log('app_credentials_unusable');
            return [];
        }
        $jwt = sc_gh_jwt($cfg['app_id'], $pem);
        if ($jwt === null) {
            return [];
        }
        $res = sc_http(
            'POST',
            sc_cfg('upstream') . '/app/installations/' . $cfg['installation_id'] . '/access_tokens',
            [
                'Authorization' => 'Bearer ' . $jwt,
                'Accept' => 'application/vnd.github+json',
                'User-Agent' => 'SymplyCity-CMS-Proxy',
                'X-GitHub-Api-Version' => '2022-11-28',
                'Content-Type' => 'application/json',
            ],
            (string) json_encode([
                'repositories' => [sc_cfg('repo')],
                'permissions' => ['contents' => 'write', 'pull_requests' => 'write', 'metadata' => 'read'],
            ]),
            20,
            65536,
        );
        $j = $res['status'] === 201 ? json_decode($res['body'], true) : null;
        $exp = is_array($j) && is_string($j['expires_at'] ?? null) ? strtotime($j['expires_at']) : false;
        if (!is_array($j) || !is_string($j['token'] ?? null) || $j['token'] === '' || $exp === false) {
            sc_log('app_token_mint_failed');
            return [];
        }
        $minted = $j['token'];
        return ['token' => $j['token'], 'expires' => $exp];
    });
    return $state === null ? null : $minted;
}

// ---- request policy --------------------------------------------------------------------------------------------------

/** Splits REQUEST_URI into [path, query string] and applies the smuggling checks. Null = refuse. */
function sc_gh_clean_target(string $uri): ?array
{
    if ($uri === '' || $uri[0] !== '/' || strlen($uri) > 2000) {
        return null;
    }
    $parts = explode('?', $uri, 2);
    $path = $parts[0];
    $query = $parts[1] ?? '';
    if (str_contains($query, '#') || preg_match('/^[A-Za-z0-9._~%\/:=&+,-]*$/', $query) !== 1) {
        return null;
    }
    // Only plain characters; no '@', '\\', ';', control characters, or an encoded slash, backslash, dot or NUL.
    if (preg_match('/^[A-Za-z0-9._~%\/:-]+$/', $path) !== 1 || preg_match('/%(?![0-9A-Fa-f]{2})/', $path) === 1) {
        return null;
    }
    if (preg_match('/%(2f|5c|2e|00)/i', $path) === 1 || str_contains($path, '//') || preg_match('#(^|/)\.\.?(/|$)#', $path) === 1) {
        return null;
    }
    return [$path, $query];
}

/** Query string → [key => value] limited to $allowed keys with plain values, or null. */
function sc_gh_query(string $q, array $allowed): ?array
{
    $out = [];
    if ($q === '') {
        return $out;
    }
    foreach (explode('&', $q) as $pair) {
        $kv = explode('=', $pair, 2);
        if (count($kv) !== 2 || !in_array($kv[0], $allowed, true) || isset($out[$kv[0]]) || preg_match('/^[A-Za-z0-9._~%\/:+,-]{1,300}$/', $kv[1]) !== 1) {
            return null;
        }
        $out[$kv[0]] = $kv[1];
    }
    return $out;
}

function sc_gh_json_body(string $raw): ?array
{
    $d = json_decode($raw, true);
    return is_array($d) && !array_is_list($d) ? $d : null;
}

function sc_gh_labels_ok(mixed $labels): bool
{
    if (!is_array($labels) || !array_is_list($labels) || count($labels) > 50) {
        return false;
    }
    foreach ($labels as $l) {
        if (!is_string($l) || $l === '' || strlen($l) > 100 || preg_match('/[\x00-\x1f\x7f]/', $l) === 1) {
            return false;
        }
    }
    return true;
}

/**
 * Decides one REST request. Returns ['kind'=>'user'] for the local profile, or
 * ['kind'=>'forward','method','path','query','body','accept','special'] or ['kind'=>'deny','code'=>fixed code].
 */
function sc_gh_route(string $method, string $uri, ?string $rawBody): array
{
    $deny = static fn(string $code) => ['kind' => 'deny', 'code' => $code];
    $t = sc_gh_clean_target($uri);
    if ($t === null) {
        return $deny('path_smuggling');
    }
    [$path, $qs] = $t;
    if (!str_starts_with($path, '/api/v3/')) {
        return $deny('path_not_allowed');
    }
    $p = substr($path, 7);
    $o = preg_quote(sc_cfg('owner'), '#');
    $r = preg_quote(sc_cfg('repo'), '#');
    $base = '#^/repos/' . $o . '/' . $r;
    $seg = '[A-Za-z0-9._~%-]+';
    $ref = $seg . '(?:/' . $seg . ')*';
    $fwd = static fn(array $x) => $x + ['kind' => 'forward', 'body' => null, 'special' => null, 'accept' => 'application/vnd.github+json'];

    if ($p === '/user') {
        return $method === 'GET' ? ['kind' => 'user'] : $deny('method_not_allowed');
    }
    if (preg_match('#^/repos/#', $p) === 1 && preg_match($base . '(/|$)#', $p) !== 1) {
        return $deny('other_repository');
    }
    $isBodyMethod = in_array($method, ['POST', 'PUT', 'PATCH'], true);
    $body = null;
    if ($isBodyMethod) {
        $body = $rawBody === null ? null : sc_gh_json_body($rawBody);
        if ($body === null) {
            return $deny('bad_body');
        }
    } elseif ($rawBody !== null && $rawBody !== '') {
        return $deny('unexpected_body');
    }
    $q = static fn(array $keys) => sc_gh_query($qs, $keys);

    if ($method === 'GET') {
        $accept = sc_gh_accept();
        if (preg_match($base . '$#', $p) === 1) {
            return $q([]) === null ? $deny('bad_query') : $fwd(['method' => 'GET', 'path' => $p, 'query' => '', 'special' => 'repo']);
        }
        $table = [
            ['/git/trees/' . $ref, ['recursive']],
            ['/contents/' . $ref, ['ref']],
            ['/git/blobs/[0-9a-f]{40}', []],
            ['/branches/' . $ref, []],
            ['/compare/' . $ref . '(?:\.\.\.' . $ref . ')?', ['per_page']],
            ['/pulls', ['state', 'head', 'base', 'per_page', 'page']],
            ['/pulls/[0-9]{1,9}', []],
            ['/pulls/[0-9]{1,9}/files', ['per_page', 'page']],
            ['/pulls/[0-9]{1,9}/reviews', ['per_page', 'page']],
        ];
        foreach ($table as [$re, $keys]) {
            if (preg_match($base . $re . '$#', $p) === 1) {
                $qq = $q($keys);
                return $qq === null ? $deny('bad_query') : $fwd(['method' => 'GET', 'path' => $p, 'query' => $qs, 'accept' => $accept]);
            }
        }
        return $deny('path_not_allowed');
    }
    if ($q([]) === null || $qs !== '') {
        return $deny('bad_query');
    }
    if ($method === 'POST' && preg_match($base . '/pulls$#', $p) === 1) {
        $ok = array_diff(array_keys($body), ['title', 'head', 'base', 'draft', 'body', 'maintainer_can_modify']) === []
            && is_string($body['title'] ?? null) && strlen($body['title']) <= 300
            && is_string($body['head'] ?? null) && preg_match('#^cms/[A-Za-z0-9._%/-]{1,200}$#', $body['head']) === 1
            && ($body['base'] ?? null) === sc_cfg('branch')
            && (!isset($body['body']) || (is_string($body['body']) && strlen($body['body']) <= 20000));
        return $ok ? $fwd(['method' => 'POST', 'path' => $p, 'query' => '', 'body' => $body]) : $deny('pull_request_not_allowed');
    }
    if ($method === 'POST' && preg_match($base . '/issues/[0-9]{1,9}/labels$#', $p) === 1) {
        $ok = array_keys($body) === ['labels'] && sc_gh_labels_ok($body['labels']);
        return $ok ? $fwd(['method' => 'POST', 'path' => $p, 'query' => '', 'body' => $body]) : $deny('labels_not_allowed');
    }
    if ($method === 'PATCH' && preg_match($base . '/issues/[0-9]{1,9}$#', $p) === 1) {
        $ok = array_keys($body) === ['labels'] && sc_gh_labels_ok($body['labels']);
        return $ok ? $fwd(['method' => 'PATCH', 'path' => $p, 'query' => '', 'body' => $body]) : $deny('labels_not_allowed');
    }
    if ($method === 'PUT' && preg_match($base . '/pulls/([0-9]{1,9})/merge$#', $p, $m) === 1) {
        $ok = array_diff(array_keys($body), ['merge_method', 'commit_title', 'sha']) === []
            && in_array($body['merge_method'] ?? 'merge', ['squash', 'merge'], true)
            && (!isset($body['commit_title']) || (is_string($body['commit_title']) && strlen($body['commit_title']) <= 300))
            && (!isset($body['sha']) || (is_string($body['sha']) && preg_match('/^[0-9a-f]{40}$/', $body['sha']) === 1));
        return $ok ? $fwd(['method' => 'PUT', 'path' => $p, 'query' => '', 'body' => $body, 'special' => 'merge:' . $m[1]]) : $deny('merge_not_allowed');
    }
    if (in_array($method, ['PATCH', 'DELETE'], true) && preg_match($base . '/git/refs/heads/(cms/' . $ref . ')$#', $p, $m) === 1) {
        if (!sc_gql_branch_ok(rawurldecode($m[1]))) {
            return $deny('branch_not_allowed');
        }
        if ($method === 'PATCH') {
            $ok = array_diff(array_keys($body), ['sha', 'force']) === [] && is_string($body['sha'] ?? null)
                && preg_match('/^[0-9a-f]{40}$/', $body['sha']) === 1 && is_bool($body['force'] ?? false);
            return $ok ? $fwd(['method' => 'PATCH', 'path' => $p, 'query' => '', 'body' => $body]) : $deny('ref_update_not_allowed');
        }
        return $fwd(['method' => 'DELETE', 'path' => $p, 'query' => '']);
    }
    return $deny($method === 'GET' ? 'path_not_allowed' : 'method_or_path_not_allowed');
}

/** The Accept header for upstream, from the browser's value but only one of three known ones. */
function sc_gh_accept(): string
{
    $a = strtolower(trim(sc_header_in('Accept')));
    if (str_contains($a, 'application/vnd.github.raw')) {
        return 'application/vnd.github.raw+json';
    }
    return 'application/vnd.github+json';
}

// ---- forwarding ------------------------------------------------------------------------------------------------------

/** Fixed, generic bodies for upstream failures: GitHub's own text is never passed on for REST errors. */
function sc_gh_error_status(int $upstream): int
{
    return match (true) {
        in_array($upstream, [400, 404, 405, 409, 422], true) => $upstream,
        in_array($upstream, [401, 403], true) => 502, // our credential problem, not the editor's: never a sign-out signal
        $upstream === 429 => 429,
        default => 502,
    };
}

function sc_gh_error_message(int $status): string
{
    return match ($status) {
        400 => 'Bad request.', 404 => 'Not found.', 405 => 'Method not allowed.', 409 => 'Conflict.', 422 => 'Unprocessable.',
        429 => 'Rate limited. Try again shortly.', default => 'The content service could not complete the request.',
    };
}

/** The small set of upstream headers that may reach the browser. */
function sc_gh_safe_headers(array $h): array
{
    $out = [];
    foreach (['x-ratelimit-remaining', 'x-ratelimit-reset', 'retry-after'] as $k) {
        if (isset($h[$k]) && preg_match('/^[0-9]{1,12}$/', $h[$k]) === 1) {
            $out[$k === 'retry-after' ? 'Retry-After' : implode('-', array_map('ucfirst', explode('-', $k)))] = $h[$k];
        }
    }
    return $out;
}

function sc_gh_upstream_headers(string $token, string $accept, bool $hasBody): array
{
    $h = [
        'Authorization' => 'Bearer ' . $token,
        'Accept' => $accept,
        'User-Agent' => 'SymplyCity-CMS-Proxy',
        'X-GitHub-Api-Version' => '2022-11-28',
    ];
    if ($hasBody) {
        $h['Content-Type'] = 'application/json';
    }
    return $h;
}

function sc_gh_user_profile(): array
{
    return [
        'id' => 117, 'login' => sc_cfg('username'), 'name' => sc_cfg('username'), 'email' => null,
        'avatar_url' => '/favicon.svg', 'html_url' => 'https://' . sc_cfg('host') . '/', 'type' => 'User',
    ];
}

/** Runs one routed REST request and sends the answer. */
function sc_gh_forward(array $route): never
{
    $token = sc_gh_token();
    if ($token === null) {
        sc_log('proxy_no_credentials');
        sc_json(502, ['message' => sc_gh_error_message(502)]);
    }
    $special = $route['special'];
    if (is_string($special) && str_starts_with($special, 'merge:')) {
        // Publishing may only merge the CMS's own branches into the configured branch.
        $pr = sc_http('GET', sc_cfg('upstream') . '/repos/' . sc_cfg('owner') . '/' . sc_cfg('repo') . '/pulls/' . substr($special, 6), sc_gh_upstream_headers($token, 'application/vnd.github+json', false), null, 30, 1048576);
        $j = $pr['status'] === 200 ? json_decode($pr['body'], true) : null;
        $headOk = is_array($j) && is_string($j['head']['ref'] ?? null) && sc_gql_branch_ok($j['head']['ref'])
            && ($j['head']['repo']['full_name'] ?? null) === sc_cfg('owner') . '/' . sc_cfg('repo')
            && ($j['base']['ref'] ?? null) === sc_cfg('branch');
        if (!$headOk) {
            sc_log('merge_not_cms_branch');
            sc_json(403, ['message' => 'Not allowed.']);
        }
    }
    $url = sc_cfg('upstream') . $route['path'] . ($route['query'] !== '' ? '?' . $route['query'] : '');
    $payload = $route['body'] === null ? null : (string) json_encode($route['body'], JSON_UNESCAPED_SLASHES);
    $res = sc_http($route['method'], $url, sc_gh_upstream_headers($token, $route['accept'], $payload !== null), $payload, 60, SC_GH_RESPONSE_MAX);
    if ($res['status'] < 200 || $res['status'] > 299) {
        $st = sc_gh_error_status($res['status']);
        sc_log($res['status'] === 0 ? 'upstream_unreachable' : 'upstream_error');
        sc_json($st, ['message' => sc_gh_error_message($st)], sc_gh_safe_headers($res['headers']));
    }
    if ($special === 'repo') {
        $j = json_decode($res['body'], true);
        if (!is_array($j)) {
            sc_json(502, ['message' => sc_gh_error_message(502)]);
        }
        // Subset only, plus the permissions the editor has through this proxy (the installation can write; see OWNER-LOGIN.md).
        sc_json(200, [
            'name' => $j['name'] ?? null, 'full_name' => $j['full_name'] ?? null, 'private' => (bool) ($j['private'] ?? true),
            'default_branch' => $j['default_branch'] ?? null, 'allow_forking' => false,
            'owner' => ['login' => $j['owner']['login'] ?? null, 'type' => $j['owner']['type'] ?? 'User'],
            'permissions' => ['admin' => false, 'maintain' => false, 'push' => true, 'triage' => true, 'pull' => true],
        ], sc_gh_safe_headers($res['headers']));
    }
    $ct = strtolower($res['headers']['content-type'] ?? '');
    $type = str_contains($ct, 'json') ? 'application/json; charset=utf-8' : (str_starts_with($ct, 'text/') ? 'text/plain; charset=utf-8' : 'application/octet-stream');
    sc_send($res['status'] === 204 ? 204 : $res['status'], $res['status'] === 204 ? '' : $res['body'], $type, sc_gh_safe_headers($res['headers']));
}

/** Validates, forwards and filters one GraphQL request body. */
function sc_gh_graphql(string $raw): never
{
    $body = json_decode($raw, true);
    $v = sc_gql_validate($body);
    if (!$v['ok']) {
        sc_log($v['code']);
        sc_json(403, ['message' => 'Not allowed.']);
    }
    $token = sc_gh_token();
    if ($token === null) {
        sc_log('proxy_no_credentials');
        sc_json(502, ['message' => sc_gh_error_message(502)]);
    }
    $send = ['query' => $body['query'], 'variables' => (object) ($body['variables'] ?? [])];
    $res = sc_http('POST', sc_cfg('upstream') . '/graphql', sc_gh_upstream_headers($token, 'application/json', true), (string) json_encode($send, JSON_UNESCAPED_SLASHES), 120, SC_GH_RESPONSE_MAX);
    $j = $res['status'] === 200 ? json_decode($res['body'], true) : null;
    if (!is_array($j)) {
        $st = $res['status'] === 0 ? 502 : sc_gh_error_status($res['status']);
        sc_log($res['status'] === 0 ? 'upstream_unreachable' : 'upstream_error');
        sc_json($st, ['message' => sc_gh_error_message($st)], sc_gh_safe_headers($res['headers']));
    }
    // Only data and a trimmed errors list go back. Error entries keep message, type and path: Sveltia reads them (for example the
    // "already exists" and STALE_DATA cases).
    $out = [];
    if (array_key_exists('data', $j)) {
        $out['data'] = $j['data'];
    }
    if (is_array($j['errors'] ?? null)) {
        $out['errors'] = [];
        foreach (array_slice($j['errors'], 0, 20) as $e) {
            if (is_array($e)) {
                $out['errors'][] = [
                    'message' => is_string($e['message'] ?? null) ? substr($e['message'], 0, 300) : 'Error.',
                    'type' => is_string($e['type'] ?? null) ? substr($e['type'], 0, 60) : null,
                    'path' => is_array($e['path'] ?? null) ? array_slice($e['path'], 0, 6) : null,
                ];
            }
        }
    }
    sc_json(200, $out, sc_gh_safe_headers($res['headers']));
}
