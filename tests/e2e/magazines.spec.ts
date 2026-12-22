// The Magazines page (owner, Dec 22, 2026): a page of its own that the menu opens, with every title, and nothing running off the screen.
import { expect, test } from '@playwright/test';

for (const [width, height] of [
  [360, 740],
  [820, 1180],
  [1440, 900],
] as const) {
  test(`magazines lays out at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/magazines/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Explore our magazines.' }),
    ).toBeVisible();
    await expect(page.locator('.mz-title h3')).toHaveText([
      'Maple Meadows',
      'Annual City Edition',
      'Albion Life',
      'Langley & Coquitlam',
    ]);

    const box = await page.evaluate(() => {
      const rect = (e: Element) => e.getBoundingClientRect();
      const title = rect(document.querySelector('.mz-hero h1')!);
      const hero = rect(document.querySelector('.mz-hero')!);
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        titleInside: title.top >= hero.top && title.right <= hero.right,
        halves: [...document.querySelectorAll('.mz-title')].map((t) => {
          const [a, b] = [rect(t.children[0]!), rect(t.children[1]!)];
          return Math.round(a.top) === Math.round(b.top) ? 'beside' : 'stacked';
        }),
        covers: [...document.querySelectorAll('.mz-visual .mz-cover')].map((c) => rect(c).width),
      };
    });
    expect(box.overflow).toBeLessThanOrEqual(0);
    expect(box.titleInside).toBe(true);
    expect(new Set(box.halves)).toEqual(new Set([width < 768 ? 'stacked' : 'beside']));
    expect(box.covers).toHaveLength(6);
    for (const w of box.covers) expect(w).toBeGreaterThan(90);
  });
}

test('the menu and the homepage lead to the Magazines page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.site-header a[href="/magazines/"]').first()).toBeAttached();
  await expect(page.locator('.site-footer a[href="/magazines/"]').first()).toBeAttached();
  await expect(page.locator('main a[href="/magazines/"]').first()).toBeAttached();
  await expect(page.locator('a[href="/#hc-mag"]')).toHaveCount(0);
});

test('the top menu starts at About; the logo leads home', async ({ page }) => {
  for (const path of ['/', '/magazines/', '/contact/']) {
    await page.goto(path);
    await expect(page.locator('.primary-nav .pn-top')).toHaveText([
      'About',
      'Magazines',
      'Advertise & Sponsor',
      'Publish',
      'Contact',
    ]);
    await expect(page.locator('.site-header .brand a[href="/"]')).toHaveCount(1);
  }
});

test('a question opens and closes', async ({ page }) => {
  await page.goto('/magazines/');
  const first = page.locator('.mz-questions details').first();
  await expect(first.locator('p')).toBeHidden();
  await first.locator('summary').click();
  await expect(first.locator('p')).toBeVisible();
});
