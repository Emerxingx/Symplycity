// A stand-in for lftp that works on a local folder (FAKE_REMOTE), so the CMS sync script can be rehearsed offline.
// Understands: set/open (ignored), mkdir -p <dir>, mirror [--reverse] [--exclude-glob X]... <src> <dest>. FAKE_FAIL=<n> fails the nth mirror.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const remote = process.env.FAKE_REMOTE;
const script = process.argv[process.argv.indexOf('-c') + 1];
let mirrors = 0;
for (const raw of script.split(';')) {
  const t = raw.trim().split(/\s+/);
  if (t[0] === 'mkdir') mkdirSync(join(remote, t.at(-1)), { recursive: true });
  if (t[0] !== 'mirror') continue;
  mirrors += 1;
  if (Number(process.env.FAKE_FAIL) === mirrors) {
    console.error('fake lftp: mirror failed');
    process.exit(1);
  }
  const reverse = t.includes('--reverse');
  const excl = [];
  const pos = [];
  for (let i = 1; i < t.length; i++) {
    if (t[i] === '--exclude-glob') excl.push(t[++i].replace(/\/$/, ''));
    else if (!t[i].startsWith('--')) pos.push(t[i]);
  }
  const [src, dest] = pos;
  const from = reverse ? src : join(remote, src);
  const to = reverse ? join(remote, dest) : dest;
  if (!existsSync(from)) {
    console.error('fake lftp: no such folder ' + src);
    process.exit(1);
  }
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (excl.includes(name)) continue;
    cpSync(join(from, name), join(to, name), {
      recursive: statSync(join(from, name)).isDirectory(),
    });
  }
}
