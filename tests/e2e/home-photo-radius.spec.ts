// SC-Q-HOME-FINISH: the six inset editorial photographs below the home hero have 14 px corners; hero, rail covers and heading untouched.
import { expect, test } from '@playwright/test';

for (const w of [390, 768, 1440]) {
  test(`${w}px: feature and story photographs use the 14 px panel radius, the rail covers stay square`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    const r = await page.evaluate(() => {
      const radii = (sel: string) =>
        [...document.querySelectorAll(sel)].map((e) => getComputedStyle(e).borderTopLeftRadius);
      return {
        feature: radii('.hc-feature-img img'),
        story: radii('.hc-story-img img'),
        rail: radii('.rail .issue-cover img'),
        hero: radii('.hv img, .hv video'),
      };
    });
    expect(r.feature.length + r.story.length, 'six inset photographs').toBe(6);
    for (const x of [...r.feature, ...r.story]) expect(x).toBe('14px');
    for (const x of [...r.rail, ...r.hero]) expect(parseFloat(x)).toBe(0);
  });
}
