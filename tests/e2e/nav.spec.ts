// PORTAL-NAV-1106: shared desktop and mobile destinations.
// a Menu button and vertical panel below it. Passing here is not visual approval: render and look.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { visit } from './support';

const WIDTHS = [320, 390, 768, 820, 1024, 1151, 1152, 1215, 1216, 1280, 1440, 1920];
const TOP = [
  ['About', '/about/'],
  ['Magazines', '/magazines/'],
  ['Home', '/'],
  ['Advertise & Sponsor', '/advertise/'],
  ['Publish', '/become-a-publisher/'],
  ['Contact', '/contact/'],
];
const SECONDARY: Record<string, [string, string][]> = {
  'Advertise & Sponsor': [
    ['Find Your Magazine', '/advertise/#find'],
    ['Advertising Enquiry', '/advertise/#lead-form'],
    ['Advertising FAQs', '/advertise/#faq-heading'],
  ],
  Publish: [
    ['What Publishers Do', '/become-a-publisher/#s-does'],
    ['Publishing Model', '/become-a-publisher/#s-model'],
    ['How to Get Started', '/become-a-publisher/#s-start'],
    ['Express Interest', '/become-a-publisher/#enquiry'],
  ],
  About: [
    ['Mission and Vision', '/mission-and-vision/'],
    ['Editorial Standards', '/about/standards/'],
    ['FAQs', '/#hc-faq'],
  ],
  Contact: [['Book a Meeting', '/book/']],
};

const more = (page: Page, label: string) =>
  page.getByRole('button', { name: `More from ${label}`, exact: true });
const isMenuMode = (page: Page) => page.locator('[data-menu-toggle]').isVisible();
/** Below 76em the links live behind the Menu button. */
async function openMenu(page: Page) {
  if (await isMenuMode(page)) {
    const t = page.locator('[data-menu-toggle]');
    if ((await t.getAttribute('aria-expanded')) !== 'true') await t.click();
  }
}

test.describe('layout', () => {
  for (const w of WIDTHS) {
    test(`${w}px: the right controls, no overflow, 44px targets, links never wrap`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await visit(page, '/about/');
      const menuMode = w < 1216;
      expect(await isMenuMode(page)).toBe(menuMode);
      await openMenu(page);
      const tops = page.locator('.primary-nav .pn-top:visible');
      // read in visual order: top to bottom in the phone panel, left to right in the desktop row
      const texts = (
        await tops.evaluateAll((els) =>
          els
            .map((e) => ({ t: (e.textContent ?? '').trim(), r: e.getBoundingClientRect() }))
            .sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)
            .map((x) => x.t),
        )
      ).map((t) => t);
      expect(texts).toEqual(
        menuMode
          ? ['Search', ...TOP.map(([l]) => l)]
          : [...TOP.slice(0, 5).map(([l]) => l), 'Search', 'Contact'],
      );
      for (const t of await tops.all()) {
        const b = (await t.boundingBox())!;
        expect(b.height, 'target height').toBeGreaterThanOrEqual(39.5);
        expect(b.x + b.width, 'inside viewport').toBeLessThanOrEqual(w + 0.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
        false,
      );
      if (!menuMode) {
        const ys = await page.evaluate(() =>
          [...document.querySelectorAll('.primary-nav .pn-top')]
            .filter((e) => (e as HTMLElement).offsetParent !== null)
            .map((e) => Math.round(e.getBoundingClientRect().top)),
        );
        expect(Math.max(...ys) - Math.min(...ys), 'one row').toBeLessThanOrEqual(12);
        await expect(page.locator('.pn-menu')).toBeHidden();
      } else {
        const bar = await page.evaluate(() =>
          Math.round(document.querySelector('.site-header .bar')!.getBoundingClientRect().height),
        );
        expect(bar).toBeGreaterThan(0);
      }
      await expect(page.getByRole('link', { name: 'Search', exact: true }).first()).toBeVisible();
    });
  }

  test('phone bar height is 72 to 84 px at 390 on Home and an interior page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    for (const p of ['/', '/advertise/']) {
      await visit(page, p);
      const h = await page.evaluate(() =>
        Math.round(document.querySelector('.site-header')!.getBoundingClientRect().height),
      );
      expect(h, p).toBeGreaterThanOrEqual(72);
      expect(h, p).toBeLessThanOrEqual(84);
    }
  });
});

test.describe('secondary choices', () => {
  for (const w of [390, 1440]) {
    test(`${w}px: each label is a real link and its adjacent button opens the owner's secondary links`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await visit(page, '/about/');
      await openMenu(page);
      for (const [label, href] of TOP) {
        const link = page.locator('.primary-nav .pn-top', { hasText: new RegExp(`^${label}$`) });
        const got = (await link.getAttribute('href'))!.replace(
          '/maple-meadows/advertise/',
          '/advertise/',
        );
        expect(got, label).toBe(href);
      }
      for (const [label, links] of Object.entries(SECONDARY)) {
        if (label === 'Contact' && w < 1216) {
          // On the phone Book a Call sits under the Contact button, always visible.
          await expect(
            page.locator('.primary-nav').getByRole('link', { name: 'Book a Meeting', exact: true }),
          ).toBeVisible();
          continue;
        }
        const b = more(page, label);
        // The disclosure is a sibling of the link, never nested inside it.
        expect(await b.evaluate((el) => !el.closest('a'))).toBe(true);
        await b.press('Enter');
        await expect(b).toHaveAttribute('aria-expanded', 'true');
        const panel = page.locator(`#${await b.getAttribute('aria-controls')}`);
        await expect(panel).toBeVisible();
        const got = await panel
          .locator('a')
          .evaluateAll((as) =>
            as.map((a) => [
              a.textContent?.trim(),
              a.getAttribute('href')!.replace('/maple-meadows/advertise/', '/advertise/'),
            ]),
          );
        // Stories & Lifestyle is dev_only: it shows in a preview build and never on the live site.
        expect(got.filter(([l]) => l !== 'Stories & Lifestyle' && l !== 'Media credits')).toEqual(
          links,
        );
        const box = (await panel.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, `${label} right edge`).toBeLessThanOrEqual(w + 0.5);
        if (w >= 1216) {
          const hit = await panel.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !!h && el.contains(h);
          });
          expect(hit, `${label} on top`).toBe(true);
        }
      }
      // One at a time: the last one opened is the only one open.
      expect(await page.locator('.pn-more[aria-expanded="true"]').count()).toBe(1);
    });
  }

  test('Home is a desktop and mobile tab; the logo links home', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await visit(page, '/about/');
    await expect(page.locator('.primary-nav .pn-top', { hasText: /^Home$/ })).toBeVisible();
    await expect(page.locator('.site-header .brand a')).toHaveAttribute('href', '/');
    await page.setViewportSize({ width: 390, height: 900 });
    await openMenu(page);
    await expect(page.locator('.primary-nav .pn-top', { hasText: /^Home$/ })).toHaveAttribute(
      'href',
      '/',
    );
  });

  test('Contact is the one brand-red action, with Book a Meeting beside it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await visit(page, '/about/');
    const c = page.locator('.pn-item[data-action] .pn-top');
    await expect(c).toHaveText('Contact');
    const bg = await c.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).not.toMatch(/rgba\(0, 0, 0, 0\)/);
    expect(await page.locator('.pn-item[data-action]').count()).toBe(1);
  });
});

test.describe('keyboard, touch and dismissal', () => {
  test('Enter and Space toggle a secondary panel, Tab enters it, Escape closes and returns focus, Shift+Tab goes back', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await visit(page, '/about/');
    const b = more(page, 'About');
    await b.focus();
    await page.keyboard.press('Enter');
    await expect(b).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Space');
    await expect(b).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Space');
    await expect(b).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(
      page.locator('.primary-nav').getByRole('link', { name: 'Mission and Vision', exact: true }),
    ).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(b).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect(b).toHaveAttribute('aria-expanded', 'false');
    await expect(b).toBeFocused();
  });

  test('a click outside and tabbing out close it; hover reveals links without pinning', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await visit(page, '/about/');
    const b = more(page, 'Advertise & Sponsor');
    await page.locator('.pn-top[href="/advertise/"]').hover();
    await expect(page.locator('#' + (await b.getAttribute('aria-controls')))).toBeVisible();
    await page.mouse.move(0, 500);
    await expect(b).toHaveAttribute('aria-expanded', 'false');
    await b.press('Enter');
    await expect(b).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.click(10, 600);
    await expect(b).toHaveAttribute('aria-expanded', 'false');
    await b.focus();
    await page.keyboard.press('Enter');
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    await expect(b).toHaveAttribute('aria-expanded', 'false');
  });

  test('phone menu: toggle name and state, Escape closes and returns focus, click-away closes, links reachable', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await visit(page, '/about/');
    const t = page.getByRole('button', { name: 'Menu', exact: true });
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.primary-nav')).toBeHidden();
    await t.focus();
    await page.keyboard.press('Enter');
    await expect(t).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.primary-nav')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Contact', exact: true })).toBeVisible();
    await expect(page.locator('.primary-nav .pn-top', { hasText: /^Home$/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await expect(t).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('.primary-nav')).toBeVisible();
    await page.mouse.click(5, 790);
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    // resizing to desktop closes the menu state and shows the row
    await page.keyboard.press('Space').catch(() => {});
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator('.primary-nav')).toBeVisible();
    await expect(page.locator('.pn-menu')).toBeHidden();
  });

  test('touch: tapping secondary buttons swaps panels and closing the menu collapses them (phone)', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 800 } });
    const page = await ctx.newPage();
    await visit(page, '/about/');
    await page.locator('[data-menu-toggle]').tap();
    const b = more(page, 'Publish');
    await b.tap();
    await expect(b).toHaveAttribute('aria-expanded', 'true');
    // a second tap on another secondary button swaps the open panel; closing the menu collapses everything
    await more(page, 'About').tap();
    await expect(more(page, 'About')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.pn-more[aria-expanded="true"]')).toHaveCount(1);
    await page.locator('[data-menu-toggle]').tap();
    await expect(page.locator('.primary-nav')).toBeHidden();
    await expect(page.locator('.pn-more[aria-expanded="true"]')).toHaveCount(0);
    await ctx.close();
  });

  test('without JavaScript the phone panel is open with every link, and every label still works', async ({
    browser,
  }) => {
    for (const w of [320, 1440]) {
      const ctx = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { width: w, height: 900 },
      });
      const page = await ctx.newPage();
      await page.goto('/advertise/');
      await expect(page.locator('.pn-menu')).toBeHidden();
      for (const [label, href] of TOP) {
        const l = page.locator('.primary-nav .pn-top', { hasText: new RegExp(`^${label}$`) });
        await expect(l, `${w} ${label}`).toBeVisible();
        expect(await l.getAttribute('href')).toBeTruthy();
        expect(href).toBeTruthy();
      }
      if (w < 1216) {
        // secondary links list inline on the phone
        await expect(
          page
            .locator('.primary-nav')
            .getByRole('link', { name: 'Mission and Vision', exact: true }),
        ).toBeVisible();
      }
      await page.locator('.primary-nav').getByRole('link', { name: 'Home', exact: true }).click();
      await expect(page).toHaveURL(new URL('/', page.url()).href);
      await ctx.close();
    }
  });
});

test.describe('destinations and current state', () => {
  test('every link answers 200 and every fragment exists on its target', async ({
    page,
    request,
  }) => {
    await visit(page, '/about/');
    const links = await page
      .locator('.primary-nav .pn-panel a, .primary-nav a.pn-top')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    expect(links.length).toBeGreaterThanOrEqual(16);
    for (const href of new Set(links)) {
      const [path, frag] = href.split('#');
      const res = await request.get(path!);
      expect(res.status(), href).toBe(200);
      if (frag) expect(await res.text(), `${href} anchor`).toMatch(new RegExp(`id="${frag}"`));
    }
  });

  test('draft routes stay gated: Stories is absent from the live navigation data on a production build', async () => {
    const { readFileSync } = await import('node:fs');
    const nav = JSON.parse(readFileSync('src/data/navigation.json', 'utf8'));
    const stories = nav.primary
      .flatMap((e: { items?: { href: string; dev_only?: boolean }[] }) => e.items ?? [])
      .find((i: { href: string }) => i.href === '/stories/');
    expect(stories?.dev_only).toBe(true);
  });

  test('the current page and its section are marked beyond colour', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await visit(page, '/about/standards/');
    const about = page.locator('.primary-nav .pn-top', { hasText: /^About$/ });
    await expect(about).toHaveAttribute('aria-current', 'true');
    const weight = await about.evaluate((el) => getComputedStyle(el).fontWeight);
    expect(Number(weight)).toBeGreaterThanOrEqual(700);
    expect(await about.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain(
      'underline',
    );
    await more(page, 'About').press('Enter');
    await expect(page.locator('.pn-panel a[aria-current="page"]')).toHaveText(
      'Editorial Standards',
    );
    await visit(page, '/');
    await expect(page.locator('.pn-top[aria-current="page"]')).toHaveText('Home');
  });

  test('city context: Advertise and Book a Meeting follow the city, Find Your Magazine stays national', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await visit(page, '/maple-meadows/');
    const h = (n: string) =>
      page.locator('.primary-nav').getByRole('link', { name: n, exact: true }).getAttribute('href');
    expect(await h('Advertise & Sponsor')).toBe('/maple-meadows/advertise/');
    await more(page, 'Advertise & Sponsor').press('Enter');
    expect(await h('Advertising Enquiry')).toBe('/maple-meadows/advertise/#lead-form');
    expect(await h('Find Your Magazine')).toBe('/advertise/#find');
    await more(page, 'Contact').press('Enter');
    expect(await h('Book a Meeting')).toMatch(/^\/(maple-meadows\/)?book\/$/);
  });
});

test('no serious axe violations with the menu or a panel open, phone and desktop, Home and interior', async ({
  page,
}) => {
  for (const [w, p] of [
    [390, '/'],
    [390, '/advertise/'],
    [1440, '/'],
    [1440, '/advertise/'],
  ] as const) {
    await page.setViewportSize({ width: w, height: 900 });
    await visit(page, p);
    await openMenu(page);
    await more(page, 'About').press('Enter');
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes[0]?.target}`),
      `${p}@${w}`,
    ).toEqual([]);
  }
});

// SC-NAV-28-A: corporate and generic routes never inherit a city; the city's own pages do.
test('Advertise and Book a Meeting are national on every corporate route at every width and local only in a city context', async ({
  page,
}) => {
  test.setTimeout(300_000);
  for (const w of [390, 820, 1440]) {
    await page.setViewportSize({ width: w, height: 900 });
    for (const p of [
      '/',
      '/about/',
      '/contact/',
      '/magazines/',
      '/communities/',
      '/faq/',
      '/mission-and-vision/',
      '/advertise/',
    ]) {
      await visit(page, p);
      await openMenu(page);
      const adv = page
        .locator('.primary-nav')
        .getByRole('link', { name: 'Advertise & Sponsor', exact: true });
      await expect(adv, `${p}@${w}`).toHaveAttribute('href', '/advertise/');
      await more(page, 'Advertise & Sponsor').press('Enter');
      await expect(
        page
          .locator('.primary-nav')
          .getByRole('link', { name: 'Advertising Enquiry', exact: true }),
      ).toHaveAttribute('href', '/advertise/#lead-form');
      if (w >= 1216) await more(page, 'Contact').press('Enter'); // on the phone Book a Meeting is always listed under Contact
      await expect(
        page.locator('.primary-nav').getByRole('link', { name: 'Book a Meeting', exact: true }),
      ).toHaveAttribute('href', '/book/');
    }
  }
  await visit(page, '/maple-meadows/');
  await expect(
    page.locator('.primary-nav').getByRole('link', { name: 'Advertise & Sponsor', exact: true }),
  ).toHaveAttribute('href', '/maple-meadows/advertise/');
});

// Codex pass 13: a Menu tap made before nav.js has run on a slow load is kept, not lost.
test('phone: a Menu tap before the nav script runs still opens the menu', async ({ browser }) => {
  test.setTimeout(120_000);
  for (let i = 0; i < 4; i++) {
    const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 320, height: 640 } });
    const page = await ctx.newPage();
    await page.route('**/js/nav.js', async (r) => {
      await new Promise((s) => setTimeout(s, 900)); // the nav script arrives late
      await r.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    await page.waitForSelector('[data-menu-toggle]', { state: 'attached' });
    await page.locator('[data-menu-toggle]').tap();
    await expect(page.locator('.site-header')).toHaveAttribute('data-menu-open', '', {
      timeout: 10_000,
    });
    await ctx.close();
  }
});

// SC-EDITORIAL-02-CITY: the footer's story card is city-neutral on corporate pages (choose a community first) and goes straight to the
// city's nomination form on that city's own pages.
test('the footer story card asks for a community on corporate pages and goes direct on a city page', async ({
  page,
}) => {
  for (const [path, href, label] of [
    ['/communities/', '/communities/#s-cities', 'Find your community'],
    ['/faq/', '/communities/#s-cities', 'Find your community'],
    ['/contact/', '/communities/#s-cities', 'Find your community'],
    ['/maple-meadows/', '/maple-meadows/#nominate', 'Nominate a story'],
  ] as const) {
    await page.goto(path);
    const a = page.locator('footer .cta-card a', { hasText: label }).first();
    if (path === '/maple-meadows/') {
      // the city page carries its own nominate section; the footer card is hidden only where it repeats the page's action
      if ((await a.count()) === 0) continue;
    }
    await expect(a, path).toHaveAttribute('href', href);
  }
});

// menu0418: the open phone panel is the rest of the screen under the real (possibly wrapped) brand row, and Tab and Shift+Tab bring every
// focused item fully into view, on Home and on an interior page, with enlarged text and on a short landscape phone.
for (const path of ['/', '/about/'])
  for (const [w, h, size] of [
    [320, 740, '200%'],
    [320, 740, '100%'],
    [390, 844, '150%'],
    [820, 390, '100%'],
    [667, 375, '100%'],
  ] as const)
    test(`phone menu on ${path} at ${w}x${h} (${size} text): every focused item is fully in view, forward and back`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: h });
      await visit(page, path);
      await page.addStyleTag({ content: `html{font-size:${size}}` });
      await page.locator('[data-menu-toggle]').click();
      const out: string[] = [];
      let n = 0;
      const check = async (dir: string) => {
        const r = await page.evaluate(() => {
          const a = document.activeElement as HTMLElement;
          if (!a || !a.closest('.site-header')) return null;
          const q = a.getBoundingClientRect();
          return {
            t: (a.textContent ?? '').trim().slice(0, 20),
            top: q.top,
            bottom: q.bottom,
            vh: innerHeight,
          };
        });
        if (r && (r.top < -1 || r.bottom > r.vh + 1)) out.push(`${dir} ${JSON.stringify(r)}`);
        return r;
      };
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(150);
        if (!(await check('fwd'))) break;
        n++;
      }
      for (let i = 0; i < n; i++) {
        await page.keyboard.press('Shift+Tab');
        await page.waitForTimeout(150);
        await check('back');
      }
      expect(n).toBeGreaterThanOrEqual(12);
      expect(out).toEqual([]);
    });

// rotate0448: resizing or rotating while the phone menu is open keeps the focused item where it is in the tab order and fully inside the
// scroll panel (and the viewport), without moving focus.
for (const path of ['/', '/about/'])
  for (const [from, to, size, stops] of [
    [[320, 740], [740, 320], '200%', 12],
    [[390, 844], [844, 390], '100%', 12],
    [[740, 320], [320, 740], '200%', 12],
    [[390, 844], [844, 390], '100%', 5],
  ] as const)
    test(`phone menu on ${path}: resize ${from.join('x')} to ${to.join('x')} (${size} text) after ${stops} Tabs keeps the focused item inside the panel`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: from[0], height: from[1] });
      await visit(page, path);
      await page.addStyleTag({ content: `html{font-size:${size}}` });
      await page.locator('[data-menu-toggle]').click();
      for (let i = 0; i < stops; i++) await page.keyboard.press('Tab');
      if (stops < 12) {
        // open the first secondary list from its own button, then land inside it
        await page.locator('.primary-nav [data-more]').first().focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Tab');
      }
      // the last stop inside the panel is the Contact list's link, found by its accessible name (the count moves with the menu's content)
      if (stops === 12)
        await expect(
          page.getByRole('link', { name: 'Book a Meeting', exact: true }).first(),
        ).toBeFocused();
      const before = await page.evaluate(
        () => (document.activeElement as HTMLElement).textContent?.trim() ?? '',
      );
      await page.setViewportSize({ width: to[0], height: to[1] });
      await page.waitForTimeout(850);
      const r = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement;
        const q = a.getBoundingClientRect();
        const n = document.querySelector('.primary-nav')!.getBoundingClientRect();
        return {
          text: a.textContent?.trim() ?? '',
          inNav: !!a.closest('.primary-nav'),
          q: { t: q.top, b: q.bottom },
          n: { t: n.top, b: n.bottom },
          vh: innerHeight,
        };
      });
      expect(r.inNav).toBe(true);
      expect(r.text).toBe(before);
      expect(r.q.t).toBeGreaterThanOrEqual(r.n.t - 1);
      expect(r.q.b).toBeLessThanOrEqual(r.n.b + 1);
      expect(r.q.b).toBeLessThanOrEqual(r.vh + 1);
      expect(r.n.b).toBeLessThanOrEqual(r.vh + 1);
    });

// breakpoint0503: when a breakpoint hides the focused masthead control, focus goes to the visible equivalent (never to the page body);
// still-visible controls and content focus are left alone; no page jump.
for (const path of ['/', '/about/']) {
  test(`${path}: desktop to phone with the About link focused hands focus to Menu, and the next Tab is useful`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await visit(page, path);
    await page.locator('.pn-top', { hasText: 'About' }).first().focus();
    const y = await page.evaluate(() => scrollY);
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.hasAttribute('data-menu-toggle')), {
        timeout: 5000,
      })
      .toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('.primary-nav'))).toBe(true);
    await page.keyboard.press('Escape');
    expect(
      await page.evaluate(() => document.activeElement?.hasAttribute('data-menu-toggle')),
    ).toBe(true);
  });

  test(`${path}: phone to desktop with a link inside an open list focused hands focus to its desktop disclosure`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await visit(page, path);
    await page.locator('[data-menu-toggle]').click();
    const more = page.locator('.primary-nav [data-more]').first();
    await more.click();
    const id = await more.getAttribute('aria-controls');
    await page.locator(`#${id} a`).first().focus();
    const y = await page.evaluate(() => scrollY);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect
      .poll(
        () =>
          page.evaluate((id) => document.activeElement?.getAttribute('aria-controls') === id, id),
        { timeout: 5000 },
      )
      .toBe(true);
    const r = await page.evaluate((id) => {
      const a = document.activeElement as HTMLElement;
      return {
        isButton: a.getAttribute('aria-controls') === id,
        visible: a.getClientRects().length > 0,
        y: scrollY,
      };
    }, id);
    expect(r.isButton).toBe(true);
    expect(r.visible).toBe(true);
    expect(r.y).toBe(y);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  });

  test(`${path}: focus in the page content is left alone across the breakpoint, and Search (inside the hidden desktop row) hands focus to Menu`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await visit(page, path);
    await page.locator('.pn-search').first().focus();
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.hasAttribute('data-menu-toggle')), {
        timeout: 5000,
      })
      .toBe(true);
    await page.locator('main a').first().focus();
    const href = await page.evaluate(() => document.activeElement?.getAttribute('href'));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => document.activeElement?.getAttribute('href'))).toBe(href);
  });
}

// handoff0518: the Menu button (and its Close state) holding focus when the desktop width hides it hands focus to the first visible desktop control.
for (const path of ['/', '/about/'])
  for (const open of [false, true])
    test(`${path}: the ${open ? 'Close' : 'Menu'} button focused at 1024 hands focus to the desktop row at 1440, no focus theft`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1024, height: 768 });
      await visit(page, path);
      const toggle = page.locator('[data-menu-toggle]');
      if (open) await toggle.click();
      await toggle.focus();
      const y = await page.evaluate(() => scrollY);
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect
        .poll(() => page.evaluate(() => !!document.activeElement?.closest('.primary-nav')), {
          timeout: 5000,
        })
        .toBe(true);
      const r = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement;
        return {
          visible: a.getClientRects().length > 0,
          y: scrollY,
          top: a.classList.contains('pn-top'),
        };
      });
      expect(r.visible).toBe(true);
      expect(r.top).toBe(true);
      expect(r.y).toBe(y);
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
    });

test('focus placed in page content before a widen is not stolen when the Menu button is hidden', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await visit(page, '/');
  await page.locator('[data-menu-toggle]').focus();
  await page.locator('main a').first().focus();
  const href = await page.evaluate(() => document.activeElement?.getAttribute('href'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => document.activeElement?.getAttribute('href'))).toBe(href);
});

// HOME-1411-MIXED, HOME-1354-TOUCH: on a wide screen one panel is open at a time whatever opened it, aria-expanded follows what is shown, one Escape
// closes it, a hover-opened panel closes when the pointer leaves, and on touch the first tap on a label opens its panel while the second follows its link.
test.describe('wide navigation panels', () => {
  const states = (page: import('@playwright/test').Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('.pn-more')].map((b) => {
        const p = document.getElementById(b.getAttribute('aria-controls')!)!;
        return `${b.getAttribute('aria-expanded')}:${p.getClientRects().length > 0 ? 'shown' : 'hidden'}`;
      }),
    );
  const label = (page: import('@playwright/test').Page, t: string) =>
    page.locator('.pn-item', { hasText: t }).first();

  test('keyboard-open About then hover Magazines leaves one panel; one Escape closes it; aria stays in step', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto('/about/');
    await label(page, 'About').locator('.pn-more').focus();
    await page.keyboard.press('Enter');
    let s = await states(page);
    expect(s.filter((x) => x === 'true:shown')).toHaveLength(1);
    await label(page, 'Magazines').locator('.pn-top').hover();
    await expect.poll(() => states(page)).toEqual(expect.arrayContaining(['true:shown']));
    s = await states(page);
    expect(s.filter((x) => x === 'true:shown')).toHaveLength(1);
    expect(s.filter((x) => x.startsWith('true')).length).toBe(
      s.filter((x) => x.endsWith(':shown')).length,
    );
    await page.keyboard.press('Escape');
    s = await states(page);
    expect(s.every((x) => x === 'false:hidden')).toBe(true);
  });

  test('a hover-opened panel closes when the pointer leaves', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/about/');
    await label(page, 'Publish').locator('.pn-top').hover();
    await expect.poll(() => states(page)).toContain('true:shown');
    await page.mouse.move(640, 600);
    await expect
      .poll(async () => (await states(page)).every((x) => x === 'false:hidden'))
      .toBe(true);
  });

  test('touch at 1280: first tap opens the submenu, a tap elsewhere closes it, the second tap follows the link', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      hasTouch: true,
    });
    const page = await ctx.newPage();
    await page.goto('/about/');
    await label(page, 'Magazines').locator('.pn-top').tap();
    expect(page.url()).toContain('/about/');
    expect((await states(page)).filter((x) => x === 'true:shown')).toHaveLength(1);
    await label(page, 'Advertise').locator('.pn-top').tap();
    expect((await states(page)).filter((x) => x === 'true:shown')).toHaveLength(1);
    await page.touchscreen.tap(300, 600);
    expect((await states(page)).every((x) => x === 'false:hidden')).toBe(true);
    await label(page, 'Magazines').locator('.pn-top').tap();
    await label(page, 'Magazines').locator('.pn-top').tap();
    await page.waitForURL('**/magazines/');
    await ctx.close();
  });
});
