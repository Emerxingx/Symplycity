// D21 Phase 4 / before-and-after evidence: full-page screenshots of every unique template.
//
//   node scripts/capture-screenshots.mjs <label> [--full] [--widths 359,767,...]
//
// Serves the existing dist/ on 127.0.0.1:4324 (built-in static server), captures, then stops it
// (run `npm run check:servers` after). Pages are the templates in tests/fixtures/urls.json plus
// the 404 page. Motion is reduced and animations are disabled so two runs of the same build match.
//
// Default (committed evidence, docs/design/screenshots/<label>/): Chromium at 360, 768, 1280 and
// 1920 px, JPEG quality 70. --full: the D21 matrix (15 widths × chromium/webkit/firefox, PNG) into
// test-results/screenshots/<label>/ for the CI artifact; a browser that isn't installed is listed
// as blocked rather than skipped silently.
//
// --widths replaces the width list (CSS px, comma-separated) and keeps everything else of the
// chosen mode: e.g. both sides of each breakpoint with --full (QA E1, directive §4.3).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium, firefox, webkit } from '@playwright/test';

const label = process.argv[2];
if (!label || label.startsWith('-') || !/^[a-z0-9-]+$/.test(label)) {
  console.error(
    'usage: node scripts/capture-screenshots.mjs <label> [--full] [--widths 359,767,...]',
  );
  process.exit(2);
}
const full = process.argv.includes('--full');
const PORT = 4324;
const BASE = `http://127.0.0.1:${PORT}`;

const urls = JSON.parse(readFileSync('tests/fixtures/urls.json', 'utf8'));
const pages = [
  ...urls.pages.map((p) => ({
    name: p.template === 'home' && p.path === '/' ? 'home' : slug(p.path),
    path: p.path,
  })),
  { name: '404', path: urls.notFound[0] },
];
function slug(path) {
  return path.replace(/^\/|\/$/g, '').replace(/\//g, '--') || 'home';
}

const widthsAt = process.argv.indexOf('--widths');
const widthsArg = widthsAt > 0 ? process.argv[widthsAt + 1] : undefined;
if (widthsAt > 0 && !/^\d+(,\d+)*$/.test(widthsArg ?? '')) {
  console.error('--widths takes a comma-separated list of CSS pixel widths, e.g. --widths 359,767');
  process.exit(2);
}
const customWidths = widthsArg && [...new Set(widthsArg.split(',').map(Number))];
if (customWidths?.some((w) => w < 200 || w > 4000)) {
  console.error('--widths: each width must be between 200 and 4000 px');
  process.exit(2);
}
const WIDTHS =
  customWidths ??
  (full
    ? [320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1366, 1440, 1536, 1920, 2560]
    : [360, 768, 1280, 1920]);
// Locally the Edge already on Windows stands in for Chromium (no download); CI uses Playwright's.
const local = !process.env.CI;
const BROWSERS = full
  ? [
      ['chromium', chromium, local ? { channel: 'msedge' } : {}],
      ['webkit', webkit, {}],
      ['firefox', firefox, {}],
    ]
  : [['chromium', chromium, local ? { channel: 'msedge' } : {}]];

const outDir = full ? `test-results/screenshots/${label}` : `docs/design/screenshots/${label}`;
mkdirSync(outDir, { recursive: true });

execFileSync(process.execPath, ['scripts/check-servers.mjs'], { stdio: 'inherit' });
// A minimal static server for dist/ (screenshots need pages, fonts and images, not .htaccess):
// `astro preview` spawned from a script was too slow to start on a loaded dev machine.
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.pdf': 'application/pdf',
};
const DIST = resolve('dist');
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, BASE).pathname);
  let file = resolve(DIST, '.' + path);
  if (!file.startsWith(DIST)) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404, { 'Content-Type': TYPES['.html'] });
    return res.end(readFileSync(join(DIST, '404.html')));
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const stopServer = () => server.close();

const manifest = {
  label,
  captured: new Date().toISOString(),
  base: commit(),
  shots: [],
  blocked: [],
};
function commit() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

try {
  for (const [name, type, opts] of BROWSERS) {
    let browser;
    try {
      browser = await type.launch(opts);
    } catch (err) {
      manifest.blocked.push({ browser: name, reason: String(err.message).split('\n')[0] });
      console.warn(`⚠ ${name}: blocked (${String(err.message).split('\n')[0]})`);
      continue;
    }
    const context = await browser.newContext({ reducedMotion: 'reduce', colorScheme: 'light' });
    const page = await context.newPage();
    for (const p of pages) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const res = await page.goto(BASE + p.path, { waitUntil: 'load' });
        await page.evaluate(() => globalThis.document.fonts.ready);
        const file = `${outDir}/${p.name}_${width}${full ? `_${name}` : ''}.${full ? 'png' : 'jpg'}`;
        await page.screenshot({
          path: file,
          fullPage: true,
          animations: 'disabled',
          ...(full ? {} : { type: 'jpeg', quality: 70 }),
        });
        manifest.shots.push({ browser: name, page: p.path, width, status: res?.status(), file });
        console.log(`✔ ${name} ${p.path} ${width}px`);
      }
    }
    await browser.close();
  }
} finally {
  stopServer();
}
writeFileSync(`${outDir}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
console.log(
  `${manifest.shots.length} screenshots in ${outDir}; blocked: ${manifest.blocked.map((b) => b.browser).join(', ') || 'none'}`,
);
