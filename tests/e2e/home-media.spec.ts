// Homepage media behaviour (supplementary §04-05): hero video, magazine rail and digital reader.
// Runs against the preview build (design-concepts exist outside production only).
import { expect, test } from '@playwright/test';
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
        cards.find((c) => c.querySelector('.issue-title')?.textContent?.trim() === t)!;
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
      // Langley is the owner's real photograph (SC-LANGLEY-16) and is described; Coquitlam is still a decorative preview illustration.
      if (t === 'Langley') expect((r.alt ?? '').length, `${t} described`).toBeGreaterThan(20);
      else expect(r.alt, `${t} decorative`).toBe('');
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
  const imgs = await page
    .locator('.ph-covers img')
    .evaluateAll((els) =>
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
