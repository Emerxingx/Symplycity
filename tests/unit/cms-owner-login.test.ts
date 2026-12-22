// Static guards for the CMS owner login and GitHub proxy (#117). The behaviour is tested by tests/php/run.php (CI job cms-owner-php).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CMS_CSP,
  HTACCESS,
  INDEX_HTML,
  OWNER_ASSETS,
  SERVER_FILES,
  main,
} from '../../scripts/build-cms.mjs';

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) =>
    statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)],
  );
const phpFiles = walk('cms/server').filter((f) => f.endsWith('.php'));
const php = phpFiles.map((f) => [f, readFileSync(f, 'utf8')] as const);

describe('owner login: source guards', () => {
  it('keeps the PHP CSP constant equal to the build CSP', () => {
    const core = readFileSync('cms/server/lib/_core.php', 'utf8');
    expect(core).toContain(`const SC_CMS_CSP = "${CMS_CSP}";`);
  });
  it('never logs or echoes a secret-named variable', () => {
    for (const [f, src] of php) {
      for (const m of src.matchAll(/(?:error_log|sc_log|var_dump|print_r|echo)\s*\(([^;]*)\)/g))
        expect(m[1], f).not.toMatch(/\$(token|secret|password|pass|hash|key|jwt|pem)\b/i);
    }
  });
  it('has no CORS wildcard, postMessage wildcard, hard-coded credential or upstream error echo', () => {
    for (const [f, src] of php) {
      expect(src, f).not.toMatch(/Access-Control-Allow-Origin/i);
      expect(src, f).not.toMatch(
        /ghp_|github_pat_|ghs_[A-Za-z0-9]{10}|BEGIN (RSA )?PRIVATE KEY-----\s*MI/,
      );
      expect(src, f).not.toMatch(/sc_json\([^;]*\$res\['body'\]/);
    }
    for (const f of ['cms/assets/owner-session.js', 'cms/assets/owner-clear.js'])
      expect(readFileSync(f, 'utf8')).not.toMatch(/postMessage\s*\(/);
  });
  it('reads private files only from the account home via sc_read_private, never from the web root', () => {
    const core = readFileSync('cms/server/lib/_core.php', 'utf8');
    expect(core).toContain('sc_path_is_private');
    expect(core).toContain("'public_html'");
  });
  it('uses a session cookie with __Host-, HttpOnly, Secure and SameSite=Strict', () => {
    const core = readFileSync('cms/server/lib/_core.php', 'utf8');
    expect(core).toContain("'__Host-sc_cms'");
    expect(core).toMatch(/'secure' => true,\s*'httponly' => true,\s*'samesite' => 'Strict'/);
  });
  it('clears the placeholder user, IndexedDB and Cache Storage on logout, refusal and sign-in', () => {
    const clear = readFileSync('cms/assets/owner-clear.js', 'utf8');
    expect(clear).toMatch(/removeItem/);
    expect(clear).toMatch(/deleteDatabase/);
    expect(clear).toMatch(/caches\.delete/);
    const session = readFileSync('cms/assets/owner-session.js', 'utf8');
    expect(session).toContain('scClearLocal');
    expect(session).toContain("'/auth/logout'");
    expect(readFileSync('cms/server/lib/_pages.php', 'utf8')).toContain('/owner-clear-run.js');
  });
  it('shows no provider UI strings in the shell, login page or config', () => {
    const shell =
      INDEX_HTML +
      readFileSync('cms/server/lib/_pages.php', 'utf8') +
      readFileSync('cms/assets/login.css', 'utf8');
    expect(shell).not.toMatch(/Sign in with GitHub|Access Token|oauth/i);
  });
  it('runs PHP only for the named entry points and denies the libraries', () => {
    expect(HTACCESS).toContain('FilesMatch "^(index|login|logout)\\.php$"');
    expect(HTACCESS).toContain('PassengerEnabled off');
    expect(readFileSync('cms/server/lib/.htaccess', 'utf8')).toContain('Require all denied');
  });
  it('keeps secrets and the setup script out of workflows and sync scripts', () => {
    for (const f of ['.github/workflows/deploy-cms.yml', 'scripts/cms-sync.sh'])
      expect(readFileSync(f, 'utf8')).not.toMatch(
        /symplycity-cms-(owner|github|state)|\.pem|setup-owner/,
      );
  });
});

describe('owner login: build output', () => {
  it('ships exactly the allowlisted server files and no secret, state or private file', async () => {
    const out = join(
      process.env.TMPDIR ?? 'node_modules/.cache',
      `owner-login-build-${process.pid}`,
    );
    await main(out);
    try {
      const files = walk(out).map((f) => f.slice(out.length + 1).replace(/\\/g, '/'));
      for (const f of [...SERVER_FILES, ...OWNER_ASSETS, 'app.html', 'index.html'])
        expect(files).toContain(f);
      expect(files.filter((f) => /\.php$/.test(f)).sort()).toEqual(
        SERVER_FILES.filter((f) => f.endsWith('.php')).sort(),
      );
      expect(
        files.filter(
          (f) =>
            /\.(pem|key)$|symplycity-cms|\.json$.*state|password|secret/i.test(f) &&
            !/^fonts\//.test(f),
        ),
      ).toEqual([]);
      const text = files
        .filter((f) => /\.(html|js|css|yml|php)$/.test(f) && !/^(sveltia-cms|chunks)/.test(f))
        .map((f) => readFileSync(join(out, f), 'utf8'))
        .join('\n');
      expect(text).not.toMatch(/Sign in with GitHub|Access Token/i);
      expect(readFileSync(join(out, 'index.html'), 'utf8')).not.toContain('sveltia');
      expect(readFileSync(join(out, 'app.html'), 'utf8')).toContain('__SC_CSRF__');
      expect(existsSync(join(out, 'lib', '.htaccess'))).toBe(true);
    } finally {
      execFileSync(process.execPath, [
        '-e',
        `require('fs').rmSync(${JSON.stringify(out)},{recursive:true,force:true})`,
      ]);
    }
  }, 120000);
});
