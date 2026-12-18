// SC-LEAD-RECOVERY-12: a corrected field clears only its own error on the lead form; unrelated errors, values and
// consent stay. Simulated return URL only, no submission. SC-EXEC-12-TEL: enquiry phone error is described by the control.
import { expect, test } from '@playwright/test';

const ROUTES = ['/advertise/', '/maple-meadows/advertise/'];
const WIDTHS = [320, 390, 768, 1024, 1280, 1440, 1920];

for (const route of ROUTES)
  for (const w of WIDTHS)
    test(`${route} at ${w}px: correcting the phone clears only the phone error`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(`${route}?errors=phone,email`);
      const phone = page.locator('#phone');
      const summary = page.locator('#lead-errors');
      await expect(summary.locator('li')).toHaveCount(2);
      await phone.fill('555-0100');
      await phone.press('Tab');
      await expect(page.locator('#phone-error')).toBeVisible();
      await phone.fill('(604) 555-0100');
      await phone.press('Tab');
      await expect(page.locator('#phone-error')).toBeHidden();
      await expect(phone).not.toHaveAttribute('aria-invalid', 'true');
      await expect(summary.locator('li')).toHaveCount(1);
      await expect(summary.locator('a[href="#email"]')).toHaveCount(1);
      await expect(page.locator('#email')).toHaveAttribute('aria-invalid', 'true');
      expect(await phone.inputValue()).toBe('(604) 555-0100');
      // repeated invalid then valid
      await phone.fill('555');
      await phone.press('Tab');
      await expect(page.locator('#phone-error')).toBeVisible();
      await expect(summary.locator('li')).toHaveCount(2);
      await phone.fill('604 555 0100');
      await expect(summary.locator('li')).toHaveCount(1);
      // last error resolved hides the summary, and a returning error brings it back with one item
      await page.locator('#email').fill('a@example.com');
      await expect(summary).toBeHidden();
      await phone.fill('555');
      await phone.press('Tab');
      await expect(summary).toBeVisible();
      await expect(summary.locator('li')).toHaveCount(1);
      await expect(summary.locator('a[href="#phone"]')).toHaveCount(1);
      await summary.locator('a[href="#phone"]').click();
      await expect(phone).toBeFocused();
      await phone.fill('(604) 555-0100');
      await expect(summary).toBeHidden();
      await expect(page.locator('#phone-error')).toBeHidden();
    });

for (const route of ['/contact/', '/become-a-publisher/'])
  test(`${route}: the phone control is described by its inline error`, async ({ page }) => {
    await page.goto(route);
    const d = await page.locator('#e-phone').getAttribute('aria-describedby');
    expect(d ?? '').toContain('e-phone-error');
    expect(await page.locator('#e-phone-error').count()).toBe(1);
  });
