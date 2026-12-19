// SC-DISC-18: the plural homepage action "Explore our magazines" opens the full directory, like "View all magazines";
// the city-specific action on the Maple Meadows card still opens that city. Keyboard activation (Enter) at three widths.
import { expect, test } from '@playwright/test';

for (const width of [1440, 820, 390]) {
  test(`Home at ${width}: Enter on Explore our magazines reaches /magazines/`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Explore our magazines', exact: true });
    await expect(link).toHaveAttribute('href', '/magazines/');
    await link.focus();
    await expect(link).toBeFocused();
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
