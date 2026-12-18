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

// SC-FORM-13: the form itself opens the page, so the first field is in the first screen (no separate jump button).
for (const w of [320, 390, 768]) {
  test(`/advertise/ ${w}px: the enquiry form's first field is in the first screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/advertise/');
    const box = (await page.locator('#name').boundingBox())!;
    expect(box.y + box.height, 'above the fold').toBeLessThan(900);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole('link', { name: 'Enquire about advertising' })).toHaveCount(0);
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

test('Poll 36: at tablet widths the two cover columns sit together (inner gap = the gutter, about 20 px) and stay aligned with the heading', async ({
  page,
}) => {
  for (const path of ['/advertise/', '/become-a-publisher/'])
    for (const w of [768, 820]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path);
      const m = await page.evaluate(() => {
        const li = [...document.querySelectorAll('.pg-covers li')].map((e) =>
          e.getBoundingClientRect(),
        );
        const h = document.querySelector('#s-mags')!.getBoundingClientRect();
        return {
          gap: Math.round(li[1]!.left - li[0]!.right),
          first: Math.round(li[0]!.left),
          h2: Math.round(h.left),
        };
      });
      expect(m.gap, `${path} ${w}`).toBeLessThanOrEqual(24);
      expect(m.gap).toBeGreaterThanOrEqual(16);
      expect(Math.abs(m.first - m.h2)).toBeLessThanOrEqual(2);
    }
});
