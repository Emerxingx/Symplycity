<?php
// Loads every library in a fixed order. Included by the four entry points, the CLI setup script and the tests.
declare(strict_types=1);

if (!defined('SC_CMS')) {
    http_response_code(404);
    exit;
}

foreach (['_core', '_auth', '_pages', '_gql', '_github', '_handlers'] as $sc_lib) {
    require_once __DIR__ . '/' . $sc_lib . '.php';
}
