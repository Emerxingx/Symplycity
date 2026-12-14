// Gate: no dev or preview server may be left running (handoff §1.2, §7.6).
// Lists anything listening on the Astro ports (4321-4330) or Netlify Dev (8888) and
// exits 1 if it finds one. It never kills anything: stop only what you started.
import { execFileSync } from 'node:child_process';

const PORTS = new Set([...Array.from({ length: 10 }, (_, i) => 4321 + i), 8888]);

function listenersWindows() {
  const out = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
  const found = [];
  for (const line of out.split(/\r?\n/)) {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 5 || cols[3] !== 'LISTENING') continue;
    const port = Number(cols[1]?.split(':').pop());
    if (PORTS.has(port)) found.push({ port, pid: Number(cols[4]) });
  }
  return found;
}

function listenersPosix() {
  let out;
  try {
    out = execFileSync('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-Fpn'], { encoding: 'utf8' });
  } catch (err) {
    if (err.status === 1) return []; // lsof exits 1 when nothing matches
    throw err;
  }
  const found = [];
  let pid = 0;
  for (const line of out.split('\n')) {
    if (line.startsWith('p')) pid = Number(line.slice(1));
    if (line.startsWith('n')) {
      const port = Number(line.split(':').pop());
      if (PORTS.has(port)) found.push({ port, pid });
    }
  }
  return found;
}

function processName(pid) {
  try {
    if (process.platform === 'win32') {
      const csv = execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
      });
      return csv.split(',')[0]?.replaceAll('"', '').trim() || '?';
    }
    return execFileSync('ps', ['-p', String(pid), '-o', 'comm='], { encoding: 'utf8' }).trim();
  } catch {
    return '?';
  }
}

const seen = new Map();
for (const l of process.platform === 'win32' ? listenersWindows() : listenersPosix()) {
  seen.set(`${l.port}/${l.pid}`, l);
}

if (seen.size === 0) {
  console.log('✔ No server listening on 4321-4330 or 8888.');
} else {
  console.error('✖ A server is still running. Stop the one you started (by its PID) and re-run:');
  for (const { port, pid } of seen.values()) {
    console.error(`  port ${port}  pid ${pid}  ${processName(pid)}`);
  }
  process.exit(1);
}
