// The Home hero (owner, Dec 22, 2026): the statement says "premium" in italics, and the video shows whenever it plays.
import { expect, test } from '@playwright/test';

test('the hero statement says premium, in italics', async ({ page }) => {
  await page.goto('/');
  const lede = page.locator('.hc-hero-lede');
  await expect(lede).toContainText('SymplyCity publishes premium community magazines');
  await expect(lede.locator('em')).toHaveText('premium');
  await expect(lede.locator('em')).toHaveCSS('font-style', 'italic');
});

test('a video whose first start was interrupted still shows when it plays later', async ({
  page,
}) => {
  // CI's Chromium has no H.264, so playback is stubbed: the first start fails, as when the tab is left while loading.
  await page.addInitScript(() => {
    let starts = 0;
    let paused = true;
    Object.defineProperty(HTMLMediaElement.prototype, 'paused', { get: () => paused });
    HTMLMediaElement.prototype.load = () => {};
    HTMLMediaElement.prototype.pause = () => {
      paused = true;
    };
    HTMLMediaElement.prototype.play = function () {
      if (++starts === 1) return Promise.reject(new DOMException('interrupted', 'AbortError'));
      paused = false;
      this.dispatchEvent(new Event('playing'));
      return Promise.resolve();
    };
  });
  await page.goto('/');
  const hero = page.locator('[data-hero-video]');
  await expect(hero).not.toHaveClass(/is-playing/);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(hero).toHaveClass(/is-playing/);
  await expect(page.locator('html')).toHaveAttribute('data-motion', /video/);
});
