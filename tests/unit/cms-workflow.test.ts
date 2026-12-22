// The CMS-only deploy workflow, its sync script and its smoke check (SC-CMS-HOST-2311, -REDIRECT-2313, SC-CMS-PR-PREP-2332). Offline:
// the workflow is parsed as text, scripts/cms-sync.sh runs against a fake lftp working on a local folder, the smoke check runs on fake responses.
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { HTACCESS } from '../../scripts/build-cms.mjs';
import { smokeCms } from '../../scripts/smoke-cms.mjs';

const wf = readFileSync('.github/workflows/deploy-cms.yml', 'utf8');
const sh = readFileSync('scripts/cms-sync.sh', 'utf8');
const repo = resolve('.').replace(/\\/g, '/');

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
    for (const text of [wf, sh]) {
      expect(text).not.toMatch(/--delete|rm -rf \.\/|\brmdir\b|rm -rf \/|mirror[^\n]*\s-e\b/);
      expect(text).not.toMatch(/deploy@symplycity\.com|staging\.symplycity/);
    }
    expect(sh).toContain('set ssl:verify-certificate true');
    expect(sh).toContain('set cmd:fail-exit true');
    expect(sh).not.toContain('fail-exit false');
    expect(wf).toContain('permissions:\n  contents: read');
  });
  it('excludes the host-owned folders and the backups from every read', () => {
    for (const x of ['.well-known/', 'cgi-bin/', '.ftpquota', '.backups/'])
      expect(sh).toContain(`--exclude-glob ${x}`);
  });
  it('backs up before it uploads and checks the backup is not served by the web', () => {
    expect(wf.indexOf('Back up the current files')).toBeLessThan(wf.indexOf('Upload over FTPS'));
    expect(wf.indexOf('not readable from the web')).toBeLessThan(wf.indexOf('Upload over FTPS'));
    expect(sh).toContain('Require all denied');
    expect(wf).toMatch(/403\|404/);
  });
  it('holds no password or token in either file', () => {
    for (const text of [wf, sh])
      expect(text).not.toMatch(/ghp_|github_pat_|PASSWORD=[^"$\s]|PASSWORD: [A-Za-z0-9]/);
  });
});

describe('CMS .htaccess is site-specific static handling', () => {
  it('switches Passenger off here, does not inherit parent rewrites, and forces HTTPS on the same host', () => {
    expect(HTACCESS).toContain('PassengerEnabled off');
    // #117: index.php (the front door) first; index.html stays as a static stub so a PHP outage fails closed.
    expect(HTACCESS).toContain('DirectoryIndex index.php index.html');
    expect(HTACCESS).toContain('RewriteBase /');
    expect(HTACCESS).not.toMatch(/RewriteOptions\s+inherit/i);
    expect(HTACCESS).toContain('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]');
  });
});

// --- rehearsal of scripts/cms-sync.sh on fixtures -------------------------------------------------------------------------------------
const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});
function rig(remoteFiles: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'cms-sync-'));
  dirs.push(root);
  const remote = join(root, 'remote');
  const work = join(root, 'work');
  for (const d of ['.well-known', 'cgi-bin']) mkdirSync(join(remote, d), { recursive: true });
  writeFileSync(join(remote, '.ftpquota'), '1');
  writeFileSync(join(remote, '.well-known', 'keep'), 'host');
  for (const [f, c] of Object.entries(remoteFiles)) writeFileSync(join(remote, f), c);
  mkdirSync(join(work, 'dist-cms'), { recursive: true });
  for (const f of ['index.html', 'config.yml', '.htaccess'])
    writeFileSync(join(work, 'dist-cms', f), `new ${f}`);
  const run = (args: string[], env: Record<string, string> = {}) =>
    spawnSync('bash', [`${repo}/scripts/cms-sync.sh`, ...args], {
      cwd: work,
      encoding: 'utf8',
      env: {
        ...process.env,
        FTP_HOST: 'example.invalid',
        FTP_USER: 'deploy@cms.example.invalid',
        LFTP_PASSWORD: 'fixture-not-a-secret',
        LFTP_BIN: `node ${repo}/tests/fixtures/fake-lftp.mjs`,
        FAKE_REMOTE: remote,
        GITHUB_ENV: join(root, 'env.txt'),
        ...env,
      },
    });
  return { remote, work, run, envFile: join(root, 'env.txt') };
}
const STAMP = '20261221-231500-run123';

describe('cms-sync.sh on fixtures', { timeout: 90_000 }, () => {
  it('first deploy: an empty site folder is backed up as empty, host folders are left alone, the upload adds the admin', () => {
    const r = rig();
    const b = r.run(['backup', STAMP]);
    expect(b.status, b.stderr).toBe(0);
    expect(b.stdout).toContain('first deploy');
    expect(readFileSync(join(r.remote, '.backups', STAMP, 'MANIFEST.txt'), 'utf8')).toContain(
      'files=0',
    );
    expect(readFileSync(join(r.remote, '.backups', '.htaccess'), 'utf8')).toContain(
      'Require all denied',
    );
    expect(existsSync(join(r.remote, '.backups', STAMP, '.well-known'))).toBe(false);
    expect(readFileSync(r.envFile, 'utf8')).toContain('BACKUP_FILES=0');
    const u = r.run(['upload']);
    expect(u.status, u.stderr).toBe(0);
    expect(readFileSync(join(r.remote, 'index.html'), 'utf8')).toBe('new index.html');
    expect(readFileSync(join(r.remote, '.well-known', 'keep'), 'utf8')).toBe('host');
  });
  it('later deploy: the old files are saved, the upload overwrites, nothing else is deleted', () => {
    const r = rig({
      'index.html': 'old',
      'config.yml': 'old',
      '.htaccess': 'old',
      'extra.txt': 'stays',
    });
    expect(r.run(['backup', STAMP]).status).toBe(0);
    expect(readFileSync(join(r.remote, '.backups', STAMP, 'index.html'), 'utf8')).toBe('old');
    expect(r.run(['upload']).status).toBe(0);
    expect(readFileSync(join(r.remote, 'index.html'), 'utf8')).toBe('new index.html');
    expect(readFileSync(join(r.remote, 'extra.txt'), 'utf8')).toBe('stays');
    expect(readdirSync(join(r.remote, '.backups', STAMP))).toContain('MANIFEST.txt');
  });
  it('a failed backup read stops the job before anything is uploaded', () => {
    const r = rig({ 'index.html': 'old' });
    const b = r.run(['backup', STAMP], { FAKE_FAIL: '1' });
    expect(b.status).not.toBe(0);
    expect(readFileSync(join(r.remote, 'index.html'), 'utf8')).toBe('old');
    expect(existsSync(join(r.remote, '.backups'))).toBe(false);
  });
  it('rolls back: restore validates the backup, then puts the old files back', () => {
    const r = rig({ 'index.html': 'old', 'config.yml': 'old', '.htaccess': 'old' });
    r.run(['backup', STAMP]);
    r.run(['upload']);
    expect(readFileSync(join(r.remote, 'index.html'), 'utf8')).toBe('new index.html');
    const x = r.run(['restore', STAMP]);
    expect(x.status, x.stderr).toBe(0);
    expect(readFileSync(join(r.remote, 'index.html'), 'utf8')).toBe('old');
    expect(readFileSync(join(r.remote, '.well-known', 'keep'), 'utf8')).toBe('host');
  });
  it('restore refuses a missing, empty (first-deploy) or incomplete backup, and changes nothing', () => {
    const empty = rig();
    empty.run(['backup', STAMP]);
    empty.run(['upload']);
    const e = empty.run(['restore', STAMP]);
    expect(e.status).not.toBe(0);
    expect(e.stderr).toContain('nothing to restore');
    expect(readFileSync(join(empty.remote, 'index.html'), 'utf8')).toBe('new index.html');

    const missing = rig({ 'index.html': 'old', 'config.yml': 'old', '.htaccess': 'old' });
    expect(missing.run(['restore', '20260101-000000-run1']).status).not.toBe(0);

    const partial = rig({ 'index.html': 'old', 'config.yml': 'old', '.htaccess': 'old' });
    partial.run(['backup', STAMP]);
    rmSync(join(partial.remote, '.backups', STAMP, 'config.yml'));
    partial.run(['upload']);
    const p = partial.run(['restore', STAMP]);
    expect(p.status).not.toBe(0);
    expect(p.stderr).toContain('incomplete');
    expect(readFileSync(join(partial.remote, 'index.html'), 'utf8')).toBe('new index.html');
  });
  it('restore refuses a backup whose file contents were altered after it was saved', () => {
    const r = rig({ 'index.html': 'old', 'config.yml': 'old', '.htaccess': 'old' });
    r.run(['backup', STAMP]);
    writeFileSync(join(r.remote, '.backups', STAMP, 'index.html'), 'tampered');
    r.run(['upload']);
    const x = r.run(['restore', STAMP]);
    expect(x.status).not.toBe(0);
    expect(x.stderr).toContain('checksums differ');
    expect(readFileSync(join(r.remote, 'index.html'), 'utf8')).toBe('new index.html');
  });
  it('rejects a backup name that is not a stamp, and a missing password', () => {
    const r = rig();
    expect(r.run(['restore', '../..']).status).not.toBe(0);
    expect(r.run(['backup', 'x']).status).not.toBe(0);
    expect(r.run(['upload'], { LFTP_PASSWORD: '' }).status).not.toBe(0);
  });
});

// --- smoke check -------------------------------------------------------------------------------------------------------------------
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
    const out = await smokeCms({ origin: 'https://cms.symplycity.com', fetchFn: bad });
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
  it('the command line treats a missing --sha as none, never argv[0]', () => {
    const noOrigin = spawnSync('node', ['scripts/smoke-cms.mjs'], { encoding: 'utf8' });
    expect(noOrigin.status).toBe(2);
    const src = readFileSync('scripts/smoke-cms.mjs', 'utf8');
    expect(src).toContain('i === -1 ? undefined : process.argv[i + 1]');
  });
});
