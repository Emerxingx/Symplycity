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

// SC-FORM-14B: every public submission form says exactly Submit and none carries the removed copy.
const FORM_ROUTES = [
  '/advertise/',
  '/maple-meadows/advertise/',
  '/become-a-publisher/',
  '/contact/',
];
for (const route of FORM_ROUTES)
  test(`${route}: the submit action is exactly "Submit" and the removed copy is gone`, async ({
    page,
  }) => {
    await page.goto(route);
    const forms = page.locator('main form:not([role=search])');
    await expect(forms).toHaveCount(1);
    await expect(forms.locator('button[type=submit]')).toHaveText('Submit');
    const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    for (const gone of [
      'We use these details only',
      'Yes, SymplyCity (EmerXing Media)',
      'unsubscribe',
      'A short note is enough',
      'the enquiry handler is not connected',
      'Discuss advertising',
      'Express interest',
      'Send enquiry',
    ])
      expect(text, gone).not.toContain(gone);
    await expect(page.locator('input[name=consent], input[name=consent_v]')).toHaveCount(0);
  });

// SC-FORM-13-MOBILE and SC-FORM-14A: the first control is fully visible by y 875 at 320 and 390; at tablet the heading and the
// artwork share a row above the form; the city page keeps Maple Meadows selected and uses its own photograph.
const OPENING = [
  ['/advertise/', '#name'],
  ['/maple-meadows/advertise/', '#name'],
  ['/become-a-publisher/', '#e-full_name'],
] as const;
for (const [route, first] of OPENING) {
  for (const w of [320, 390]) {
    test(`${route} at ${w}px: first control fully visible by y 875`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(route);
      const b = (await page.locator(first).boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(875);
    });
  }
  test(`${route} at 820px: heading and artwork share a row above the form`, async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 900 });
    await page.goto(route);
    const h = (await page.locator('.fh-head').boundingBox())!;
    const a = (await page.locator('.fh-art').boundingBox())!;
    const f = (await page.locator('form.sc-form').boundingBox())!;
    expect(Math.abs(h.y - a.y)).toBeLessThan(40);
    expect(a.x).toBeGreaterThan(h.x + h.width - 1);
    expect(f.y).toBeGreaterThan(Math.max(h.y + h.height, a.y + a.height) - 1);
  });
}
test('Maple Meadows advertise: city preselected, own photograph, one booking action beside the form', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/maple-meadows/advertise/');
  await expect(page.locator('#city')).toHaveValue('maple-meadows');
  await expect(page.locator('.fh-art img')).toHaveAttribute('alt', /autumn trees/);
  await expect(page.locator('.fh-art a')).toHaveCount(1);
  await expect(page.locator('form.sc-form.is-line')).toHaveCount(1);
  const options = await page.locator('#city option').allInnerTexts();
  expect(options.join('|')).toMatch(/Langley/);
  expect(options.join('|')).toMatch(/Coquitlam/);
});

// SC-FORM-14C: receipt pages are neutral. All enquiries go to head office, so no page names a publisher or says where the details went; the
// city and booking links stay. (The handler redirects once the lead is stored, so the copy never claims delivery.)
for (const route of ['/advertise/thanks/', '/maple-meadows/advertise/thanks/', '/enquiry/thanks/'])
  test(`${route}: neutral receipt copy`, async ({ page }) => {
    await page.goto(route);
    const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    for (const gone of [
      'EmerXing',
      'went to',
      'the publisher of',
      'publisher team',
      'Book a Meeting with',
    ])
      expect(text, gone).not.toContain(gone);
    if (route.startsWith('/maple-meadows')) {
      expect(text).toContain('Maple Meadows');
      await expect(
        page.locator('main').getByRole('link', { name: 'Book a Meeting', exact: true }),
      ).toHaveCount(1);
      await expect(page.locator('main a[href^="mailto:"]')).toHaveAttribute(
        'href',
        'mailto:info@emerxing.com',
      );
    }
  });
