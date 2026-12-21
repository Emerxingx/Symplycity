// scope1253: one contextual text action ("Resume rail") restarts the rail after keyboard focus paused it. It exists only while the rail is
// paused by keyboard focus (never at load, never with the header's Pause motion or reduced motion), keeps focus visible when it
// disappears, does not restart on blur, and leaves the global pause, reduced motion and the hero video alone.
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { visit } from './support';

test.use({ viewport: { width: 1440, height: 900 } });

const state = (page: Page) => page.locator('[data-rail]').getAttribute('data-state');
const resume = (page: Page) => page.getByRole('button', { name: 'Resume rail' });

async function pauseByKeyboard(page: Page) {
  await visit(page, '/');
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-rail]')).toHaveClass(/is-marquee/);
  await page.locator('.hc-hero-action').focus(); // the rail's list is the next stop (HOME-FIRST-02: no View all link)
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
  await page.locator('.hc-hero-action').focus(); // the rail's list is the next stop (HOME-FIRST-02: no View all link)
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

// drift1338: Resume applies to the list focus only. Once focus enters a card the rail stops, the whole link and its ring stay inside the rail's clip for a long dwell, forward and reverse.
const linkBounds = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const a = el.getBoundingClientRect();
    const r = document.querySelector('[data-rail]')!.getBoundingClientRect();
    return {
      inside: a.left - 2 >= r.left - 0.5 && a.right + 2 <= r.right + 0.5,
      left: Math.round(a.left),
      right: Math.round(a.right),
      railL: Math.round(r.left),
      railR: Math.round(r.right),
      tag: el.tagName,
    };
  });

test('after Resume, Tab into a card stops the drift and keeps the whole link and ring inside the rail for a long dwell; forward and reverse', async ({
  page,
}) => {
  await pauseByKeyboard(page);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  await expect.poll(() => state(page)).toBe('playing');
  await page.waitForTimeout(1200); // let the drift carry the cards away from their first positions
  await page.keyboard.press('Tab'); // list to the first card link
  await expect.poll(() => state(page)).toBe('paused');
  await expect(resume(page)).toBeVisible();
  await page.waitForTimeout(900); // the reveal glide settles
  const first = await linkBounds(page);
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(1000);
    const b = await linkBounds(page);
    expect(b.inside, JSON.stringify(b)).toBe(true);
    expect(Math.abs(b.left - first.left), 'link does not drift while focused').toBeLessThanOrEqual(
      1,
    );
  }
  for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(900);
    const b = await linkBounds(page);
    expect(b.tag).toBe('A');
    expect(b.inside, `${key} ${JSON.stringify(b)}`).toBe(true);
  }
});

test('the Resume action sits at the lower right of the strip, below the titles, and does not change the strip height', async ({
  page,
}) => {
  await visit(page, '/');
  await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
  const section = () =>
    page.locator('.hc-magazines').evaluate((e) => Math.round(e.getBoundingClientRect().height));
  const before = await section();
  await pauseByKeyboard(page);
  await expect(resume(page)).toBeVisible();
  expect(await section(), 'no row appears or grows').toBe(before);
  const r = await page.evaluate(() => {
    const a = document.querySelector('.rail-resume')!.getBoundingClientRect();
    const sec = document.querySelector('.hc-magazines')!.getBoundingClientRect();
    const titles = [
      ...document.querySelectorAll('.rail-track > li:not([data-clone]) .hm-title'),
    ].map((t) => t.getBoundingClientRect().bottom);
    return {
      right: a.right,
      top: a.top,
      bottom: a.bottom,
      vw: innerWidth,
      secBottom: sec.bottom,
      titleBottom: Math.max(...titles),
    };
  });
  expect(r.right).toBeLessThanOrEqual(r.vw - 24 + 1);
  expect(r.right).toBeGreaterThanOrEqual(r.vw - 60);
  expect(r.top, 'clear of the captions').toBeGreaterThanOrEqual(r.titleBottom);
  expect(r.bottom).toBeLessThanOrEqual(r.secBottom);
});

test('a pointer already over the rail keeps it held after Resume', async ({ page }) => {
  await pauseByKeyboard(page);
  const box = (await page.locator('[data-rail]').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  expect(await state(page)).toBe('paused');
});

// label1353 and color1408: the visible action reads on both surfaces (navy on Home, light on /magazines/) before focus, on focus and on hover: measured from rendered pixels
// (the text colour is the pixel furthest from the background colour), 4.5:1 minimum, and it has the shared text treatment, not a default browser button.
const lum = (rgb: number[]) => {
  const c = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
async function pixelContrast(page: Page) {
  const box = (await resume(page).boundingBox())!;
  const png = await page.screenshot({
    clip: { x: box.x - 2, y: box.y - 2, width: box.width + 4, height: box.height + 4 },
    animations: 'disabled',
  });
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px: number[][] = [];
  for (let i = 0; i < data.length; i += info.channels)
    px.push([data[i]!, data[i + 1]!, data[i + 2]!]);
  const key = (p: number[]) => p.join(',');
  const counts = new Map<string, number>();
  px.forEach((p) => counts.set(key(p), (counts.get(key(p)) ?? 0) + 1));
  const bg = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])[0]![0]
    .split(',')
    .map(Number);
  const dist = (p: number[]) =>
    Math.abs(p[0]! - bg[0]!) + Math.abs(p[1]! - bg[1]!) + Math.abs(p[2]! - bg[2]!);
  const fg = px.reduce((best, p) => (dist(p) > dist(best) ? p : best), px[0]!);
  const [a, b] = [lum(bg), lum(fg)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

for (const [path, surface] of [
  ['/', 'dark Home strip'],
  ['/magazines/', 'light Magazines page'],
] as const)
  test(`Resume rail on the ${surface}: 4.5:1 or better visible, focused and hovered; shared text treatment`, async ({
    page,
  }) => {
    await visit(page, path);
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
    await page
      .getByRole('link', { name: 'View all magazines' })
      .or(page.locator('[data-rail-track]'))
      .first()
      .focus();
    await page.locator('[data-rail-track]').focus();
    await page.keyboard.press('Tab'); // into a card: the rail is paused by keyboard focus
    await expect(resume(page)).toBeVisible();
    const style = await resume(page).evaluate((b) => {
      const c = getComputedStyle(b);
      return {
        bg: c.backgroundColor,
        border: c.borderTopWidth,
        deco: c.textDecorationLine,
        size: c.fontSize,
      };
    });
    expect(style.border).toBe('0px');
    expect(style.deco).toContain('underline');
    expect(style.bg).toBe('rgba(0, 0, 0, 0)');
    expect(await pixelContrast(page)).toBeGreaterThanOrEqual(4.5); // visible before focus
    await resume(page).hover();
    await page.mouse.move(5, 5);
    await page.keyboard.press('Shift+Tab'); // card to list
    await page.keyboard.press('Shift+Tab'); // list to the action
    await expect(resume(page)).toBeFocused();
    expect(await pixelContrast(page)).toBeGreaterThanOrEqual(4.5); // focused (the ring is part of the clip)
    const box = (await resume(page).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    expect(await pixelContrast(page)).toBeGreaterThanOrEqual(4.5); // hovered
  });

// surface1438: on the light Magazines page (no View all link) the action stays inside the rail's right edge and keeps its distance from the covers; on Home it clears them too.
for (const [path, w] of [
  ['/magazines/', 1440],
  ['/magazines/', 1024],
  ['/', 1440],
  ['/', 1024],
] as const)
  test(`Resume rail spacing at ${w} on ${path}: inside the rail edge, at least 16 px above the covers`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await visit(page, path);
    await page.locator('.hc-magazines').scrollIntoViewIfNeeded();
    await page.locator('[data-rail-track]').focus();
    await page.keyboard.press('Tab');
    await expect(resume(page)).toBeVisible();
    const r = await page.evaluate(() => {
      const a = document.querySelector('.rail-resume')!.getBoundingClientRect();
      const t = document.querySelector('[data-rail]')!.getBoundingClientRect(); // the visible rail boundary, not the translated track
      const v = document.querySelector('.rail-all')?.getBoundingClientRect();
      return {
        right: a.right,
        bottom: a.bottom,
        top: a.top,
        trackRight: t.right,
        trackTop: t.top,
        viewTop: v?.top,
        viewBottom: v?.bottom,
      };
    });
    expect(r.right).toBeLessThanOrEqual(r.trackRight + 1);
    if (path === '/magazines/') expect(r.trackTop - r.bottom).toBeGreaterThanOrEqual(16);
    // Home (HOME-FIRST-02): the action sits below the captions, at the strip's lower right; its placement is tested above
    else expect(r.bottom).toBeGreaterThan(r.trackTop);
  });
