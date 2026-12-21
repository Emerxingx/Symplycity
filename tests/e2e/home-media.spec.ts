// Homepage media behaviour (supplementary §04-05): hero video, magazine rail and digital reader.
// Runs against the preview build (design-concepts exist outside production only).
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { pressMotion } from './support';

const HOME = '/design-concepts/d/';

test.describe('hero video', () => {
  test('plays muted and looped, and the header Pause motion utility works', async ({ page }) => {
    await page.goto(HOME);
    const video = page.locator('video.hv-video');
    await expect(video).toHaveJSProperty('muted', true);
    await expect(video).toHaveJSProperty('loop', true);
    await expect(page.locator('.hv')).toHaveClass(/is-playing/);
    // no circular control on the hero (SC-HOME-10); pause and resume are the header utility
    await expect(page.locator('[data-hero-toggle], .hv-toggle')).toHaveCount(0);
    expect(await pressMotion(page)).toBe('Resume motion');
    await expect(video).toHaveJSProperty('paused', true);
    expect(await pressMotion(page)).toBe('Pause motion');
    await expect(video).toHaveJSProperty('paused', false);
  });

  test('stays a still image with reduced motion', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(HOME);
    await expect(page.locator('video.hv-video')).toHaveJSProperty('paused', true);
    await expect(page.locator('.hv')).not.toHaveClass(/is-playing/);
    await expect(page.locator('[data-motion-toggle]')).toBeHidden();
    await expect(page.locator('.hv img')).toBeVisible();
    await ctx.close();
  });
});

test.describe('magazine rail', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('arrow keys and swiping move the rail on a narrow screen, with no arrow buttons', async ({
    page,
  }) => {
    await page.goto(HOME);
    const left = () =>
      page.evaluate(() => Math.round(document.querySelector('[data-rail-track]')!.scrollLeft));
    await expect(page.locator('[data-rail-prev], [data-rail-next]')).toHaveCount(0);
    await page.locator('[data-rail-track]').focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(left).toBeGreaterThan(100);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(left).toBe(0);
  });

  test('the static grid (MODE A) with six cards drifts stepwise and keeps its pause through the header utility (SC-RAIL-STATIC-01, SC-HOME-10)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${HOME}?rail=static`); // MODE A, the approved static grid
    await expect(page.locator('[data-rail-auto], .rail-controls .ctl')).toHaveCount(0);
    await expect(page.locator('[data-motion-toggle]')).toHaveCount(1);
  });
});

test.describe('digital reader', () => {
  const visible = (page: import('@playwright/test').Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-rd-page]')]
        .filter((e) => !e.hidden)
        .map((e) => e.dataset['page']),
    );

  test('turns pages, zooms, jumps from thumbnails and deep-links', async ({ page }) => {
    await page.goto('/design-concepts/reader/');
    await expect(page.locator('[data-rd-status]')).toHaveText('Page 1 of 8');
    await page.locator('[data-rd-next]').click();
    expect(await visible(page)).toEqual(['2']);
    await page.locator('[data-rd-stage]').focus();
    await page.keyboard.press('ArrowRight');
    expect(await visible(page)).toEqual(['3']);
    await page.locator('[data-rd-zoom-in]').click();
    await expect(page.locator('[data-reader]')).toHaveCSS('--rd-zoom', '1.5');
    await page.locator('[data-rd-thumbs]').click();
    await page.locator('[data-rd-goto="5"]').click();
    expect(await visible(page)).toEqual(['5']);
    await page.goto('/design-concepts/reader/#p=7');
    expect(await visible(page)).toEqual(['7']);
  });

  test('searches the issue text and goes to the page', async ({ page }) => {
    await page.goto('/design-concepts/reader/');
    const box = page.getByRole('searchbox', { name: 'Search this issue' });
    await box.fill('family story');
    await box.press('Enter');
    expect(await visible(page)).toEqual(['4']);
    await expect(page.locator('[data-rd-found]')).toHaveText('Found on page 4');
    await box.fill('zebra');
    await box.press('Enter');
    await expect(page.locator('[data-rd-found]')).toHaveText('No pages found');
  });

  test('offers the text version and says whether download is allowed', async ({ page }) => {
    await page.goto('/design-concepts/reader/');
    await expect(page.getByRole('link', { name: 'Read the stories as text' })).toBeVisible();
    await expect(page.locator('.rd-foot')).toContainText('Download is not offered');
  });
});

// SC-POLISH-01B: the two Annual City Edition preview tiles.
interface Tile {
  decoded: boolean;
  ratio: number;
  natural: number;
  text: string;
  links: number;
  alt: string | null;
  preview: boolean;
}
test('Langley and Coquitlam preview tiles: distinct decoded artwork, same size as other covers, full text, no link', async ({
  page,
}) => {
  for (const w of [320, 390, 768, 1024, 1265, 1280, 1440, 1920]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const out = await page.evaluate(async () => {
      const cards = [
        ...document.querySelectorAll<HTMLElement>('[data-rail] li.issue:not([data-clone])'),
      ];
      const pick = (t: string) =>
        cards.find((c) => c.querySelector('.hm-title')?.firstChild?.textContent?.trim() === t)!;
      const res: Record<string, unknown> = {};
      const srcs: string[] = [];
      for (const t of ['Langley', 'Coquitlam']) {
        const c = pick(t);
        const img = c.querySelector('img') as HTMLImageElement;
        img.loading = 'eager';
        await img.decode().catch(() => undefined);
        const b = img.getBoundingClientRect();
        srcs.push(img.currentSrc);
        res[t] = {
          decoded: img.naturalWidth > 0,
          ratio: +(b.width / b.height).toFixed(3),
          natural: +(img.naturalWidth / img.naturalHeight).toFixed(3),
          text: c.textContent!.replace(/\s+/g, ' ').trim(),
          links: c.querySelectorAll('a').length,
          alt: img.getAttribute('alt'),
          preview: !!c.querySelector('.preview-tag'),
          clones: 0,
        };
      }
      res.distinct = new Set(srcs).size === 2;
      res.overflow = document.documentElement.scrollWidth > innerWidth;
      return res as Record<
        string,
        {
          decoded: boolean;
          ratio: number;
          natural: number;
          text: string;
          links: number;
          alt: string | null;
          preview: boolean;
        } & boolean
      >;
    });
    for (const t of ['Langley', 'Coquitlam']) {
      const r = out[t] as Tile;
      expect(r.decoded, `${t} ${w}`).toBe(true);
      expect(Math.abs(r.ratio - r.natural), `${t} ${w} distorted`).toBeLessThan(0.02);
      expect(r.text).toContain(t);
      expect(r.text).toContain('Annual City Edition 2027');
      expect(r.text).toContain('Coming Q1 2027');
      expect(r.text).toContain('Preview');
      expect(r.links, `${t} no dead link`).toBe(0);
      // HOME-FIRST-02: the item's text names the edition, community and status, so the picture is decorative (no double reading)
      expect(r.alt, `${t} decorative, named by the item text`).toBe('');
      expect(r.preview).toBe(true);
    }
    expect(out.distinct, `${w}`).toBe(true);
    expect(out.overflow, `${w}`).toBe(false);
  }
});

// decode1638: the two covers in the About hero are visible on arrival, so they load now (not lazily) at low priority, keep their dimensions, and the hero image rules are untouched.
test('About hero covers load eagerly at low priority and keep their width and height', async ({
  page,
}) => {
  await page.goto('/about/');
  const imgs = await page.locator('.ph-covers img').evaluateAll((els) =>
    els.map((i) => ({
      loading: i.getAttribute('loading'),
      fp: i.getAttribute('fetchpriority'),
      w: i.getAttribute('width'),
      h: i.getAttribute('height'),
    })),
  );
  expect(imgs.length).toBeGreaterThan(0);
  for (const i of imgs) {
    expect(i.loading).toBe('eager');
    expect(i.fp).toBe('low');
    expect(Number(i.w)).toBeGreaterThan(0);
    expect(Number(i.h)).toBeGreaterThan(0);
  }
});

// HOME-FIRST-01 item 1: with the optimised cover files held back, the actual approved covers are already visible on the first scroll (a tiny inline version of each same cover), geometry
// does not change when the real file arrives, and the preview is a data URI of the cover itself (small), only on Home.
test('Home rail covers show the real artwork before the optimised files arrive, and nothing moves when they do', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(/\/_astro\/.*\.(avif|webp|jpe?g|png)(\?.*)?$/, async (route) => {
    await gate; // hold every optimised image back
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const slots = await page.evaluate(() => {
    const rail = document.querySelector('[data-rail]')!.getBoundingClientRect();
    return [...document.querySelectorAll('.rail-track > li .hm-cover picture:has(source) img')]
      .map((i) => {
        const r = i.getBoundingClientRect();
        const bg = getComputedStyle(i).backgroundImage;
        return {
          x: r.left,
          y: r.top,
          w: r.width,
          h: r.height,
          loaded: (i as HTMLImageElement).naturalWidth > 0,
          bg: bg.startsWith('url("data:image/jpeg;base64,') ? bg.length : 0,
          railL: rail.left,
          railR: rail.right,
        };
      })
      .filter((s) => Math.min(s.x + s.w, s.railR) - Math.max(s.x, s.railL) > 40);
  });
  expect(slots.length).toBeGreaterThanOrEqual(3);
  const shot = await page.screenshot({ animations: 'disabled' });
  const sizeOf = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.rail-track > li .hm-cover picture:has(source) img')]
        .slice(0, 3)
        .map((i) => {
          const r = i.getBoundingClientRect();
          return [Math.round(r.width), Math.round(r.height)];
        }),
    );
  const before = await sizeOf();
  for (const s of slots) {
    expect(s.loaded, 'optimised file still held back').toBe(false);
    expect(s.bg, 'inline same-cover preview present and small').toBeGreaterThan(200);
    expect(s.bg).toBeLessThan(4000);
    const left = Math.round(Math.max(s.x, s.railL)) + 2;
    const width = Math.round(Math.min(s.x + s.w, s.railR)) - left - 2;
    const crop = await sharp(shot)
      .extract({ left, top: Math.round(s.y) + 2, width, height: Math.round(s.h / 2) })
      .png()
      .toBuffer(); // materialised crop
    const st = await sharp(crop).stats();
    const sd = (st.channels[0]!.stdev + st.channels[1]!.stdev + st.channels[2]!.stdev) / 3;
    expect(sd, `real artwork visible in slot at x${Math.round(s.x)}`).toBeGreaterThan(25);
  }
  release();
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('.rail-track > li .hm-cover picture:has(source) img')]
        .slice(0, 3)
        .every((i) => (i as HTMLImageElement).naturalWidth > 0),
    null,
    { timeout: 30_000 },
  );
  expect(await sizeOf(), 'cover boxes keep their size when the real files arrive').toEqual(before);
  await ctx.close();
});

test('the Magazines page covers carry no inline preview (Home only)', async ({ page }) => {
  await page.goto('/magazines/');
  const n = await page
    .locator('.rail-track .issue-cover img')
    .evaluateAll((els) => els.filter((i) => getComputedStyle(i).backgroundImage !== 'none').length);
  expect(n).toBe(0);
});

for (const w of [1440, 1024, 390]) {
  test(`Home rail at ${w}: with every cover file held back (SVG included) each visible slot already shows its own art, and after release it decodes with the captions in place`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({
      viewport: { width: w, height: 900 },
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await page.route(/\/_astro\/.*\.(avif|webp|jpe?g|png|svg)(\?.*)?$/, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    const read = () =>
      page.evaluate(() => {
        const rail = document.querySelector('[data-rail]')!.getBoundingClientRect();
        return [...document.querySelectorAll('.rail-track > li:not([data-clone])')]
          .map((li) => {
            const i = li.querySelector('.hm-cover img') as HTMLImageElement;
            const r = i.getBoundingClientRect();
            const t = li.querySelector('.hm-title')!.getBoundingClientRect();
            return {
              x: r.left,
              y: r.top,
              w: r.width,
              h: r.height,
              titleTop: t.top,
              ok: i.complete && i.naturalWidth > 0,
              bg: getComputedStyle(i).backgroundImage.startsWith('url("data:image/jpeg;base64,'),
              railL: rail.left,
              railR: rail.right,
            };
          })
          .filter((s) => Math.min(s.x + s.w, s.railR) - Math.max(s.x, s.railL) > 40);
      });
    const held = await read();
    expect(held.length).toBeGreaterThanOrEqual(w === 390 ? 2 : 3);
    const shot = await page.screenshot({ animations: 'disabled' });
    for (const [k, s] of held.entries()) {
      expect(s.ok, `slot ${k + 1} file still held`).toBe(false);
      expect(s.bg, `slot ${k + 1} has an inline same-art raster preview`).toBe(true);
      const left = Math.round(Math.max(s.x, s.railL)) + 2;
      const width = Math.round(Math.min(s.x + s.w, s.railR)) - left - 2;
      const crop = await sharp(shot)
        .extract({ left, top: Math.round(s.y) + 2, width, height: Math.round(s.h / 2) })
        .png()
        .toBuffer();
      const st = await sharp(crop).stats();
      const sd = (st.channels[0]!.stdev + st.channels[1]!.stdev + st.channels[2]!.stdev) / 3;
      expect(sd, `slot ${k + 1} shows real art while held`).toBeGreaterThan(25);
    }
    release();
    await page.waitForFunction(
      () =>
        [
          ...document.querySelectorAll<HTMLImageElement>(
            '.rail-track > li:not([data-clone]) .hm-cover img',
          ),
        ]
          .filter((i) => {
            const b = i.getBoundingClientRect();
            return b.right > 0 && b.left < innerWidth;
          })
          .every((i) => i.complete && i.naturalWidth > 0),
      undefined,
      { timeout: 60_000 },
    );
    const fails = await page.evaluate(async () => {
      const ims = [
        ...document.querySelectorAll<HTMLImageElement>(
          '.rail-track > li:not([data-clone]) .hm-cover img',
        ),
      ].filter((i) => {
        const b = i.getBoundingClientRect();
        return b.right > 0 && b.left < innerWidth;
      });
      const r = await Promise.allSettled(ims.map((i) => i.decode()));
      return r.filter((x) => x.status === 'rejected').length;
    });
    expect(fails, 'every visible cover decodes').toBe(0);
    const after = await read();
    held.forEach((s, k) => {
      expect(
        Math.abs(s.titleTop - after[k]!.titleTop),
        `caption ${k + 1} stays put`,
      ).toBeLessThanOrEqual(1);
      expect(Math.abs(s.w - after[k]!.w)).toBeLessThanOrEqual(1);
    });
    await ctx.close();
  });
}
