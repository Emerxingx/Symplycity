// Gate: no dev or preview server may be left running (handoff §1.2, §7.6).
// Lists anything listening on the Astro ports (4321-4330) or Netlify Dev (8888) and
// exits 1 if it finds one. It never kills anything: stop only what you started.
// The security gate (S5) imports findListeners() with the wider handoff §7.2 port list.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const DEFAULT_PORTS = [...Array.from({ length: 10 }, (_, i) => 4321 + i), 8888];
// Handoff §7.2 step 3: vercel, astro, vite, storybook, decap, netlify dev, node inspector, vite HMR.
export const GATE_PORTS = [
  ...new Set([3000, ...DEFAULT_PORTS, 5173, 6006, 8080, 8081, 9229, 24678]),
];

function listenersWindows(ports) {
  // No -p filter: `-p tcp` hides IPv6, and `astro dev` often binds only to [::1].
  const out = execFileSync('netstat', ['-ano'], { encoding: 'utf8' });
  const found = [];
  for (const line of out.split(/\r?\n/)) {
    const cols = line.trim().split(/\s+/);
    // A listening TCP row has a remote address ending in :0 (locale-independent).
    if (cols.length < 5 || cols[0] !== 'TCP' || !/:0$/.test(cols[2] ?? '')) continue;
    const port = Number(cols[1]?.split(':').pop());
    if (ports.has(port)) found.push({ port, pid: Number(cols[4]) });
  }
  return found;
}

function listenersPosix(ports) {
  let out;
  try {
    out = execFileSync('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-Fpn'], { encoding: 'utf8' });
  } catch (err) {
    if (err.status === 1) return []; // lsof exits 1 when nothing matches
    if (err.code === 'ENOENT')
      throw new Error('lsof is not installed; cannot check for running servers.', { cause: err });
    throw err;
  }
  const found = [];
  let pid = 0;
  for (const line of out.split('\n')) {
    if (line.startsWith('p')) pid = Number(line.slice(1));
    if (line.startsWith('n')) {
      const port = Number(line.split(':').pop());
      if (ports.has(port)) found.push({ port, pid });
    }
  }
  return found;
}

export function processName(pid) {
  try {
    if (process.platform === 'win32') {
      const csv = execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
      });
      return csv.startsWith('"') ? csv.split(',')[0].replaceAll('"', '').trim() : '?';
    }
    return execFileSync('ps', ['-p', String(pid), '-o', 'comm='], { encoding: 'utf8' }).trim();
  } catch {
    return '?';
  }
}

/** Every distinct {port, pid} listening on one of `ports`. Throws if the OS tool is missing. */
export function findListeners(ports = DEFAULT_PORTS) {
  const set = new Set(ports);
  const seen = new Map();
  for (const l of process.platform === 'win32' ? listenersWindows(set) : listenersPosix(set)) {
    seen.set(`${l.port}/${l.pid}`, l);
  }
  return [...seen.values()];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let found;
  try {
    found = findListeners();
  } catch (err) {
    console.error(`✖ ${err.message}`);
    process.exit(1);
  }
  if (found.length === 0) {
    console.log('✔ No server listening on 4321-4330 or 8888.');
  } else {
    console.error('✖ A server is still running. Stop the one you started (by its PID) and re-run:');
    for (const { port, pid } of found)
      console.error(`  port ${port}  pid ${pid}  ${processName(pid)}`);
    process.exit(1);
  }
}
