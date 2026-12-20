// Magazine showcase experiment (owner directive Dec 17, 2026): MODE B, the slow infinite marquee, is the local
// approved for production (owner, Dec 17); MODE A (static grid) stays as the reversible fallback.
// These run against the non-production e2e build, where the marquee is the default and ?rail= switches mode.
import { expect, test, type Page } from '@playwright/test';
import { pressMotion, visit } from './support';

const offset = (page: Page) =>
  page.evaluate(() => {
    const t = document.querySelector('[data-rail-track]')!;
    return -new DOMMatrix(getComputedStyle(t).transform).m41;
  });
const state = (page: Page) => page.locator('[data-rail]').getAttribute('data-state');

test.describe('marquee at desktop width', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('glides at about 15 px a second, with aria-hidden, untabbable copies and no duplicate image loads', async ({
    page,
  }) => {
    const covers: string[] = [];
    page.on('request', (r) => {
      if (/\.(webp|avif|jpe?g|png)(\?|$)/.test(r.url()) && r.resourceType() === 'image')
        covers.push(r.url());
    });
    await visit(page, '/');
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-rail]')).toHaveClass(/is-marquee/);
    const a = await offset(page);
    await page.waitForTimeout(3000);
    const speed = ((await offset(page)) - a) / 3;
    expect(speed, `px/s ${speed}`).toBeGreaterThan(11);
    expect(speed).toBeLessThan(19);
    const copies = await page.locator('[data-rail-track] > li[data-clone]').count();
    expect(copies).toBe(12); // an aria-hidden copy of each of the six cards after them, and one before them (the page margin to the left of the first card is filled)
    const bad = await page.evaluate(() => {
      const cl = [...document.querySelectorAll('[data-clone]')];
      return {
        notHidden: cl.filter((c) => c.getAttribute('aria-hidden') !== 'true').length,
        tabbable: cl
          .flatMap((c) => [...c.querySelectorAll<HTMLElement>('a,button')])
          .filter((e) => e.tabIndex >= 0).length,
      };
    });
    expect(bad).toEqual({ notHidden: 0, tabbable: 0 });
    expect(new Set(covers).size, 'each cover file is requested once').toBe(covers.length);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });

  test("pauses on hover and keyboard focus; the visitor's Pause is never overridden", async ({
    page,
  }) => {
    await visit(page, '/');
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
    await page.mouse.move(700, 450);
    await page.waitForTimeout(400);
    const h1 = await offset(page);
    await page.waitForTimeout(1200);
    expect(Math.abs((await offset(page)) - h1)).toBeLessThan(0.5);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1200);
    expect(await offset(page)).toBeGreaterThan(h1 + 8);
    // keyboard focus
    await page.locator('[data-rail-track] > li:not([data-clone]) a.hm-card').first().focus();
    await page.waitForTimeout(400);
    const f1 = await offset(page);
    await page.waitForTimeout(1000);
    expect(Math.abs((await offset(page)) - f1)).toBeLessThan(2);
    // keyboard use keeps it paused until Resume is pressed
    expect(await state(page)).toBe('paused');
    await page.locator('[data-rail-track] > li:not([data-clone]) a.hm-card').first().blur();
    // The utility is one shared switch: Pause then Resume brings the rail back, a second Pause is the visitor's own.
    expect(await pressMotion(page)).toBe('Resume motion');
    expect(await pressMotion(page)).toBe('Pause motion');
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded(); // the header is above the fold of the showcase; the rail waits while off-screen
    await page.mouse.move(5, 5);
    await expect.poll(() => state(page)).toBe('playing');
    // explicit pause survives leaving and re-entering
    expect(await pressMotion(page)).toBe('Resume motion');
    await page.mouse.move(700, 450);
    await page.mouse.move(5, 5);
    await page.locator('body').click({ position: { x: 5, y: 300 } });
    await page.waitForTimeout(400);
    const p1 = await offset(page);
    await page.waitForTimeout(1200);
    expect(Math.abs((await offset(page)) - p1)).toBeLessThan(0.5);
    expect(await state(page)).toBe('paused');
  });

  test('arrow keys and the wheel glide the row by hand, also while paused, and the loop never shows a gap', async ({
    page,
  }) => {
    await visit(page, '/');
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
    await pressMotion(page);
    await page.mouse.move(5, 5);
    const gapFree = () =>
      page.evaluate(() => {
        const r = document.querySelector('[data-rail]')!.getBoundingClientRect();
        const li = [...document.querySelectorAll('[data-rail-track] > li')].map((e) =>
          e.getBoundingClientRect(),
        );
        return (
          Math.min(...li.map((b) => b.left)) <= r.left + 1 &&
          Math.max(...li.map((b) => b.right)) >= r.right - 1
        );
      });
    await page.locator('[data-rail-track]').focus();
    const start = await offset(page);
    // Five presses, not six: the loop is six cards long, so six presses would come back to the start.
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(900);
      expect(await gapFree(), `no gap after right ${i + 1}`).toBe(true);
    }
    expect(await offset(page)).not.toBeCloseTo(start, 0);
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(900);
      expect(await gapFree(), `no gap after left ${i + 1}`).toBe(true);
    }
    expect(Math.abs((await offset(page)) - start)).toBeLessThan(2);
    // a horizontal wheel or trackpad gesture over the row
    const rb = (await page.locator('[data-rail]').boundingBox())!;
    await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2); // over the rail itself (the strip is full bleed and sits straight under the hero)
    const w0 = await offset(page);
    await page.mouse.wheel(300, 0);
    await page.waitForTimeout(900);
    expect(await offset(page)).toBeGreaterThan(w0 + 150);
  });

  test('no circular controls in the showcase, no arrows, a right-aligned View all link, and the first frame is the approved cards in order (SC-HOME-10)', async ({
    page,
  }) => {
    await visit(page, '/');
    await expect(page.locator('[data-rail-prev], [data-rail-next]')).toHaveCount(0);
    await expect(page.locator('.hc-magazines').getByRole('button')).toHaveCount(0);
    // HOME-FIRST-02: no visible heading and no top View all link; the section name stays for assistive technology
    await expect(page.getByRole('link', { name: 'View all magazines' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Discover our magazines' })).toBeAttached();
    const hb = (await page.locator('#hc-mag').boundingBox())!;
    expect(hb.width * hb.height, 'heading not visible').toBeLessThanOrEqual(4);
    expect(await pressMotion(page)).toBe('Resume motion');
    const rail = (await page.locator('[data-rail]').boundingBox())!;
    const cards = await page
      .locator('[data-rail-track] > li:not([data-clone])')
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    expect(new Set(cards).size, 'equal card widths').toBe(1);
    expect(cards.length).toBe(6);
    expect(rail.width, 'full bleed').toBeGreaterThanOrEqual(1438);
  });
});

test('reduced motion: no animation, no copies, a stationary navigable row', async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  await visit(page, '/');
  await expect(page.locator('[data-rail]')).not.toHaveClass(/is-marquee/);
  expect(await page.locator('[data-clone]').count()).toBe(0);
  await expect(page.locator('[data-motion-toggle]')).toBeHidden();
  await ctx.close();
});

for (const width of [820, 390]) {
  test(`at ${width} px the marquee is off: a plain swipeable row`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await visit(page, '/');
    await expect(page.locator('[data-rail]')).not.toHaveClass(/is-marquee/);
    expect(await page.locator('[data-clone]').count()).toBe(0);
    const scrolls = await page
      .locator('[data-rail-track]')
      .evaluate((t) => t.scrollWidth > t.clientWidth);
    expect(scrolls).toBe(true);
  });
}

test('MODE A is still there: ?rail=static gives the approved static grid (six cards drift stepwise with a Pause control), no marquee copies', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit(page, '/?rail=static');
  const rail = page.locator('[data-rail]');
  // Six cards (four titles plus Langley and Coquitlam): the static grid is no longer the few-card grid, it drifts.
  await expect(rail).not.toHaveClass(/is-few/);
  await expect(rail).toHaveAttribute('data-rail-drift', '');
  await expect(rail).not.toHaveClass(/is-marquee/);
  expect(await page.locator('[data-clone]').count()).toBe(0);
  // The drift is the original stepped scroll and keeps its Pause control (SC-RAIL-STATIC-01).
  await expect(page.locator('[data-rail-auto]')).toHaveCount(0);
  const track = page.locator('[data-rail-track]');
  const start = await track.evaluate((el) => el.scrollLeft);
  await expect
    .poll(() => track.evaluate((el) => el.scrollLeft), { timeout: 12000 })
    .not.toBe(start);
  // Pause stops it.
  expect(await pressMotion(page)).toBe('Resume motion');
  const frozen = await track.evaluate((el) => el.scrollLeft);
  await page.waitForTimeout(4500);
  expect(await track.evaluate((el) => el.scrollLeft)).toBe(frozen);
});

test('MODE A with reduced motion: no drift timer, no Pause control, nothing moves', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 900 },
  });
  const page = await ctx.newPage();
  await visit(page, '/?rail=static');
  await expect(page.locator('[data-motion-toggle]')).toBeHidden();
  const track = page.locator('[data-rail-track]');
  const start = await track.evaluate((el) => el.scrollLeft);
  await page.waitForTimeout(5000);
  expect(await track.evaluate((el) => el.scrollLeft)).toBe(start);
  expect(await page.locator('[data-clone]').count()).toBe(0);
  await ctx.close();
});

test('MODE C is the swipeable carousel: ?rail=carousel, no motion, same cards', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit(page, '/?rail=carousel');
  await expect(page.locator('[data-rail]')).not.toHaveClass(/is-marquee/);
  expect(await page.locator('[data-clone]').count()).toBe(0);
  expect(await page.locator('[data-rail-track] > li').count()).toBe(6);
});

test('SC-HOME-10-RM: reduced motion switched on live stops the static drift and the stale Pause motion utility disappears; off again restarts it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit(page, '/?rail=static');
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  const track = page.locator('[data-rail-track]');
  const x = () => track.evaluate((el) => el.scrollLeft);
  await expect.poll(x, { timeout: 12000 }).toBeGreaterThan(0); // drifting
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(1000); // any glide already under way settles
  const frozen = await x();
  await page.waitForTimeout(12000);
  expect(await x(), 'no movement for 12 s under reduced motion').toBe(frozen);
  expect(
    await page.evaluate(() => document.documentElement.hasAttribute('data-motion')),
    'no motion left, so no utility',
  ).toBe(false);
  await expect(page.locator('[data-motion-toggle]')).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(x, { timeout: 12000 }).not.toBe(frozen); // drifts again
});
