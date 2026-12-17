// L4 accessibility (HANDOFF §8.8): axe on every page at 320/360/768/1024/1440 px in light and
// dark, plus forced-colors and reduced-motion runs, reflow at 320 px and the keyboard path.
// Pass = 0 serious or critical axe violations (Appendix D); moderate/minor are listed as
// annotations in the report.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { urls, visit, VIEWPORTS } from './support';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function axe(page: Page, label: string, disable: string[] = []) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(TAGS)
    .disableRules(disable)
    .analyze();
  const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  for (const v of violations.filter((x) => !blocking.includes(x))) {
    test.info().annotations.push({ type: `axe ${v.impact}`, description: `${label}: ${v.id}` });
  }
  const summary = blocking.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(summary, `axe serious/critical on ${label}`).toEqual([]);
}

for (const row of urls.pages) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`axe ${row.path} ${scheme} at ${VIEWPORTS.join('/')}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await visit(page, row.path);
      // One load, then resize: media queries re-apply without a new navigation.
      for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 900 });
        await axe(page, `${row.path} ${scheme} ${width}px`);
      }
    });
  }

  test(`axe ${row.path} forced-colors`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 360, height: 900 });
    await visit(page, row.path);
    // Under forced colours the system palette replaces author colours, so axe's colour-contrast
    // maths (read from author styles) no longer describes what is drawn: skip that one rule here.
    await axe(page, `${row.path} forced-colors`, ['color-contrast']);
  });

  test(`reflow ${row.path} at 320 px (1.4.10)`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await visit(page, row.path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, 'horizontal scroll in CSS px').toBeLessThanOrEqual(0);
  });

  test(`keyboard path ${row.path}: focus visible and in view`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await visit(page, row.path);
    const count = await page
      .locator('a[href], button, input, select, textarea, summary, [tabindex="0"]')
      .count();
    const seen = new Set<string>();
    for (let i = 0; i < count + 1; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const focused = document.activeElement as HTMLElement | null;
        if (!focused || focused === document.body) return null;
        // A visually hidden control (the banner's pause checkbox) shows its focus on its label.
        const box = focused.getBoundingClientRect();
        const label = (focused as HTMLInputElement).labels?.[0];
        const el = label && (box.width <= 1 || box.height <= 1) ? label : focused;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const ring =
          (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) ||
          cs.boxShadow !== 'none';
        const inView = r.bottom > 0 && r.top < innerHeight && r.width > 0 && r.height > 0;
        // Not obscured (2.4.11): the element itself is on top at its centre.
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const covered =
          !!top && top !== el && !el.contains(top) && !top.contains(el) && top !== focused;
        return { key: focused.outerHTML.slice(0, 80), ring, inView, covered };
      });
      if (!info || seen.has(info.key)) break;
      seen.add(info.key);
      expect.soft(info.ring, `focus ring on ${info.key}`).toBe(true);
      expect.soft(info.inView, `focused element in view: ${info.key}`).toBe(true);
      expect.soft(info.covered, `focused element not covered: ${info.key}`).toBe(false);
    }
    expect(seen.size, 'something is focusable').toBeGreaterThan(0);
  });
}

const PHONE = { width: 360, height: 740 };

// Edition announcement (owner directive Dec 17): no strip above the masthead; the static announcement sits in
// the Discover our magazines section, between the heading and the cards.
test('no announcement strip above the masthead; the header is the first landmark', async ({
  page,
}) => {
  await visit(page, '/');
  await expect(page.locator('aside.ticker')).toHaveCount(0);
  const firstTop = await page.evaluate(() => {
    const header = document.querySelector('header.site-header')!;
    return header.getBoundingClientRect().top;
  });
  expect(firstTop, 'masthead starts at the top of the page').toBeLessThanOrEqual(1);
});

test('edition announcement sits between the section heading and the cards, and never moves', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '/');
  const order = await page.evaluate(() => {
    const y = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().top;
    return { head: y('#hc-mag'), notice: y('.edition-notice'), cards: y('.rail') };
  });
  expect(order.head).toBeLessThan(order.notice);
  expect(order.notice).toBeLessThan(order.cards);
  const motion = await page
    .locator('.edition-notice')
    .evaluate((el) =>
      [el, ...el.querySelectorAll('*')].some((n) => getComputedStyle(n).animationName !== 'none'),
    );
  expect(motion).toBe(false);
});

test('edition announcement links have usable targets (24 px minimum, WCAG 2.5.8) and go to their own destinations', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await visit(page, '/');
  const links = page.locator('.edition-notice a');
  const n = await links.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const box = (await links.nth(i).boundingBox())!;
    expect.soft(box.height, `target height of link ${i}`).toBeGreaterThanOrEqual(24);
  }
  const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs).toContain('/albion-life/2026-11/');
  expect(hrefs).toContain('/albion-life/');
});

// OWNER-APPROVED (Dec 17): the right-aligned hamburger Menu with its "Menu" label at every width; no horizontal tabs.
test('the Menu button is right-aligned at every width, with no horizontal navigation tabs', async ({
  page,
}) => {
  for (const width of [360, 820, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await visit(page, '/');
    const button = page.locator('.menu summary');
    await expect(button).toBeVisible();
    await expect(button).toContainText('Menu');
    await expect(page.locator('.nav-desktop')).toHaveCount(0);
    const box = (await button.boundingBox())!;
    const bar = (await page.locator('.bar').boundingBox())!;
    expect(box.x + box.width, `right-aligned at ${width}`).toBeGreaterThan(
      bar.x + bar.width * 0.85,
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow, `no horizontal overflow at ${width}`).toBe(false);
  }
});

test('the menu lists every destination, shows the active page, and Escape closes it and returns focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit(page, '/magazines/');
  const button = page.locator('.menu summary');
  await button.click();
  const panel = page.locator('.menu-panel');
  await expect(panel).toBeVisible();
  for (const name of [
    'Home',
    'Our Communities',
    'Our Magazines',
    'Advertise With Us',
    'Become a Publisher',
    'About Us',
    'Contact Us',
  ]) {
    await expect(panel.getByRole('link', { name, exact: true })).toBeVisible();
  }
  await expect(panel.locator('a[aria-current="page"]')).toHaveText('Our Magazines');
  await expect(panel.getByText('Choose your community')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
  const open = await page.locator('.menu').evaluate((d) => (d as HTMLDetailsElement).open);
  expect(open).toBe(false);
});
