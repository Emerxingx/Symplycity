/* global document, getComputedStyle, scrollY */
// Spacing audit (owner directive Dec 17): measures the REAL rendered gap between consecutive page sections, so
// accumulated padding is caught even when every declaration uses a valid token. For each route and viewport it
// records the gap from the last content of one section to the first content of the next (plain sections), or the
// inner padding of a filled band, compares it with the range for that viewport, and appends the run to
// docs/design/spacing-register.json with the git revision.
// Usage: node scripts/design/spacing-audit.mjs [--base http://127.0.0.1:4322] [--routes /,/about/] [--widths 390,1440]
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const BASE = arg('base', 'http://127.0.0.1:4322');
const ROUTES = arg(
  'routes',
  '/,/magazines/,/about/,/advertise/,/contact/,/become-a-publisher/,/maple-meadows/,/albion-life/,/communities/',
).split(',');
const WIDTHS = arg('widths', '320,390,768,1024,1280,1440,1920').split(',').map(Number);
const REGISTER = 'docs/design/spacing-register.json';

// (Measured gaps include the leading of the first and last line, about 8–18 px.)
// Allowed visible gap between two plain sections, px: [min, max] by viewport. Targets from the directive,
// with headroom for the divider and one line of leading.
const rangeFor = (w) => (w >= 1024 ? [32, 80] : w >= 768 ? [24, 64] : [16, 56]);
// Inner padding of a filled band (dark or tinted), per side.
const bandFor = (w) => (w >= 1024 ? [24, 64] : w >= 768 ? [20, 56] : [16, 48]);

const b = await chromium.launch({ channel: 'msedge' });
const rows = [];
for (const route of ROUTES) {
  for (const w of WIDTHS) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
    await p.goto(BASE + route, { waitUntil: 'load' });
    await p.waitForTimeout(500);
    const secs = await p.evaluate(() => {
      const sel = '.hc-section, .pg-section, .block';
      const all = [...document.querySelectorAll(`main ${sel}`)].filter(
        (el) => !el.parentElement.closest(sel),
      );
      const isBand = (el) => {
        const bg = getComputedStyle(el).backgroundColor;
        return (
          bg !== 'rgba(0, 0, 0, 0)' && bg !== 'rgb(255, 255, 255)' && bg !== 'rgb(245, 245, 245)'
        );
      };
      return all
        .map((el) => {
          const r = el.getBoundingClientRect();
          const leaves = [
            ...el.querySelectorAll('h1,h2,h3,h4,p,li,img,picture,figure,form,a,button,time'),
          ].filter((x) => {
            const q = x.getBoundingClientRect();
            return q.height > 0 && q.width > 0 && getComputedStyle(x).visibility !== 'hidden';
          });
          const rects = leaves.map((x) => x.getBoundingClientRect());
          const cs = getComputedStyle(el);
          return {
            cls: el.className.toString().split(' ').slice(0, 3).join('.'),
            top: r.top + scrollY,
            bottom: r.bottom + scrollY,
            cTop: rects.length ? Math.min(...rects.map((q) => q.top)) + scrollY : null,
            cBottom: rects.length ? Math.max(...rects.map((q) => q.bottom)) + scrollY : null,
            band: isBand(el),
            padT: parseFloat(cs.paddingTop),
            padB: parseFloat(cs.paddingBottom),
          };
        })
        .filter((s) => s.cTop !== null);
    });
    for (let i = 0; i < secs.length; i++) {
      const s = secs[i];
      if (s.band) {
        const inner = Math.max(s.cTop - s.top, s.bottom - s.cBottom);
        const [lo, hi] = bandFor(w);
        rows.push({
          route,
          width: w,
          component: s.cls,
          kind: 'band padding',
          expected: [lo, hi],
          actual: Math.round(Math.max(s.cTop - s.top, s.bottom - s.cBottom)),
          ok: inner >= lo && inner <= hi,
        });
      }
      const n = secs[i + 1];
      if (n && !s.band && !n.band) {
        const gap = Math.round(n.cTop - s.cBottom);
        const [lo, hi] = rangeFor(w);
        rows.push({
          route,
          width: w,
          component: `${s.cls} -> ${n.cls}`,
          kind: 'section gap',
          expected: [lo, hi],
          actual: gap,
          ok: gap >= lo && gap <= hi,
        });
      }
    }
    await p.close();
  }
}
await b.close();

const rev =
  spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim() ||
  'unknown';
const bad = rows.filter((r) => !r.ok);
const run = { revision: rev, checked: rows.length, failures: bad.length, failed: bad };
const reg = existsSync(REGISTER) ? JSON.parse(readFileSync(REGISTER, 'utf8')) : [];
reg.push({ ...run, failed: bad.slice(0, 60) });
writeFileSync(REGISTER, JSON.stringify(reg.slice(-20), null, 2) + '\n');
for (const r of bad.slice(0, 40))
  console.log(
    `✖ ${r.route} @${r.width} ${r.kind} ${r.component}: ${r.actual}px (expected ${r.expected[0]}–${r.expected[1]})`,
  );
console.log(`spacing audit @${rev}: ${rows.length} measurements, ${bad.length} outside range`);
process.exit(bad.length ? 1 : 0);
