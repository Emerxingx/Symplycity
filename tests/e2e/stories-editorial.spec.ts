// SC-EDITORIAL-02: the Stories index and article proof (development draft). No horizontal overflow, credited images,
// pending slots labelled, and keyboard paths: sample article (entered by direct URL; the index does not link to the samples) -> next story and back, and index lead -> edition page. Passing is not visual approval.
import { expect, test } from '@playwright/test';

const WIDTHS = [320, 390, 768, 1440];
const ROUTES = [
  '/stories/',
  '/stories/category/people/',
  '/stories/dev-layout-sample/',
  '/stories/dev-layout-sample-2/',
];

for (const route of ROUTES)
  for (const w of WIDTHS)
    test(`${route} at ${w}: no horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await expect(page.locator('main h1')).toHaveCount(1);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over).toBeLessThanOrEqual(0);
    });

test('index: lead feature, credited photos, onward links, pending slots labelled', async ({
  page,
}) => {
  await page.goto('/stories/');
  await expect(page.locator('.st-lead')).toHaveCount(1);
  await expect(page.locator('.st-lead .st-credit')).toContainText('Photo:');
  await expect(page.locator('.st-support > li')).toHaveCount(2);
  await expect(page.locator('.st-lead .st-go')).toHaveAttribute(
    'href',
    /^\/albion-life\/2026-11\/#topic-1$/,
  );
  await expect(page.locator('.st-lead')).toContainText('Byline and publish date: pending');
  for (const img of await page.locator('.st-figure img').all()) {
    expect(await img.getAttribute('src')).not.toMatch(/stock-preview|dev-placeholder/);
    expect((await img.getAttribute('alt')) ?? '').not.toBe('');
  }
  const text = await page.locator('main').innerText();
  expect(text).not.toMatch(/\bNews\b|United States|ZIP/);
});

test('article proof: hierarchy, credit, related and next story', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/stories/dev-layout-sample/');
  await expect(page.locator('main h1')).toContainText('Development layout sample');
  await expect(page.locator('.st-opening .st-credit')).toContainText('Photo:');
  await expect(page.locator('.st-related-list a')).toHaveCount(2);
  const width = await page
    .locator('.st-body p')
    .first()
    .evaluate((e) => e.getBoundingClientRect().width);
  const fontSize = await page
    .locator('.st-body p')
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(width / fontSize).toBeLessThan(40); // readable measure
  expect(
    await page
      .locator('.st-body p')
      .first()
      .evaluate((e) => getComputedStyle(e).fontFamily),
  ).toContain('Source Serif');
});

test('keyboard path: sample article (direct URL) -> next story -> back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/stories/');
  await page.goto('/stories/dev-layout-sample/'); // index has no article link (editions only), so the draft sample is reached by URL
  const next = page.locator('.st-next a');
  await next.focus();
  await expect(next).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/stories\/dev-layout-sample-2\/$/);
  const back = page.locator('.st-next a');
  await back.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/stories\/dev-layout-sample\/$/);
});

test('keyboard: Tab reaches the lead story link on the index', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/stories/');
  const lead = page.locator('.st-lead-h a');
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    if (await lead.evaluate((e) => e === document.activeElement)) break;
  }
  await expect(lead).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/albion-life\/2026-11\//);
});
