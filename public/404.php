<?php
// Serves the built 404 page with a real 404 status. The host answered a bare 13-byte "404 Not Found" instead of ErrorDocument /404.html
// (SC-LIVE-92); a script that sets the status itself and sends the page body is not replaced by that server-wide error text.
// Reached only through the RewriteRule for missing paths in .htaccess; never linked, never indexed (the page carries noindex).
declare(strict_types=1);

http_response_code(404);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
$page = __DIR__ . '/404.html';
if (is_file($page) && is_readable($page)) {
    readfile($page);
} else {
    echo '<!doctype html><meta charset="utf-8"><title>Page not found | SymplyCity</title><h1>Page not found</h1>';
}
