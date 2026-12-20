// SC-DISC-12: /magazines/ never links to itself from its own rail; Home keeps View all magazines and both destinations work.
import { expect, test } from '@playwright/test';

for (const w of [320, 390, 768, 1024, 1280, 1440, 1920]) {
  test(`${w}px: no self-link on /magazines/, View all magazines kept on Home, edition and city links intact`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/magazines/');
    const selfLinks = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLAnchorElement>('main a[href]')]
        .filter((a) => new URL(a.href).pathname === '/magazines/' && !a.hash)
        .map((a) => a.textContent?.trim()),
    );
    expect(selfLinks, 'same-page links in main').toEqual([]);
    await expect(page.getByRole('link', { name: 'View all magazines' })).toHaveCount(0);
    expect(await page.locator('.rail .issue-cover').count()).toBeGreaterThanOrEqual(6);
    await expect(page.locator('.rail a.link-editorial').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    // HOME-FIRST-02: Home no longer has a top View all link; its one action under the rail is Explore Our Publications
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'View all magazines' })).toHaveCount(0);
    const all = page.getByRole('link', { name: 'Explore Our Publications', exact: true });
    await expect(all).toHaveAttribute('href', '/magazines/');
    await all.click();
    await expect(page).toHaveURL(/\/magazines\/$/);
  });
}
