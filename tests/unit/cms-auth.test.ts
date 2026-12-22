// Issue #114: Sign in with GitHub on the Sveltia admin. PHP is not installed on every machine that runs this file, so the PHP is
// checked here statically and by tests/php/run.php (run in CI). These tests pin the build output, the config the pinned Sveltia
// 5.8.0 needs, and the headers that make the popup handshake work (COOP) without opening anything else.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cmsConfig } from '../../cms/config.mjs';
import {
  AUTH_CSP,
  AUTH_FILES,
  AUTH_HTACCESS,
  CMS_CSP,
  HTACCESS,
} from '../../scripts/build-cms.mjs';

const php = Object.fromEntries(
  readdirSync('cms/auth')
    .filter((f) => f.endsWith('.php'))
    .map((f) => [f, readFileSync(join('cms/auth', f), 'utf8')]),
);
const lib = php['_lib.php']!;
const SECRET_FILE = '.symplycity-cms-client-secret';

describe('GitHub sign-in: config and headers', () => {
  const { backend } = cmsConfig({ cityIds: ['maple-meadows'] });
  it('points Sveltia at the same-origin endpoint file and keeps the token fallback', () => {
    expect(backend.base_url).toBe('https://cms.symplycity.com');
    expect(backend.auth_endpoint).toBe('auth/index.php'); // a file: no trailing-slash redirect for the refresh POST
    expect(backend.app_id).toBe('Iv23lig06yFK7iSRVKgP');
    expect(backend.auth_methods).toEqual(['oauth', 'token']);
    expect(backend).not.toHaveProperty('auth_type'); // Sveltia rejects pkce for GitHub; the server does PKCE
    expect(JSON.stringify(backend)).not.toMatch(/secret/i);
  });
  it('serves the admin with COOP same-origin-allow-popups, once, and unsets it under auth/', () => {
    expect(HTACCESS.match(/Cross-Origin-Opener-Policy/g)).toHaveLength(1);
    expect(HTACCESS).toContain(
      'Header always set Cross-Origin-Opener-Policy "same-origin-allow-popups"',
    );
    expect(HTACCESS).not.toMatch(/Opener-Policy "same-origin"/);
    expect(AUTH_HTACCESS).toContain('Header always unset Cross-Origin-Opener-Policy');
    expect(AUTH_HTACCESS).not.toMatch(/Header always set Cross-Origin-Opener-Policy/);
  });
  it('keeps everything the admin .htaccess already had', () => {
    for (const keep of [
      'PassengerEnabled off',
      'Options -Indexes',
      'X-Robots-Tag "noindex, nofollow"',
      'Strict-Transport-Security',
      'RewriteCond %{HTTPS} !=on',
    ])
      expect(HTACCESS).toContain(keep);
    expect(CMS_CSP).toContain("connect-src 'self' blob: data: https://api.github.com");
    expect(CMS_CSP).toContain("form-action 'self'");
    expect(CMS_CSP).toContain("frame-ancestors 'none'");
  });
  it('lets PHP run only under auth/: denied everywhere else, two entry points allowed, _lib.php and includes refused', () => {
    expect(HTACCESS).toMatch(/<FilesMatch "\(\\\.php\|\\\.inc\)\$">\s+Require all denied/);
    expect(HTACCESS).toContain('RewriteRule ^auth/callback/?$ auth/callback.php [L]');
    expect(AUTH_HTACCESS).toMatch(
      /<FilesMatch "\^\(index\|callback\)\\\.php\$">\s+Require all granted/,
    );
    expect(AUTH_HTACCESS).toMatch(/<FilesMatch "\^_\|\\\.inc\$">\s+Require all denied/);
    expect(AUTH_HTACCESS).toContain('Options -Indexes');
    expect(AUTH_HTACCESS).toContain(`Content-Security-Policy "${AUTH_CSP}"`);
  });
  it('gives the sign-in pages a static-script-only CSP with no inline script and no other origin', () => {
    expect(AUTH_CSP).toContain("script-src 'self'");
    expect(AUTH_CSP).toContain("default-src 'none'");
    expect(AUTH_CSP).not.toMatch(/unsafe|https?:|\*/);
    expect(lib).not.toMatch(/<script>|<script[^>]*>\s*[^<\s]/); // the page loads /auth/callback.js, nothing inline
  });
  it('ships exactly the sign-in files and never the secret', () => {
    expect([...AUTH_FILES].sort()).toEqual(readdirSync('cms/auth').sort());
    const build = readFileSync('scripts/build-cms.mjs', 'utf8');
    expect(build).not.toContain(SECRET_FILE);
    expect(AUTH_HTACCESS + HTACCESS).not.toContain(SECRET_FILE);
    const wfs = ['deploy-cms.yml', 'deploy.yml', 'ci.yml']
      .map((f) => readFileSync(`.github/workflows/${f}`, 'utf8'))
      .join('\n');
    expect(wfs).not.toContain(SECRET_FILE);
    expect(wfs).not.toMatch(/CLIENT_SECRET|client-secret/i);
    expect(readFileSync('scripts/cms-sync.sh', 'utf8')).not.toContain(SECRET_FILE);
  });
});

describe('GitHub sign-in: the PHP and its popup script, checked statically (PHP unrun here)', () => {
  const all = Object.entries(php);
  it('is strict-typed, guarded against direct includes, and has no closing tag', () => {
    for (const [name, src] of all) {
      expect(src, name).toMatch(/^<\?php\n(\/\/.*\n)*declare\(strict_types=1\);/);
      expect(src, name).not.toContain('?>');
    }
    expect(lib).toContain("if (!defined('SYMPLY_CMS_AUTH'))");
  });
  it('never sends a wildcard CORS header or a wildcard postMessage target', () => {
    for (const [name, src] of [
      ...all,
      ['callback.js', readFileSync('cms/auth/callback.js', 'utf8')],
    ] as [string, string][]) {
      expect(src, name).not.toMatch(/Access-Control-Allow/i);
      expect(src, name).not.toMatch(/postMessage\([^)]*['"]\*['"]/);
    }
    const js = readFileSync('cms/auth/callback.js', 'utf8');
    expect(js).toContain("var ORIGIN = 'https://cms.symplycity.com'");
    expect(js).toMatch(/event\.origin !== ORIGIN/);
    expect(js).toMatch(/event\.source !== opener/);
    expect(js).toContain('opener.postMessage(message, ORIGIN)');
  });
  it('logs only fixed event codes, never a variable that can hold a token, secret, code or verifier', () => {
    for (const [name, src] of all)
      for (const line of src
        .split('\n')
        .filter((l) => /error_log|var_dump|print_r|var_export|printf|syslog/.test(l))) {
        expect(line, name).not.toMatch(
          /\$(token|secret|code|verifier|state|refresh|raw|body|data|res|form)\b/i,
        );
      }
    expect(lib.match(/error_log\(/g)).toHaveLength(1);
    expect(lib).toContain("error_log('symplycity-cms-auth ' . $event)");
    for (const m of lib.matchAll(/cms_auth_log\(\$env, ([^)]*)\)/g))
      expect(m[1]).toMatch(/^'[a-z_]+'( \. \$why)?$/);
  });
  it('reads no user-controlled path and uses no dynamic include', () => {
    for (const [name, src] of all) {
      expect(src, name).not.toMatch(/file_get_contents\(\s*\$/);
      expect(src, name).not.toMatch(/(include|require)(_once)?\s*\(?\s*\$/);
      expect(src, name).not.toMatch(/\b(eval|exec|shell_exec|system|passthru|unserialize)\s*\(/);
      expect(src, name).not.toMatch(/\$_(REQUEST|FILES)\b/);
    }
    expect(lib).toContain("file_get_contents('php://input'");
  });
  it('fixes the app, the redirect and the GitHub endpoints in code, with TLS verified and no redirects followed', () => {
    expect(lib).toContain(
      "const CMS_AUTH_REDIRECT_URI = 'https://cms.symplycity.com/auth/callback'",
    );
    expect(lib).toContain("const CMS_AUTH_CLIENT_ID = 'Iv23lig06yFK7iSRVKgP'");
    expect(lib).toContain("CMS_AUTH_TOKEN_URL = 'https://github.com/login/oauth/access_token'");
    expect(lib).toContain('CURLOPT_SSL_VERIFYPEER => true');
    expect(lib).toContain('CURLOPT_SSL_VERIFYHOST => 2');
    expect(lib).toContain('CURLOPT_FOLLOWLOCATION => false');
    expect(lib).toContain("'code_challenge_method' => 'S256'");
    expect(lib).not.toMatch(/VERIFYPEER => false|VERIFYHOST => (0|false)/);
  });
  it('sets the no-store, nosniff, no-referrer headers and a Host-prefixed Secure HttpOnly Lax cookie', () => {
    for (const h of [
      "'Cache-Control' => 'no-store'",
      "'Pragma' => 'no-cache'",
      "'X-Content-Type-Options' => 'nosniff'",
      "'Referrer-Policy' => 'no-referrer'",
    ])
      expect(lib).toContain(h);
    expect(lib).toContain("const CMS_AUTH_COOKIE = '__Host-sc_cms_auth'");
    expect(lib).toMatch(/Path=\/; Secure; HttpOnly; SameSite=Lax/);
  });
  it('reads the client secret from one fixed file outside the document root and checks it', () => {
    expect(lib).toContain(`const CMS_AUTH_SECRET_FILE = '${SECRET_FILE}'`);
    for (const check of [
      'is_link($path)',
      '!is_file($path)',
      '!is_readable($path)',
      '& 0077',
      'cms_auth_inside($real, $docroot)',
    ])
      expect(lib).toContain(check);
    expect(lib).toContain('hash_hkdf(');
    // The secret only ever goes to GitHub: into the token form, never into a response body, header, cookie or log.
    expect(lib.match(/\$secret/g)!.length).toBeGreaterThan(0);
    expect(lib).not.toMatch(/'body' => [^\n]*\$secret|json_encode\([^\n]*\$secret/);
  });
});
