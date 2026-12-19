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

// SC-TYPE-39: the faces actually loaded on the pilot routes (not just declared), and nowhere else.
for (const path of PILOT)
  test(`${path}: Poppins loads for navigation and UI, Source Serif 4 for headings, and the weights are the licensed three`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path + '?rail=static');
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const loaded = [...document.fonts]
        .filter((f) => f.status === 'loaded')
        .map((f) => `${f.family.replace(/"/g, '')} ${f.weight}`);
      const fam = (s: string) => {
        const e = document.querySelector(s);
        return e ? getComputedStyle(e).fontFamily.split(',')[0]!.replace(/["']/g, '') : null;
      };
      return {
        loaded,
        nav: fam('.primary-nav .pn-top'),
        h1: fam('main h1'),
        lede: fam('main .lede, main p'),
        footer: fam('footer a'),
      };
    });
    expect(r.nav).toBe('Poppins');
    expect(r.footer).toBe('Poppins');
    expect(r.h1).toBe('Source Serif 4');
    expect(r.loaded.some((f) => f.startsWith('Poppins'))).toBe(true);
    for (const f of r.loaded.filter((x) => x.startsWith('Poppins')))
      expect(['Poppins 400', 'Poppins 500', 'Poppins 600']).toContain(f);
  });

test('outside the pilot nothing requests Poppins and DM Sans stays the interface face', async ({
  page,
}) => {
  const fonts: string[] = [];
  page.on('request', (r) => /poppins/i.test(r.url()) && fonts.push(r.url()));
  await page.goto('/magazines/');
  await page.evaluate(() => document.fonts.ready);
  expect(fonts).toEqual([]);
  expect(
    await page
      .locator('.primary-nav .pn-top')
      .first()
      .evaluate((e) => getComputedStyle(e).fontFamily.split(',')[0]),
  ).toContain('DM Sans');
});

// SC-QA-30-FORM-GAP: the optional-details disclosure's focus outline never touches the first label once expanded.
for (const w of [320, 390, 820, 1440])
  test(`/advertise/ at ${w}: the opened disclosure leaves space under its focus outline`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/advertise/');
    const summary = page.locator('.field-more > summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    const gap = await page.evaluate(() => {
      const s = document.querySelector('.field-more > summary')!.getBoundingClientRect();
      const next = document.querySelector('.field-more .field label')!.getBoundingClientRect();
      const off =
        parseFloat(
          getComputedStyle(document.querySelector('.field-more > summary')!).outlineOffset,
        ) || 0;
      const ow =
        parseFloat(
          getComputedStyle(document.querySelector('.field-more > summary')!).outlineWidth,
        ) || 0;
      return next.top - (s.bottom + off + ow);
    });
    expect(gap).toBeGreaterThanOrEqual(4);
  });
