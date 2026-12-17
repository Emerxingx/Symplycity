/* global createImageBitmap */
/* global document, getComputedStyle, innerWidth, scrollY */
// Layout geometry audit (docs/design/GLOBAL-DESIGN-SYSTEM.md): measures the rendered boxes of each route
// at seven widths and reports objective failures. It does not judge taste; that needs a person.
//   node scripts/design/layout-audit.mjs --base http://127.0.0.1:4322 --routes /,/about/ --out report.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const { values } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://127.0.0.1:4322' },
    routes: { type: 'string', default: '/' },
    out: { type: 'string', default: 'layout-audit.json' },
  },
});
const WIDTHS = [1920, 1440, 1280, 1024, 768, 390, 320];

/** Runs in the page: returns a list of "rule: detail" strings. */
async function inspect() {
  const found = [];
  const box = (e) => e.getBoundingClientRect();
  const shown = (e) => {
    const b = box(e);
    // checkVisibility also rules out the content of a closed <details>, which still has a box.
    return b.width > 1 && b.height > 1 && e.checkVisibility({ visibilityProperty: true });
  };
  const all = (s) => [...document.querySelectorAll(s)].filter(shown);
  const spread = (xs) => Math.max(...xs) - Math.min(...xs);

  const over = document.documentElement.scrollWidth - innerWidth;
  if (over > 0) found.push(`overflow: ${over}px wider than the viewport`);

  // Section headings start on the same left edge as the logo (the page grid).
  const logo = document.querySelector('.site-header .logo');
  if (logo) {
    const edge = box(logo).left;
    for (const h of all(
      'main .hc-wrap > h2, main .hc-wrap h1, main .pg-wrap h1, main .block-inner > h2',
    )) {
      if (h.closest('.visually-hidden') || getComputedStyle(h).textAlign === 'center') continue;
      const off = Math.round(box(h).left - edge);
      if (Math.abs(off) > 2)
        found.push(`align: "${h.textContent.trim().slice(0, 40)}" is ${off}px off the grid edge`);
    }
  }

  // Section padding stays within the feature maximum (96px).
  for (const s of all('main .hc-section, main .pg-section, main .block, .cta-pair')) {
    const c = getComputedStyle(s);
    for (const side of ['paddingTop', 'paddingBottom'])
      if (parseFloat(c[side]) > 97)
        found.push(`spacing: ${s.className.split(' ')[0]} ${side} ${c[side]}`);
  }

  // Cards of one family: covers the same size; cards in a row start at the same height.
  const covers = all('.issue-cover img');
  if (
    covers.length > 1 &&
    (spread(covers.map((e) => box(e).width)) > 1 || spread(covers.map((e) => box(e).height)) > 1)
  )
    found.push('cards: magazine covers differ in size');
  for (const family of ['.issue', '.hc-story, .hc-lead', '.pg-grid3 > li', '.hc-panel']) {
    const items = all(family);
    for (let i = 1; i < items.length; i++) {
      const a = box(items[i - 1]);
      const b = box(items[i]);
      const sameRow = b.left > a.right - 1 && b.top < a.bottom - 1;
      if (sameRow && Math.abs(a.top - b.top) > 1)
        found.push(`cards: ${family} tops differ by ${Math.round(Math.abs(a.top - b.top))}px`);
    }
  }

  // A tall band of the page with nothing to see in it.
  const marks = [...document.querySelectorAll('main *, .site-footer *, .cta-band *')].filter(
    (e) =>
      shown(e) &&
      (/^(IMG|VIDEO|IFRAME|INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY|HR)$/.test(e.tagName) ||
        [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())),
  );
  const spans = marks
    .map((e) => [box(e).top + scrollY, box(e).bottom + scrollY])
    .sort((a, b) => a[0] - b[0]);
  let bottom = spans.length ? spans[0][1] : 0;
  for (const [top, end] of spans) {
    if (top - bottom > 220)
      found.push(`blank: ${Math.round(top - bottom)}px empty at y=${Math.round(bottom)}`);
    bottom = Math.max(bottom, end);
  }

  // Where the ground changes (photo or #111 band, grey footer), content keeps clear of the edge.
  const bands = all('main .block, main .pg-section, main .hc-section, .cta-band, .site-footer');
  const ground = (e) =>
    e.querySelector(':scope img[class*="backdrop"], :scope .backdrop, :scope .hv, :scope .ph-media')
      ? 'photo'
      : getComputedStyle(e).backgroundColor.replace('rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)');
  const inside = (s) => marks.filter((m) => s.contains(m)).map(box);
  for (let i = 1; i < bands.length; i++) {
    const [a, b] = [bands[i - 1], bands[i]];
    if (a.contains(b) || ground(a) === ground(b)) continue;
    const above = inside(a);
    const below = inside(b);
    if (ground(a) !== 'photo' && above.length) {
      const gap = box(a).bottom - Math.max(...above.map((r) => r.bottom));
      if (gap < 16)
        found.push(`edge: ${a.className.split(' ')[0]} content ${Math.round(gap)}px from its end`);
    }
    if (ground(b) !== 'photo' && below.length) {
      const gap = Math.min(...below.map((r) => r.top)) - box(b).top;
      if (gap < 16)
        found.push(`edge: ${b.className.split(' ')[0]} content ${Math.round(gap)}px from its top`);
    }
  }

  // Media: no photo shown at more than 1.5x its real source pixels (soft, enlarged), none stretched.
  // naturalWidth is density-corrected for width-based srcset, so the file the browser chose is decoded.
  for (const i of all('img')) {
    if (!i.complete || !i.currentSrc || new URL(i.currentSrc).pathname.endsWith('.svg')) continue;
    const bmp = await createImageBitmap(await (await fetch(i.currentSrc)).blob()).catch(() => null);
    if (!bmp) {
      found.push(`media: broken ${i.currentSrc}`);
      continue;
    }
    const [nw, nh] = [bmp.width, bmp.height];
    bmp.close();
    const r = box(i);
    const fit = getComputedStyle(i).objectFit;
    const scale =
      fit === 'contain'
        ? Math.min(r.width / nw, r.height / nh)
        : Math.max(r.width / nw, r.height / nh);
    const url = new URL(i.currentSrc);
    const name = `${(url.searchParams.get('href') ?? url.pathname)
      .split('/')
      .pop()
      .replace(/\.[A-Za-z0-9_-]{6,}.*$/, '')
      .slice(0, 36)} (${nw}px file in ${Math.round(r.width)}x${Math.round(r.height)} box)`;
    if (scale > 1.5) found.push(`media: ${name} shown at ${scale.toFixed(1)}x its source size`);
    if (fit === 'fill' && Math.abs(r.width / r.height / (nw / nh) - 1) > 0.03)
      found.push(`media: ${name} is stretched`);
  }

  for (const i of all('img'))
    if (i.complete && i.naturalWidth === 0) found.push(`media: broken ${i.currentSrc}`);
  return [...new Set(found)];
}

const browser = await chromium.launch({ channel: 'msedge' });
const report = existsSync(values.out) ? JSON.parse(readFileSync(values.out, 'utf8')) : {};
for (const route of values.routes.split(',')) {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  report[route] = {};
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(values.base + route, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      const imgs = [...document.images];
      for (const i of imgs) i.loading = 'eager';
      await Promise.race([
        Promise.all(imgs.map((i) => i.decode().catch(() => {}))),
        new Promise((r) => setTimeout(r, 15000)),
      ]);
      await document.fonts.ready;
    });
    const found = await page.evaluate(inspect);
    if (found.length) report[route][width] = found;
  }
  await context.close();
  const bad = Object.entries(report[route]);
  console.log(route, bad.length ? '' : 'clean');
  for (const [w, list] of bad) console.log(`  ${w}: ${list.join(' | ')}`);
  writeFileSync(values.out, JSON.stringify(report, null, 1));
}
await browser.close();
