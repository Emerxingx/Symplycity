// SC-Q-HOME-FINISH: the four inset editorial photographs (selector, about, two themes; the two feature panels are full-bleed backgrounds) below the home hero have 14 px corners; hero, rail covers and heading untouched.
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
        feature: radii('.hc-sel-img img, .hc-about-img img'),
        story: radii('.hc-theme-img img'),
        rail: radii('.rail .hm-cover img'),
        hero: radii('.hv img, .hv video'),
      };
    });
    expect(
      r.feature.length + r.story.length,
      'four inset photographs (selector, about, two themes)',
    ).toBe(4);
    for (const x of [...r.feature, ...r.story]) expect(x).toBe('14px');
    for (const x of [...r.rail, ...r.hero]) expect(parseFloat(x)).toBe(0);
  });
}
