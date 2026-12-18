// SC-VR-05 (owner, Dec 18): both illustrated Annual City Edition covers (Langley, Coquitlam) appear wherever editions
// appear, with a visible Preview and Coming Q1 2027 caption, no blank slot, no overflow, at every width.
import { expect, test } from '@playwright/test';
import { coverSlot6Px } from '../../src/lib/image-sizes';

for (const path of ['/advertise/', '/become-a-publisher/']) {
  for (const w of [320, 390, 768, 1024, 1280, 1440, 1920]) {
    test(`${path} ${w}px: both preview covers captioned, decoded, uncropped`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path);
      const grid = page.locator('.pg-covers');
      await grid.scrollIntoViewIfNeeded();
      await page.evaluate(async () => {
        for (const i of document.images) i.loading = 'eager';
        await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
      });
      for (const city of ['Langley', 'Coquitlam']) {
        const cap = grid.locator('figcaption', { hasText: city });
        await expect(cap).toHaveCount(1);
        await expect(cap).toContainText('Annual City Edition 2027');
        await expect(cap).toContainText('Preview');
        await expect(cap).toContainText('Coming Q1 2027');
        const img = grid.locator('figure', { hasText: city }).locator('img');
        expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth > 0)).toBe(true);
        const box = await img.boundingBox();
        expect(box!.width).toBeGreaterThan(80);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(w);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
}

for (const w of [320, 390, 768]) {
  test(`/advertise/ ${w}px: the enquiry action is in the first screen and jumps to the form`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/advertise/');
    const cta = page.getByRole('link', { name: 'Enquire about advertising' });
    const box = (await cta.boundingBox())!;
    expect(box.y + box.height, 'above the fold').toBeLessThan(900);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await cta.click();
    await expect(page).toHaveURL(/#lead-form$/);
    const form = (await page.locator('#lead-form').boundingBox())!;
    expect(form.y, 'form is at the top of the view after the jump').toBeLessThan(200);
  });
}

test('SC-VR-05-SIZES: the rendered cover width matches the slot the sizes attribute describes (6 covers, 3 columns)', async ({
  page,
}) => {
  for (const path of ['/advertise/', '/become-a-publisher/'])
    for (const w of [900, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path);
      const widths = await page
        .locator('.pg-covers img')
        .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
      for (const px of widths)
        expect(Math.abs(px - coverSlot6Px(w)), `${path} ${w}`).toBeLessThan(2);
    }
});
