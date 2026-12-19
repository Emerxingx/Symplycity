// SC-NAV-28 masthead behaviour: Home floats over the hero (transparent, protected, light lockup backing) and turns solid and compact
// after scrolling; interior pages are solid and sticky from the start; no layout shift, nothing hidden under the bar, visible focus.
import { expect, test, type Page } from '@playwright/test';

const bg = (page: Page) =>
  page.locator('.site-header').evaluate((el) => getComputedStyle(el).backgroundColor);
const rect = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), height: Math.round(r.height), bottom: Math.round(r.bottom) };
  });

for (const w of [390, 820, 1440]) {
  test(`Home at ${w}: bar floats over the hero, then is solid and sticky after scrolling`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const hero = await rect(page, '.hc-hero');
    expect(hero.top, 'hero starts at the top of the page (no layout shift)').toBe(0);
    expect(await bg(page)).toMatch(/rgba\(0, 0, 0, 0\)|transparent/); // gradient only, no solid fill
    const gradient = await page
      .locator('.site-header')
      .evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(gradient, 'top scrim').toContain('linear-gradient');
    // the lockup keeps a light backing over the moving video
    const brandBg = await page
      .locator('.site-header .brand')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(brandBg).not.toMatch(/rgba\(0, 0, 0, 0\)/);
    await page.mouse.wheel(0, 900);
    await expect(page.locator('.site-header')).toHaveAttribute('data-compact', '');
    await page.waitForTimeout(250);
    expect((await rect(page, '.site-header')).top).toBe(0);
    expect(await bg(page)).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    await page.mouse.wheel(0, -3000);
    await expect(page.locator('.site-header')).not.toHaveAttribute('data-compact', '');
  });
}

for (const w of [390, 1440])
  test(`interior page at ${w}: solid and sticky from the start, content begins below the bar`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/advertise/');
    expect(await bg(page)).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    const bar = await rect(page, '.site-header');
    const main = await rect(page, 'main');
    expect(main.top).toBeGreaterThanOrEqual(bar.bottom - 1);
    await page.mouse.wheel(0, 1200);
    await page.waitForTimeout(200);
    expect((await rect(page, '.site-header')).top).toBe(0);
  });

test('opening the phone menu over the hero makes the bar solid and readable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/?rail=static');
  await page.locator('[data-menu-toggle]').click();
  expect(await bg(page)).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  const colour = await page
    .locator('.primary-nav .pn-top', { hasText: 'Communities' })
    .evaluate((el) => getComputedStyle(el).color);
  expect(colour).not.toBe('rgb(255, 255, 255)');
});

test('anchors and keyboard focus are not hidden under the sticky bar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/advertise/#find');
  await page.waitForTimeout(400);
  const gap = await page.evaluate(
    () =>
      document.getElementById('find')!.getBoundingClientRect().top -
      document.querySelector('.site-header')!.getBoundingClientRect().bottom,
  );
  expect(gap).toBeGreaterThanOrEqual(0);
  await page.goto('/faq/');
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
  const hidden = await page.evaluate(() => {
    const e = document.activeElement as HTMLElement;
    return (
      e.getBoundingClientRect().top <
      document.querySelector('.site-header')!.getBoundingClientRect().bottom
    );
  });
  expect(hidden, 'focused control is clear of the bar').toBe(false);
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
    expect(seen).toBeGreaterThanOrEqual(3);
  });
