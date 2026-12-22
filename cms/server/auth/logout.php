<?php
// Entry point (issue #117): all logic is in lib/_handlers.php.
declare(strict_types=1);

define('SC_CMS', true);
require __DIR__ . '/../lib/_boot.php';
sc_handle_logout();
