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

// SC-FORM-15-EDIT: forward Delete skips formatting and deletes the next digit, keeping the caret; Backspace and selection still work.
for (const [route, tel] of [
  ['/advertise/', '#phone'],
  ['/become-a-publisher/', '#e-phone'],
] as const) {
  test(`${route}: forward Delete across separators, Backspace and selection regressions`, async ({
    page,
  }) => {
    await page.goto(route);
    const p = page.locator(tel);
    const caret = () => p.evaluate((el: HTMLInputElement) => el.selectionStart);
    const reset = async () => {
      await p.fill('');
      await p.click();
      await page.keyboard.type('6045550100');
    };
    await reset();
    await p.evaluate((el: HTMLInputElement) => el.setSelectionRange(9, 9)); // just before the hyphen
    await page.keyboard.press('Delete');
    await expect(p).toHaveValue('(604) 555-100');
    expect(await caret()).toBe(9);
    await page.keyboard.press('Delete');
    await expect(p).toHaveValue('(604) 555-00');
    await reset();
    await p.evaluate((el: HTMLInputElement) => el.setSelectionRange(4, 4)); // just before the closing bracket
    await page.keyboard.press('Delete');
    await expect(p).toHaveValue('(604) 550-100');
    expect(await caret()).toBe(4);
    await reset();
    await p.evaluate((el: HTMLInputElement) => el.setSelectionRange(5, 5)); // just before the space
    await page.keyboard.press('Delete');
    await expect(p).toHaveValue('(604) 550-100');
    // forward Delete on a digit and at the end behave normally
    await reset();
    await p.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 1));
    await page.keyboard.press('Delete');
    await expect(p).toHaveValue('(045) 550-100');
    await p.evaluate((el: HTMLInputElement) =>
      el.setSelectionRange(el.value.length, el.value.length),
    );
    await page.keyboard.press('Delete');
    await expect(p).toHaveValue('(045) 550-100');
    // Backspace across each separator still removes the digit before it
    await reset();
    await p.evaluate((el: HTMLInputElement) => el.setSelectionRange(10, 10)); // just after the hyphen
    await page.keyboard.press('Backspace');
    await expect(p).toHaveValue('(604) 550-100');
    await p.evaluate((el: HTMLInputElement) => el.setSelectionRange(6, 6)); // just after the space
    await page.keyboard.press('Backspace');
    await expect(p).toHaveValue('(605) 501-00');
    // selection replacement and select-all clear
    await reset();
    await p.evaluate((el: HTMLInputElement) => el.setSelectionRange(0, 5));
    await page.keyboard.type('778');
    await expect(p).toHaveValue('(778) 555-0100');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Delete');
    await expect(p).toHaveValue('');
  });
}

// SC-FORM-15-EDIT: a Name of spaces is not a name; real names in any script are.
for (const [route, name] of [
  ['/advertise/', '#name'],
  ['/maple-meadows/advertise/', '#name'],
  ['/become-a-publisher/', '#e-full_name'],
  ['/contact/', '#e-full_name'],
] as const) {
  test(`${route}: whitespace-only name is rejected with inline guidance, other names pass`, async ({
    page,
  }) => {
    await page.goto(route);
    const n = page.locator(name);
    const valid = () => n.evaluate((el: HTMLInputElement) => el.validity.valid);
    for (const blank of ['', ' ', '   ', '  \t']) {
      await n.fill(blank);
      await n.blur();
      expect(await valid(), JSON.stringify(blank)).toBe(false);
    }
    await n.fill('   ');
    await n.blur();
    const msg = page.locator(`${name}-error, #${(await n.getAttribute('id')) ?? ''}-error`).first();
    await expect(msg).toBeVisible();
    await expect(n).toHaveAttribute('aria-describedby', /error/);
    for (const ok of ['Zoë O’Brien-Lee', "D'Arcy", '李小龍', 'Søren Åberg', 'A']) {
      await n.fill(ok);
      await n.blur();
      expect(await valid(), ok).toBe(true);
    }
    await n.fill('  Pat  ');
    expect(await valid()).toBe(true);
  });
}

test('without JavaScript a name of spaces is still refused by the browser', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/advertise/');
  await page.locator('#name').fill('   ');
  expect(await page.locator('#name').evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(
    false,
  );
  await ctx.close();
});
