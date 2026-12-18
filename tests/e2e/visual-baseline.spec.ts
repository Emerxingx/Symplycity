// Owner-approved design baseline (directive Dec 17, 2026): the corporate masthead with its right-aligned Menu,
// the open menu, and the Discover our magazines showcase (heading, cards, covers). A failure means the
// rendered design changed. If the change is an AUTHORISED content update (a new edition, a new cover), review
// the diff and refresh with `npx playwright test visual-baseline --update-snapshots`; if it is a design change,
// it needs the owner's approval first (docs/design/OWNER-APPROVED-DESIGN-BASELINE.md).
// The showcase has no announcement line (removed by the owner, Dec 17); do not restore it.
import { expect, test } from '@playwright/test';
import { visit } from './support';

const WIDTHS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'tablet-820', width: 820, height: 1000 },
  { name: 'phone-390', width: 390, height: 844 },
];

const SHOT = { animations: 'disabled', maxDiffPixelRatio: 0.01 } as const;

for (const v of WIDTHS) {
  test.describe(`approved baseline at ${v.name}`, () => {
    // Reduced motion keeps the static grid still. Without it the six-card static grid drifts stepwise after 4 s (SC-RAIL-STATIC-01), which
    // moved the rail under the screenshot and was mistaken for a design change (SC-POLISH-DIFF-01). The approved look is the still state.
    test.use({ viewport: { width: v.width, height: v.height }, reducedMotion: 'reduce' });

    // SUPERSEDED by owner directive SC-NAV-01 (Dec 18): the hamburger masthead and Menu panel no longer exist. The committed
    // snapshots are KEPT UNCHANGED (never regenerated to pass); these two are skipped until the owner approves new masthead
    // captures. Navigation behaviour is guarded by tests/e2e/nav.spec.ts. The showcase tests below are unaffected.
    test.skip('corporate masthead with the right-aligned Menu (superseded by SC-NAV-01)', async ({
      page,
    }) => {
      await visit(page, '/?rail=static');
      await expect(page.locator('.site-header')).toHaveScreenshot(`masthead-${v.name}.png`, SHOT);
    });

    test.skip('the Menu opened (superseded by SC-NAV-01)', async ({ page }) => {
      await visit(page, '/?rail=static');
      await page.locator('.menu summary').click();
      await expect(page.locator('.site-header')).toHaveScreenshot(`menu-open-${v.name}.png`, SHOT);
    });

    test('Discover our magazines: heading and the magazine cards', async ({ page }) => {
      await visit(page, '/?rail=static');
      await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
      // Covers are lazy: load and decode every one so a blank panel can never become the baseline.
      await page.locator('.hc-magazines .rail img').evaluateAll((imgs) =>
        Promise.all(
          imgs.map((i) => {
            const img = i as HTMLImageElement;
            img.loading = 'eager';
            return img.decode();
          }),
        ),
      );
      await expect(page.locator('.hc-magazines .rail')).toHaveScreenshot(
        `magazine-cards-${v.name}.png`,
        SHOT,
      );
      await expect(page.locator('.hc-magazines h2')).toHaveScreenshot(
        `magazine-heading-${v.name}.png`,
        SHOT,
      );
    });
  });
}

// The approved structure, independent of pixels: four equal columns on a wide desktop, covers uncropped.
test('wide desktop keeps four equal-width cards and uncropped covers', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit(page, '/?rail=static');
  const cards = page.locator('.hc-magazines .rail-track > li');
  expect(await cards.count()).toBe(6);
  const widths = await cards.evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().width)),
  );
  expect(new Set(widths).size, `equal widths ${widths}`).toBe(1);
  const tops = await cards.evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().top)),
  );
  expect(new Set(tops).size, 'one row').toBe(1);
  const fits = await page
    .locator('.hc-magazines .rail img')
    .evaluateAll((imgs) => imgs.map((i) => getComputedStyle(i).objectFit));
  for (const f of fits) expect(f, 'no cropping').not.toBe('cover');
});
