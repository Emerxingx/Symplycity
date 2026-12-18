// SC-RAIL-FOCUS-01: tabbing through the showcase never leaves a card link or its focus ring clipped by the native track, in the static grid,
// the carousel and reduced motion, at seven widths; originals only (clones are not focusable); no page overflow.
import { expect, test, type Page } from '@playwright/test';
import { visit } from './support';

const WIDTHS = [320, 390, 768, 1024, 1280, 1440, 1920];

async function decode(page: Page) {
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  await page.evaluate(async () => {
    for (const i of document.images) i.loading = 'eager';
    await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
  });
}

async function clipped(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const track = document.querySelector('[data-rail-track]') as HTMLElement;
    const a = el.getBoundingClientRect();
    const t = track.getBoundingClientRect();
    const ring = 2; // the 2 px focus ring outline sits just outside the link box
    return {
      inTrack: !!track.contains(el),
      left: Math.round(a.left - ring - t.left),
      right: Math.round(t.right - (a.right + ring)),
      clone: !!el.closest('[data-clone]'),
      sl: Math.round(track.scrollLeft),
      tw: Math.round(t.width),
      lw: Math.round(a.width),
    };
  });
}

async function walk(page: Page, label: string) {
  await decode(page);
  const links = page.locator('[data-rail-track] > li:not([data-clone]) a:not([tabindex="-1"])');
  const n = await links.count();
  expect(n, 'three original links').toBe(3);
  await links
    .first()
    .evaluate((el) => (el.closest('li')!.previousElementSibling as HTMLElement | null)?.focus?.());
  // Start from the control above the rail so the keyboard path is the real one.
  await page
    .locator('.hc-magazines h2')
    .evaluate((el) => (el.setAttribute('tabindex', '-1'), (el as HTMLElement).focus()));
  const seen: string[] = [];
  for (let i = 0; i < 12 && seen.length < n; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(
      () =>
        document.activeElement?.tagName === 'A' &&
        !!document.activeElement.closest('[data-rail-track]'),
    );
    if (!inside) continue;
    await page.waitForTimeout(400);
    const c = await clipped(page);
    expect(c.clone, `${label} focus on a clone`).toBe(false);
    expect(c.left, `${label} ring clipped on the left ${JSON.stringify(c)}`).toBeGreaterThanOrEqual(
      0,
    );
    expect(
      c.right,
      `${label} ring clipped on the right ${JSON.stringify(c)}`,
    ).toBeGreaterThanOrEqual(0);
    seen.push((await page.evaluate(() => document.activeElement?.getAttribute('href'))) ?? '');
  }
  expect(seen.length, `${label} reached every original link`).toBe(n);
  // and back
  for (let i = seen.length - 1; i > 0; i--) {
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(400);
    if (await page.evaluate(() => document.activeElement?.tagName !== 'A')) continue; // the track itself
    const c = await clipped(page);
    expect(c.inTrack).toBe(true);
    expect(c.left, `${label} back: left`).toBeGreaterThanOrEqual(0);
    expect(c.right, `${label} back: right`).toBeGreaterThanOrEqual(0);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    `${label} overflow`,
  ).toBe(false);
}

for (const w of WIDTHS) {
  test(`${w}px static grid: Tab and Shift+Tab reveal each card whole`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await visit(page, '/?rail=static');
    await walk(page, `static ${w}`);
  });
  test(`${w}px reduced motion (default rail): Tab and Shift+Tab reveal each card whole`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: w, height: 900 },
    });
    const page = await ctx.newPage();
    await visit(page, '/');
    await walk(page, `reduced ${w}`);
    await ctx.close();
  });
}
test('carousel mode reveals focused cards too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await visit(page, '/?rail=carousel');
  await walk(page, 'carousel 390');
});
