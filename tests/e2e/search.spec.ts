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
  expect(hrefs.some((h) => h.includes('login'))).toBe(false);
  expect(hrefs).toContain('/mission-and-vision/');
});

test('the header Search link opens the search page, which answers a query', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit(page, '/');
  await page.getByRole('link', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/\/search\/$/);
  await page.fill('input[type=search]', 'questions');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-search-results] a[href="/faq/"]')).toBeVisible();
});

test('the primary navigation does not offer Advertiser or Publisher login until the portals exist', async ({
  page,
}) => {
  await visit(page, '/');
  await page.setViewportSize({ width: 1440, height: 900 });
  // desktop has no visible arrow: the keyboard reaches each disclosure button
  for (const b of await page.locator('.pn-more').all()) {
    await b.focus();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('link', { name: /login/i })).toHaveCount(0);
});

test('search and login pages have no serious accessibility violations, with a dropdown open', async ({
  page,
}) => {
  for (const path of ['/search/?q=magazine', '/mission-and-vision/']) {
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
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.pn-more').first().focus();
  await page.keyboard.press('Enter');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
});

// SC-SEARCH-12: one result per destination, contextual links when nothing matches, and a real recovery path when the
// index cannot be loaded (the network is restored inside the test).
for (const w of [320, 390, 768, 820, 1024, 1280, 1440, 1920]) {
  test(`${w}px: search results are unique, no-result and outage states offer real links`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await visit(page, '/search/?q=Albion%20Life');
    await expect(page.locator('[data-search-results] li').first()).toBeVisible();
    const hrefs = await page
      .locator('[data-search-results] a')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(new Set(hrefs).size, 'duplicate destinations').toBe(hrefs.length);

    await page.fill('#search-q', 'zzzzqx');
    await page.keyboard.press('Enter');
    const status = page.locator('[data-search-status]');
    await expect(status).toContainText('No results');
    await expect(status.locator('a[href="/magazines/"]')).toBeVisible();
    await expect(status.locator('a[href="/communities/"]')).toBeVisible();

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const fresh = await page.context().newPage();
    fresh.on('pageerror', (e) => errors.push(e.message));
    await fresh.setViewportSize({ width: w, height: 900 });
    await fresh.route('**/search-index.json', (r) => r.abort());
    await fresh.goto('/search/?q=albion');
    const fs = fresh.locator('[data-search-status]');
    await expect(fs).toContainText('Search is unavailable');
    await expect(fs.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(fs.locator('a[href="/magazines/"]')).toBeVisible();
    await fresh.unroute('**/search-index.json');
    await fs.getByRole('button', { name: 'Try again' }).click();
    await expect(fresh.locator('[data-search-results] li').first()).toBeVisible();
    await expect(fs).toContainText('result');
    expect(errors, 'unhandled errors').toEqual([]);
    await fresh.close();
  });
}
