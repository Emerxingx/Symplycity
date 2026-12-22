<?php
// The two pages the front door can show: the sign-in page and the admin shell (issue #117).
declare(strict_types=1);

if (!defined('SC_CMS')) {
    http_response_code(404);
    exit;
}

function sc_e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** The sign-in page. $error is a fixed message chosen by the caller, never request data. */
function sc_login_page(string $csrf, string $error = ''): string
{
    $alert = $error === '' ? '' : '<p class="alert" role="alert" id="login-error">' . sc_e($error) . '</p>';
    $described = $error === '' ? '' : ' aria-describedby="login-error"';
    return '<!doctype html>
<html lang="en-CA">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Sign in | SymplyCity.com CMS</title>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="stylesheet" href="/brand.css" />
    <link rel="stylesheet" href="/login.css" />
  </head>
  <body class="login">
    <script src="/owner-clear.js"></script>
    <script src="/owner-clear-run.js"></script>
    <main class="card">
      <img class="mark" src="/symplycity-under-one-roof.svg" alt="SymplyCity" width="220" height="60" />
      <h1>SymplyCity.com CMS</h1>
      <p class="lede">Sign in to edit the site.</p>
      ' . $alert . '
      <form method="post" action="/auth/login" autocomplete="on">
        <input type="hidden" name="csrf" value="' . sc_e($csrf) . '" />
        <label for="username">Login ID</label>
        <input id="username" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="64" required' . $described . ' />
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" maxlength="1024" required' . $described . ' />
        <button type="submit">Sign in</button>
      </form>
    </main>
  </body>
</html>
';
}

/** The admin shell: the build's app.html with this session's CSRF token in a meta tag the pre-init script reads. */
function sc_admin_page(string $csrf): ?string
{
    $file = (string) sc_test('app_html', dirname(__DIR__) . '/app.html');
    $tpl = is_file($file) ? file_get_contents($file) : false;
    if (!is_string($tpl) || !str_contains($tpl, '__SC_CSRF__')) {
        sc_log('admin_shell_missing');
        return null;
    }
    return str_replace('__SC_CSRF__', sc_e($csrf), $tpl);
}
