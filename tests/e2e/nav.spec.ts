// Primary navigation (owner directive SC-NAV-01, Dec 18): About | Home | Advertise | Publish | Services, visible at every width,
// Home direct, four native-disclosure dropdowns with overview first. Passing here is not visual approval: render and look.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { visit } from './support';

const WIDTHS = [320, 390, 640, 768, 1024, 1265, 1280, 1440, 1920];
const LABELS = ['About', 'Home', 'Advertise', 'Publish', 'Services'];
const DROPDOWNS: Record<string, [string, string][]> = {
  About: [
    ['About Us', '/about/'],
    ['Mission and Vision', '/mission-and-vision/'],
    ['Editorial Standards', '/about/standards/'],
    ['Contact Us', '/contact/'],
  ],
  Advertise: [
    ['Advertise With Us', '/advertise/'],
    ['Find Your Magazine', '/advertise/#find'],
    ['Advertising Enquiry', '/advertise/#lead-form'],
    ['Advertising FAQs', '/advertise/#faq-heading'],
  ],
  Publish: [
    ['Become a Publisher', '/become-a-publisher/'],
    ['What Publishers Do', '/become-a-publisher/#s-does'],
    ['Publishing Model', '/become-a-publisher/#s-model'],
    ['How to Get Started', '/become-a-publisher/#s-start'],
    ['Express Interest', '/become-a-publisher/#enquiry'],
  ],
};
const SERVICES_REQUIRED = [
  ['Our Communities', '/communities/'],
  ['Our Magazines', '/magazines/'],
  ['Magazine Archive', '/albion-life/'],
  ['FAQs', '/faq/'],
  ['Book a Call', '/book/'],
];

const trigger = (page: Page, label: string) =>
  page.locator('.primary-nav .pn-dd > summary', { hasText: label });

test.describe('layout', () => {
  for (const w of WIDTHS) {
    test(`${w}px: five labels visible in order, no Menu tab, no overflow, 44px targets`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await visit(page, '/');
      const tops = page.locator('.primary-nav .pn-top');
      expect((await tops.allInnerTexts()).map((t) => t.trim())).toEqual(LABELS);
      await expect(page.locator('.menu')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toHaveCount(0);
      for (const t of await tops.all()) {
        const b = (await t.boundingBox())!;
        expect(b.height, 'target height').toBeGreaterThanOrEqual(43.5);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, 'label inside viewport').toBeLessThanOrEqual(w);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        'overflow',
      ).toBe(false);
      const brand = (await page.locator('.site-header .brand').boundingBox())!;
      const nav = (await page.locator('.primary-nav').boundingBox())!;
      if (w >= 1265) {
        expect(nav.y, 'inline beside brand').toBeLessThan(brand.y + brand.height);
      }
      if (w >= 1120) {
        const first = (await tops.first().boundingBox())!;
        expect(first.x, 'labels never run into the brand').toBeGreaterThanOrEqual(
          brand.x + brand.width - 1,
        );
      } else expect(nav.y, 'below brand').toBeGreaterThanOrEqual(brand.y + brand.height - 1);
      // Search stays reachable at every width.
      await expect(page.getByRole('link', { name: 'Search', exact: true })).toBeVisible();
    });
  }
});

test.describe('dropdowns', () => {
  for (const w of [390, 1440]) {
    test(`${w}px: each opens with the owner's links, overview first, one open at a time, panel inside the viewport and above the hero`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await visit(page, '/');
      for (const [label, links] of Object.entries(DROPDOWNS)) {
        const t = trigger(page, label);
        await t.click();
        await expect(t).toHaveAttribute('aria-expanded', 'true');
        const panel = t.locator('xpath=following-sibling::ul');
        await expect(panel).toBeVisible();
        const got = await panel.locator('a').evaluateAll((as) =>
          as.map((a) => [
            a.textContent?.trim(),
            // The homepage is in Maple Meadows' city context while it is the only launched city: Advertise links are local there.
            a.getAttribute('href')!.replace('/maple-meadows/advertise/', '/advertise/'),
          ]),
        );
        expect(got).toEqual(links);
        const b = (await panel.boundingBox())!;
        expect(b.x, `${label} left`).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, `${label} right`).toBeLessThanOrEqual(w + 0.5);
        const opaque = await panel.evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(opaque).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
        const topHit = await panel.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !!hit && el.contains(hit);
        });
        expect(topHit, `${label} panel is on top`).toBe(true);
      }
      // One at a time: opening Publish closed Advertise.
      await expect(trigger(page, 'Advertise')).toHaveAttribute('aria-expanded', 'false');
      await expect(trigger(page, 'Publish')).toHaveAttribute('aria-expanded', 'true');
    });
  }

  test('Services lists the communities, magazines, archive, FAQs and Book a Call, and fits at the right edge', async ({
    page,
  }) => {
    for (const w of [390, 1280]) {
      await page.setViewportSize({ width: w, height: 900 });
      await visit(page, '/');
      const t = trigger(page, 'Services');
      await t.click();
      const panel = t.locator('xpath=following-sibling::ul');
      const got = await panel
        .locator('a')
        .evaluateAll((as) => as.map((a) => [a.textContent?.trim(), a.getAttribute('href')]));
      for (const [l, h] of SERVICES_REQUIRED) expect(got).toContainEqual([l, h]);
      expect(got[0]).toEqual(['Our Communities', '/communities/']);
      const b = (await panel.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(w + 0.5);
    }
  });

  test('Home is a direct link, not a dropdown', async ({ page }) => {
    await visit(page, '/about/');
    const home = page.locator('.primary-nav a.pn-top', { hasText: 'Home' });
    await expect(home).toHaveAttribute('href', '/');
    await expect(page.locator('.primary-nav details', { hasText: 'Home' })).toHaveCount(0);
  });
});

test.describe('keyboard, touch and dismissal', () => {
  test('Enter and Space toggle, Tab enters the panel, Escape closes and returns focus, Shift+Tab goes back', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await visit(page, '/');
    const t = trigger(page, 'About');
    await t.focus();
    await page.keyboard.press('Enter');
    await expect(t).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Space');
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Space');
    await expect(t).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'About Us', exact: true })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(t).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await expect(t).toBeFocused();
  });

  test('a click outside and tabbing out both close it; hover alone opens nothing', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await visit(page, '/');
    const t = trigger(page, 'Advertise');
    await t.hover();
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await t.click();
    await expect(t).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.click(10, 600);
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await t.focus();
    await page.keyboard.press('Enter');
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab'); // past the panel's four links
    await expect(t).toHaveAttribute('aria-expanded', 'false');
  });

  test('touch: tapping opens and a second tap elsewhere closes (phone)', async ({ browser }) => {
    const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 800 } });
    const page = await ctx.newPage();
    await visit(page, '/');
    const t = trigger(page, 'Publish');
    await t.tap();
    await expect(t).toHaveAttribute('aria-expanded', 'true');
    await page.touchscreen.tap(20, 700);
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await ctx.close();
  });

  test('without JavaScript the dropdowns are exclusive (shared name), switch both ways, stay reachable and click through (SC-NAV-03)', async ({
    browser,
  }) => {
    for (const w of [320, 1440]) {
      const ctx = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { width: w, height: 900 },
      });
      const page = await ctx.newPage();
      await page.goto('/advertise/');
      const sum = (l: string) => page.locator('.primary-nav .pn-dd > summary', { hasText: l });
      const open = () => page.locator('.primary-nav details[open]').count();
      expect(
        await page.locator('.primary-nav details[name="primary-nav"]').count(),
        'one shared name',
      ).toBe(4);
      await sum('Services').click();
      expect(await open()).toBe(1);
      await sum('Advertise').click();
      expect(await open(), `${w}: Services closed when Advertise opened`).toBe(1);
      const adv = page.locator('.primary-nav details[open] .pn-panel');
      await expect(adv).toBeVisible();
      // The newly selected panel is not obscured: its middle is the panel itself.
      expect(
        await adv.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !!h && el.contains(h);
        }),
      ).toBe(true);
      await sum('Services').click(); // and back the other way
      expect(await open()).toBe(1);
      await expect(
        page.locator('.primary-nav details[open] .pn-panel a', { hasText: 'Our Communities' }),
      ).toBeVisible();
      // Keyboard reach: Tab from the open summary reaches the first panel link; Enter follows it.
      await sum('Services').focus();
      await page.keyboard.press('Tab');
      await expect(
        page.locator('.primary-nav .pn-panel a', { hasText: 'Our Communities' }),
      ).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/communities\/$/);
      await page.goto('/about/');
      await sum('About').click();
      await page
        .locator('.primary-nav')
        .getByRole('link', { name: 'Mission and Vision', exact: true })
        .click();
      await expect(page).toHaveURL(/\/mission-and-vision\/$/);
      await ctx.close();
    }
  });
});

test.describe('destinations and current state', () => {
  test('every link answers 200 and every fragment exists on its target', async ({
    page,
    request,
  }) => {
    await visit(page, '/');
    const links = await page
      .locator('.primary-nav .pn-panel a, .primary-nav a.pn-top')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    expect(links.length).toBeGreaterThanOrEqual(15);
    for (const href of links) {
      const [path, frag] = href.split('#');
      const res = await request.get(path!);
      expect(res.status(), href).toBe(200);
      if (frag) expect(await res.text(), `${href} anchor`).toMatch(new RegExp(`id="${frag}"`));
    }
  });

  test('the current page and its section are marked beyond colour', async ({ page }) => {
    await visit(page, '/about/standards/');
    const about = trigger(page, 'About');
    await expect(about).toHaveAttribute('aria-current', 'true');
    const weight = await about.evaluate((el) => getComputedStyle(el).fontWeight);
    const border = await about.evaluate((el) => getComputedStyle(el).borderBottomWidth);
    expect(Number(weight)).toBeGreaterThanOrEqual(700);
    expect(parseFloat(border)).toBeGreaterThanOrEqual(2);
    await about.click();
    await expect(page.locator('.pn-panel a[aria-current="page"]')).toHaveText(
      'Editorial Standards',
    );
    await visit(page, '/');
    await expect(page.locator('a.pn-top[aria-current="page"]')).toHaveText('Home');
  });

  test('city context: Advertise and Book a Call follow the city, Find Your Magazine stays national', async ({
    page,
  }) => {
    await visit(page, '/maple-meadows/');
    await trigger(page, 'Advertise').click();
    const h = (n: string) =>
      page.locator('.primary-nav').getByRole('link', { name: n, exact: true }).getAttribute('href');
    expect(await h('Advertise With Us')).toBe('/maple-meadows/advertise/');
    expect(await h('Advertising Enquiry')).toBe('/maple-meadows/advertise/#lead-form');
    expect(await h('Advertising FAQs')).toBe('/maple-meadows/advertise/#faq-heading');
    expect(await h('Find Your Magazine')).toBe('/advertise/#find');
    await trigger(page, 'Services').click();
    expect(await h('Book a Call')).toMatch(/^\/(maple-meadows\/)?book\/$/);
  });
});

test('no serious axe violations with a dropdown open, phone and desktop', async ({ page }) => {
  for (const w of [390, 1440]) {
    await page.setViewportSize({ width: w, height: 900 });
    await visit(page, '/');
    await trigger(page, 'Services').click();
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes[0]?.target}`),
      `@${w}`,
    ).toEqual([]);
  }
});
