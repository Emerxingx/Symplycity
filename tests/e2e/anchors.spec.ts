// SC-ANCHOR-33 (extends SC-PUB-21): a fragment link never lands under the sticky bar. Direct loads and keyboard activation, phone,
// tablet and desktop: the target's first line is clear of the bar's bottom edge.
import { expect, test } from '@playwright/test';

const TARGETS: [string, string][] = [
  ['/advertise/', '#find'],
  ['/advertise/', '#lead-form'],
  ['/advertise/', '#faq-heading'],
  ['/become-a-publisher/', '#enquiry'],
  ['/become-a-publisher/', '#s-does'],
  ['/become-a-publisher/', '#s-model'],
  ['/become-a-publisher/', '#s-start'],
  ['/albion-life/2026-11/', '#topic-1'],
  ['/albion-life/2026-10/', '#topic-2'],
  ['/maple-meadows/advertise/', '#lead-form'],
];

const clear = (page: import('@playwright/test').Page, hash: string) =>
  page.evaluate((h) => {
    const t = document.querySelector(h)!;
    const heading = t.querySelector('h1, h2, h3') ?? t;
    const bar = document.querySelector('.site-header')!.getBoundingClientRect().bottom;
    return {
      gap: Math.round(heading.getBoundingClientRect().top - bar),
      top: Math.round(t.getBoundingClientRect().top - bar),
    };
  }, hash);

for (const w of [390, 820, 1440])
  test(`direct loads at ${w}: every anchor target clears the sticky bar`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: w, height: 900 });
    for (const [path, hash] of TARGETS) {
      await page.goto(path + hash);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const r = await clear(page, hash);
      expect(r.gap, `${path}${hash}@${w} heading`).toBeGreaterThanOrEqual(0);
      expect(r.top, `${path}${hash}@${w} target`).toBeGreaterThanOrEqual(-1);
    }
  });

for (const w of [390, 820]) {
  test(`keyboard activation at ${w}: Communities publishing link and homepage links land clear and focused`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/communities/');
    const link = page.getByRole('link', { name: 'Become a publisher', exact: true });
    await link.focus();
    await Promise.all([
      page.waitForURL('**/become-a-publisher/#enquiry'),
      page.keyboard.press('Enter'),
    ]);
    await page.waitForTimeout(300);
    expect((await clear(page, '#enquiry')).gap).toBeGreaterThanOrEqual(0);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('enquiry');
    await page.goto('/?rail=static');
    // the homepage no longer has the publisher link here (HOME-V1-10); its in-page FAQ anchor takes the same keyboard path
    const l2 = page.locator('.site-footer a[href="/#hc-faq"]').first();
    await l2.scrollIntoViewIfNeeded();
    await l2.focus();
    await Promise.all([page.waitForURL('**/#hc-faq'), page.keyboard.press('Enter')]);
    await page.waitForTimeout(300);
    expect((await clear(page, '#hc-faq')).gap).toBeGreaterThanOrEqual(0);
  });

  test(`phone menu link to an in-page anchor closes the menu and clears the bar at ${w}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/advertise/');
    await page.locator('[data-menu-toggle]').click();
    await page
      .getByRole('button', { name: 'More from Advertise & Sponsor', exact: true })
      .press('Enter');
    await page
      .locator('.primary-nav')
      .getByRole('link', { name: 'Advertising FAQs', exact: true })
      .click();
    await page.waitForTimeout(300);
    await expect(page.locator('.pn-more[aria-expanded="true"]')).toHaveCount(0);
    expect((await clear(page, '#faq-heading')).gap).toBeGreaterThanOrEqual(0);
  });
}

test('the 404 page offers Browse magazines and no city default', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.getByRole('link', { name: 'Browse magazines', exact: true })).toHaveAttribute(
    'href',
    '/magazines/',
  );
  await expect(page.locator('main a[href*="maple-meadows"]')).toHaveCount(0);
});
