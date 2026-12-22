<?php
// /auth/index.php: GET starts the GitHub sign-in (popup), POST renews a token (Sveltia's refresh call).
// See docs/cms/GITHUB-LOGIN.md. All logic is in _lib.php.
declare(strict_types=1);
define('SYMPLY_CMS_AUTH', true);
require __DIR__ . '/_lib.php';

cms_auth_emit(cms_auth_handle(cms_auth_env_from_globals(), 'index'));
