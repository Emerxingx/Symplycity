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
    for (const bad of [
      '',
      '12345',
      'call me',
      '000 000 0000',
      '+1 555 0100',
      '+1--------',
      '5550100',
      '604 555 010',
      '611 555 0100',
      '604 155 0100',
      '(604 555 0100',
      '604 555 CALL',
    ]) {
      await phone.fill(bad);
      expect(await valid(), `"${bad}"`).toBe(false);
    }
    for (const good of [
      '604 555 0100',
      '(604) 555-0100',
      '+1 604 555 0100',
      '1-604-555-0100',
      '416.555.0123',
      '+44 20 7946 0958',
    ]) {
      await phone.fill(good);
      expect(await valid(), good).toBe(true);
    }
    const form = phone.locator('xpath=ancestor::form');
    await phone.fill('abc');
    expect(await form.evaluate((f: HTMLFormElement) => f.checkValidity())).toBe(false);
  });
}

for (const { path, input } of cases) {
  test(`${path}: one labelled field with the example, tel keyboard, no standing helper and an error only when invalid`, async ({
    page,
  }) => {
    await visit(page, path);
    const phone = page.locator(input);
    await expect(page.locator(`label[for="${input.slice(1)}"]`)).toHaveText(
      'Phone number (required)',
    );
    await expect(phone).toHaveAttribute('placeholder', '(604) 555-0100');
    await expect(phone).toHaveAttribute('inputmode', 'tel');
    await expect(phone).toHaveAttribute('autocomplete', 'tel');
    await expect(page.getByText(/Required\. We check/)).toHaveCount(0);
    const describedby = await phone.getAttribute('aria-describedby');
    for (const id of (describedby ?? '').split(' ').filter(Boolean))
      expect(await page.locator(`#${id}`).count(), `describedby ${id} exists`).toBe(1);
    const error = page.locator(`#${input.slice(1)}-error`);
    await expect(error).toBeHidden();
    await phone.fill('604 555');
    await phone.blur();
    await expect(error).toBeVisible();
    await expect(error).toHaveText('Enter a 10-digit phone number including the area code.');
    await phone.fill('(604) 555-0100');
    await phone.blur();
    await expect(error).toBeHidden();
  });
}
