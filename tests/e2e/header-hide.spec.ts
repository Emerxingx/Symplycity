import { expect, test } from '@playwright/test';

// SC-NAV-43: the masthead hides on a deliberate scroll down and returns on a scroll up, at every width, without ever
// hiding over an open menu or focus inside it.
const PATHS = ['/', '/about/', '/advertise/', '/become-a-publisher/', '/stories/dev-layout-sample/'];
const hidden = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.querySelector('.site-header')!.hasAttribute('data-hidden'));
const scrollBy = async (page: import('@playwright/test').Page, dy: number) => {
  await page.mouse.wheel(0, dy); // real input, as the script only trusts deliberate movement
  await page.waitForTimeout(250);
};

for (const w of [320, 390, 820, 1440])
  for (const path of PATHS)
    test(`${path} at ${w}: hides on down, returns on up and at the top`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto(path + '?rail=static');
      const header = page.locator('.site-header');
      await expect(header).toBeVisible();
      // Small drift under the header height never hides it.
      await scrollBy(page, 20);
      expect(await hidden(page)).toBe(false);
      await scrollBy(page, 400);
      await scrollBy(page, 30);
      expect(await hidden(page)).toBe(true);
      await page.waitForTimeout(400);
      expect(
        (await header.boundingBox())!.y + (await header.boundingBox())!.height,
      ).toBeLessThanOrEqual(1);
      // A tiny reversal is ignored, a deliberate one reveals.
      await scrollBy(page, -6);
      expect(await hidden(page)).toBe(true);
      await scrollBy(page, -20);
      expect(await hidden(page)).toBe(false);
      await page.waitForTimeout(400);
      expect((await header.boundingBox())!.y).toBeGreaterThanOrEqual(-1);
      // Back at the top it is always shown.
      await scrollBy(page, 500);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(150);
      expect(await hidden(page)).toBe(false);
    });

test('phone: an open menu is never hidden by scrolling, and Tab reveals before focus enters', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/about/');
  await scrollBy(page, 500);
  await scrollBy(page, 40);
  expect(await hidden(page)).toBe(true);
  await page.keyboard.press('Tab');
  expect(await hidden(page)).toBe(false);
  await page.waitForTimeout(300);
  await page.locator('.pn-menu').click();
  await scrollBy(page, 300);
  await scrollBy(page, 60);
  expect(await hidden(page)).toBe(false);
});

test('desktop: an open secondary panel keeps the header, Escape returns focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/about/');
  // no visible arrow on desktop (HOME-NAV-1051): the keyboard reaches the button, which then shows as a labelled chip
  await page.locator('.pn-item .pn-more').first().focus();
  await page.keyboard.press('Enter');
  await scrollBy(page, 500);
  await scrollBy(page, 60);
  expect(await hidden(page)).toBe(false);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.activeElement?.classList.contains('pn-more'))).toBe(
    true,
  );
});

test('reduced motion: no transition, hides and shows immediately', async ({ browser }) => {
  const ctx = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 800 },
  });
  const page = await ctx.newPage();
  await page.goto('/about/');
  expect(
    await page.locator('.site-header').evaluate((e) => getComputedStyle(e).transitionDuration),
  ).toMatch(/^(0s|1e-05s)/); // the global reduced-motion reset leaves 0.00001s
  await ctx.close();
});

test('anchor destinations stay clear of the header when it is hidden or shown', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/become-a-publisher/');
  await page.evaluate(() => (location.hash = '#enquiry'));
  await page.waitForTimeout(400);
  const top = await page.locator('#enquiry').evaluate((e) => e.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
});

test('without JavaScript the header stays visible', async ({ browser }) => {
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 800 },
  });
  const page = await ctx.newPage();
  await page.goto('/about/');
  await page.evaluate(() => 0).catch(() => undefined);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(300);
  expect((await page.locator('.site-header').boundingBox())!.y).toBeGreaterThanOrEqual(-1);
  await ctx.close();
});

// SC-NAV-43-R1: the 77 to 61 px compact shrink (and late layout shifts) must not read as an upward scroll, so every
// deliberate down hides and every real up reveals, repeatedly, on Contact and About at 1440.
for (const path of ['/contact/', '/about/'])
  test(`${path} at 1440: repeated down hides every time, up reveals, top shows`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    await page.mouse.move(160, 370);
    for (const dy of [470, 200, 470]) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
      await expect.poll(() => hidden(page)).toBe(false);
      await page.mouse.wheel(0, dy);
      await expect.poll(() => hidden(page), { timeout: 5000 }).toBe(true);
      await page.waitForTimeout(700); // the compact shrink and any shift have settled
      expect(await hidden(page)).toBe(true);
      await page.mouse.wheel(0, -80);
      await expect.poll(() => hidden(page), { timeout: 5000 }).toBe(false);
    }
  });

// SC-NAV-43 mobile recheck: an early scroll while the page is still loading, and a height-only resize (address bar), keep the bar
// hidden; a width change reveals it.
test('390: early scroll hides, a height-only resize keeps it hidden, a width change reveals', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.mouse.wheel(0, 930);
  await expect.poll(() => hidden(page), { timeout: 8000 }).toBe(true);
  await page.setViewportSize({ width: 390, height: 860 });
  await page.waitForTimeout(500);
  expect(await hidden(page)).toBe(true);
  await page.setViewportSize({ width: 800, height: 390 });
  await expect.poll(() => hidden(page)).toBe(false);
});

// SC-NAV-43-R2: after down, a small up and Home, the page must settle at exactly 0 (the compact bar growing back must not
// leave a residual scroll offset through scroll anchoring).
for (const [path, dy] of [
  ['/contact/', 200],
  ['/about/', 470],
] as const)
  test(`${path} at 1440: wheel +${dy}, -100, Home settles at scrollY 0`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    await page.mouse.move(160, 370);
    await page.mouse.wheel(0, dy);
    await expect.poll(() => hidden(page)).toBe(true);
    await page.mouse.wheel(0, -100);
    await expect.poll(() => hidden(page)).toBe(false);
    await page.keyboard.press('Home');
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
