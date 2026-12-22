<?php
// Owner password setup (issue #117). Run by the owner ON THE SERVER, from a terminal (SSH or cPanel Terminal):
//   php setup-owner.php            create the password (typed twice, hidden)
//   php setup-owner.php --rotate   replace it and end every live session
//   php setup-owner.php --stdin    read ONE line from standard input instead of the terminal (see docs/cms/OWNER-LOGIN.md)
// The password is never an argument, never printed and never logged. The hash goes to a 0600 file in the account home,
// outside every web root. This script refuses to run from the web (lib/.htaccess also denies it).
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

defined('SC_CMS') || define('SC_CMS', true);
require __DIR__ . '/_boot.php';

/** @return array{0:int,1:string} exit code and the one line to print */
function sc_setup(array $argv, $in = null, ?callable $hiddenPrompt = null): array
{
    $rotate = false;
    $stdin = false;
    $home = null;
    foreach (array_slice($argv, 1) as $a) {
        if ($a === '--rotate') {
            $rotate = true;
        } elseif ($a === '--stdin') {
            $stdin = true;
        } elseif (str_starts_with($a, '--home=')) {
            $home = rtrim(substr($a, 7), '/\\');
        } else {
            return [2, 'Unknown option. Use --rotate or --stdin. The password is never an argument.'];
        }
    }
    $home ??= sc_home();
    if ($home === null || $home === '' || !is_dir($home)) {
        return [1, 'Cannot find the account home directory.'];
    }
    $target = $home . '/' . SC_OWNER_FILE;
    if (!sc_path_is_private($target)) {
        return [1, 'Refusing: that location is inside a web root.'];
    }
    if (file_exists($target) && !$rotate) {
        return [1, 'An owner password already exists. Use --rotate to replace it.'];
    }
    if ($rotate && !file_exists($target)) {
        return [1, 'Nothing to rotate: no owner password exists yet.'];
    }
    if ($stdin) {
        $line = fgets($in ?? STDIN);
        $password = $line === false ? '' : rtrim($line, "\r\n");
    } else {
        $prompt = $hiddenPrompt ?? 'sc_prompt_hidden';
        $password = (string) $prompt('New password: ');
        if ($password === '' || $prompt('Repeat the password: ') !== $password) {
            return [1, 'Passwords were empty or did not match. Nothing was saved.'];
        }
    }
    $len = strlen($password);
    if ($len < 14 || $len > 1024 || preg_match('/[\x00-\x1f\x7f]/', $password) === 1 || strcasecmp($password, sc_cfg('username')) === 0) {
        return [1, 'The password must be 14 to 1024 characters with no control characters. Nothing was saved.'];
    }
    $hash = sc_make_hash($password);
    $record = json_encode(['username' => sc_cfg('username'), 'hash' => $hash, 'created' => gmdate('c', sc_now())]);
    unset($password);
    if (!is_string($record) || !sc_write_atomic($target, $record)) {
        return [1, 'Could not write the owner file. Nothing was saved.'];
    }
    if (!sc_is_windows()) {
        @chmod($target, 0600);
        if ((fileperms($target) & 0777) !== 0600) {
            return [1, 'The owner file is not mode 0600. Remove it and fix the folder permissions.'];
        }
    }
    if ($rotate) {
        $dir = $home . '/' . SC_STATE_DIR . '/sessions';
        foreach (glob($dir . '/*.json') ?: [] as $f) {
            @unlink($f);
        }
    }
    return [0, ($rotate ? 'Owner password replaced; every session was ended.' : 'Owner password saved.') . ' Login ID: ' . sc_cfg('username') . '.'];
}

/** Reads a line with echo off: stty on Linux/macOS, a PowerShell secure prompt on Windows. Refuses when it cannot hide typing. */
function sc_prompt_hidden(string $label): string
{
    if (sc_is_windows()) {
        $ps = 'powershell -NoProfile -Command "$s = Read-Host -AsSecureString \'' . str_replace('"', '', $label) . '\'; '
            . '[Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"';
        $out = function_exists('shell_exec') ? @shell_exec($ps) : null;
        if (!is_string($out)) {
            fwrite(STDERR, "Cannot hide typing here. Use --stdin (see docs/cms/OWNER-LOGIN.md).\n");
            exit(1);
        }
        return rtrim($out, "\r\n");
    }
    $out = stream_isatty(STDIN) && function_exists('shell_exec') ? @shell_exec('stty -echo 2>&1; echo $?') : null;
    if (!is_string($out) || trim($out) !== '0') {
        fwrite(STDERR, "Cannot hide typing here. Use --stdin (see docs/cms/OWNER-LOGIN.md).\n");
        exit(1);
    }
    fwrite(STDERR, $label);
    $line = fgets(STDIN);
    @shell_exec('stty echo');
    fwrite(STDERR, "\n");
    return $line === false ? '' : rtrim($line, "\r\n");
}

if (isset($argv[0]) && realpath($argv[0]) === __FILE__) {
    [$code, $msg] = sc_setup($argv);
    fwrite($code === 0 ? STDOUT : STDERR, $msg . "\n");
    exit($code);
}
