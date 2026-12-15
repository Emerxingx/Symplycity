// Starts `astro preview` on the built site, checks the key routes, stops the server it
// started (and only that one), then runs check-servers. Run `npm run build` first.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';

const PORT = 4321;
const BASE = `http://127.0.0.1:${PORT}`;
const PID_FILE = '.run/preview.pid';

// Each route: expected status and, optionally, text the body must contain.
const ROUTES = [
  { path: '/', status: 200, contains: 'Book a Founding Partner call' },
  { path: '/version.json', status: 200, contains: '"sha"' },
  { path: '/maple-meadows/', status: 200, contains: '<h1>Maple Ridge &amp; Pitt Meadows</h1>' },
  { path: '/maple-meadows/advertise/', status: 200, contains: 'Ask us' },
  { path: '/about/', status: 200, contains: 'application/ld+json' },
  { path: '/albion-life/', status: 200, contains: 'PublicationIssue' },
  { path: '/contact/', status: 200, contains: 'rel="canonical"' },
  { path: '/robots.txt', status: 200, contains: 'Disallow: /' },
  { path: '/this-page-does-not-exist/', status: 404, contains: "We couldn't find that page" },
];

if (!existsSync('dist/index.html')) {
  console.error('✖ dist/ is missing. Run `npm run build` first.');
  process.exit(1);
}

// Static checks on every built page first (no server needed); see scripts/dist-audit.mjs.
try {
  execFileSync(process.execPath, ['scripts/dist-audit.mjs'], { stdio: 'inherit' });
} catch {
  console.error('✖ dist audit failed (above). Fix it before the smoke test.');
  process.exit(1);
}

// A server already on the port would answer instead of ours and give a false pass.
try {
  execFileSync(process.execPath, ['scripts/check-servers.mjs'], { stdio: 'inherit' });
} catch {
  console.error('✖ Stop the server above before running the smoke test.');
  process.exit(1);
}

const child = spawn(
  process.execPath,
  ['node_modules/astro/bin/astro.mjs', 'preview', '--host', '127.0.0.1', '--port', String(PORT)],
  { stdio: ['ignore', 'pipe', 'pipe'] },
);
mkdirSync('.run', { recursive: true });
writeFileSync(PID_FILE, String(child.pid));
let log = '';
child.stdout.on('data', (d) => (log += d));
child.stderr.on('data', (d) => (log += d));
const exited = new Promise((r) => child.once('exit', r));
child.on('error', (err) => {
  rmSync(PID_FILE, { force: true });
  console.error(`✖ could not start astro preview: ${err.message}`);
  process.exit(1);
});
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    stop();
    process.exit(1);
  });
}

function stop() {
  if (child.exitCode === null) {
    if (process.platform === 'win32') {
      try {
        execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        /* already gone */
      }
    } else {
      child.kill('SIGTERM');
    }
  }
  rmSync(PID_FILE, { force: true });
}

async function waitUntilUp(ms) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    try {
      await fetch(BASE + '/');
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  return false;
}

let failures = 0;
try {
  if (!(await waitUntilUp(30_000))) throw new Error(`preview did not start:\n${log}`);
  for (const r of ROUTES) {
    const res = await fetch(BASE + r.path, { redirect: 'manual' });
    const body = await res.text();
    const okStatus = res.status === r.status;
    const okBody = !r.contains || body.includes(r.contains);
    const ok = okStatus && okBody;
    if (!ok) failures++;
    console.log(
      `${ok ? '✔' : '✖'} ${r.path}  ${res.status}${okBody ? '' : '  (missing expected text)'}`,
    );
  }
} catch (err) {
  failures++;
  console.error(`✖ ${err.message}`);
} finally {
  stop();
  await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
}

try {
  execFileSync(process.execPath, ['scripts/check-servers.mjs'], { stdio: 'inherit' });
} catch {
  failures++;
}
process.exit(failures ? 1 : 0);
