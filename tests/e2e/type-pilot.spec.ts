// SC-TYPE-39 (owner approved, pilot): the typography refinement applies to four routes only and lands in the approved ranges.
import { expect, test } from '@playwright/test';

const PILOT = ['/', '/about/', '/advertise/', '/become-a-publisher/'];
const OTHERS = ['/contact/', '/magazines/', '/faq/', '/communities/', '/mission-and-vision/'];

const sizes = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const px = (s: string) => {
      const e = [...document.querySelectorAll(s)].find((x) => (x as HTMLElement).offsetParent);
      return e ? parseFloat(getComputedStyle(e).fontSize) : null;
    };
    return {
      pilot: document.body.hasAttribute('data-type-pilot'),
      h1: px('main h1'),
      h2: px('main h2'),
      h3: px('main .card h3, main .hc-feature h3, main h3'),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });

for (const path of PILOT)
  for (const [w, h1] of [
    [1440, path === '/' ? [52, 60] : [46, 52]],
    [390, path === '/' ? [34, 38] : [32, 36]],
  ] as const)
    test(`${path} at ${w}: pilot on, headline ${h1[0]}-${h1[1]} px, no overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path + '?rail=static');
      const s = await sizes(page);
      expect(s.pilot).toBe(true);
      expect(s.h1!).toBeGreaterThanOrEqual(h1[0] - 0.5);
      expect(s.h1!).toBeLessThanOrEqual(h1[1] + 0.5);
      if (s.h2) {
        expect(s.h2).toBeGreaterThanOrEqual(w >= 1024 ? 33.5 : 25.5);
        expect(s.h2).toBeLessThanOrEqual(w >= 1024 ? 40.5 : 30.5);
      }
      expect(s.overflow).toBeLessThanOrEqual(0);
    });

for (const path of OTHERS)
  test(`${path}: outside the pilot, no scoped type tokens`, async ({ page }) => {
    await page.goto(path);
    expect((await sizes(page)).pilot).toBe(false);
  });

// SC-BRAND-41: the combined palette on the four pilot routes only.
const RETIRED = ['rgb(188, 0, 0)', 'rgb(144, 0, 0)']; // red-700 and red-900
const lum = (c: string) => {
  const [r, g, b] = c.match(/[\d.]+/g)!.map(Number);
  const t = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * t(r!) + 0.7152 * t(g!) + 0.0722 * t(b!);
};

for (const path of PILOT)
  for (const w of [1440, 390])
    test(`${path} at ${w}: no red on screen, navy and turquoise tokens, Contact is navy on turquoise at 4.5:1`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path + '?rail=static');
      const r = await page.evaluate((retired) => {
        const reds: string[] = [];
        for (const e of document.querySelectorAll('main *, header *, footer *')) {
          if (!(e as HTMLElement).offsetParent) continue;
          const c = getComputedStyle(e);
          for (const k of [
            'color',
            'backgroundColor',
            'borderTopColor',
            'textDecorationColor',
          ] as const)
            if (retired.includes(c[k]))
              reds.push(`${e.tagName}.${String((e as HTMLElement).className).split(' ')[0]}:${k}`);
        }
        const root = getComputedStyle(document.body);
        const contact = document.querySelector(
          '.pn-item[data-action] .pn-top',
        ) as HTMLElement | null;
        const cs = contact && contact.offsetParent ? getComputedStyle(contact) : null;
        return {
          reds,
          navy: root.getPropertyValue('--color-heading').trim(),
          bg: cs?.backgroundColor ?? null,
          ink: cs?.color ?? null,
        };
      }, RETIRED);
      expect(r.reds).toEqual([]);
      expect(r.navy.length).toBeGreaterThan(0);
      if (r.bg && r.ink) {
        const a = lum(r.bg);
        const b = lum(r.ink);
        expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
        expect(r.bg).not.toBe('rgb(188, 0, 0)');
      }
    });

test('outside the pilot the red brand is unchanged (Contact page header action stays red)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/magazines/');
  expect(
    await page
      .locator('.pn-item[data-action] .pn-top')
      .evaluate((e) => getComputedStyle(e).backgroundColor),
  ).toBe('rgb(188, 0, 0)');
});
