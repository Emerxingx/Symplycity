// SC-STORY-20: each featured homepage story opens the verified edition line it comes from, with an explicit edition action,
// The action label is "View issue contents": the edition month is printed once in the card (SC-STORY-20-E/F).
// never the archive overview. No article pages exist, so nothing is invented; the target line must match the headline.
import { expect, test } from '@playwright/test';

const STORIES = [
  [
    'One season at the Bell-Irving Hatchery',
    '/albion-life/2026-11/',
    'topic-1',
    'View issue contents',
  ],
  ['A Japanese Canadian farming family', '/albion-life/2026-11/', 'topic-2', 'View issue contents'],
  [
    'Halloween displays, Diwali shopping',
    '/albion-life/2026-11/',
    'topic-3',
    'View issue contents',
  ],
  ['A family-run Albion market', '/albion-life/2026-10/', 'topic-1', 'View issue contents'],
  ['How Kanaka Creek got its name', '/albion-life/2026-10/', 'topic-2', 'View issue contents'],
] as const;

test('the five featured stories are five different, correct destinations', async ({ page }) => {
  await page.goto('/');
  const hrefs = await page
    .locator('.hc-stories a.hc-card-link')
    .evaluateAll((a) => a.map((x) => x.getAttribute('href')));
  expect(hrefs).toHaveLength(5);
  expect(new Set(hrefs).size).toBe(5);
  expect(hrefs).not.toContain('/albion-life/');
});

for (const width of [1440, 820, 390])
  for (const [headline, path, id, action] of STORIES)
    test(`Home at ${width}: "${headline}" reaches ${path}#${id}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const card = page.locator('.hc-stories a.hc-card-link', { hasText: headline });
      await expect(card.locator('.hc-action')).toHaveText(action);
      await card.scrollIntoViewIfNeeded();
      await card.focus();
      await Promise.all([page.waitForURL(`**${path}#${id}`), page.keyboard.press('Enter')]);
      const item = page.locator(`#${id}`);
      await expect(item).toBeVisible();
      await expect(item).toContainText(
        new RegExp(headline.slice(0, 24).replace(/[-.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
      );
      const inView = await item.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.top < window.innerHeight;
      });
      expect(inView).toBe(true);
    });
