// HOME-FIRST-02 (owner approved, Dec 20): the revised Home rail and the statement beneath it. Geometry does not depend on motion, so the rail is at rest here (reduced motion).
import { expect, test, type Page } from '@playwright/test';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const CARD_RANGE: Record<number, [number, number]> = {
  390: [230, 250],
  820: [250, 280],
  1440: [280, 300],
};
const GAP_RANGE: Record<number, [number, number]> = {
  390: [16, 20],
  820: [20, 24],
  1440: [20, 24],
};

async function railBoxes(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.rail-track > li:not([data-clone]) .hm-cover')].map(
      (c) => {
        const r = c.getBoundingClientRect();
        const li = c.closest('li')!.getBoundingClientRect();
        const img = c.querySelector('img');
        return {
          x: r.left,
          y: r.top,
          w: r.width,
          h: r.height,
          liW: li.width,
          liH: li.height,
          nw: img?.naturalWidth ?? 0,
          nh: img?.naturalHeight ?? 0,
          iw: img?.getBoundingClientRect().width ?? 0,
          ih: img?.getBoundingClientRect().height ?? 0,
        };
      },
    ),
  );
}

for (const w of [390, 820, 1440]) {
  test(`Home rail at ${w}: full-bleed, whole covers at the approved size and gap, no visible heading or View all`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
    // the section keeps its accessible name; nothing of it shows
    await expect(page.getByRole('region', { name: 'Discover our magazines' })).toBeAttached();
    const hb = (await page.locator('#hc-mag').boundingBox())!;
    expect(hb.width * hb.height, 'heading is for assistive technology only').toBeLessThanOrEqual(4);
    await expect(page.getByRole('link', { name: 'View all magazines' })).toHaveCount(0);
    // full bleed
    const rail = (await page.locator('[data-rail]').boundingBox())!;
    expect(rail.x).toBeLessThanOrEqual(0.5);
    expect(rail.width).toBeGreaterThanOrEqual(w - 1);
    const cards = await railBoxes(page);
    expect(cards.length).toBe(6);
    const [lo, hi] = CARD_RANGE[w]!;
    for (const c of cards) {
      expect(c.w, `cover width at ${w}`).toBeGreaterThanOrEqual(lo);
      expect(c.w).toBeLessThanOrEqual(hi);
      expect(Math.abs(c.liW - c.w), 'card is the cover width').toBeLessThanOrEqual(1);
      expect(Math.abs(c.top ?? c.y - cards[0]!.y), 'one baseline').toBeLessThanOrEqual(1);
    }
    const [glo, ghi] = GAP_RANGE[w]!;
    for (let i = 1; i < cards.length; i++) {
      const gap = cards[i]!.x - (cards[i - 1]!.x + cards[i - 1]!.w);
      expect(gap, `gap ${i}`).toBeGreaterThanOrEqual(glo - 0.5);
      expect(gap).toBeLessThanOrEqual(ghi + 0.5);
    }
    // the first cover starts on the page margin
    expect(cards[0]!.x).toBeGreaterThanOrEqual(w <= 390 ? 15.5 : 23.5);
    // whole, unstretched covers: the rendered picture keeps its own proportions
    for (const c of cards.filter((x) => x.nw > 0 && x.ih > 0)) {
      expect(
        Math.abs(c.iw / c.ih - c.nw / c.nh) / (c.nw / c.nh),
        'no crop or stretch',
      ).toBeLessThan(0.01);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('phone 320: one whole cover is visible at rest with the next one starting', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  const cards = await railBoxes(page);
  expect(cards[0]!.x).toBeGreaterThanOrEqual(15.5);
  expect(cards[0]!.x + cards[0]!.w).toBeLessThanOrEqual(320 - 15.5);
  expect(cards[1]!.x, 'the next cover shows its edge').toBeLessThan(320);
});

test('each caption is one understated title; nothing else shows and no row is reserved', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const lis = await page.locator('.rail-track > li:not([data-clone])').evaluateAll((els) =>
    els.map((li) => {
      const t = li.querySelector<HTMLElement>('.hm-title')!;
      const visible = [...t.childNodes]
        .filter((n) => !(n instanceof HTMLElement && n.classList.contains('visually-hidden')))
        .map((n) => n.textContent?.trim())
        .filter(Boolean)
        .join(' ');
      const cover = li.querySelector('.hm-cover')!.getBoundingClientRect();
      const title = t.getBoundingClientRect();
      return {
        visible,
        extra: li.querySelectorAll('.kicker, .meta, .soon-note, .issue-geo, time, .link-editorial')
          .length,
        liH: li.getBoundingClientRect().height,
        coverH: cover.height,
        titleH: title.height,
        gap: title.top - cover.bottom,
      };
    }),
  );
  expect(lis.map((l) => l.visible)).toEqual([
    'Maple Meadows',
    'Maple Meadows',
    'Langley Preview',
    'Coquitlam Preview',
    'Albion Life',
    'Albion Life',
  ]);
  for (const l of lis) {
    expect(l.extra, 'no kicker, geography, date, status or repeated link').toBe(0);
    expect(l.liH, 'no leftover reserved height').toBeLessThanOrEqual(
      l.coverH + l.gap + l.titleH + 2,
    );
    expect(l.gap).toBeLessThanOrEqual(20);
  }
});

test('image and title are one link where there is a destination; unavailable editions stay noninteractive; accessible names keep the details', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const items = await page.locator('.rail-track > li:not([data-clone])').evaluateAll((els) =>
    els.map((li) => {
      const a = li.querySelector('a');
      return {
        link: !!a,
        href: a?.getAttribute('href') ?? null,
        linkHasImgAndTitle:
          !!a && !!a.querySelector('.hm-cover img') && !!a.querySelector('.hm-title'),
        links: li.querySelectorAll('a').length,
        text: (li.textContent ?? '').replace(/\s+/g, ' ').trim(),
        imgAlt: li.querySelector('img')?.getAttribute('alt'),
      };
    }),
  );
  // the Maple Meadows annual 2027, Langley and Coquitlam are not available yet: no link
  expect(items.map((i) => i.link)).toEqual([false, true, false, false, true, true]);
  for (const i of items.filter((x) => x.link)) {
    expect(i.links).toBe(1);
    expect(i.linkHasImgAndTitle).toBe(true);
    expect(i.imgAlt, 'the link name comes from the text, so the picture is decorative').toBe('');
  }
  const coq = items[3]!.text;
  expect(coq).toContain('Coquitlam');
  expect(coq).toContain('Coming Q1 2027');
  expect(coq).toContain('Preview artwork');
  expect(items[0]!.text).toContain('Annual City Edition');
  expect(items[1]!.text).toContain('December 2026');
  expect(items[4]!.text).toContain('November 2026');
  expect(items[5]!.text).toContain('October 2026');
  // the keyboard reaches exactly the three destinations
  expect(await page.locator('.rail-track > li:not([data-clone]) a').count()).toBe(3);
});

test('the statement under the strip: approved wording, first y in teal, one Explore Our Publications action, not repeated in the closing band', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const intro = page.locator('.hc-intro');
  await expect(intro.getByRole('heading', { level: 2 })).toHaveText(
    'Every community has a story. We bring it to life.',
  );
  expect(await intro.locator('h2 em').textContent()).toBe('We bring it to life.');
  expect(await intro.locator('h2 em').evaluate((e) => getComputedStyle(e).fontStyle)).toBe(
    'italic',
  );
  await expect(intro.locator('.hc-intro-text')).toContainText(
    'Through beautifully crafted magazines, local journalism and digital storytelling, SymplyCity connects people, places and businesses with the communities they call home.',
  );
  // only the first y of SymplyCity is accented
  const accented = await intro.locator('.hc-intro-text .brand-y').count();
  expect(accented).toBe(1);
  const links = intro.getByRole('link');
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveText('Explore Our Publications');
  await expect(links.first()).toHaveAttribute('href', '/magazines/');
  expect(
    await page.getByText('Every community has a story.').count(),
    'the statement is not repeated in the closing band',
  ).toBe(1);
});

test('the design concepts pages keep the earlier rail (no revised rail, no inline previews)', async ({
  page,
}) => {
  await page.goto('/design-concepts/d/');
  expect(await page.locator('.hc-magazines.is-hm').count()).toBe(0);
  expect(await page.locator('.hm-card').count()).toBe(0);
  const withPreview = await page
    .locator('.rail-track .issue-cover img')
    .evaluateAll((els) => els.filter((i) => getComputedStyle(i).backgroundImage !== 'none').length);
  expect(withPreview).toBe(0);
});

test('the full-bleed marquee never shows an empty page margin to the left of the covers, at the start and across the loop', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'no-preference',
  });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-rail]')).toHaveClass(/is-marquee/);
  const leftFilled = () =>
    page.evaluate(() => {
      // a card must reach the left edge of the strip within one card gap (gaps between cards are not an empty margin)
      const lefts = [...document.querySelectorAll('.rail-track > li')]
        .map((l) => l.getBoundingClientRect())
        .filter((b) => b.right > 0);
      return lefts.length > 0 && Math.min(...lefts.map((b) => b.left)) <= 1;
    });
  expect(await leftFilled(), 'at the start the margin shows the end of the row').toBe(true);
  await page.locator('[data-rail-track]').focus();
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('ArrowRight'); // seven cards: past the loop point
    await page.waitForTimeout(700);
    expect(await leftFilled(), `margin filled after right ${i + 1}`).toBe(true);
  }
  const copies = await page.locator('[data-rail-track] > li[data-lead]').count();
  expect(copies).toBe(6);
  await ctx.close();
});

for (const w of [390, 820, 1023, 1024, 1440]) {
  test(`with the optimised files held back at ${w}: card widths and title positions are the same before and after they arrive`, async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({
      viewport: { width: w, height: 800 },
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await page.route(/\/_astro\/.*\.(avif|webp|jpe?g|png)(\?.*)?$/, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    const snap = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.rail-track > li:not([data-clone])')].map((li) => {
          const card = li.querySelector('.hm-card')!.getBoundingClientRect();
          const title = li.querySelector('.hm-title')!.getBoundingClientRect();
          return {
            w: card.width,
            x: card.left,
            titleTop: title.top,
            liW: li.getBoundingClientRect().width,
          };
        }),
      );
    const before = await snap();
    release();
    // `complete` alone can also mean a failed load: for the covers on screen require real pixels and a successful decode
    const onScreen = (i: Element) => {
      const b = i.getBoundingClientRect();
      return b.right > 0 && b.left < innerWidth && b.bottom > 0 && b.top < innerHeight;
    };
    await page.waitForFunction((fn) => {
      const on = new Function('return ' + fn)();
      return [...document.querySelectorAll<HTMLImageElement>('.hm-cover picture:has(source) img')]
        .filter(on)
        .every((i) => i.complete && i.naturalWidth > 0);
    }, onScreen.toString());
    await page.evaluate((fn) => {
      const on = new Function('return ' + fn)();
      return Promise.all(
        [...document.querySelectorAll<HTMLImageElement>('.hm-cover picture:has(source) img')]
          .filter(on)
          .map((i) => i.decode()),
      );
    }, onScreen.toString());
    const after = await snap();
    before.forEach((b, i) => {
      expect(
        Math.abs(b.w - b.liW),
        `card ${i} fills its slot before the files arrive`,
      ).toBeLessThan(1.5);
      expect(Math.abs(b.w - after[i]!.w), `card ${i} width`).toBeLessThanOrEqual(1);
      expect(Math.abs(b.titleTop - after[i]!.titleTop), `title ${i} Y delta`).toBeLessThanOrEqual(
        1,
      );
    });
    await ctx.close();
  });
}

test('Home rail delivery is visible-first: only the first two covers are eager (low priority), the rest lazy', async ({
  page,
}) => {
  await page.goto('/');
  const st = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLImageElement>(
        '.rail-track > li:not([data-clone]) .hm-cover picture:has(source) img',
      ),
    ].map((i) => [i.loading, i.getAttribute('fetchpriority')]),
  );
  expect(st.length).toBeGreaterThanOrEqual(4);
  expect(st.map((x) => x[0])).toEqual(st.map((_, k) => (k < 2 ? 'eager' : 'lazy')));
  for (const x of st.slice(0, 2)) expect(x[1]).toBe('low');
});
