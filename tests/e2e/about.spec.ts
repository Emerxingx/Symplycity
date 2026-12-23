// The About page (owner, Dec 22, 2026): photographs really fill the opening band and Take part, the covers line up, and nothing runs off the screen.
import { expect, test } from '@playwright/test';

for (const [width, height] of [
  [360, 740],
  [820, 1180],
  [1440, 900],
] as const) {
  test(`about lays out at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' }); // the slow zoom would move the edges while they are measured
    await page.goto('/about/');
    await expect(page.getByRole('heading', { level: 1, name: 'About SymplyCity' })).toBeVisible();

    const box = await page.evaluate(() => {
      const rect = (e: Element) => e.getBoundingClientRect();
      const bands = [...document.querySelectorAll('.ab-photo, .tp')].map((s) => {
        const band = rect(s);
        const img = rect(s.querySelector('img')!);
        return [
          img.width - band.width,
          img.height - band.height,
          img.top - band.top,
          img.left - band.left,
        ];
      });
      return {
        bands,
        covers: [...document.querySelectorAll('.ab-covers li')].map((li) => rect(li).top),
        collage: [...document.querySelectorAll('.ab-collage img')].map((i) =>
          Math.min(rect(i).width, rect(i).height),
        ),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(box.bands).toHaveLength(2);
    for (const gap of box.bands.flat()) expect(Math.abs(gap)).toBeLessThan(1);
    expect(box.covers).toHaveLength(4);
    expect(new Set(box.covers.map(Math.round)).size).toBe(width < 768 ? 2 : 1);
    expect(box.collage).toHaveLength(6);
    for (const side of box.collage) expect(side).toBeGreaterThan(100);
    expect(box.overflow).toBeLessThanOrEqual(0);
  });
}

test('Take part moves slowly through five photographs, and Pause motion stops it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/about/');
  const band = page.locator('.tp [data-moving-photos]');
  await expect(band).toHaveAttribute('data-moving', '');
  await expect(band).toHaveAttribute('data-resting', '');
  await band.scrollIntoViewIfNeeded();
  await expect(band).not.toHaveAttribute('data-resting', '');
  await expect(band.locator('.mp-scene')).toHaveCount(5);
  const states = () =>
    band
      .locator('.mp-scene')
      .evaluateAll((all) => all.map((e) => getComputedStyle(e).animationPlayState));
  expect(new Set(await states())).toEqual(new Set(['running']));

  await page.locator('[data-motion-toggle]').evaluate((b: HTMLElement) => b.click());
  await expect(band).toHaveAttribute('data-resting', '');
  expect(new Set(await states())).toEqual(new Set(['paused']));
});

test('Take part stands still on its first photograph with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about/');
  const band = page.locator('.tp [data-moving-photos]');
  await expect(band).not.toHaveAttribute('data-moving', '');
  const shown = await band
    .locator('.mp-scene')
    .evaluateAll((all) => all.map((e) => getComputedStyle(e).opacity));
  expect(shown).toEqual(['1', '0', '0', '0', '0']);
});
