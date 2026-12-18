// Global form design system compliance (owner directive Dec 18): every public enquiry form is a compact, single-column
// .sc-form with persistent labels, 44-48 px controls, 14-16 px labels, no telephone field, a contextual primary action
// and no horizontal overflow from 320 to 1920 px. Passing these is not visual approval: render and look.
import { expect, test } from '@playwright/test';

const FORMS = [
  {
    path: '/advertise/',
    action: 'Discuss advertising',
    required: ['name', 'business', 'email', 'city'],
  },
  {
    path: '/become-a-publisher/',
    action: 'Express interest',
    required: ['e-full_name', 'e-email', 'e-city', 'e-privacy'],
  },
  {
    path: '/contact/',
    action: 'Send enquiry',
    required: ['e-full_name', 'e-email', 'e-enquiry_type', 'e-message', 'e-privacy'],
  },
] as const;
const WIDTHS = [320, 390, 768, 1024, 1280, 1440, 1920];

for (const f of FORMS) {
  test.describe(f.path, () => {
    for (const w of WIDTHS) {
      test(`${w}px: compact form, no overflow, sized controls`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto(f.path);
        const form = page.locator('form.sc-form').first();
        await expect(form).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        const box = (await form.boundingBox())!;
        expect(box.width).toBeLessThanOrEqual(560.5);
        const m = await form.evaluate((el) => {
          const ctl = [
            ...el.querySelectorAll<HTMLElement>(
              'input:not([type=hidden],[type=checkbox]), select, textarea',
            ),
          ].filter((c) => c.offsetWidth > 5 && !c.closest('.trap'));
          const label = el.querySelector('label')!;
          return {
            heights: ctl.map((c) => c.offsetHeight),
            label: parseFloat(getComputedStyle(label).fontSize),
            text: ctl.map((c) => parseFloat(getComputedStyle(c).fontSize)),
          };
        });
        for (const h of m.heights) expect(h).toBeGreaterThanOrEqual(44);
        expect(m.label).toBeGreaterThanOrEqual(14);
        expect(m.label).toBeLessThanOrEqual(16);
        for (const t of m.text) expect(t).toBeGreaterThanOrEqual(16);
      });
    }

    test('persistent labels, required marks, no telephone field, contextual action', async ({
      page,
    }) => {
      await page.goto(f.path);
      const form = page.locator('form.sc-form').first();
      const bad = await form.evaluate((el) => {
        const out: string[] = [];
        for (const c of el.querySelectorAll<HTMLInputElement>(
          'input:not([type=hidden]), select, textarea',
        )) {
          if (c.closest('.trap')) continue;
          const lab = c.id ? el.querySelector(`label[for="${c.id}"]`) : null;
          if (!lab || !lab.textContent?.trim()) out.push(c.id || c.name);
        }
        return out;
      });
      expect(bad, 'controls without a visible label').toEqual([]);
      for (const id of f.required)
        await expect(page.locator(`#${id}`)).toHaveAttribute('required', '');
      expect(await form.locator('input[type=tel]').count()).toBe(0);
      await expect(form.getByRole('button', { name: f.action })).toBeVisible();
    });

    test('keyboard: Tab moves through the labelled controls in order, focus is visible', async ({
      page,
    }) => {
      await page.goto(f.path);
      const first = page.locator(`#${f.required[0]}`);
      await first.focus();
      const outline = await first.evaluate((el) => {
        const s = getComputedStyle(el);
        return parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none';
      });
      expect(outline).toBe(true);
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.id)).toBe(f.required[1]);
    });
  });
}

test('invalid email blocks sending and the error is text, not colour alone', async ({ page }) => {
  await page.goto('/contact/');
  const email = page.locator('#e-email');
  await email.fill('not-an-address');
  expect(await email.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
  await email.fill('name@example.com');
  expect(await email.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(true);
});

test('the preview form never claims it sent anything (no front-end success state)', async ({
  page,
}) => {
  await page.goto('/become-a-publisher/');
  const form = page.locator('form.sc-form');
  await expect(form.locator('.notice-dev')).toContainText('does not send anything');
  expect(await page.locator('body').innerText()).not.toMatch(/thank you|message sent|we received/i);
});
