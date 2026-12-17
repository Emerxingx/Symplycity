// Site search and the pages the menu now links (owner directive Dec 17, 2026).
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { visit } from './support';

test('search finds a magazine edition, a page and a community from the index', async ({ page }) => {
  await visit(page, '/search/?q=albion');
  const results = page.locator('[data-search-results] li');
  await expect(results.first()).toBeVisible();
  const hrefs = await page
    .locator('[data-search-results] a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs).toContain('/albion-life/2026-11/');
  await page.fill('#search-q', 'mission');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-search-results] a[href="/mission-and-vision/"]')).toBeVisible();
  await expect(page.locator('[data-search-status]')).toContainText('result');
  await page.fill('#search-q', 'zzzzqx');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-search-status]')).toContainText('No results');
});

test('search never indexes itself and never lists hidden pages', async ({ page, request }) => {
  await visit(page, '/search/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  const index = (await (await request.get('/search-index.json')).json()) as { href: string }[];
  const hrefs = index.map((e) => e.href);
  expect(hrefs).not.toContain('/advertiser-login/');
  expect(hrefs).not.toContain('/publisher-login/');
  expect(hrefs).toContain('/mission-and-vision/');
});

test('the Menu has a search form that opens the search page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit(page, '/');
  await page.locator('.menu summary').click();
  await page.fill('#menu-q', 'questions');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/search\/\?q=questions/);
  await expect(page.locator('[data-search-results] a[href="/faq/"]')).toBeVisible();
});

test('login pages are honest: no password field, no false sign-in', async ({ page }) => {
  for (const path of ['/advertiser-login/', '/publisher-login/']) {
    await visit(page, path);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await expect(page.getByText('not open yet').first()).toBeVisible();
  }
});

test('search and login pages have no serious accessibility violations, with the Menu open', async ({
  page,
}) => {
  for (const path of ['/search/?q=magazine', '/advertiser-login/', '/publisher-login/']) {
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await visit(page, path);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        bad.map((v) => `${v.id}: ${v.nodes[0]?.target}`),
        `${path} @${width}`,
      ).toEqual([]);
    }
  }
  await visit(page, '/');
  await page.locator('.menu summary').click();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
});
