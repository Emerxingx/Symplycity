// The Home magazine rail moves by itself on phone, tablet and desktop, and a finger can still swipe it (owner, Dec 22, 2026).
import { expect, test, type Page } from '@playwright/test';

const x = (page: Page) =>
  page
    .locator('[data-rail-track] > li:not([data-clone])')
    .first()
    .evaluate((li) => li.getBoundingClientRect().x);

/** Distance since `from` (left is negative). The row is an endless loop: when it wraps, the first card jumps one whole set. */
async function moved(page: Page, from: number) {
  const now = await x(page);
  const loop = await page.locator('[data-rail-track]').evaluate((track) => {
    const first = track.querySelector('li:not([data-clone])');
    const clone = track.querySelector('li:not([data-clone]) ~ li[data-clone]');
    return first && clone
      ? Math.abs(clone.getBoundingClientRect().x - first.getBoundingClientRect().x)
      : 0;
  });
  const d = now - from;
  return loop ? d - loop * Math.round(d / loop) : d;
}

/** Distance the row moves by itself in ms. */
async function drift(page: Page, ms = 1200) {
  const from = await x(page);
  await page.waitForTimeout(ms);
  return moved(page, from);
}

async function open(page: Page) {
  await page.goto('/');
  await page.locator('[data-rail]').scrollIntoViewIfNeeded();
}

for (const [name, width, height, touch] of [
  ['phone', 390, 844, true],
  ['tablet', 820, 1180, true],
  ['desktop', 1440, 900, false],
] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

    test('the rail moves by itself without widening the page', async ({ page }) => {
      await open(page);
      await expect(page.locator('[data-rail]')).toHaveAttribute('data-state', 'playing');
      expect(await drift(page)).toBeLessThan(-5);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
    });

    if (!touch) return;

    test('a swipe moves it, both ways, and it then carries on by itself', async ({ page }) => {
      await open(page);
      const box = (await page.locator('[data-rail]').boundingBox())!;
      const cdp = await page.context().newCDPSession(page);
      const y = box.y + box.height / 3;
      const swipe = async (from: number, to: number) => {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: from, y }],
        });
        for (let i = 1; i <= 8; i++)
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: from + ((to - from) * i) / 8, y }],
          });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const a = await x(page);
      await swipe(width - 60, width - 220);
      expect(await moved(page, a)).toBeLessThan(-120);
      await page.waitForTimeout(1200);
      const c = await x(page);
      await swipe(60, 220);
      expect(await moved(page, c)).toBeGreaterThan(100);
      await page.waitForTimeout(1200);
      expect(await drift(page)).toBeLessThan(-5);
      expect(page.url()).toMatch(/\/$/);
    });

    test('a tap does not leave it stopped', async ({ page }) => {
      await open(page);
      await page.evaluate(() =>
        document.addEventListener('click', (e) => e.preventDefault(), true),
      );
      const box = (await page.locator('[data-rail]').boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 3);
      await page.waitForTimeout(300);
      await expect(page.locator('[data-rail]')).toHaveAttribute('data-state', 'playing');
      expect(await drift(page)).toBeLessThan(-5);
    });

    test('Pause motion stops it', async ({ page }) => {
      await open(page);
      await page.locator('[data-motion-toggle]').evaluate((b: HTMLElement) => b.click());
      await expect(page.locator('[data-rail]')).toHaveAttribute('data-state', 'paused');
      expect(Math.abs(await drift(page))).toBeLessThan(1);
    });

    test('reduced motion keeps the plain swipeable row', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page);
      await expect(page.locator('[data-rail]')).not.toHaveClass(/is-marquee/);
      expect(Math.abs(await drift(page))).toBeLessThan(1);
      expect(
        await page
          .locator('[data-rail-track]')
          .evaluate(
            (t) => getComputedStyle(t).overflowX === 'auto' && t.scrollWidth > t.clientWidth,
          ),
      ).toBe(true);
    });
  });
}
