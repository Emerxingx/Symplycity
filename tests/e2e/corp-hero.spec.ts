// SC-UX-11-CORP: About and Mission have distinct, text-led heroes (no shared landscape band). About shows real published covers,
// Mission the brand mark and a clear link to the editorial standards. Functional geometry only; not visual approval.
import { expect, test } from '@playwright/test';

const WIDTHS = [320, 390, 768, 1024, 1280, 1440, 1920];

for (const w of WIDTHS) {
  test(`${w}px: About hero shows published covers and a next step, Mission a mark and the standards link`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/about/');
    await expect(page.locator('.ph .ph-media')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(
      page
        .locator('.ph')
        .getByRole('link', { name: /magazines/i })
        .first(),
    ).toHaveAttribute('href', '/magazines/');
    if (w >= 1024) {
      await page.evaluate(async () => {
        for (const i of document.images) i.loading = 'eager';
        await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
      });
      const covers = page.locator('.ph-covers img');
      expect(await covers.count()).toBeGreaterThanOrEqual(2);
      for (const el of await covers.all()) {
        expect(await el.evaluate((e: HTMLImageElement) => e.naturalWidth > 0)).toBe(true);
        const b = (await el.boundingBox())!;
        expect(b.x + b.width).toBeLessThanOrEqual(w);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    await page.goto('/mission-and-vision/');
    await expect(page.locator('.ph .ph-media')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const std = page.locator('.ph').getByRole('link', { name: 'Our editorial standards' });
    await expect(std).toBeVisible();
    expect(await std.getAttribute('href')).toMatch(/standards/);
    if (w >= 1024) await expect(page.locator('.ph-mark')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
