/* global document, getComputedStyle, scrollTo, innerWidth */
// Page-by-page visual and technical audit (global implementation directive §07). Visits every route of a
// running site, takes desktop/tablet/mobile full-page screenshots and measures typography, colour palette,
// media, words, overflow, console errors, internal links and axe violations. Writes <out>/audit.json and
// <out>/<slug>-<viewport>.jpg. Local tool: not part of the build.
// Usage: node scripts/design/page-audit.mjs --base http://127.0.0.1:4322 --out <dir> --routes /,/about/ [--label after]
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    base: { type: 'string' },
    out: { type: 'string' },
    routes: { type: 'string' },
    label: { type: 'string', default: 'after' },
    axe: { type: 'boolean', default: true },
  },
});
const base = values.base.replace(/\/$/, '');
mkdirSync(values.out, { recursive: true });
const routes = values.routes.split(',');
const VIEWPORTS = [
  ['desktop', 1440, 900],
  ['tablet', 768, 1024],
  ['mobile', 390, 844],
];
const slug = (r) => (r === '/' ? 'home' : r.replace(/^\/|\/$/g, '').replace(/\//g, '--'));

// Palette from src/styles/tokens.css (primitives) plus transparent.
const PALETTE = new Set([
  '#000000',
  '#111111',
  '#333333',
  '#595959',
  '#6f6f6f',
  '#a7a8ab',
  '#ffffff',
  '#f5f5f5',
  '#fafafa',
  '#e2e2e2',
  '#bc0000',
  '#900000',
  '#1e6b4a',
]);
const FONTS = [
  'source serif 4',
  'dm sans',
  'source serif fallback',
  'dm sans fallback',
  'georgia',
  'system-ui',
];

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
/** Forces lazy images to load and waits for each to decode, so screenshots show what a reader sees. */
const loadImages = (page) =>
  page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')];
    for (const i of imgs) i.loading = 'eager';
    const timeout = new Promise((r) => setTimeout(r, 30000));
    await Promise.race([Promise.all(imgs.map((i) => i.decode().catch(() => {}))), timeout]);
  });

const results = [];
for (const route of routes) {
  const row = { route, slug: slug(route), label: values.label };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e.message)));
  const resp = await page.goto(base + route, { waitUntil: 'networkidle' });
  await loadImages(page);
  row.status = resp?.status();
  await page.waitForTimeout(500);
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
    scrollTo(0, 0);
  });
  await page.waitForTimeout(400);
  row.metrics = await page.evaluate(
    ({ PALETTE: PAL, FONTS }) => {
      const PALETTE = new Set(PAL);
      const hex = (c) => {
        const m = c.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/);
        if (!m) return c;
        if (m[4] !== undefined && Number(m[4]) === 0) return 'transparent';
        return '#' + [1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join('');
      };
      const vis = (e) => {
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
      };
      const main = document.querySelector('main') || document.body;
      const textEls = [...document.querySelectorAll('body *')].filter(
        (e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()),
      );
      const offPalette = new Set();
      const badFonts = new Set();
      const headingWeights = new Set();
      for (const e of textEls) {
        const cs = getComputedStyle(e);
        const c = hex(cs.color);
        if (c !== 'transparent' && !PALETTE.has(c)) offPalette.add(c);
        const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim().toLowerCase();
        if (!FONTS.includes(f)) badFonts.add(f);
        if (/^H[1-4]$/.test(e.tagName)) headingWeights.add(cs.fontWeight);
      }
      for (const e of document.querySelectorAll('body *')) {
        if (!vis(e)) continue;
        const b = hex(getComputedStyle(e).backgroundColor);
        if (b !== 'transparent' && !PALETTE.has(b)) offPalette.add('bg ' + b);
      }
      const h1 = document.querySelector('h1');
      const h1s = h1 && getComputedStyle(h1);
      const nav = document.querySelector('.nav-desktop a');
      const ns = nav && getComputedStyle(nav);
      const imgs = [...document.images];
      const videos = [...document.querySelectorAll('video')];
      return {
        title: document.title,
        h1Count: document.querySelectorAll('h1').length,
        h1: h1s && {
          text: h1.textContent.trim().slice(0, 60),
          font: h1s.fontFamily.split(',')[0].replace(/["']/g, ''),
          size: h1s.fontSize,
          weight: h1s.fontWeight,
        },
        headingWeights: [...headingWeights],
        nav: ns && {
          size: ns.fontSize,
          weight: ns.fontWeight,
          ls: ns.letterSpacing,
          tt: ns.textTransform,
        },
        offPalette: [...offPalette],
        offFonts: [...badFonts],
        images: imgs.length,
        brokenImages: imgs.filter((i) => i.naturalWidth === 0).length,
        placeholderImages: imgs.filter((i) => /development placeholder/i.test(i.alt)).length,
        videos: videos.length,
        words: (main.innerText || '').split(/\s+/).filter(Boolean).length,
        height: document.documentElement.scrollHeight,
        internalLinks: [
          ...new Set(
            [...document.querySelectorAll('a[href]')]
              .map((a) => a.getAttribute('href'))
              .filter((h) => h.startsWith('/') && !h.startsWith('//'))
              .map((h) => h.split('#')[0]),
          ),
        ],
      };
    },
    { PALETTE: [...PALETTE], FONTS },
  );
  row.metrics.offPalette = row.metrics.offPalette.filter((c) => !c.startsWith('bg rgb'));
  // internal links
  const bad = [];
  for (const l of row.metrics.internalLinks) {
    if (!l) continue;
    try {
      const r = await page.request.get(base + l);
      if (r.status() >= 400) bad.push(`${l} ${r.status()}`);
    } catch {
      bad.push(`${l} error`);
    }
  }
  row.brokenLinks = bad;
  delete row.metrics.internalLinks;
  row.consoleErrors = errors.length;
  if (values.axe) {
    const a = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    row.axe = a.violations.map((v) => `${v.id}(${v.nodes.length})`);
  }
  await ctx.close();
  row.overflow = {};
  for (const [vn, w, h] of VIEWPORTS) {
    const c = await browser.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    await p.goto(base + route, { waitUntil: 'networkidle' });
    await loadImages(p);
    await p.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      scrollTo(0, 0);
    });
    await p.waitForTimeout(500);
    row.overflow[vn] = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await p.screenshot({
      path: `${values.out}/${row.slug}-${vn}.jpg`,
      fullPage: true,
      type: 'jpeg',
      quality: 55,
    });
    await c.close();
  }
  results.push(row);
  console.log(
    route,
    row.status,
    'axe',
    row.axe?.length ?? '-',
    'overflow',
    JSON.stringify(row.overflow),
    'brokenLinks',
    bad.length,
    'offPalette',
    row.metrics.offPalette.length,
    'offFonts',
    row.metrics.offFonts.join('|') || '-',
  );
}
// Merge with earlier runs so auditing a few routes never drops the others.
const file = `${values.out}/audit.json`;
const prior = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
const merged = [...prior.filter((r) => !results.some((n) => n.route === r.route)), ...results];
writeFileSync(file, JSON.stringify(merged, null, 1));
await browser.close();
