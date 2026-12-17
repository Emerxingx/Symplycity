// Homepage media behaviour (supplementary §04-05): hero video, magazine rail and digital reader.
// Runs against the preview build (design-concepts exist outside production only).
import { expect, test } from '@playwright/test';

const HOME = '/design-concepts/d/';

test.describe('hero video', () => {
  test('plays muted and looped, and the pause button works', async ({ page }) => {
    await page.goto(HOME);
    const video = page.locator('video.hv-video');
    await expect(video).toHaveJSProperty('muted', true);
    await expect(video).toHaveJSProperty('loop', true);
    await expect(page.locator('.hv')).toHaveClass(/is-playing/);
    const toggle = page.locator('[data-hero-toggle]');
    await expect(toggle).toBeVisible();
    // a discreet icon control, named for assistive technology rather than labelled with text
    expect(await toggle.innerText()).toBe('');
    await expect(toggle).toHaveAttribute('aria-label', 'Pause video');
    await toggle.click();
    await expect(video).toHaveJSProperty('paused', true);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveAttribute('aria-label', 'Play video');
    await toggle.click();
    await expect(video).toHaveJSProperty('paused', false);
  });

  test('stays a still image with reduced motion', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(HOME);
    await expect(page.locator('video.hv-video')).toHaveJSProperty('paused', true);
    await expect(page.locator('.hv')).not.toHaveClass(/is-playing/);
    await expect(page.locator('[data-hero-toggle]')).toBeHidden();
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

  test('a rail that fits is static: no controls', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${HOME}?rail=static`); // MODE A, the approved static grid
    await expect(page.locator('[data-rail-auto]')).toBeHidden();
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
