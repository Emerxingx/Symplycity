// scope1253: one contextual text action ("Resume rail") restarts the rail after keyboard focus paused it. It exists only while the rail is
// paused by keyboard focus (never at load, never with the header's Pause motion or reduced motion), keeps focus visible when it
// disappears, does not restart on blur, and leaves the global pause, reduced motion and the hero video alone.
import { expect, test, type Page } from '@playwright/test';
import { visit } from './support';

test.use({ viewport: { width: 1440, height: 900 } });

const state = (page: Page) => page.locator('[data-rail]').getAttribute('data-state');
const resume = (page: Page) => page.getByRole('button', { name: 'Resume rail' });

async function pauseByKeyboard(page: Page) {
  await visit(page, '/');
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-rail]')).toHaveClass(/is-marquee/);
  await page.getByRole('link', { name: 'View all magazines' }).focus();
  await page.keyboard.press('Tab'); // the hidden action is skipped, the list takes focus
  await expect(page.locator('[data-rail-track]')).toBeFocused();
  await expect.poll(() => state(page)).toBe('paused');
}

test('hidden at load while playing; appears once keyboard focus pauses the rail', async ({
  page,
}) => {
  await visit(page, '/');
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  await expect.poll(() => state(page)).toBe('playing');
  await expect(resume(page)).toBeHidden();
  await pauseByKeyboard(page);
  await expect(resume(page)).toBeVisible();
});

for (const key of ['Enter', 'Space'] as const)
  test(`${key} on Resume rail restarts the rail, hides the action and keeps focus visible on the list`, async ({
    page,
  }) => {
    await pauseByKeyboard(page);
    await page.keyboard.press('Shift+Tab');
    await expect(resume(page)).toBeFocused();
    const hv = await page.evaluate(() => document.querySelector('video')?.paused ?? null);
    await page.keyboard.press(key);
    await expect.poll(() => state(page)).toBe('playing');
    await expect(resume(page)).toBeHidden();
    await expect(page.locator('[data-rail-track]')).toBeFocused();
    const ring = await page
      .locator('[data-rail-track]')
      .evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(ring).not.toBe('none');
    expect(await page.evaluate(() => document.querySelector('video')?.paused ?? null)).toBe(hv); // the hero video is untouched
  });

test('tabbing away does not restart the rail and the action stays available', async ({ page }) => {
  await pauseByKeyboard(page);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(600);
  expect(await state(page)).toBe('paused');
  await expect(resume(page)).toBeVisible();
});

test('the header Pause motion utility keeps the global pause and hides the action', async ({
  page,
}) => {
  await pauseByKeyboard(page);
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-motion-paused', '');
    document.dispatchEvent(new CustomEvent('sc:motion'));
  });
  await expect(resume(page)).toBeHidden();
  expect(await state(page)).toBe('paused');
});

test('reduced motion: the rail is static and the action never appears', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '/');
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  await page.getByRole('link', { name: 'View all magazines' }).focus();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  await expect(resume(page)).toBeHidden();
});

test('after Resume the rail moves while focus stays on the list; real hover still holds it and leaving the rail lets it run again; Tab onward works', async ({
  page,
}) => {
  await pauseByKeyboard(page);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  const off = () =>
    page.evaluate(
      () =>
        -new DOMMatrix(getComputedStyle(document.querySelector('[data-rail-track]')!).transform)
          .m41,
    );
  const a = await off();
  await page.waitForTimeout(1500);
  const b = await off();
  expect(b, 'moves while focus stays on the list').toBeGreaterThan(a + 8);
  const box = (await page.locator('[data-rail]').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(() => state(page)).toBe('paused'); // real hover holds
  const h1 = await off();
  await page.waitForTimeout(800);
  expect(Math.abs((await off()) - h1)).toBeLessThan(1);
  await page.mouse.move(box.x + box.width / 2, box.y - 120);
  await expect.poll(() => state(page)).toBe('playing');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-rail-track] a:focus')).toHaveCount(1);
});
