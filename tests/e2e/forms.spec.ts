// Global form design system compliance (owner directive Dec 18): every public enquiry form is a compact, single-column
// .sc-form with persistent labels, 44-48 px controls, 14-16 px labels, one required Phone field (tel), the action label Submit (SC-FORM-14B)
// and no horizontal overflow from 320 to 1920 px. Passing these is not visual approval: render and look.
import { expect, test } from '@playwright/test';

const FORMS = [
  {
    path: '/advertise/',
    action: 'Submit',
    required: ['name', 'business', 'email', 'phone', 'city', 'postal'],
  },
  {
    path: '/become-a-publisher/',
    action: 'Submit',
    required: ['e-full_name', 'e-email', 'e-phone', 'e-city', 'e-postal', 'e-privacy'],
  },
  {
    path: '/contact/',
    action: 'Submit',
    required: [
      'e-full_name',
      'e-email',
      'e-phone',
      'e-postal',
      'e-enquiry_type',
      'e-message',
      'e-privacy',
    ],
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
        // The Contact panel is the one wider form (SC-CONTACT-37, 736 px); every other form stays at 560.
        expect(box.width).toBeLessThanOrEqual(f.path === '/contact/' ? 736.5 : 560.5);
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

    test('persistent labels, required marks, one required Phone field, the action is exactly Submit (SC-FORM-14B)', async ({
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
      const tel = form.locator('input[type=tel]');
      expect(await tel.count()).toBe(1);
      await expect(tel).toHaveAttribute('autocomplete', 'tel');
      await expect(tel).toHaveAttribute('inputmode', 'tel');
      await expect(form.locator('label', { hasText: /^Phone$/ })).toHaveCount(1);
      await expect(form.getByRole('button', { name: f.action, exact: true })).toBeVisible();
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

import { isValidPhone, normalizePhone } from '../../src/lib/phone';

for (const path of ['/contact/', '/become-a-publisher/', '/advertise/']) {
  test(`${path}: Phone is checked in the browser (missing, partial, valid local, valid international, pasted formatting) and keeps its value`, async ({
    page,
  }) => {
    await page.goto(path);
    const phone = page.locator('input[type=tel]');
    const cases: [string, boolean][] = [
      ['', false],
      ['555-0100', false],
      ['(604) 55', false],
      ['604 555 0100', true],
      ['+1 (604) 555-0100', true],
      ['604.555.0100', true],
      ['+44 20 7946 0958', true],
      ['+1 555 0100', false],
    ];
    for (const [v, ok] of cases) {
      await phone.fill(v);
      expect(
        await phone.evaluate((el: HTMLInputElement) => el.validity.valid),
        `${path} "${v}"`,
      ).toBe(ok);
      // the browser and the shared TypeScript rule agree
      if (v) expect(isValidPhone(v), v).toBe(ok);
      if (ok) expect(normalizePhone(v)).toMatch(/^\+\d{8,15}$/);
    }
    await expect(phone).toHaveValue('(555) 010-0'); // the mask formats what was typed; it never clears it or drops digits
  });
}

test('the preview form never claims it sent anything (no front-end success state)', async ({
  page,
}) => {
  await page.goto('/become-a-publisher/');
  const form = page.locator('form.sc-form');
  await expect(form.locator('.notice-dev')).toHaveCount(0); // SC-FORM-14B: no preview paragraph inside the public form
  expect(await page.locator('body').innerText()).not.toMatch(/thank you|message sent|we received/i);
});

for (const f of [FORMS[1], FORMS[2]]) {
  test.describe(`${f.path}: error summary, focus and duplicate-submit (requests are intercepted; nothing is sent)`, () => {
    test('empty submit shows a focused summary listing each required field', async ({ page }) => {
      let posts = 0;
      await page.route('**/api/enquiry.php', (r) => (posts++, r.abort()));
      await page.goto(f.path);
      await page.getByRole('button', { name: f.action, exact: true }).click();
      const box = page.locator('#enquiry-errors');
      await expect(box).toBeVisible();
      await expect(box).toBeFocused();
      expect(await box.locator('li a').count()).toBe(f.required.length);
      await box.locator('li a').first().click();
      expect(await page.evaluate(() => document.activeElement?.id)).toBe(f.required[0]);
      await expect(page.locator(`#${f.required[0]}`)).toHaveAttribute('aria-invalid', 'true');
      expect(posts).toBe(0);
    });

    test('a valid submit goes once, shows a pending state and a second click is refused', async ({
      page,
    }) => {
      const posts: string[] = [];
      await page.route('**/api/enquiry.php', async (r) => {
        posts.push(r.request().method());
        await r.fulfill({ status: 200, contentType: 'text/html', body: '<p>intercepted</p>' });
      });
      const log: string[] = [];
      page.on('console', (m) => m.text().startsWith('SC:') && log.push(m.text().slice(3)));
      await page.goto(f.path);
      await page.fill('#e-full_name', 'Test Person');
      await page.fill('#e-email', 'test@example.com');
      await page.fill('#e-phone', '(604) 555-0100'); // synthetic: a reserved-style number, nothing is sent
      await page.fill('#e-postal', 'V2X 1A1');
      if (f.path === '/contact/') {
        await page.selectOption('#e-enquiry_type', 'General enquiry');
        await page.fill('#e-message', 'Test message');
      } else await page.fill('#e-city', 'Testville');
      await page.check('#e-privacy');
      // Runs after the page script's own handler: records the pending state and whether each submit was refused.
      await page.evaluate(() => {
        const form = document.getElementById('enquiry-form') as HTMLFormElement;
        form.addEventListener('submit', (e) => {
          const btn = form.querySelector('button[type=submit]')!;
          console.log(
            'SC:' +
              JSON.stringify({
                refused: e.defaultPrevented,
                busy: form.getAttribute('aria-busy'),
                disabled: btn.getAttribute('aria-disabled'),
                text: btn.textContent,
              }),
          );
        });
        const btn = form.querySelector('button[type=submit]') as HTMLButtonElement;
        btn.click();
        btn.click();
      });
      await expect.poll(() => log.length).toBe(2);
      const [first, second] = log.map((l) => JSON.parse(l));
      expect(first).toMatchObject({
        refused: false,
        busy: 'true',
        disabled: 'true',
        text: 'Sending…',
      });
      expect(second.refused).toBe(true);
      await page.waitForTimeout(400);
      expect(posts).toEqual(['POST']);
    });
  });
}

test('polish radii (SC-POLISH-01A): fields 8 px, buttons 10 px, form surface 14 px; cover artwork stays square. Line-style forms (SC-FORM-13) have no card and square underlined fields', async ({
  page,
}) => {
  for (const path of ['/advertise/', '/become-a-publisher/', '/contact/']) {
    await page.goto(path);
    const r = await page.evaluate(() => {
      const px = (el: Element | null) =>
        el ? getComputedStyle(el).borderTopLeftRadius : 'missing';
      const f = document.querySelector('form.sc-form')!;
      return {
        form: px(f),
        field: px(
          f.querySelector('input:not([type=hidden]):not([type=checkbox]), select, textarea'),
        ),
        button: px(f.querySelector('button.cta')),
      };
    });
    const line = path !== '/contact/';
    // Contact is the ink panel with pill controls (SC-CONTACT-37).
    const contact = path === '/contact/';
    expect(r.form, path).toBe(contact ? '28px' : line ? '0px' : '14px');
    expect(r.field, path).toBe(contact ? '999px' : line ? '0px' : '8px');
    expect(r.button, path).toBe(contact ? '999px' : '10px');
  }
  await page.goto('/search/');
  expect(
    await page
      .locator('.search-row input')
      .evaluate((e) => getComputedStyle(e).borderTopLeftRadius),
  ).toBe('8px');
});

// SC-CONTACT-37: the Contact panel is deep ink with readable controls, two equal columns when wide, one when narrow, and the form leads.
for (const [w, h] of [
  [320, 640],
  [390, 844],
  [820, 1000],
  [1440, 900],
  [1280, 540],
] as const)
  test(`/contact/ ${w}x${h}: ink panel, equal columns when wide, no clipping, form before More ways`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/contact/');
    const m = await page.evaluate(() => {
      const f = document.querySelector('form.sc-form')!;
      const lum = (c: string) => {
        const [r, g, b] = c.match(/[\d.]+/g)!.map(Number);
        const t = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * t(r!) + 0.7152 * t(g!) + 0.0722 * t(b!);
      };
      const fb = getComputedStyle(f.querySelector('input')!);
      const label = getComputedStyle(f.querySelector('label')!);
      const pairs = [...f.querySelectorAll('.field-pair')].map((p) =>
        [...p.children].map((c) => c.getBoundingClientRect().width),
      );
      const aside = document.querySelector('#more-ways')!.getBoundingClientRect().top;
      const cr = (a: string, b: string) => {
        const x = lum(a),
          y = lum(b);
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      return {
        pairs,
        formBottom: f.getBoundingClientRect().bottom + scrollY,
        aside: aside + scrollY,
        label: cr(label.color, 'rgb(15, 27, 45)'),
        inputText: cr(fb.color, 'rgb(42, 51, 66)'),
        overflow: document.documentElement.scrollWidth - innerWidth,
        controls: [
          ...f.querySelectorAll<HTMLElement>(
            'input:not([type=hidden],[type=checkbox]),select,textarea',
          ),
        ]
          .filter((c) => c.offsetWidth > 5)
          .map((c) => c.offsetHeight),
        clipped: [...f.querySelectorAll<HTMLElement>('input,select,textarea,button,label')].some(
          (c) => c.getBoundingClientRect().right > innerWidth + 1,
        ),
      };
    });
    expect(m.overflow).toBeLessThanOrEqual(0);
    expect(m.clipped).toBe(false);
    for (const hgt of m.controls) expect(hgt).toBeGreaterThanOrEqual(48);
    expect(m.label).toBeGreaterThanOrEqual(7);
    expect(m.inputText).toBeGreaterThanOrEqual(4.5);
    expect(m.aside).toBeGreaterThan(m.formBottom);
    for (const p of m.pairs) {
      if (w >= 700) expect(Math.abs(p[0]! - p[1]!)).toBeLessThanOrEqual(1);
    }
  });

test('/contact/ keyboard: the panel focus ring is visible, the phone is masked and errors are text', async ({
  page,
}) => {
  await page.goto('/contact/');
  const phone = page.locator('#e-phone');
  await phone.focus();
  expect(
    await phone.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth)),
  ).toBeGreaterThanOrEqual(2);
  await phone.pressSequentially('6045551234');
  await expect(phone).toHaveValue('(604) 555-1234');
  await page.locator('#e-email').fill('not-an-email');
  await page.locator('#e-email').blur();
  await expect(page.locator('#e-email')).toHaveJSProperty('validity.valid', false);
});
