// The Home hero (owner, Dec 22, 2026): the statement says "premium" in italics, and the video shows whenever it plays.
import { expect, test, type Page } from '@playwright/test';

/** CI's Chromium has no H.264, so playback is stubbed: play() is refused until the named DOM event has reached the page. */
async function refuseUntil(page: Page, event: string, reason: string) {
  await page.addInitScript(
    ([name, error]) => {
      let allowed = false;
      let paused = true;
      window.addEventListener(name!, () => (allowed = true), true);
      Object.defineProperty(HTMLMediaElement.prototype, 'paused', { get: () => paused });
      HTMLMediaElement.prototype.load = () => {};
      HTMLMediaElement.prototype.pause = () => {
        paused = true;
      };
      HTMLMediaElement.prototype.play = function () {
        if (!allowed) return Promise.reject(new DOMException('refused', error));
        paused = false;
        this.dispatchEvent(new Event('playing'));
        return Promise.resolve();
      };
    },
    [event, reason],
  );
}

test('the hero statement says premium, in italics', async ({ page }) => {
  await page.goto('/');
  const lede = page.locator('.hc-hero-lede');
  await expect(lede).toContainText('SymplyCity publishes premium community magazines');
  await expect(lede.locator('em')).toHaveText('premium');
  await expect(lede.locator('em')).toHaveCSS('font-style', 'italic');
});

test('a video whose first start was interrupted still shows when the visitor comes back', async ({
  page,
}) => {
  await refuseUntil(page, 'visibilitychange', 'AbortError');
  await page.goto('/');
  const hero = page.locator('[data-hero-video]');
  await expect(hero).not.toHaveClass(/is-playing/);
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true })),
  );
  await expect(hero).toHaveClass(/is-playing/);
  await expect(page.locator('html')).toHaveAttribute('data-motion', /video/);
});

// Safari on a Mac or iPhone in Low Power Mode allows play() only inside the visitor's own action.
for (const [name, event, act] of [
  ['key press', 'keydown', (page: Page) => page.keyboard.press('Shift')],
  ['click', 'click', (page: Page) => page.locator('.hc-hero-lede').click()],
] as const)
  test(`a video the browser refuses to autoplay starts on the first ${name}`, async ({ page }) => {
    await refuseUntil(page, event, 'NotAllowedError');
    await page.goto('/');
    const hero = page.locator('[data-hero-video]');
    await expect(hero).not.toHaveClass(/is-playing/);
    await act(page);
    await expect(hero).toHaveClass(/is-playing/);
  });
