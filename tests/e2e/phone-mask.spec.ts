// SC-FORM-15: the empty phone field shows (___) ___-____; typed, pasted and autofilled numbers format as (604) 555-0100;
// editing, selection, deletion and clearing work; +1 is dropped; international and over-long numbers are never truncated;
// postal is required with a normal-case check. Synthetic values, nothing is sent.
import { expect, test } from '@playwright/test';

const ROUTES = [
  ['/advertise/', '#phone', '#postal'],
  ['/maple-meadows/advertise/', '#phone', '#postal'],
  ['/become-a-publisher/', '#e-phone', '#e-postal'],
  ['/contact/', '#e-phone', '#e-postal'],
] as const;

for (const [route, tel, postal] of ROUTES) {
  test(`${route}: phone mask and required postal`, async ({ page }) => {
    await page.goto(route);
    const p = page.locator(tel);
    await expect(p).toHaveAttribute('placeholder', '(___) ___-____');
    await expect(p).toHaveAttribute('type', 'tel');
    await expect(p).toHaveAttribute('autocomplete', 'tel');
    await expect(p).toHaveAttribute('required', '');
    // typed one key at a time
    await p.click();
    await page.keyboard.type('6045550100');
    await expect(p).toHaveValue('(604) 555-0100');
    // partial states
    await p.fill('');
    await page.keyboard.type('60');
    await expect(p).toHaveValue('(60');
    await page.keyboard.type('4555');
    await expect(p).toHaveValue('(604) 555');
    // backspace over the formatting removes the digit before it
    await page.keyboard.press('Backspace');
    await expect(p).toHaveValue('(604) 55');
    await page.keyboard.type('5');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await expect(p).toHaveValue('(604');
    // select all and replace; clear
    await page.keyboard.press('Control+A');
    await page.keyboard.type('7785550123');
    await expect(p).toHaveValue('(778) 555-0123');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Delete');
    await expect(p).toHaveValue('');
    // edit in the middle keeps the caret place
    await page.keyboard.type('6045550100');
    await p.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3));
    await page.keyboard.press('Backspace');
    await expect(p).toHaveValue('(645) 550-100');
    // pasted and autofilled forms
    for (const [raw, shown] of [
      ['+1 604-555-0100', '(604) 555-0100'],
      ['1 (604) 555 0100', '(604) 555-0100'],
      ['604.555.0100', '(604) 555-0100'],
    ] as const) {
      await p.evaluate((el: HTMLInputElement, v) => {
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, raw);
      await expect(p).toHaveValue(shown);
      expect(await p.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(true);
    }
    // international and over-long numbers are left exactly as entered
    for (const raw of ['+44 20 7946 0958', '604555010099']) {
      await p.evaluate((el: HTMLInputElement, v) => {
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, raw);
      await expect(p).toHaveValue(raw);
    }
    // postal is required and checked
    const z = page.locator(postal);
    await expect(z).toHaveAttribute('required', '');
    await expect(z).toHaveAttribute('autocomplete', 'postal-code');
    for (const [v, ok] of [
      ['', false],
      ['D2X 1A1', false],
      ['v2x1a1', true],
      ['V2X 1A1', true],
    ] as const) {
      await z.fill(v);
      expect(await z.evaluate((el: HTMLInputElement) => el.validity.valid), `postal "${v}"`).toBe(
        ok,
      );
    }
  });
}

test('without the script the plain phone field still takes a valid number', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/advertise/');
  const p = page.locator('#phone');
  await p.fill('604-555-0100');
  await expect(p).toHaveValue('604-555-0100');
  expect(await p.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(true);
  await page.locator('#postal').fill('');
  expect(await page.locator('#postal').evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(
    false,
  );
  await ctx.close();
});
