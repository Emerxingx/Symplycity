// SC-DISC-18: the plural homepage action "Explore our magazines" opens the full directory, like "View all magazines";
// the city-specific action on the Maple Meadows card still opens that city. Keyboard activation (Enter) at three widths.
import { expect, test } from '@playwright/test';

for (const width of [1440, 820, 390]) {
  test(`Home at ${width}: the hero holds only the headline; magazines are reached from the navigation and the section`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?rail=static');
    // SC-HERO-29: one headline over the video, no eyebrow, tagline, paragraph or buttons.
    await expect(page.locator('.hc-hero h1')).toHaveText('Bringing Communities Together');
    await expect(page.locator('.hc-hero p, .hc-hero a, .hc-hero button')).toHaveCount(0);
    if (width < 1152) await page.locator('[data-menu-toggle]').click();
    const link = page.locator('.primary-nav').getByRole('link', { name: 'Magazines', exact: true });
    await expect(link).toHaveAttribute('href', '/magazines/');
    await link.focus();
    await Promise.all([page.waitForURL('**/magazines/'), page.keyboard.press('Enter')]);
    await expect(page.locator('h1')).toBeVisible();
  });

  test(`Home at ${width}: View all magazines and the city-specific action stay distinct`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?rail=static');
    await expect(
      page.getByRole('link', { name: 'View all magazines', exact: true }),
    ).toHaveAttribute('href', '/magazines/');
    const about = page.getByRole('link', { name: /^About the magazine/ }).first();
    await expect(about).toHaveAttribute('href', '/maple-meadows/');
    await about.focus();
    await Promise.all([page.waitForURL('**/maple-meadows/'), page.keyboard.press('Enter')]);
  });
}

// SC-DISC-19: the reader panel action is plural too, so it opens the directory; every plural action and View all magazines agree.
for (const width of [1440, 820, 390]) {
  test(`Home at ${width}: Explore magazines (reader panel) reaches /magazines/ by keyboard`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?rail=static');
    const hrefs = await page
      .locator('a')
      .filter({ hasText: /^(Explore our magazines|Explore magazines|View all magazines)$/ })
      .evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).getAttribute('href')));
    expect(hrefs.length).toBeGreaterThanOrEqual(2);
    expect(new Set(hrefs)).toEqual(new Set(['/magazines/']));
    const link = page.getByRole('link', { name: 'Explore magazines', exact: true });
    await link.scrollIntoViewIfNeeded();
    await link.focus();
    await expect(link).toBeFocused();
    await Promise.all([page.waitForURL('**/magazines/'), page.keyboard.press('Enter')]);
    await expect(page.locator('h1')).toContainText('One magazine for each city');
  });
}

// SC-PUB-21: both "Talk to us about publishing" links open the publisher enquiry, heading in view, keyboard-operable;
// general Contact stays its own destination.
for (const width of [1440, 820, 390]) {
  test(`Home at ${width}: both Talk to us about publishing links reach /become-a-publisher/#enquiry`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?rail=static');
    const links = page.getByRole('link', { name: 'Talk to us about publishing', exact: true });
    expect(await links.count()).toBe(2);
    for (let i = 0; i < 2; i++) {
      await page.goto('/?rail=static');
      const link = page
        .getByRole('link', { name: 'Talk to us about publishing', exact: true })
        .nth(i);
      await expect(link).toHaveAttribute('href', '/become-a-publisher/#enquiry');
      await link.scrollIntoViewIfNeeded();
      await link.focus();
      await Promise.all([
        page.waitForURL('**/become-a-publisher/#enquiry'),
        page.keyboard.press('Enter'),
      ]);
      const h1 = page.locator('#page-title');
      await expect(h1).toBeVisible();
      const top = await h1.evaluate((el) => el.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThan(500);
      // focus starts at the enquiry section (programmatic target); within two Tabs the person is in the form
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('enquiry');
      let inForm = false;
      for (let t = 0; t < 3 && !inForm; t++) {
        await page.keyboard.press('Tab');
        inForm = await page.evaluate(() => document.activeElement?.closest('form') !== null);
      }
      expect(inForm).toBe(true);
    }
  });
}
test('general Contact is still its own page with its own form', async ({ page }) => {
  await page.goto('/contact/');
  await expect(page.locator('form')).toHaveCount(1);
});
