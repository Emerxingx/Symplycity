// Security gate (S-02; handoff RC3 and Appendix C; security.md §2.4-2.6, rewritten in Node so it
// runs on Windows Git Bash and Linux CI alike).
//   --stage static    S5 (pre) -> S0 -> S1 -> S2 -> S3 -> build -> S4 -> S5 (post)   step 3, CI
//   --stage deployed  S6 live probes against --url                                  step 5
// Exit codes: 0 PASS, 1 FAIL, 2 ERROR (a tool or the network was unavailable; blocks like a FAIL).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { findListeners, GATE_PORTS, processName } from './check-servers.mjs';
import * as s from './security/static-checks.mjs';
import { probe } from './security/probe.mjs';
import { now } from '../src/lib/now.ts';
import * as sig from './security/registry-signatures.mjs';

const { values: opt } = parseArgs({
  options: {
    stage: { type: 'string' },
    target: { type: 'string', default: process.env.DEPLOY_TARGET ?? 'preview' },
    url: { type: 'string' },
    root: { type: 'string', default: '.' },
    'skip-build': { type: 'boolean', default: false },
    only: { type: 'string' }, // e.g. S3,S4 (fixtures and tests)
    ports: { type: 'string' }, // override the S5 port list (tests)
  },
});
const TARGETS = {
  preview: 'preview',
  e2e: 'utwebqdev',
  utwebqdev: 'utwebqdev',
  production: 'production',
};
const target = TARGETS[opt.target];
const root = resolve(opt.root);
const dist = join(root, 'dist');
const sec = (f) => join(root, 'security', f);
const only = opt.only ? new Set(opt.only.split(',')) : null;
const want = (group) => !only || only.has(group);
const results = [];
const record = (id, status, detail = '') => results.push({ id, status, detail });
const findings = (id, list) =>
  list.length ? list.forEach((f) => record(id, 'FAIL', f)) : record(id, 'PASS');

function run(cmd, args, extra = {}) {
  const r = spawnSync(cmd, args, {
    cwd: root,
    encoding: 'utf8',
    shell: process.platform === 'win32' && /^(npm|npx)$/.test(cmd), // .cmd shims; args are constants
    ...extra,
  });
  return {
    code: r.error ? -1 : r.status,
    out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim(),
    missing: r.error?.code === 'ENOENT',
    error: r.error?.message,
  };
}
const tool = (id, cmd, args, ciJob) => {
  const r = run(cmd, args);
  if (r.missing) record(id, 'SKIP', `${cmd} not installed here; the CI "${ciJob}" job runs it`);
  else
    record(
      id,
      r.code === 0 ? 'PASS' : 'FAIL',
      r.code === 0 ? '' : r.out.split('\n').slice(-3).join(' | '),
    );
};

function s5(phase) {
  const ports = opt.ports ? opt.ports.split(',').map(Number) : GATE_PORTS;
  try {
    const found = findListeners(ports);
    findings(
      `S5 ports (${phase})`,
      found.map(({ port, pid }) => `port ${port} pid ${pid} ${processName(pid)} is listening`),
    );
  } catch (err) {
    record(`S5 ports (${phase})`, 'ERROR', err.message);
  }
  if (phase === 'pre' && !opt.ports) {
    const dev =
      /(astro|vite|netlify|vercel|decap-server|http-server|live-server|wrangler)\S*\s+(dev|preview|serve)\b|-m http\.server|--inspect/;
    const ps =
      process.platform === 'win32'
        ? run('powershell', [
            '-NoProfile',
            '-Command',
            'Get-CimInstance Win32_Process -Filter "Name=\'node.exe\' or Name=\'python.exe\'" | ForEach-Object { "$($_.ProcessId) $($_.CommandLine)" }',
          ])
        : run('ps', ['-eo', 'pid=,args=']);
    if (ps.code !== 0)
      record('S5 processes', 'ERROR', `process listing failed: ${ps.out.slice(0, 200)}`);
    const procs = ps.out.split(/\r?\n/).filter((l) => dev.test(l) && !l.includes('security-gate'));
    if (ps.code === 0)
      findings(
        'S5 processes',
        procs.map((l) => `dev server process: ${l.trim().slice(0, 160)}`),
      );
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    findings(
      'S5 --host',
      ['dev', 'preview']
        .filter((k) => /--host/.test(pkg.scripts?.[k] ?? ''))
        .map((k) => `"${k}" script listens on the LAN (--host)`),
    );
  }
}

function s0() {
  if (process.env.GITHUB_ACTIONS)
    record('S0 git', 'SKIP', 'CI checks out a merge ref; branch rules are enforced by rulesets');
  else {
    const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD']).out;
    findings(
      'S0 branch',
      ['main', 'utwebqdev', 'production'].includes(branch) ? [`on protected branch ${branch}`] : [],
    );
    if (run('git', ['fetch', '-q', 'origin', 'main']).code !== 0)
      record('S0 fetch', 'ERROR', 'git fetch origin main failed');
    findings(
      'S0 rebased',
      run('git', ['merge-base', '--is-ancestor', 'origin/main', 'HEAD']).code === 0
        ? []
        : ['origin/main is not an ancestor of HEAD: rebase'],
    );
    findings(
      'S0 clean tree',
      run('git', ['status', '--porcelain']).out
        ? ['uncommitted changes: the gate checks committed code only']
        : [],
    );
  }
  // --git-common-dir also works in a worktree, where .git is a file.
  const gitDir = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']).out;
  const locks = gitDir ? s.walk(gitDir).filter((f) => f.endsWith('.lock')) : [];
  findings(
    'S0 git locks',
    locks.map((f) => `stale lock ${f}`),
  );
  const [major] = process.versions.node.split('.').map(Number);
  // Matches package.json engines (>=22.23.4 <25): Node 24, or 22 until its 2027-03-31 cut-off.
  const nodeOk = major === 24 || (major === 22 && now() < new Date('2027-04-01T00:00:00Z'));
  findings(
    'S0 node',
    nodeOk
      ? []
      : [
          `Node ${process.versions.node} is not allowed (24, or 22 until 2027-03-31; see package.json engines)`,
        ],
  );
  findings(
    'S0 npm',
    Number(run('npm', ['-v']).out.split('.')[0]) >= 10 ? [] : ['npm 10+ required'],
  );
  findings(
    'S0 lockfile',
    existsSync(join(root, 'package-lock.json')) ? [] : ['package-lock.json missing'],
  );
}

async function s1() {
  // The lockfile's hasInstallScript covers declared scripts and implicit node-gyp builds,
  // and needs no node_modules.
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  const allowed = new Set(
    s.listFile(sec('allowed-install-scripts.txt')).map((l) => l.split(/\s/)[0]),
  );
  const names = Object.entries(lock.packages ?? {})
    .filter(([, p]) => p.hasInstallScript)
    .map(([path]) => path.replace(/^.*node_modules\//, ''));
  findings(
    'S1 install scripts',
    [...new Set(names)]
      .filter((n) => !allowed.has(n))
      .map((n) => `${n} has an install script and is not in allowed-install-scripts.txt`),
  );
  tool(
    'S1 lockfile-lint',
    'npx',
    [
      '--no-install',
      'lockfile-lint',
      '--path',
      'package-lock.json',
      '--type',
      'npm',
      '--allowed-hosts',
      'npm',
      '--validate-https',
      '--validate-integrity',
      '--validate-package-names',
    ],
    'deps',
  );
  tool('S1 audit runtime', 'npm', ['audit', '--omit=dev', '--audit-level=high'], 'deps');
  tool('S1 audit all', 'npm', ['audit', '--audit-level=critical'], 'deps');
  await signatures(lock);
  tool(
    'S1 osv-scanner',
    'osv-scanner',
    ['scan', 'source', '--config', 'osv-scanner.toml', '--lockfile', 'package-lock.json'],
    'deps',
  );
}

async function signatures(lock) {
  const r = run('npm', ['audit', 'signatures']);
  if (r.code === 0) return record('S1 signatures', 'PASS');
  const spec = sig.unparseableAttestation(r.out);
  // npm's whole verdict: which packages, and whether a registry signature or an attestation failed.
  if (!spec) {
    // Seen locally: npm sometimes exits non-zero with no output at all. Say so rather than print nothing.
    const why =
      sig.npmSignatureSummary(r.out) ||
      `npm audit signatures exited ${r.code} with no output${r.error ? ` (${r.error})` : ''}; re-run it`;
    return record('S1 signatures', 'FAIL', why);
  }
  // npm stopped at one unreadable registry response and verified nothing: see registry-signatures.mjs.
  const waiver = sig.findWaiver(s.listFile(sec('signature-waivers.txt')), spec, new Date());
  if (typeof waiver === 'string')
    record(
      'S1 attestations',
      'ERROR',
      `registry sent unparseable attestations for ${spec}; ${waiver}`,
    );
  else
    record('S1 attestations', 'SKIP', `waived until ${waiver.expires}: ${spec} (${waiver.reason})`);
  try {
    const {
      checked,
      attested,
      findings: bad,
    } = await sig.verifyRegistrySignatures(lock, {
      waived: typeof waiver === 'string' ? null : spec,
    });
    findings('S1 signatures (gate fallback)', bad);
    if (!bad.length)
      results.at(-1).detail =
        `${checked} packages' registry signatures and ${attested} packages' attestations verified`;
  } catch (err) {
    record('S1 signatures (gate fallback)', 'ERROR', err.message);
  }
}

function s2() {
  tool(
    'S2 gitleaks history',
    'gitleaks',
    ['git', '--redact', '--no-banner', '--exit-code', '1', '.'],
    'secrets',
  );
  const secretFile =
    /(^|\/)(\.env(\..+)?|.*\.(pem|key|p12|pfx|jks)|id_(rsa|ed25519)|credentials.*\.json|service-account.*\.json|\.npmrc|\.netrc)$/;
  const tracked = run('git', ['ls-files'])
    .out.split(/\r?\n/)
    .filter((f) => secretFile.test(f) && !f.endsWith('.env.example'));
  // The repo .npmrc is allowed only while it holds settings, never credentials.
  const bad = tracked.filter(
    (f) =>
      !(
        f.endsWith('.npmrc') && !/_auth|_password|:\/\//i.test(readFileSync(join(root, f), 'utf8'))
      ),
  );
  findings(
    'S2 tracked secret files',
    bad.map((f) => `${f} is tracked`),
  );
  // One path per call: with several paths check-ignore exits 0 if any one is ignored.
  const mustIgnore = ['.env', '.env.local', 'dist/x', 'node_modules/x', '.netlify/x', 'reports/x'];
  findings(
    'S2 .gitignore',
    mustIgnore
      .filter((p) => run('git', ['check-ignore', '-q', '--no-index', p]).code !== 0)
      .map((p) => `.gitignore does not cover ${p}`),
  );
}

function s4() {
  if (!existsSync(dist)) return record('S4 build output', 'ERROR', `${dist} does not exist`);
  findings('S4 hygiene', s.outputHygiene(dist));
  findings('S4 secret values', s.secretValues(dist, s.listFile(sec('secret-env-names.txt'))));
  findings('S4 noindex', s.noindex(dist, target));
  findings('S4 forms', s.forms(dist));
  findings(
    'S4 third parties',
    s.thirdParty(
      dist,
      s.listFile(sec('third-party-origins.txt')),
      s.listFile(sec('inline-script-hashes.txt')),
    ),
  );
  // src/assets holds the originals astro:assets processes: they reach git history even though
  // sharp strips metadata from the built copies, so they are scanned too (M13).
  findings('S4 GPS EXIF', s.exifGps([dist, join(root, 'public'), join(root, 'src', 'assets')]));
  findings('S4 endpoints', s.endpoints(root, s.listFile(sec('endpoints.txt'))));
  if (!only)
    tool(
      'S4 gitleaks dist',
      'gitleaks',
      ['dir', '--redact', '--no-banner', '--exit-code', '1', 'dist'],
      'build-output',
    );
}

async function main() {
  if (!target) throw new Error(`--target must be one of ${Object.keys(TARGETS).join(', ')}`);
  if (opt.stage === 'static') {
    if (want('S5')) s5('pre');
    if (want('S0')) s0();
    if (want('S1')) await s1();
    if (want('S2')) s2();
    if (want('S3')) {
      const rules = JSON.parse(readFileSync(sec('grep-rules.json'), 'utf8'));
      findings('S3 grep rules', s.grepRules(root, rules, s.listFile(sec('allowlist.txt'))));
    }
    if (want('S4')) {
      if (!opt['skip-build']) {
        const b = run('npm', ['run', 'build'], { env: { ...process.env, DEPLOY_TARGET: target } });
        record(
          'S4 build',
          b.code === 0 ? 'PASS' : 'ERROR',
          b.code === 0 ? `DEPLOY_TARGET=${target}` : b.out.slice(-300),
        );
      }
      s4();
    }
    if (want('S5')) s5('post');
  } else if (opt.stage === 'deployed') {
    if (!opt.url) throw new Error('--stage deployed needs --url');
    const expected = JSON.parse(readFileSync(sec('expected-headers.json'), 'utf8'));
    const list = await probe({
      url: opt.url,
      target,
      auth: process.env.GATE_PREVIEW_AUTH,
      expected,
      redirectHosts: s.listFile(sec('redirect-hosts.txt')),
    });
    for (const r of list) record(r.id, r.skip ? 'SKIP' : r.ok ? 'PASS' : 'FAIL', r.detail);
  } else
    throw new Error(
      'usage: security-gate.mjs --stage static|deployed [--target preview|utwebqdev|production] [--url URL]',
    );
}

try {
  await main();
} catch (err) {
  record('gate', 'ERROR', err.message);
}
for (const r of results)
  console.log(`${r.status.padEnd(5)} ${r.id}${r.detail ? `  ${r.detail}` : ''}`);
const verdict = results.some((r) => r.status === 'FAIL')
  ? 'FAIL'
  : results.some((r) => r.status === 'ERROR')
    ? 'ERROR'
    : 'PASS';
mkdirSync(join(root, 'reports'), { recursive: true });
writeFileSync(
  join(root, 'reports', `security-gate-${opt.stage ?? 'none'}.json`),
  JSON.stringify({ stage: opt.stage, target, verdict, results }, null, 2),
);
console.log(`security-gate --stage ${opt.stage} --target ${target}: ${verdict}`);
process.exit({ PASS: 0, FAIL: 1, ERROR: 2 }[verdict]);
