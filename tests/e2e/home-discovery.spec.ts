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
    await page.locator('.hc-choose summary', { hasText: 'Publish' }).click();
    const links = page.getByRole('link', { name: 'Talk to us about publishing', exact: true });
    expect(await links.count()).toBe(1);
    for (let i = 0; i < 1; i++) {
      await page.goto('/?rail=static');
      await page.locator('.hc-choose summary', { hasText: 'Publish' }).click();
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

// SC-HOME-MB-01: after the rail the order is introduction, selector split, two photo features, standards band, about, questions,
// stories, contact invitation. Every section keeps its destinations; nothing overflows.
test('Home sections follow the Mediaboom order and keep their destinations', async ({ page }) => {
  await page.goto('/?rail=static');
  const order = await page.evaluate(() =>
    [...document.querySelectorAll('.home > section')].map(
      (s) => s.className.split(' ').find((c) => /^hc-(?!section|hero)/.test(c)) ?? '',
    ),
  );
  expect(order).toEqual([
    '',
    'hc-magazines',
    'hc-intro',
    'hc-sel',
    'hc-features',
    'hc-band',
    'hc-about',
    'hc-faq',
    'hc-gallery',
    'hc-contact',
  ]);
  const hrefs = await page
    .locator('.hc-sel a, .hc-features a, .hc-band a, .hc-about a, .hc-contact a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual(
    expect.arrayContaining([
      '/magazines/',
      '/advertise/',
      '/become-a-publisher/#enquiry',
      '/maple-meadows/',
      '/albion-life/',
      '/about/standards/',
      '/about/',
      '/contact/',
    ]),
  );
  expect(hrefs.some((h) => h?.startsWith('mailto:'))).toBe(true);
});

test('Home selector opens one choice at a time and the questions open by keyboard', async ({
  page,
}) => {
  await page.goto('/?rail=static');
  const open = () => page.locator('.hc-choose details[open]').count();
  expect(await open()).toBe(1);
  await page.locator('.hc-choose summary', { hasText: 'Advertise' }).click();
  expect(await open()).toBe(1);
  await expect(page.locator('.hc-choose details[open] h3')).toHaveText('Advertise with us');
  const q = page.locator('.hc-faq-list summary').first();
  await q.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.hc-faq-list details').first()).toHaveAttribute('open', '');
});

for (const w of [1440, 820, 390, 320])
  test(`Home at ${w}: no sideways overflow, photo panels and contact fill their width, targets are 24 px or more`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const r = await page.evaluate(() => {
      const b = (sel: string) =>
        (document.querySelector(sel) as HTMLElement).getBoundingClientRect();
      return {
        over: document.documentElement.scrollWidth - innerWidth,
        contact: b('.hc-contact').width,
        feat: b('.hc-features').width,
        small: [...document.querySelectorAll('.hc-contact-links a, .hc-feat a, .hc-sel a')].filter(
          (a) => a.getBoundingClientRect().height > 0 && a.getBoundingClientRect().height < 24,
        ).length,
      };
    });
    expect(r.over).toBeLessThanOrEqual(0);
    expect(Math.abs(r.contact - w)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.feat - w)).toBeLessThanOrEqual(1);
    expect(r.small).toBe(0);
  });

// FOUR FIXES (1): the selector section is the container's full width, with equal outer margins, at 1024 and 1440 (and the other widths).
for (const w of [1024, 1440, 820, 390]) {
  test(`Home at ${w}: the selector section spans the container with equal margins`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const r = await page.evaluate(() => {
      const g = (document.querySelector('.hc-sel-grid') as HTMLElement).getBoundingClientRect();
      const m = (
        document.querySelector('.hc-magazines .hc-wrap') as HTMLElement
      ).getBoundingClientRect();
      return { gl: g.left, gr: innerWidth - g.right, ml: m.left, mr: innerWidth - m.right };
    });
    expect(Math.abs(r.gl - r.ml)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.gr - r.mr)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.gl - r.gr)).toBeLessThanOrEqual(1);
  });
}

// BRAND-LINK: the footer lockup is a Home link; every visible SymplyCity on Home accents only its first y; the About question and heading
// accent the capital Ys; the gallery cards share one top edge.
for (const w of [1440, 820, 390, 320])
  test(`Home at ${w}: footer lockup links Home, one accented y per name, capital Ys, aligned gallery`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const foot = page.locator('.site-footer a.lockup');
    await expect(foot).toHaveAttribute('href', '/');
    await expect(foot).toContainText('home');
    const r = await page.evaluate(() => {
      const w = innerWidth;
      const spans = [...document.querySelectorAll('main .brand-y, .site-footer .brand-y')].map(
        (s) => s.textContent,
      );
      const tops = [...document.querySelectorAll('.hc-gallery-row > li')].map((li) =>
        Math.round(li.getBoundingClientRect().top),
      );
      const q = document.querySelector('.hc-about-q')!;
      const h = document.querySelector('#hc-about')!;
      return {
        spans,
        tops: w >= 768 ? tops : [tops[0]],
        qy: [...q.querySelectorAll('.brand-y')].map((s) => s.textContent),
        hy: [...h.querySelectorAll('.brand-y')].map((s) => s.textContent),
        qText: q.textContent,
        qCase: getComputedStyle(q).textTransform,
      };
    });
    expect(r.spans.every((s) => s === 'y' || s === 'Y')).toBe(true);
    const colours = await page.evaluate(() =>
      [...document.querySelectorAll('main .brand-y, .site-footer .brand-y')].map(
        (e) => getComputedStyle(e).color,
      ),
    );
    expect(colours.every((c) => c === 'rgb(0, 121, 137)' || c === 'rgb(89, 208, 219)')).toBe(true);
    expect(r.qText).toBe('Why the Y in SymplyCity?');
    expect(r.qCase).toBe('none');
    expect(r.qy).toEqual(['Y', 'y']);
    expect(r.hy).toEqual(['Y', 'Y']);
    expect(new Set(r.tops).size).toBe(1);
    const dates = await page.evaluate(() =>
      [...document.querySelectorAll('.hc-gallery-row > li:not(.is-text) .meta')].map((m) =>
        Math.round(m.getBoundingClientRect().top),
      ),
    );
    if (w >= 768) expect(new Set(dates).size).toBe(1);
  });

test('The footer lockup returns to Home by click and by Enter, from an internal page and from the scrolled Home', async ({
  page,
}) => {
  await page.goto('/about/');
  await page.locator('.site-footer a.lockup').click();
  await expect(page).toHaveURL(/\/$/);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const link = page.locator('.site-footer a.lockup');
  await link.focus();
  await Promise.all([page.waitForURL(/\/$/), page.keyboard.press('Enter')]);
  await expect(page.locator('h1')).toBeVisible();
});

// Hero text group is centred on the viewport (within 5 percent of its height, or 32 px on a short landscape where the masthead clearance wins) and clears the masthead, at every Home width and a short landscape.
for (const [w, h] of [
  [1440, 900],
  [1024, 768],
  [820, 1000],
  [390, 844],
  [320, 740],
  [667, 375],
] as const)
  test(`Home hero at ${w}x${h}: text group is optically centred and clear of the masthead`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?rail=static');
    const g = await page.evaluate(() => {
      const a = document.querySelector('.hc-hero h1')!.getBoundingClientRect();
      const c = document.querySelector('.hc-hero-action')!.getBoundingClientRect();
      const hd = document.querySelector('.site-header')!.getBoundingClientRect();
      return {
        centre: (a.top + c.bottom) / 2,
        top: a.top,
        header: hd.bottom,
        over: document.documentElement.scrollWidth - innerWidth,
        vh: innerHeight,
      };
    });
    expect(Math.abs(g.centre - g.vh / 2)).toBeLessThanOrEqual(Math.max(g.vh * 0.05, 32));
    expect(g.top).toBeGreaterThanOrEqual(g.header);
    expect(g.over).toBeLessThanOrEqual(0);
  });

// reflow0248: with enlarged text on a narrow phone the text story card keeps readable gutters and no word of its kicker or headline is split.
for (const [w, size] of [
  [320, '200%'],
  [390, '200%'],
  [320, '150%'],
] as const)
  test(`Home text story card at ${w} with ${size} text: whole words, readable gutters, no overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 740 });
    await page.goto('/?rail=static');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const r = await page.evaluate(() => {
      const c = document.querySelector('.hc-gal-card.is-text') as HTMLElement;
      const pad = parseFloat(getComputedStyle(c).paddingLeft);
      const split: string[] = [];
      for (const el of c.querySelectorAll('.kicker, h3')) {
        const words = (el.textContent ?? '').trim().split(/\s+/);
        const range = document.createRange();
        const text = el.firstChild!;
        let at = 0;
        for (const word of words) {
          const start = (el.textContent ?? '').indexOf(word, at);
          range.setStart(text, start);
          range.setEnd(text, start + word.length);
          at = start + word.length;
          if (new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size > 1)
            split.push(word);
        }
      }
      return {
        pad,
        inner: c.clientWidth - pad * 2,
        split,
        over: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(r.over).toBeLessThanOrEqual(0);
    expect(r.pad).toBeLessThanOrEqual(24);
    expect(r.split).toEqual([]);
  });

// reverse0333: the six rail cards share their text rows, so a one- or two-line label never shifts a neighbour's title, edition or action.
for (const [w, h, size] of [
  [1440, 900, '100%'],
  [1280, 600, '100%'],
  [820, 390, '100%'],
  [390, 844, '100%'],
  [320, 568, '100%'],
  [320, 568, '200%'],
] as const)
  test(`Home rail at ${w}x${h} (${size} text): caption rows line up across all six cards`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?rail=static');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const spread = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-rail-track] > li:not([data-clone])')];
      return [
        '.issue-cover',
        '.kicker',
        '.issue-title',
        '.meta',
        '.link-editorial, .is-action',
      ].map((sel) => {
        const tops = cards.flatMap((c) => {
          const e = c.querySelector(sel);
          return e
            ? [Math.round(e.getBoundingClientRect().top - c.getBoundingClientRect().top)]
            : [];
        });
        return tops.length > 1 ? Math.max(...tops) - Math.min(...tops) : 0;
      });
    });
    expect(spread.every((s) => s <= 1)).toBe(true);
  });

// captions0348: a status note and an action are mutually exclusive on the six cards, so they share one row (no empty stagger).
for (const [w, h, size] of [
  [1440, 900, '100%'],
  [820, 390, '100%'],
  [375, 667, '100%'],
  [320, 568, '100%'],
  [320, 740, '200%'],
] as const)
  test(`Home rail at ${w}x${h} (${size} text): status note and action share one row`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?rail=static');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const tops = await page.evaluate(() =>
      [...document.querySelectorAll('[data-rail-track] > li:not([data-clone])')].flatMap((c) => {
        const e = c.querySelector('.is-status, .link-editorial, .is-action');
        return e &&
          !(c.querySelector('.is-status') && c.querySelector('.link-editorial, .is-action'))
          ? [Math.round(e.getBoundingClientRect().top - c.getBoundingClientRect().top)]
          : [];
      }),
    );
    expect(tops.length).toBeGreaterThan(1);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
  });

// select0548: with enlarged text the wrapped sticky masthead never covers a focused selector control, and no word of the three actions breaks.
for (const [w, h, size] of [
  [320, 740, '200%'],
  [375, 667, '200%'],
  [390, 844, '150%'],
  [1440, 900, '100%'],
] as const)
  test(`Home selector at ${w}x${h} (${size} text): focus stays clear of the masthead, whole words in the actions`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const sums = page.locator('.hc-sel summary');
    const clear = async () =>
      page.evaluate(() => {
        const a = document.activeElement as HTMLElement;
        const hd = document.querySelector('.site-header')!.getBoundingClientRect();
        const q = a.getBoundingClientRect();
        return { top: q.top, bottom: q.bottom, hdr: Math.max(0, hd.bottom), vh: innerHeight };
      });
    for (let i = 0; i < 3; i++) {
      await sums.nth(i).focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab'); // the open panel's action
      await page.waitForTimeout(900);
      const r = await clear();
      expect(r.top, `action ${i} under the masthead`).toBeGreaterThanOrEqual(r.hdr - 1);
      expect(r.bottom + 2, 'outline inside the viewport').toBeLessThanOrEqual(r.vh + 1);
      const split = await page.evaluate((i) => {
        const details = document.querySelectorAll('.hc-sel details');
        const c = details[i]!.querySelector('.cta') as HTMLElement;
        const node = c.firstChild!;
        const out: string[] = [];
        let at = 0;
        for (const word of (c.textContent ?? '').trim().split(/\s+/)) {
          const s = (c.textContent ?? '').indexOf(word, at);
          const range = document.createRange();
          range.setStart(node, s);
          range.setEnd(node, s + word.length);
          at = s + word.length;
          if (new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size > 1)
            out.push(word);
        }
        return out;
      }, i);
      expect(split).toEqual([]);
      await page.keyboard.press('Shift+Tab');
      await page.waitForTimeout(500);
      const b = await clear();
      expect(b.top, `summary ${i} under the masthead going back`).toBeGreaterThanOrEqual(b.hdr - 1);
    }
  });

// photo0633, faq0648: the About, selector and gallery photos declare its real slot (page margins, 1400 px container, 5fr/6fr grid, gap), so the browser picks the smallest
// candidate that still covers the slot at the device's pixel ratio: never a much larger file, never a soft one.
for (const [name, selector] of [
  ['About', '.hc-about img'],
  ['selector', '.hc-sel-img img'],
  ['gallery', '.hc-gal-card img'],
] as const)
  for (const dpr of [1, 2])
    for (const w of [390, 820, 1024, 1440, 1920])
      test(`Home ${name} photo at ${w} px, ${dpr}x: the selected candidate covers the slot without overshooting`, async ({
        browser,
      }) => {
        const ctx = await browser.newContext({
          viewport: { width: w, height: 1000 },
          deviceScaleFactor: dpr,
        });
        const page = await ctx.newPage();
        await page.goto('/');
        const r = await page.evaluate((selector) => {
          const i = document.querySelector(selector) as HTMLImageElement;
          const slot = i.getBoundingClientRect().width;
          const srcset =
            i.srcset || i.parentElement?.querySelector('source')?.getAttribute('srcset') || '';
          const cands = srcset
            .split(',')
            .map((c) => c.trim().split(/\s+/))
            .map(([u, d]) => ({ u: u!, w: parseInt(d ?? '0', 10) }));
          const sel = cands.find(
            (c) => c.u === i.currentSrc || i.currentSrc.endsWith(c.u.split('/').pop()!),
          );
          return {
            slot,
            selected: sel?.w ?? 0,
            smallestCovering: Math.min(
              ...cands.filter((c) => c.w >= slot * window.devicePixelRatio).map((c) => c.w),
            ),
            over: document.documentElement.scrollWidth - innerWidth,
          };
        }, selector);
        expect(r.selected).toBeGreaterThanOrEqual(r.slot * dpr - 1);
        expect(r.selected).toBe(r.smallestCovering);
        expect(r.over).toBeLessThanOrEqual(0);
        await ctx.close();
      });

// gallery0703: FAQ summaries keep their +/- indicator inside the box with no overflow (also with doubled text); photo cards in a row share the
// action and date lines, and the category label never touches the photo.
for (const [w, size] of [
  [320, '200%'],
  [390, '200%'],
  [320, '100%'],
  [820, '100%'],
] as const)
  test(`Home FAQ at ${w} px (${size} text): no summary overflows its box`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 740 });
    await page.goto('/');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const over = await page.evaluate(() =>
      [...document.querySelectorAll('.hc-faq-list summary')].map(
        (s) => s.scrollWidth - s.clientWidth,
      ),
    );
    expect(over.length).toBe(5);
    expect(Math.max(...over)).toBeLessThanOrEqual(0);
  });

for (const w of [820, 1024, 1440, 1920])
  test(`Home gallery at ${w} px: photo cards share the action and date lines; label clear of the photo`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const r = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.hc-gal-card:not(.is-text)')];
      const top = (c: Element, s: string) =>
        Math.round(c.querySelector(s)!.getBoundingClientRect().top);
      const gap = cards.map(
        (c) =>
          c.querySelector('.kicker')!.getBoundingClientRect().top -
          c.querySelector('.hc-gal-img img')!.getBoundingClientRect().bottom,
      );
      return {
        n: cards.length,
        action: cards.map((c) => top(c, '.hc-action')),
        meta: cards.map((c) => top(c, '.meta')),
        gap,
        over: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(r.n).toBeGreaterThanOrEqual(2);
    expect(new Set(r.action).size).toBe(1);
    expect(new Set(r.meta).size).toBe(1);
    expect(Math.min(...r.gap)).toBeGreaterThanOrEqual(8);
    expect(r.over).toBeLessThanOrEqual(0);
  });

// topics0723: the two secondary edition links show the same destination cue and month as the photo cards, aligned across the pair, reachable by keyboard.
for (const [w, size] of [
  [320, '200%'],
  [390, '100%'],
  [820, '100%'],
  [1440, '100%'],
] as const)
  test(`Home secondary story links at ${w} px (${size} text): cue and month shown, aligned, focusable`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const items = page.locator('.hc-gallery-more > li');
    expect(await items.count()).toBe(2);
    for (let i = 0; i < 2; i++) {
      const li = items.nth(i);
      await expect(li.locator('.hc-action')).toHaveText(/View issue contents/);
      await expect(li.locator('.meta time')).toHaveText(/\w+ 20\d\d/);
      await li.locator('a.hc-card-link').focus();
      const ring = await li
        .locator('a.hc-card-link')
        .evaluate((el) => getComputedStyle(el).outlineStyle);
      expect(ring).not.toBe('none');
    }
    if (w >= 768) {
      const tops = await page.evaluate(() =>
        ['.hc-action', '.meta'].map((s) =>
          [...document.querySelectorAll(`.hc-gallery-more > li ${s}`)].map((e) =>
            Math.round(e.getBoundingClientRect().top),
          ),
        ),
      );
      for (const t of tops) expect(new Set(t).size).toBe(1);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  });

// footer0738: the contribution links on the contact photo share their row's top edge (no stray li + li margin), wrapped or not.
for (const [w, size] of [
  [1440, '100%'],
  [820, '100%'],
  [390, '100%'],
  [320, '200%'],
] as const)
  test(`Home contact links at ${w} px (${size} text): items on a row share one top edge, no overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const r = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.hc-contact-links > li')];
      const tops = items.map((l) => l.querySelector('a')!.getBoundingClientRect());
      const rows: number[][] = [];
      tops.forEach((q) => {
        const row = rows.find((x) => Math.abs(x[0]! - q.top) < q.height / 2);
        if (row) row.push(q.top);
        else rows.push([q.top]);
      });
      return {
        margins: items.map((l) => getComputedStyle(l).marginTop),
        spread: rows.map((x) => Math.max(...x) - Math.min(...x)),
        n: items.length,
        over: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(r.n).toBe(5);
    expect(r.margins.every((m) => m === '0px')).toBe(true);
    expect(Math.max(...r.spread)).toBeLessThanOrEqual(1);
    expect(r.over).toBeLessThanOrEqual(0);
  });

// reflow0838: no word of five or more letters is cut across lines anywhere in Home's main content, at normal and doubled text on a narrow phone.
for (const [w, h, size] of [
  [320, 740, '200%'],
  [320, 740, '100%'],
  [375, 667, '200%'],
  [390, 844, '100%'],
  [740, 320, '200%'],
  [820, 1000, '100%'],
  [1440, 900, '100%'],
] as const)
  test(`Home at ${w}x${h} (${size} text): no word is split across lines`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?rail=static');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const split = await page.evaluate(() => {
      const out: string[] = [];
      const walker = document.createTreeWalker(
        document.querySelector('main')!,
        NodeFilter.SHOW_TEXT,
      );
      let n: Node | null;
      while ((n = walker.nextNode())) {
        const el = n.parentElement;
        if (!el || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (el.closest('details:not([open])') && !el.closest('summary')) continue;
        if (el.closest('[aria-hidden="true"],[data-clone],.visually-hidden')) continue;
        const text = n.textContent ?? '';
        for (const m of text.matchAll(/\S+/g)) {
          if (m[0].length < 5 || m[0].includes('-')) continue;
          const r = document.createRange();
          r.setStart(n, m.index!);
          r.setEnd(n, m.index! + m[0].length);
          const lines = new Set(
            [...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)),
          );
          if (lines.size > 1) out.push(m[0]);
        }
      }
      return out;
    });
    expect(split).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  });

// brand0908: with enlarged text the hero text starts below the measured masthead and stays inside the viewport, and the header and footer brand names stay on one line.
for (const [w, h, size] of [
  [320, 740, '200%'],
  [390, 844, '200%'],
  [375, 667, '200%'],
  [740, 320, '200%'],
  [320, 740, '100%'],
  [820, 1000, '100%'],
  [1440, 900, '100%'],
] as const)
  test(`Home at ${w}x${h} (${size} text): hero clears the masthead, stays inside the viewport, brand whole`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    await page.waitForTimeout(400);
    const measure = () =>
      page.evaluate(() => {
        const box = (s: string) => {
          const e = document.querySelector(s)!;
          const g = document.createRange();
          g.selectNodeContents(e);
          const b = g.getBoundingClientRect();
          return { l: b.left, t: b.top, r: b.right };
        };
        const hdr = document.querySelector('.site-header')!.getBoundingClientRect().bottom;
        const parts = [box('h1'), box('.hc-hero-lede'), box('.hc-hero-action')];
        const lines = (sel: string) => {
          const n =
            document.querySelector(`${sel} .lockup .name`) ??
            document.querySelector(`${sel} .name`);
          const g = document.createRange();
          g.selectNodeContents(n!);
          return new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size;
        };
        return {
          hdr,
          top: Math.min(...parts.map((p) => p.t)),
          left: Math.min(...parts.map((p) => p.l)),
          right: Math.max(...parts.map((p) => p.r)),
          vw: innerWidth,
          headerLines: lines('.site-header'),
          footerLines: lines('.site-footer'),
        };
      });
    // the masthead height is published after the enlarged text reflows; wait for it
    await expect
      .poll(async () => {
        const m = await measure();
        return m.top >= m.hdr;
      })
      .toBe(true);
    const r = await measure();
    expect(r.top).toBeGreaterThanOrEqual(r.hdr);
    expect(r.left).toBeGreaterThanOrEqual(0);
    expect(r.right).toBeLessThanOrEqual(r.vw);
    expect(r.headerLines).toBe(1);
    expect(r.footerLines).toBe(1);
  });

// hero0923: the About H1 holds the brand name in coloured spans; the whole word must stay on one line (a per-text-node check cannot see a split across spans).
for (const [w, h, size] of [
  [320, 740, '200%'],
  [375, 667, '200%'],
  [390, 844, '200%'],
  [390, 844, '100%'],
  [1440, 900, '100%'],
] as const)
  test(`About H1 at ${w}x${h} (${size} text): SymplyCity stays whole`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/about/');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    await page.waitForTimeout(300);
    const lines = await page.evaluate(() => {
      const h1 = document.querySelector('main h1')!;
      const nodes: Text[] = [];
      const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = walker.nextNode())) nodes.push(n as Text);
      const full = nodes.map((t) => t.data).join('');
      const start = full.indexOf('SymplyCity');
      if (start < 0) return -1;
      const at = (i: number): [Text, number] => {
        let c = 0;
        for (const t of nodes) {
          if (i <= c + t.length) return [t, i - c];
          c += t.length;
        }
        return [nodes[nodes.length - 1], nodes[nodes.length - 1].length];
      };
      const r = document.createRange();
      r.setStart(...at(start));
      r.setEnd(...at(start + 10));
      return new Set(
        [...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)),
      ).size;
    });
    expect(lines).toBe(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  });

// edges0953: the feature panels' own bounds (not just the document) hold kicker, heading and action inside the panel with room for the 2 px focus outline, doubled text at 320 and 390.
for (const [w, h, size] of [
  [320, 740, '200%'],
  [390, 844, '200%'],
  [320, 740, '100%'],
  [820, 1000, '100%'],
  [1440, 900, '100%'],
] as const)
  test(`Home feature panels at ${w}x${h} (${size} text): contents inside the panel`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    await page.waitForTimeout(400);
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('.hc-feat')].map((a) => {
        const p = a.getBoundingClientRect();
        const t = a.querySelector('.hc-feat-text')!;
        return {
          scroll: a.scrollWidth - a.clientWidth,
          textScroll: t.scrollWidth - t.clientWidth,
          parts: ['.kicker', 'h2', '.cta'].map((s) => {
            const q = a.querySelector(s)!.getBoundingClientRect();
            return { l: q.left - p.left, r: p.right - q.right };
          }),
        };
      }),
    );
    expect(rows.length).toBeGreaterThan(1);
    for (const r of rows) {
      expect(r.scroll).toBeLessThanOrEqual(0);
      expect(r.textScroll).toBeLessThanOrEqual(0);
      for (const x of r.parts) {
        expect(x.l).toBeGreaterThanOrEqual(8);
        expect(x.r).toBeGreaterThanOrEqual(8); // room for the outline and its offset inside the viewport
      }
    }
  });

// edges0953: the base heading rule is not capped (a plain heading keeps enlarging with the text size); only a title that names the brand is capped by width.
test('a plain heading enlarges with text size; the brand title grows within its column', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const plain = async (root: string) => {
    await page.goto('/contact/');
    await page.addStyleTag({ content: `html{font-size:${root}}` });
    return page.evaluate(() => {
      const h = document.createElement('h1');
      h.textContent = 'Plain';
      document.body.append(h);
      return parseFloat(getComputedStyle(h).fontSize);
    });
  };
  expect(await plain('200%')).toBeGreaterThan((await plain('100%')) * 1.8);
  await page.goto('/about/');
  await page.addStyleTag({ content: 'html{font-size:200%}' });
  const brand = await page.evaluate(() =>
    parseFloat(getComputedStyle(document.querySelector('main h1')!).fontSize),
  );
  expect(brand).toBeGreaterThan(46.8); // grows with the text size, sized against its column (15.5cqw)
  expect(brand).toBeLessThanOrEqual(390 * 0.155);
});

// scale1008: on every shared page head the H1's text range stays inside the viewport (and inside its column), at 16 and 32 px root on a narrow phone, and at 820 and 1440.
for (const path of [
  '/faq/',
  '/communities/',
  '/magazines/',
  '/stories/',
  '/about/',
  '/contact/',
  '/advertise/',
  '/become-a-publisher/',
])
  for (const [w, h, size] of [
    [320, 740, '200%'],
    [390, 844, '200%'],
    [320, 740, '100%'],
    [820, 1000, '100%'],
    [1440, 900, '100%'],
  ] as const)
    test(`${path} H1 at ${w}x${h} (${size} text): text range inside the column and viewport`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(path);
      await page.addStyleTag({ content: `html{font-size:${size}}` });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const h1 = document.querySelector('main h1')!;
        const g = document.createRange();
        g.selectNodeContents(h1);
        const t = g.getBoundingClientRect();
        const box = h1.getBoundingClientRect();
        return {
          l: t.left,
          r: t.right,
          bl: box.left,
          br: box.right,
          vw: innerWidth,
          over: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(r.l).toBeGreaterThanOrEqual(0);
      expect(r.r).toBeLessThanOrEqual(r.vw - 8);
      expect(r.r).toBeLessThanOrEqual(r.br + 1);
      expect(r.over).toBeLessThanOrEqual(0);
    });

// form1038: with the browser's own text size at 32 px (Page.setFontSizes, which also moves em media queries) the Contact phone field shows the whole formatted number and the page does not scroll sideways.
for (const [w, h] of [
  [320, 740],
  [390, 844],
] as const)
  test(`Contact at ${w}x${h} with 32 px browser text: phone number fully visible`, async ({
    page,
    context,
  }) => {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Page.enable');
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/contact/');
    const tel = page.locator('input[type=tel]').first();
    await tel.fill('(604) 555-0123');
    const r = await tel.evaluate((i: HTMLInputElement) => ({
      excess: i.scrollWidth - i.clientWidth,
      over: document.documentElement.scrollWidth - innerWidth,
      right: i.getBoundingClientRect().right,
      vw: innerWidth,
    }));
    expect(r.excess).toBeLessThanOrEqual(0);
    expect(r.over).toBeLessThanOrEqual(0);
    expect(r.right).toBeLessThanOrEqual(r.vw - 8);
  });

// forms1053: with 32 px browser text the Advertise city select keeps room for its arrow, shows its prompt whole and ellipsises (never runs under the arrow) a longer option.
for (const [w, h] of [
  [320, 740],
  [390, 844],
] as const)
  test(`Advertise city select at ${w}x${h} with 32 px browser text: prompt whole, room for the arrow`, async ({
    page,
    context,
  }) => {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Page.enable');
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/advertise/');
    const measure = (label: string) =>
      page.evaluate((t) => {
        const s = document.querySelector<HTMLSelectElement>('#city')!;
        const cs = getComputedStyle(s);
        const c = document.createElement('canvas').getContext('2d')!;
        c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        return {
          text: c.measureText(t).width,
          inner: s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
          padR: parseFloat(cs.paddingRight),
          ellipsis: cs.textOverflow,
        };
      }, label);
    const prompt = await measure(await page.locator('#city option').first().innerText());
    expect(prompt.text).toBeLessThanOrEqual(prompt.inner);
    expect(prompt.padR).toBeGreaterThanOrEqual(16);
    expect(['ellipsis', 'clip']).toContain(prompt.ellipsis); // clip when the select wraps its value (customisable select), ellipsis otherwise
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  });

// city1108: with 32 px browser text an invalid email shows its whole inline error inside the form (and its padding does not change), and a long chosen city wraps instead of being cut.
for (const path of ['/advertise/', '/maple-meadows/advertise/'])
  for (const [w, h] of [
    [320, 740],
    [390, 844],
  ] as const)
    test(`${path} at ${w}x${h} with 32 px browser text: error wraps inside, chosen city readable`, async ({
      page,
      context,
    }) => {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Page.enable');
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
      await page.setViewportSize({ width: w, height: h });
      await page.goto(path);
      const email = page.locator('input[type=email]').first();
      const before = await email.evaluate((i) => getComputedStyle(i).paddingRight);
      await email.fill('not-an-email');
      await email.press('Tab');
      const r = await email.evaluate((i) => {
        const e = i.closest('.field')!.querySelector('.field-error')!;
        const g = document.createRange();
        g.selectNodeContents(e);
        const q = g.getBoundingClientRect();
        return {
          right: q.right,
          vw: innerWidth,
          pad: getComputedStyle(i).paddingRight,
          over: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(r.pad).toBe(before);
      expect(r.right).toBeLessThanOrEqual(r.vw - 8);
      expect(r.over).toBeLessThanOrEqual(0);
      const value = await page
        .locator('#city option', { hasText: 'Maple' })
        .first()
        .getAttribute('value');
      await page.selectOption('#city', value!);
      const s = await page.locator('#city').evaluate((el: HTMLSelectElement) => ({
        clipH: el.scrollHeight - el.clientHeight,
        clipW: el.scrollWidth - el.clientWidth,
      }));
      expect(s.clipH).toBeLessThanOrEqual(1);
      expect(s.clipW).toBeLessThanOrEqual(0);
    });

// errors1123: Contact and Become a Publisher give the email field an associated inline error that is absent until the browser judges the value invalid on blur, then clears on correction (native validation kept; nothing is sent).
for (const path of ['/contact/', '/become-a-publisher/'])
  for (const [w, h, fs] of [
    [320, 740, 32],
    [390, 844, 32],
    [1440, 900, 16],
  ] as const)
    test(`${path} at ${w}x${h} (${fs} px text): email error associated, not premature, cleared on correction`, async ({
      page,
      context,
    }) => {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Page.enable');
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: fs, fixed: fs } });
      await page.setViewportSize({ width: w, height: h });
      await page.goto(path);
      const email = page.locator('input[type=email]').first();
      const err = page.locator('#e-email-error');
      await expect(email).toHaveAttribute('aria-errormessage', 'e-email-error');
      // neutral otherwise: the error text is not part of the always-read description
      expect((await email.getAttribute('aria-describedby')) ?? '').not.toContain('e-email-error');
      await expect(err).toBeHidden();
      await email.fill('not-an-email');
      await email.press('Tab');
      await expect(err).toBeVisible();
      const right = await err.evaluate((e) => {
        const g = document.createRange();
        g.selectNodeContents(e);
        return g.getBoundingClientRect().right;
      });
      expect(right).toBeLessThanOrEqual(w - 8);
      // the example address breaks only at the @, never leaving a stranded last letter
      const lastLine = await err.evaluate((e) => {
        const n = e.firstChild as Text;
        const t = n.data;
        const i = t.indexOf('example.com');
        const rects = [] as number[];
        for (let k = i; k < i + 'example.com'.length; k++) {
          const r = document.createRange();
          r.setStart(n, k);
          r.setEnd(n, k + 1);
          rects.push(Math.round(r.getBoundingClientRect().top));
        }
        return new Set(rects).size;
      });
      expect(lastLine).toBe(1);
      await email.fill('name@example.com');
      await email.press('Tab');
      await expect(err).toBeHidden();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
    });

// keys1208: no title attribute on an email field (a title with the error text is read as a description in every state).
for (const path of ['/contact/', '/become-a-publisher/', '/advertise/'])
  test(`${path}: email field has no title attribute and no always-on description`, async ({
    page,
  }) => {
    await page.goto(path);
    const email = page.locator('input[type=email]').first();
    await expect(email).not.toHaveAttribute('title', /.+/);
    expect((await email.getAttribute('aria-describedby')) ?? '').not.toMatch(/error/);
  });

// early1153: the dev-only direct cover URLs never reach a build: every rail cover in the built site keeps its optimised sources, srcset and sizes and no /@fs or source path.
test('built Home rail covers keep optimised srcset and sizes, no dev path', async ({ page }) => {
  await page.goto('/');
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('.rail-track > li .issue-cover picture')].map((p) => ({
      sources: [...p.querySelectorAll('source')].map((s) => ({
        type: s.type,
        srcset: s.srcset,
        sizes: s.sizes,
      })),
      src: p.querySelector('img')!.getAttribute('src')!,
    })),
  );
  expect(rows.length).toBeGreaterThanOrEqual(3);
  for (const r of rows) {
    if (r.src.endsWith('.svg')) continue; // a placeholder panel is a vector, never transformed
    expect(r.sources.length).toBeGreaterThan(0);
    for (const s of r.sources) {
      expect(s.srcset).toMatch(/\d+w/);
      expect(s.sizes.length).toBeGreaterThan(0);
    }
    expect(r.src).not.toMatch(/@fs|\/src\/assets|origWidth/);
  }
});
