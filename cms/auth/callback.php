<?php
// /auth/callback (rewritten to this file): GitHub's redirect target. See docs/cms/GITHUB-LOGIN.md.
declare(strict_types=1);
define('SYMPLY_CMS_AUTH', true);
require __DIR__ . '/_lib.php';

cms_auth_emit(cms_auth_handle(cms_auth_env_from_globals(), 'callback'));
