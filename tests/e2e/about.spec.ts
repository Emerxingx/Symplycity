// The About page (owner, Dec 22, 2026): photographs really fill the opening and closing bands, the covers line up, and nothing runs off the screen.
import { expect, test } from '@playwright/test';

for (const [width, height] of [
  [360, 740],
  [820, 1180],
  [1440, 900],
] as const) {
  test(`about lays out at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/about/');
    await expect(page.getByRole('heading', { level: 1, name: 'About SymplyCity' })).toBeVisible();

    const box = await page.evaluate(() => {
      const rect = (e: Element) => e.getBoundingClientRect();
      const bands = [...document.querySelectorAll('.ab-photo')].map((s) => {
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
