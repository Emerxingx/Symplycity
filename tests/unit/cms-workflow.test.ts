// The CMS-only deploy workflow and its smoke check (SC-CMS-HOST-2311 / SC-CMS-HOST-REDIRECT-2313). Offline: the workflow is parsed as text,
// the smoke check runs against fake responses, the generated .htaccess is read from the build script.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { smokeCms } from '../../scripts/smoke-cms.mjs';
import { HTACCESS } from '../../scripts/build-cms.mjs';

const wf = readFileSync('.github/workflows/deploy-cms.yml', 'utf8');

describe('deploy-cms workflow', () => {
  it('is manual only, from main, through the cms environment, with one secret', () => {
    expect(wf).toMatch(/^on:\n {2}workflow_dispatch:/m);
    expect(wf).not.toMatch(/^ {2}(push|schedule|pull_request):/m);
    expect(wf).toContain('environment: cms');
    expect(wf).toContain('refs/heads/main');
    expect(new Set([...wf.matchAll(/secrets\.([A-Z_]+)/g)].map((m) => m[1]))).toEqual(
      new Set(['CMS_FTP_PASSWORD']),
    );
  });
  it('pins every action to a full commit SHA and uses no other action', () => {
    const uses = [...wf.matchAll(/uses: (\S+)/g)].map((m) => m[1]!);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u, u).toMatch(/^actions\/[a-z-]+@[0-9a-f]{40}$/);
  });
  it('writes only to the cms account, never deletes, never touches the parent site', () => {
    expect(wf).toContain('FTP_USER: deploy@cms.symplycity.com');
    expect(wf).not.toMatch(/--delete|rm -rf|-delete|\brmdir\b/);
    expect(wf).not.toMatch(/deploy@symplycity\.com|staging\.symplycity/);
    expect(wf).toContain('set ssl:verify-certificate true');
    expect(wf).toContain('permissions:\n  contents: read');
  });
  it('backs up before it uploads, and the backup folder is denied to the web', () => {
    expect(wf.indexOf('Back up the current files')).toBeLessThan(wf.indexOf('Upload over FTPS'));
    expect(wf).toContain('Require all denied');
    expect(wf).toContain('--exclude-glob .backups/');
  });
  it('holds no password or token in the file', () => {
    expect(wf).not.toMatch(/ghp_|github_pat_|PASSWORD:\s*(?!\$\{\{)\S/);
  });
});

describe('CMS .htaccess is site-specific static handling', () => {
  it('switches Passenger off here, does not inherit parent rewrites, and forces HTTPS on the same host', () => {
    expect(HTACCESS).toContain('PassengerEnabled off');
    expect(HTACCESS).toContain('DirectoryIndex index.html');
    expect(HTACCESS).toContain('RewriteBase /');
    expect(HTACCESS).not.toMatch(/RewriteOptions\s+inherit/i);
    expect(HTACCESS).toContain('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]');
  });
});

const res = (status: number, headers: Record<string, string> = {}, body = '') =>
  ({ status, headers: new Headers(headers), text: async () => body }) as Response;

const good = (sha = 'abc') =>
  (async (url: string) => {
    const u = new URL(url);
    if (u.protocol === 'http:') return res(301, { location: `https://${u.host}${u.pathname}` });
    if (u.pathname === '/cms-version.json') return res(200, {}, JSON.stringify({ sha }));
    return res(200, {
      'x-robots-tag': 'noindex, nofollow',
      'content-security-policy': "default-src 'self'",
    });
  }) as typeof fetch;

describe('smokeCms', () => {
  it('passes on a correct origin', async () => {
    expect(
      await smokeCms({ origin: 'https://cms.symplycity.com', sha: 'abc', fetchFn: good('abc') }),
    ).toEqual([]);
  });
  it('fails on the repeated folder prefix redirect and on a 500', async () => {
    const bad = (async (url: string) => {
      const u = new URL(url);
      if (u.protocol === 'http:')
        return res(301, { location: 'https://cms.symplycity.com/cms.symplycity.com/' });
      return res(500);
    }) as typeof fetch;
    const out = await smokeCms({ origin: 'https://cms.symplycity.com', sha: '', fetchFn: bad });
    expect(out.join('\n')).toMatch(/repeated folder prefix/);
    expect(out.join('\n')).toMatch(/expected 200, got 500/);
  });
  it('fails when the deployed version is not the commit', async () => {
    const out = await smokeCms({
      origin: 'https://cms.symplycity.com',
      sha: 'abc',
      fetchFn: good('zzz'),
    });
    expect(out.join('\n')).toMatch(/cms-version.json does not show abc/);
  });
});
