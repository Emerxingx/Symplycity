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
