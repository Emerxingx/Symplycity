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
    {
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
    await expect(page.locator('.ph-mark')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

for (const w of WIDTHS) {
  test(`${w}px: Magazines opens publication-led (covers), Communities keeps the local photograph (SC-EXEC-12 row 06)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/magazines/');
    await expect(page.locator('.ph .ph-media')).toHaveCount(0);
    expect(await page.locator('.ph-covers img').count()).toBe(3);
    const mag = await page.locator('.ph h1').innerText();
    await page.goto('/communities/');
    await expect(page.locator('.ph .ph-media img')).toHaveCount(1);
    expect(await page.locator('.ph h1').innerText()).not.toBe(mag);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('About: two covers fill their own row with no empty third column, at every width', async ({
  page,
}) => {
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/about/');
    const m = await page.evaluate(() => {
      const ul = document.querySelector('.ph-covers')!;
      const li = [...ul.children].map((e) => e.getBoundingClientRect());
      const u = ul.getBoundingClientRect();
      return {
        n: li.length,
        right: Math.round(li[li.length - 1]!.right),
        ulRight: Math.round(u.right),
        vw: innerWidth,
      };
    });
    expect(m.n).toBe(2);
    expect(m.ulRight - m.right, `${w}: no empty third column`).toBeLessThanOrEqual(2);
    expect(m.right).toBeLessThanOrEqual(m.vw);
  }
});
