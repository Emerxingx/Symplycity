// The phone number is mandatory and format-checked before the advertiser and publisher forms can be sent
// (owner, Dec 17). Nothing is submitted: the browser's own validity state is read.
import { expect, test } from '@playwright/test';
import { visit } from './support';

const cases = [
  { path: '/advertise/', input: '#phone' },
  { path: '/become-a-publisher/', input: '#e-phone' },
];

for (const { path, input } of cases) {
  test(`${path}: phone is required, format-checked, and blocks sending`, async ({ page }) => {
    await visit(page, path);
    const phone = page.locator(input);
    await expect(phone).toHaveAttribute('required', '');
    await expect(phone).toHaveAttribute('type', 'tel');
    await expect(page.locator(`label[for="${input.slice(1)}"]`)).not.toContainText('optional');
    const valid = () => phone.evaluate((el: HTMLInputElement) => el.validity.valid);
    for (const bad of ['', '12345', 'call me', '000 000 0000']) {
      await phone.fill(bad);
      expect(await valid(), `"${bad}"`).toBe(false);
    }
    for (const good of ['604 555 0100', '(604) 555-0100', '+1 604 555 0100', '+44 20 7946 0958']) {
      await phone.fill(good);
      expect(await valid(), good).toBe(true);
    }
    const form = phone.locator('xpath=ancestor::form');
    await phone.fill('abc');
    expect(await form.evaluate((f: HTMLFormElement) => f.checkValidity())).toBe(false);
  });
}
