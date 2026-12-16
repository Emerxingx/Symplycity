#!/usr/bin/env node
// Test-only overlay build (QA, approved option (a)): the site built with fictional fixture content
// (tests/fixtures/content/**, "Fixture City") laid over a copy of src/content, into its own folder.
// Nothing under src/ changes and the real dist/ is never written: the copy lives in .fixture-build/
// (or --root), and the build refuses an output that is the repo's dist/ or a production target.
// The stub booking URL is https://calendly.com/fixture-stub; tests answer it from a route.
//
//   node scripts/build-fixtures.mjs [--root .fixture-build] [--now 2027-02-13 | --now after:<city>] [--no-overlay]
//
// --now freezes the build date (SYMPLY_NOW); after:<city> is the day after that city's booking deadline.
// --no-overlay builds the real content only (with --now: the one-city site on another date).
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const repo = resolve('.');
const root = resolve(opt('--root') ?? '.fixture-build');
let now = opt('--now');
if (now?.startsWith('after:')) {
  const id = now.slice(6);
  const city = JSON.parse(readFileSync(join(repo, `src/content/cities/${id}.json`), 'utf8'));
  const deadline = city.sales?.booking_deadline;
  if (!deadline) fail(`${id} has no booking_deadline`);
  const d = new Date(`${deadline}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  now = d.toISOString().slice(0, 10);
}
const withOverlay = !args.includes('--no-overlay');
const fail = (msg) => {
  console.error(`build-fixtures: ${msg}`);
  process.exit(2);
};

if (!existsSync(join(repo, 'astro.config.mjs'))) fail('run from the repository root');
if (
  root === repo ||
  !root.startsWith(repo) ||
  root === join(repo, 'dist') ||
  root === join(repo, 'src')
)
  fail(
    `--root ${root} must be a folder of its own inside the repository, not the repo, src/ or dist/`,
  );
if (join(root, 'dist') === join(repo, 'dist')) fail('the fixture build would write the real dist/');
if (process.env.DEPLOY_TARGET === 'production')
  fail('never a production build (DEPLOY_TARGET=production)');
if (now && !/^\d{4}-\d{2}-\d{2}$/.test(now)) fail(`--now ${now} is not yyyy-mm-dd`);

// Unlink the node_modules link first, so clearing the old copy can never reach the real modules.
const link = join(root, 'node_modules');
try {
  if (lstatSync(link).isSymbolicLink()) {
    try {
      unlinkSync(link);
    } catch {
      rmdirSync(link); // a Windows junction
    }
  } else fail(`${link} is not a link: refusing to clear ${root}`);
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
rmSync(root, { recursive: true, force: true });
mkdirSync(root, { recursive: true });
for (const f of ['src', 'public', 'astro.config.mjs', 'tsconfig.json', 'package.json', 'security'])
  if (existsSync(join(repo, f))) cpSync(join(repo, f), join(root, f), { recursive: true });
// The overlay: fixture files are added; a fixture never replaces a real content file.
if (withOverlay)
  cpSync(join(repo, 'tests/fixtures/content'), join(root, 'src/content'), {
    recursive: true,
    force: false,
    errorOnExist: true,
  });
symlinkSync(join(repo, 'node_modules'), join(root, 'node_modules'), 'junction');

const env = { ...process.env, DEPLOY_TARGET: 'preview' };
if (now) env.SYMPLY_NOW = now;
const r = spawnSync(
  process.execPath,
  [join(repo, 'node_modules/astro/bin/astro.mjs'), 'build', '--root', root],
  {
    stdio: 'inherit',
    env,
  },
);
if (r.status !== 0) process.exit(r.status ?? 1);
console.log(`build-fixtures: ${join(root, 'dist')}${now ? ` (SYMPLY_NOW=${now})` : ''}`);
