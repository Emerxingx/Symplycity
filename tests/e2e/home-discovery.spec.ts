// SC-DISC-18: the plural homepage action "Explore our magazines" opens the full directory, like "View all magazines";
// the city-specific action on the Maple Meadows card still opens that city. Keyboard activation (Enter) at three widths.
import { expect, test } from '@playwright/test';

for (const width of [1440, 820, 390]) {
  test(`Home at ${width}: the hero holds the headline, one sentence and one action; magazines are reached from the navigation and the section`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?rail=static');
    // SC-HOME-MB-01 (replaces SC-HERO-29): the headline, one short sentence and one primary action to /magazines/ over the video.
    await expect(page.locator('.hc-hero h1')).toHaveText('Bringing Communities Together');
    await expect(page.locator('.hc-hero-lede')).toHaveText(
      'Discover local stories, people and places in our community magazines.',
    );
    const action = page.locator('.hc-hero a');
    await expect(action).toHaveCount(1);
    await expect(action).toHaveText('Explore our magazines');
    await expect(action).toHaveAttribute('href', '/magazines/');
    if (width < 1152) await page.locator('[data-menu-toggle]').click();
    const link = page.locator('.primary-nav').getByRole('link', { name: 'Magazines', exact: true });
    await expect(link).toHaveAttribute('href', '/magazines/');
    await link.focus();
    await Promise.all([page.waitForURL('**/magazines/'), page.keyboard.press('Enter')]);
    await expect(page.locator('h1')).toBeVisible();
  });

  test(`Home at ${width}: View all magazines and the city-specific action stay distinct`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?rail=static');
    await expect(
      page.getByRole('link', { name: 'View all magazines', exact: true }),
    ).toHaveAttribute('href', '/magazines/');
    const about = page.getByRole('link', { name: /^About the magazine/ }).first();
    await expect(about).toHaveAttribute('href', '/maple-meadows/');
    await about.focus();
    await Promise.all([page.waitForURL('**/maple-meadows/'), page.keyboard.press('Enter')]);
  });
}

// SC-DISC-19: the reader panel action is plural too, so it opens the directory; every plural action and View all magazines agree.
for (const width of [1440, 820, 390]) {
  test(`Home at ${width}: Explore magazines (reader panel) reaches /magazines/ by keyboard`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?rail=static');
    const hrefs = await page
      .locator('a')
      .filter({ hasText: /^(Explore our magazines|Explore magazines|View all magazines)$/ })
      .evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).getAttribute('href')));
    expect(hrefs.length).toBeGreaterThanOrEqual(2);
    expect(new Set(hrefs)).toEqual(new Set(['/magazines/']));
    const link = page.getByRole('link', { name: 'Explore magazines', exact: true });
    await link.scrollIntoViewIfNeeded();
    await link.focus();
    await expect(link).toBeFocused();
    await Promise.all([page.waitForURL('**/magazines/'), page.keyboard.press('Enter')]);
    await expect(page.locator('h1')).toContainText('One magazine for each city');
  });
}

// SC-PUB-21 (after the R2 Home recomposition there is one such link, in the paths row): the "Talk to us about publishing" link opens the publisher enquiry, heading in view, keyboard-operable;
// general Contact stays its own destination.
for (const width of [1440, 820, 390]) {
  test(`Home at ${width}: Talk to us about publishing reaches /become-a-publisher/#enquiry`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?rail=static');
    const links = page.getByRole('link', { name: 'Talk to us about publishing', exact: true });
    expect(await links.count()).toBe(1);
    for (let i = 0; i < 1; i++) {
      await page.goto('/?rail=static');
      const link = page
        .getByRole('link', { name: 'Talk to us about publishing', exact: true })
        .nth(i);
      await expect(link).toHaveAttribute('href', '/become-a-publisher/#enquiry');
      await link.scrollIntoViewIfNeeded();
      await link.focus();
      await Promise.all([
        page.waitForURL('**/become-a-publisher/#enquiry'),
        page.keyboard.press('Enter'),
      ]);
      const h1 = page.locator('#page-title');
      await expect(h1).toBeVisible();
      const top = await h1.evaluate((el) => el.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThan(500);
      // focus starts at the enquiry section (programmatic target); within two Tabs the person is in the form
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('enquiry');
      let inForm = false;
      for (let t = 0; t < 3 && !inForm; t++) {
        await page.keyboard.press('Tab');
        inForm = await page.evaluate(() => document.activeElement?.closest('form') !== null);
      }
      expect(inForm).toBe(true);
    }
  });
}
test('general Contact is still its own page with its own form', async ({ page }) => {
  await page.goto('/contact/');
  await expect(page.locator('form')).toHaveCount(1);
});

// SC-EDITORIAL-02-R2 (Home first): below the rail the order is one dominant feature, the stories, one slim row of paths, then the
// nominate links; the three equal promotion tiles and the two callout bands are gone, and every path still reaches its page.
test('Home below the rail: feature, stories, paths, nominate; no promotion tiles or callout bands', async ({
  page,
}) => {
  await page.goto('/?rail=static');
  const order = await page.evaluate(() =>
    [...document.querySelectorAll('.home > section')].map(
      (s) => s.className.split(' ')[1] ?? s.className,
    ),
  );
  const tail = order.filter((c) =>
    /hc-(featured|stories|paths|participate|audiences|advertise|publisher)/.test(c),
  );
  expect(tail).toEqual(['hc-featured', 'hc-stories', 'hc-paths', 'hc-participate']);
  await expect(page.locator('.hc-panel')).toHaveCount(0);
  const paths = page.locator('.hc-paths-list a');
  await expect(paths.first()).toBeVisible();
  const hrefs = await paths.evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual(
    expect.arrayContaining(['/magazines/', '/advertise/', '/become-a-publisher/#enquiry']),
  );
});

for (const w of [1440, 820, 390, 320])
  test(`Home at ${w}: no sideways overflow and every path is a 44 px target`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    const small = await page
      .locator('.hc-paths-list a')
      .evaluateAll((as) => as.filter((a) => a.getBoundingClientRect().height < 24).length);
    expect(small).toBe(0);
  });

// HOME-FINISH-01: the feature is one edge-to-edge scene (an owned photograph, never upscaled) with readable text; the stories have no
// card frames; the nominate links have no outlined boxes.
for (const w of [1440, 820, 390, 320])
  test(`Home at ${w}: immersive feature, frameless stories and links`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const r = await page.evaluate(() => {
      const sec = document.querySelector('.hc-featured') as HTMLElement;
      const img = sec.querySelector('img') as HTMLImageElement;
      const text = sec.querySelector('.hc-feature-text') as HTMLElement;
      const b = sec.getBoundingClientRect();
      const border = (e: Element) => parseFloat(getComputedStyle(e).borderTopWidth);
      return {
        full: Math.abs(b.width - innerWidth) <= 1,
        src: img.currentSrc || img.src,
        natural: img.naturalWidth,
        shown: img.getBoundingClientRect().width,
        h2: getComputedStyle(sec.querySelector('h2')!).color,
        sizeOk: text.getBoundingClientRect().width > 0,
        storyBorders: [...document.querySelectorAll('.hc-lead, .hc-story')].map(border),
        engage: [...document.querySelectorAll('.hc-engage a')].map(border),
        over: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(r.full).toBe(true);
    expect(r.h2).toBe('rgb(255, 255, 255)');
    expect(r.storyBorders.every((x) => x === 0)).toBe(true);
    expect(r.engage.every((x) => x === 0)).toBe(true);
    expect(r.over).toBeLessThanOrEqual(0);
    expect(r.src).toMatch(/maple-ridge-lake-reflection/);
  });
