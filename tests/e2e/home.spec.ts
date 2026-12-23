// The Home sections below the magazine rail (owner, Dec 22, 2026): moving photographs, layered covers and tall photo panels.
import { expect, test } from '@playwright/test';

for (const [width, height] of [
  [360, 740],
  [820, 1180],
  [1440, 900],
] as const) {
  test(`home lays out at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' }); // the slow zoom would move the edges while they are measured
    await page.goto('/');
    const box = await page.evaluate(() => {
      const rect = (e: Element) => e.getBoundingClientRect();
      const photos = [
        ...document.querySelectorAll('.hs-invite, .hs-title, .hs-stories li:has(.hs-ground)'),
      ];
      return {
        gaps: photos.map((s) => {
          const [outer, img] = [rect(s), rect(s.querySelector('img')!)];
          return [img.width - outer.width, img.height - outer.height, img.top - outer.top];
        }),
        // The people band's photograph starts a little below its edge, under the headline, and reaches its foot.
        people: ((band) => {
          const [outer, img] = [rect(band), rect(band.querySelector('img')!)];
          return [img.top - outer.top, outer.bottom - img.bottom, img.width - outer.width];
        })(document.querySelector('.hs-people')!),
        // Words, covers and pages stay inside the screen; the giant y is decoration that may be cut.
        cut: [
          ...document.querySelectorAll(
            '.hs :is(h2, h3, p, a, summary, .hs-cover, .hs-big-cover, .hs-spread)',
          ),
        ]
          .filter((e) => rect(e).left < -1 || rect(e).right > window.innerWidth + 1)
          .map((e) => e.textContent!.trim().slice(0, 40)),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(box.gaps).toHaveLength(5);
    for (const gap of box.gaps.flat()) expect(Math.abs(gap)).toBeLessThan(1);
    expect(box.people.map(Math.round)).toEqual([width < 768 ? 80 : 48, 0, 0]);
    expect(box.cut).toEqual([]);
    expect(box.overflow).toBeLessThanOrEqual(0);
  });
}

test('the page opens on a real cover story, and shows its trust facts and business message', async ({
  page,
}) => {
  await page.goto('/');
  const story = page.locator('.hs > :first-child > :first-child');
  await expect(story.getByRole('heading', { level: 2 })).toContainText('Bell-Irving Hatchery');
  await expect(story.locator('.hs-big-cover img')).toHaveAttribute('alt', /volunteers/);
  await expect(page.locator('.hs-facts li')).toHaveCount(4);
  await expect(page.locator('.hs-choose').getByRole('link')).toHaveCount(3);
  await expect(page.locator('.hs-choose .is-business .cta')).toBeVisible();
  // Each story link reaches its edition, and no link leads back to its own section.
  const hrefs = await page
    .locator('.hs a')
    .evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
  expect(hrefs.filter((h) => h.startsWith('/#') || h.startsWith('#'))).toEqual([]);
  await page.goto('/albion-life/');
  for (const h of hrefs.filter((x) => x.startsWith('/albion-life/#')))
    await expect(page.locator(`[id="${h.split('#')[1]}"]`)).toHaveCount(1);
});

test('both moving bands run on screen, rest off screen, and stop with Pause motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const bands = page.locator('.hs [data-moving-photos]');
  await expect(bands).toHaveCount(2);
  for (const band of [bands.first(), bands.last()]) {
    await expect(band.locator('.mp-scene')).toHaveCount(3);
    await expect(band).toHaveAttribute('data-moving', '');
    await expect(band).toHaveAttribute('data-resting', '');
    await band.scrollIntoViewIfNeeded();
    await expect(band).not.toHaveAttribute('data-resting', '');
  }
  await expect(bands.first()).toHaveAttribute('data-resting', '');
  await page.locator('[data-motion-toggle]').evaluate((b: HTMLElement) => b.click());
  await expect(bands.last()).toHaveAttribute('data-resting', '');
});

test('with reduced motion each band stands still on its first photograph', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const band of await page.locator('.hs [data-moving-photos]').all()) {
    await expect(band).not.toHaveAttribute('data-moving', '');
    const shown = await band
      .locator('.mp-scene')
      .evaluateAll((all) => all.map((e) => getComputedStyle(e).opacity));
    expect(shown).toEqual(['1', '0', '0']);
  }
});
