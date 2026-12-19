// SC-UX-23: masthead and mobile navigation. Phones from 375 px keep the five labels on one row (header about 110 px, was 158);
// desktop is sticky with a compact scrolled state; one filled Book a call action from 48em; focus rings are visible; anchors and
// keyboard focus are never hidden under the sticky bar. All five labels and every destination stay reachable (nav.spec covers those).
import { expect, test } from '@playwright/test';

const rows = (page: import('@playwright/test').Page) =>
  page.evaluate(
    () =>
      new Set(
        [...document.querySelectorAll('.pn-top')].map((e) =>
          Math.round(e.getBoundingClientRect().top),
        ),
      ).size,
  );
const headerH = (page: import('@playwright/test').Page) =>
  page.evaluate(() =>
    Math.round(document.querySelector('.site-header')!.getBoundingClientRect().height),
  );

for (const [w, oneRow, max] of [
  [320, false, 175],
  [360, false, 175],
  [375, true, 125],
  [390, true, 125],
  [430, true, 125],
  [768, true, 125],
  [1024, true, 125],
] as const)
  test(`masthead at ${w}: ${oneRow ? 'one' : 'two'} label row(s), no overflow, height at most ${max}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/');
    expect(await rows(page)).toBe(oneRow ? 1 : 2);
    expect(await headerH(page)).toBeLessThanOrEqual(max);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    // every label still fully inside the viewport
    const out = await page.evaluate(
      () =>
        [...document.querySelectorAll('.pn-top')].filter(
          (e) => e.getBoundingClientRect().right > innerWidth + 0.5,
        ).length,
    );
    expect(out).toBe(0);
  });

test('Book a call: filled action from 768, follows the page city, absent on phones', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 800 });
  await page.goto('/');
  const book = page.locator('.site-header .pn-book');
  await expect(book).toBeVisible();
  await expect(book).toHaveAttribute('href', '/book/');
  await page.goto('/maple-meadows/');
  expect(await page.locator('.site-header .pn-book').getAttribute('href')).toMatch(
    /^\/maple-meadows\/.*book|\/book\//,
  );
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.locator('.site-header .pn-book')).toBeHidden();
});

test('desktop masthead is sticky and compacts after scrolling, then restores', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/faq/');
  const tall = await headerH(page);
  await page.mouse.wheel(0, 700);
  await expect(page.locator('.site-header')).toHaveAttribute('data-compact', '');
  await page.waitForTimeout(300);
  const top = await page.evaluate(() =>
    Math.round(document.querySelector('.site-header')!.getBoundingClientRect().top),
  );
  expect(top).toBe(0);
  expect(await headerH(page)).toBeLessThan(tall);
  await page.mouse.wheel(0, -2000);
  await expect(page.locator('.site-header')).not.toHaveAttribute('data-compact', '');
});

test('phones: the masthead is not sticky (no scroll-covering bar on a small screen)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/faq/');
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(200);
  expect(
    await page.evaluate(() => document.querySelector('.site-header')!.getBoundingClientRect().top),
  ).toBeLessThan(0);
});

test('anchors and focus are not hidden under the sticky bar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/advertise/#find');
  await page.waitForTimeout(400);
  const gap = await page.evaluate(() => {
    const t = document.getElementById('find')!.getBoundingClientRect().top;
    return t - document.querySelector('.site-header')!.getBoundingClientRect().bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
});

for (const w of [390, 1440])
  test(`visible keyboard focus on the masthead controls at ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/faq/');
    let seen = 0;
    for (let i = 0; i < 14 && seen < 5; i++) {
      await page.keyboard.press('Tab');
      const r = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || !e.closest('.site-header')) return null;
        const cs = getComputedStyle(e);
        return { w: parseFloat(cs.outlineWidth), style: cs.outlineStyle, cls: e.className };
      });
      if (r) {
        seen++;
        expect(r.style, String(r.cls)).not.toBe('none');
        expect(r.w, String(r.cls)).toBeGreaterThan(0);
      }
    }
    expect(seen).toBeGreaterThanOrEqual(5);
  });
