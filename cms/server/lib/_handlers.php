<?php
// Request handlers for the four entry points (issue #117). The entry files only load the libraries and call one of these, which
// lets the offline tests drive every path (each ends in sc_send(), which a test harness receives as an SC_Response).
declare(strict_types=1);

if (!defined('SC_CMS')) {
    http_response_code(404);
    exit;
}

function sc_post(string $key): string
{
    $override = sc_test('post');
    if (is_array($override)) {
        return (string) ($override[$key] ?? '');
    }
    $v = $_POST[$key] ?? '';
    return is_string($v) ? $v : '';
}

function sc_login_cookie(string $value, int $expires): array
{
    return ['name' => SC_COOKIE_LOGIN, 'value' => $value, 'expires' => $expires];
}

/** The sign-in page with a fresh double-submit token (cookie + hidden field). */
function sc_show_login(int $status = 200, string $error = '', array $extra = []): never
{
    $csrf = bin2hex(random_bytes(32));
    sc_html($status, sc_login_page($csrf, $error), $extra, [sc_login_cookie($csrf, sc_now() + 1800)]);
}

/** GET /: the admin for a signed-in editor, otherwise the sign-in page. Sveltia's own sign-in screen is never the front door. */
function sc_handle_front(): never
{
    sc_boot();
    if (!in_array(sc_method(), ['GET', 'HEAD'], true)) {
        sc_json(405, ['message' => 'Method not allowed.'], ['Allow' => 'GET, HEAD']);
    }
    $session = sc_require_session();
    if ($session === null) {
        sc_show_login();
    }
    $page = sc_admin_page($session['csrf']);
    if ($page === null) {
        sc_json(503, ['message' => 'The admin is not available.']);
    }
    sc_html(200, $page);
}

/** POST /auth/login. */
function sc_handle_login(): never
{
    sc_boot();
    if (sc_method() !== 'POST') {
        sc_redirect('/');
    }
    $cookie = sc_cookie_in(SC_COOKIE_LOGIN);
    $given = sc_post('csrf');
    $type = strtolower(explode(';', sc_header_in('Content-Type'))[0]);
    if (!sc_same_origin() || ($type !== 'application/x-www-form-urlencoded' && !defined('SC_CMS_TEST'))
        || !sc_valid_token($cookie) || !sc_valid_token($given) || !hash_equals($cookie, $given)) {
        sc_log('login_csrf_rejected');
        sc_show_login(403, 'This sign-in page expired. Please try again.');
    }
    $username = sc_post('username');
    $password = sc_post('password');
    if ($username === '' || $password === '' || strlen($username) > 64 || strlen($password) > 1024) {
        sc_show_login(400, 'Enter your login ID and password.');
    }
    // A session cookie sent with the sign-in is dead the moment a new one is issued (session fixation).
    $old = sc_cookie_in(SC_COOKIE_SESSION);
    if (sc_valid_token($old)) {
        sc_session_destroy($old);
    }
    $r = sc_login($username, $password, sc_client_ip());
    if (!$r['ok']) {
        if ($r['status'] === 429) {
            sc_show_login(429, 'Too many attempts. Wait a few minutes and try again.', ['Retry-After' => (string) max(1, $r['wait'])]);
        }
        if ($r['status'] === 503) {
            sc_show_login(503, 'Sign-in is not available right now.');
        }
        sc_show_login(401, 'Sign-in failed. Check your login ID and password.');
    }
    [$id] = $r['session'];
    sc_redirect('/', [sc_session_cookie($id, sc_now() + SC_SESSION_ABSOLUTE), sc_login_cookie('', 1)]);
}

/** POST /auth/logout: ends the server session and clears the cookie. */
function sc_handle_logout(): never
{
    sc_boot();
    if (sc_method() !== 'POST') {
        sc_json(405, ['message' => 'Method not allowed.'], ['Allow' => 'POST']);
    }
    $session = sc_require_session();
    if ($session !== null) {
        $token = sc_header_in('X-CSRF-Token') !== '' ? sc_header_in('X-CSRF-Token') : sc_post('csrf');
        if (!sc_same_origin() || !sc_csrf_ok($session, $token)) {
            sc_log('logout_csrf_rejected');
            sc_json(403, ['message' => 'Not allowed.']);
        }
        sc_session_destroy($session['id']);
        sc_log('logout');
    }
    sc_redirect('/', [sc_session_cookie('', 1)]);
}

/** /api/v3/* and /api/graphql: the restricted GitHub proxy. */
function sc_handle_api(): never
{
    sc_boot();
    $session = sc_require_session();
    if ($session === null) {
        sc_log('proxy_no_session');
        sc_json(401, ['message' => 'Sign in required.']);
    }
    $method = sc_method();
    if (!in_array($method, ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], true)) {
        sc_log('proxy_method_denied');
        sc_json(403, ['message' => 'Not allowed.']);
    }
    $site = sc_header_in('Sec-Fetch-Site');
    if ($site !== '' && $site !== 'same-origin') {
        sc_log('proxy_cross_site');
        sc_json(403, ['message' => 'Not allowed.']);
    }
    if ($method !== 'GET') {
        if (!sc_same_origin() || !sc_csrf_ok($session, sc_header_in('X-CSRF-Token'))) {
            sc_log('proxy_csrf_rejected');
            sc_json(403, ['message' => 'Not allowed.']);
        }
    }
    $uri = (string) sc_test('uri', $_SERVER['REQUEST_URI'] ?? '');
    $isGraphql = $uri === '/api/graphql';
    $max = $isGraphql ? SC_GH_GQL_BODY_MAX : SC_GH_REST_BODY_MAX;
    $raw = $method === 'GET' || $method === 'DELETE' ? '' : sc_body($max);
    if ($raw === null) {
        sc_log('proxy_body_too_large');
        sc_json(413, ['message' => 'Too large.']);
    }
    if ($isGraphql) {
        if ($method !== 'POST') {
            sc_log('proxy_method_denied');
            sc_json(403, ['message' => 'Not allowed.']);
        }
        sc_gh_graphql($raw);
    }
    $route = sc_gh_route($method, $uri, $raw === '' ? null : $raw);
    if ($route['kind'] === 'deny') {
        sc_log('proxy_deny_' . $route['code']);
        sc_json(403, ['message' => 'Not allowed.']);
    }
    if ($route['kind'] === 'user') {
        sc_json(200, sc_gh_user_profile());
    }
    sc_gh_forward($route);
}
