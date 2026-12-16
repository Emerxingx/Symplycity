/* global document */
// Captures rendered reference pages (viewport screenshots only, for private design comparison; nothing is
// copied into the site). Finds one internal page per topic from each reference homepage's own links.
// Usage: node scripts/design/ref-capture.mjs --out <dir>
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { out: { type: 'string' } } });
mkdirSync(values.out, { recursive: true });
const refs = [
  [
    'broadsheet',
    'https://www.broadsheet.com.au/melbourne',
    [
      ['category', /food-and-drink|restaurants|eat/i],
      ['about', /about/i],
    ],
  ],
  [
    'bvm',
    'https://www.bestversionmedia.com/',
    [
      ['advertise', /advertis/i],
      ['publisher', /publish|franchise|own/i],
      ['about', /about/i],
    ],
  ],
  [
    'n2',
    'https://n2co.com/',
    [
      ['publishers', /publish/i],
      ['advertise', /advertis/i],
      ['about', /about/i],
    ],
  ],
  [
    'citylifestyle',
    'https://citylifestyle.com/',
    [
      ['magazines', /magazine/i],
      ['about', /about/i],
    ],
  ],
];
const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const log = [];
for (const [name, home, topics] of refs) {
  const page = await ctx.newPage();
  try {
    await page.goto(home, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(2500);
    const links = await page.evaluate(() =>
      [...document.querySelectorAll('a[href]')].map((a) => [
        a.href,
        (a.textContent || '').trim().slice(0, 40),
      ]),
    );
    const origin = new URL(home).origin;
    for (const [topic, re] of topics) {
      const hit = links.find(
        ([h, t]) =>
          h.startsWith(origin) &&
          h.length > origin.length + 2 &&
          (re.test(h) || re.test(t)) &&
          !/#/.test(h),
      );
      if (!hit) {
        log.push({ name, topic, url: null });
        continue;
      }
      const p2 = await ctx.newPage();
      try {
        await p2.goto(hit[0], { waitUntil: 'domcontentloaded', timeout: 45000 });
        await p2.waitForTimeout(2500);
        await p2.screenshot({
          path: `${values.out}/${name}-${topic}.jpg`,
          type: 'jpeg',
          quality: 70,
          fullPage: false,
        });
        log.push({ name, topic, url: hit[0], title: await p2.title() });
      } catch (e) {
        log.push({ name, topic, url: hit[0], error: String(e).slice(0, 80) });
      }
      await p2.close();
    }
  } catch (e) {
    log.push({ name, error: String(e).slice(0, 80) });
  }
  await page.close();
}
await browser.close();
writeFileSync(`${values.out}/captures.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify(log));
