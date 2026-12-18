// D24 (architect, ux-spec 07): Calendly's booking frame loads only when the visitor asks. Its document
// brings in Stripe, reCAPTCHA, Google sign-in and device fingerprinting, so /book/ ships a "Show the
// calendar" box and no iframe; /js/book.js inserts the iframe on click. Offline: calendly.com is answered
// by a route in this test, never the network, and any other third party is refused.
import { expect, test, type Page } from '@playwright/test';
import { isOwnUrl } from './origin';
import { visit } from './support';

const BOOK = '/book/';

type Shift = { t: number; value: number; recent: boolean };

async function stubThirdParties(page: Page) {
  await page.route(
    (url) => !isOwnUrl(url.href) && url.protocol !== 'data:',
    (route) =>
      new URL(route.request().url()).hostname === 'calendly.com'
        ? route.fulfill({
            status: 200,
            contentType: 'text/html',
            body: '<!doctype html><title>stub</title>',
          })
        : route.abort(),
  );
  await page.addInitScript(() => {
    const w = window as unknown as { __shifts: Shift[] };
    w.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as {
        startTime: number;
        value: number;
        hadRecentInput: boolean;
      }[])
        w.__shifts.push({ t: e.startTime, value: e.value, recent: e.hadRecentInput });
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

const shifts = (page: Page) =>
  page.evaluate(() => (window as unknown as { __shifts: Shift[] }).__shifts);

// Layout-shift entries are a Chromium API; Firefox and WebKit report none, so a shift check there would
// pass on no data. Those checks are skipped (reported as skipped) where the API doesn't exist.
const noShiftApi = (page: Page) =>
  page.evaluate(() => !PerformanceObserver.supportedEntryTypes.includes('layout-shift'));

test.describe('D24: the booking calendar loads only on click', () => {
  test('nothing third-party before the click, one Calendly frame after it', async ({ page }) => {
    await stubThirdParties(page);
    const v = await visit(page, BOOK);
    expect(v.status).toBe(200);
    expect(v.thirdParty, 'third-party requests before the click').toEqual([]);
    expect(v.consoleErrors).toEqual([]);
    expect(v.cspViolations).toEqual([]);
    await expect(page.locator('iframe')).toHaveCount(0);

    const box = page.locator('#booking-frame');
    await expect(box).toBeVisible();
    const src = await box.getAttribute('data-src');
    expect(src).toMatch(
      /^https:\/\/calendly\.com\/[^?]+\?embed_domain=www\.symplycity\.com&embed_type=Inline$/,
    );
    // Shifts before the click are checked in the next test, apart from the web-font swap every page has.
    const before = await shifts(page);

    const requested: string[] = [];
    page.on('request', (r) => {
      if (!isOwnUrl(r.url())) requested.push(r.url());
    });
    const button = box.getByRole('button', { name: 'Show the calendar' });
    expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await button.click();

    const frame = page.locator('iframe.booking-iframe');
    await expect(frame).toHaveCount(1);
    await expect(page.locator('iframe')).toHaveCount(1);
    await expect(frame).toHaveAttribute('src', src ?? '');
    await expect(frame).toHaveAttribute('title', 'Book a meeting with SymplyCity'); // #108
    await expect(frame).toBeFocused();
    await expect(box).toHaveCount(0);
    await expect.poll(() => requested).toEqual([src]);

    // The page grows from the 16rem box to the 700 px frame on the click: input-driven, so not CLS.
    if (await noShiftApi(page)) {
      test.info().annotations.push({
        type: 'not measured',
        description: 'layout shifts after the click: no layout-shift API in this engine',
      });
      return;
    }
    const after = (await shifts(page)).slice(before.length);
    expect(
      after.filter((e) => !e.recent),
      'layout shifts not caused by the click',
    ).toEqual([]);
  });

  // Showing the box must move nothing, even on a device where /js/book.js runs after the first paint
  // (CI's: 0.045 there, 0 on a fast desktop where the script beats the paint). The test holds book.js
  // until the web fonts are in and the page has painted, so the only change left is D24's own reveal:
  // a font-swap shift, which every page has and D24 doesn't own, can't land in the measured window.
  test('showing the calendar box shifts nothing, even when its script runs after the first paint', async ({
    page,
    browserName,
  }) => {
    await stubThirdParties(page);
    test.skip(browserName !== 'chromium', 'no layout-shift API in this engine');
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/js/book.js', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(BOOK, { waitUntil: 'commit' });
    const t0 = await page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) =>
        document.readyState === 'loading'
          ? document.addEventListener('readystatechange', r, { once: true })
          : r(null),
      );
      await frame();
      await document.fonts.ready;
      await frame();
      await frame();
      return performance.now();
    });
    // Until book.js runs the button is visible but inert: disabled, so an early tap does nothing rather
    // than seeming to fail (QA note, web-dev). A forced click now must not load the calendar later.
    const button = page.getByRole('button', { name: 'Show the calendar' });
    await expect(button).toBeDisabled();
    expect(
      await button.evaluate((b) => {
        (b as HTMLButtonElement).focus();
        return document.activeElement === b;
      }),
      'disabled button takes no focus',
    ).toBe(false);
    await button.click({ force: true });
    release();
    await page.waitForLoadState('load');
    await expect(page.locator('#booking-frame')).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(
      await button.evaluate((b) => {
        (b as HTMLButtonElement).focus();
        return document.activeElement === b;
      }),
      'enabled button takes focus',
    ).toBe(true);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 500)));
    const reveal = (await shifts(page)).filter((e) => e.t >= t0);
    expect(reveal, 'layout shifts after book.js ran (before any click)').toEqual([]);
  });

  test("the session's first-touch UTMs follow the booking", async ({ page }) => {
    await stubThirdParties(page);
    await visit(page, `${BOOK}?utm_source=qa&utm_medium=e2e&utm_campaign=d24`);
    const src = await page.locator('#booking-frame').getAttribute('data-src');
    await page.getByRole('button', { name: 'Show the calendar' }).click();
    const url = new URL((await page.locator('iframe.booking-iframe').getAttribute('src')) ?? '');
    expect(`${url.origin}${url.pathname}`).toBe(src?.split('?')[0]);
    expect(url.searchParams.get('embed_domain')).toBe('www.symplycity.com');
    expect(url.searchParams.get('utm_source')).toBe('qa');
    expect(url.searchParams.get('utm_medium')).toBe('e2e');
    expect(url.searchParams.get('utm_campaign')).toBe('d24');
  });

  test('without JavaScript: no frame, no box, and the fallback link books', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      await stubThirdParties(page);
      const requested: string[] = [];
      page.on('request', (r) => {
        if (!isOwnUrl(r.url())) requested.push(r.url());
      });
      await page.goto(BOOK, { waitUntil: 'load' });
      expect(requested).toEqual([]);
      await expect(page.locator('iframe')).toHaveCount(0);
      await expect(page.locator('#booking-frame')).toBeHidden();
      const link = page.getByRole('link', { name: 'Open the calendar in a new tab' });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', /^https:\/\/calendly\.com\//);
      await expect(link).toHaveAttribute('target', '_blank');
    } finally {
      await context.close();
    }
  });
});
