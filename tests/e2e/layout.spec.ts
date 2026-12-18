// Layout rules from docs/design/GLOBAL-DESIGN-SYSTEM.md, measured on the rendered page. The full
// seven-width sweep over every route is scripts/design/layout-audit.mjs.
import { expect, test, type Page } from '@playwright/test';

// Geometry does not depend on motion, and the hero video stalls Playwright WebKit on Windows.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const HOME = '/design-concepts/d/';

const boxes = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right };
    }),
  );

for (const width of [320, 768, 1024, 1440]) {
  test(`home holds the grid at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(HOME, { waitUntil: 'domcontentloaded' });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(over, 'horizontal overflow').toBeLessThanOrEqual(0);
    const [logo] = await boxes(page, '.site-header .brand');
    const [heading] = await boxes(page, '#hc-mag');
    expect(Math.abs(heading!.left - logo!.left), 'heading on the grid edge').toBeLessThanOrEqual(2);
  });
}

test('the magazine covers share one size and baseline, and fill the width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HOME, { waitUntil: 'domcontentloaded' });
  const covers = await boxes(page, '.issue-cover');
  expect(covers.length).toBe(6); // four existing titles plus Langley and Coquitlam (SC-Q1-2027-A)
  for (const c of covers) {
    expect(Math.abs(c.width - covers[0]!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.height - covers[0]!.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.top - covers[0]!.top)).toBeLessThanOrEqual(1);
  }
  const [wrap] = await boxes(page, '.rail-head');
  expect(wrap!.right - covers[3]!.right, 'no empty column').toBeLessThanOrEqual(2);
});

test('stories in a row start at the same height', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HOME, { waitUntil: 'domcontentloaded' });
  const [lead] = await boxes(page, '.hc-lead');
  const stories = await boxes(page, '.hc-story');
  expect(Math.abs(stories[0]!.top - lead!.top)).toBeLessThanOrEqual(1);
  expect(Math.abs(stories[1]!.top - lead!.top)).toBeLessThanOrEqual(1);
});
