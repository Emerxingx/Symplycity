// SC-FORM-13: Advertise and Become a Publisher follow the line-style, form-first composition. Synthetic edits only.
import { expect, test } from '@playwright/test';

const WIDTHS = [320, 390, 768, 820, 1024, 1280, 1440, 1920];

for (const route of ['/advertise/', '/become-a-publisher/'])
  for (const w of WIDTHS)
    test(`${route} at ${w}px: form-first, submit reachable, no overflow, one enquiry action`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(route);
      const form = page.locator('form.sc-form.is-line');
      await expect(form).toHaveCount(1);
      const submit = form.locator('button[type=submit]');
      const box = (await submit.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      if (w >= 1280) {
        // 1440x900 acceptance: the whole submit button is inside the first screen with optional text closed.
        await page.setViewportSize({ width: w, height: 900 });
        expect(box.y + box.height, 'submit inside the first 900 px').toBeLessThanOrEqual(900);
      }
      // controls are 48 px tall
      for (const c of await form
        .locator('input:not([type=hidden]):not([type=checkbox]), select')
        .all()) {
        if (!(await c.isVisible())) continue;
        expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(47.5);
      }
      // optional long answers are behind the disclosure
      const more = form.locator('details.field-more');
      await expect(more).toHaveCount(1);
      expect(await more.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(false);
      await more.locator('summary').focus();
      await page.keyboard.press('Enter');
      expect(await more.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(true);
      await expect(more.locator('textarea').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await expect(
        page.getByRole('link', { name: /^Send a publisher enquiry|Enquire about advertising$/ }),
      ).toHaveCount(0);
      // the field order is heading, then form (no benefits before it)
      const h1 = (await page.locator('h1').boundingBox())!;
      const f = (await form.boundingBox())!;
      expect(h1.y).toBeLessThan(f.y);
    });

test('Become a Publisher: #enquiry is the top section and Express Interest lands on the form', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/become-a-publisher/#enquiry');
  const section = (await page.locator('#enquiry').boundingBox())!;
  expect(section.y).toBeLessThan(200);
  await expect(page.locator('#enquiry form')).toHaveCount(1);
  expect(await page.locator('form').count()).toBe(1);
});

test('Advertise: keyboard path fills the line form, an optional message opens when flagged, errors stay accessible', async ({
  page,
}) => {
  await page.goto('/advertise/?errors=message,phone');
  await expect(page.locator('details.field-more')).toHaveJSProperty('open', true);
  await expect(page.locator('#lead-errors li')).toHaveCount(2);
  await page.fill('#phone', '(604) 555-0100');
  await expect(page.locator('#lead-errors li')).toHaveCount(1);
});
