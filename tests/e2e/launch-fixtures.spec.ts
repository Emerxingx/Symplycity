// Launch gate rows that need the test-only fixture builds (scripts/build-fixtures.mjs, approved option
// (a)): CMS fixture pages (sparse, long, missing), two cities launched, and Book by after the
// deadline. Playwright serves those builds on their own ports only when FIXTURES=1 (CI builds them
// first); without them every test here is skipped, so the rows stay untested. Fictional content only.
import { expect, test, type Page } from '@playwright/test';
import { common, note } from './launch/common';

const LAUNCH = { tag: '@launch' };
export const FIXTURE_PORT = 4324;
export const CLOSED_PORT = 4325;
const FIXTURE = `http://127.0.0.1:${FIXTURE_PORT}`;
const CLOSED = `http://127.0.0.1:${CLOSED_PORT}`;
const on = !!process.env.FIXTURES;

/** Load a page from a fixture build, collecting third-party requests and console errors. */
async function load(page: Page, origin: string, path: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  const v = { thirdParty: [] as string[], consoleErrors: [] as string[] };
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(origin) && !u.startsWith('data:')) v.thirdParty.push(u);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') v.consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => v.consoleErrors.push(e.message));
  const res = await page.goto(`${origin}${path}`, { waitUntil: 'load' });
  expect(res?.status(), `${path} built`).toBe(200);
  return v;
}

function row(id: string, chromiumOnly: boolean, fn: (page: Page) => Promise<void>) {
  test(id, LAUNCH, async ({ page, browserName }) => {
    test.skip(!on, 'fixture builds not served (FIXTURES unset)');
    test.skip(chromiumOnly && browserName !== 'chromium', 'Chromium-only row in the matrix');
    test.info().annotations.push({ type: 'matrix-row', description: id });
    await fn(page);
  });
}

/** No empty headings or empty block wrappers; long words wrap inside the viewport. */
const tidy = async (page: Page) => {
  const t = await page.evaluate(() => {
    const iw = document.documentElement.clientWidth;
    const emptyHeadings = [...document.querySelectorAll('main :is(h1, h2, h3, h4, h5, h6)')]
      .filter((h) => !h.textContent?.trim())
      .map((h) => h.tagName.toLowerCase());
    const emptyWrappers = [
      ...document.querySelectorAll('main .block, main section, main .block-inner'),
    ]
      .filter((el) => !el.textContent?.trim() && !el.querySelector('img, svg, iframe, picture'))
      .map((el) => el.className || el.tagName.toLowerCase());
    const wide = [...document.querySelectorAll('main p, main li, main h1, main h2, main h3')]
      .filter((el) => el.getBoundingClientRect().right > iw + 1)
      .map((el) => el.tagName.toLowerCase());
    return { emptyHeadings, emptyWrappers, wide };
  });
  expect.soft(t.emptyHeadings, 'empty headings').toEqual([]);
  expect.soft(t.emptyWrappers, 'empty wrappers').toEqual([]);
  expect.soft(t.wide, 'long words wrap').toEqual([]);
};

for (const kind of ['sparse', 'long', 'missing'] as const)
  for (const width of [320, 1440])
    row(`cms-${kind}-${width}`, true, async (page) => {
      const v = await load(page, FIXTURE, `/fixture-${kind}/`, width);
      await tidy(page);
      await common(page, width, v);
      note(`fixture page /fixture-${kind}/ (tests/fixtures/content/pages/site)`);
    });

row('twocity-1440', true, async (page) => {
  const name = (p: Page) =>
    p
      .locator('header a[href="/"]')
      .first()
      .evaluate((a) => a.getAttribute('aria-label') ?? a.textContent?.trim() ?? '');
  await load(page, FIXTURE, '/', 1440);
  const home = await name(page);
  expect.soft(home, 'Home loses the city line with two cities').toBe('SymplyCity.com, home');
  await load(page, FIXTURE, '/maple-meadows/', 1440);
  expect
    .soft(await name(page), 'city line follows the path (Maple Meadows)')
    .toContain('Maple Meadows');
  await expect
    .soft(page.locator('header a.cta.book-top'), 'Book a call for Maple Meadows (HQ)')
    .toHaveAttribute('href', /^\/book\//);
  await load(page, FIXTURE, '/fixture-city/book/', 1440);
  expect
    .soft(await name(page), 'city line follows the path (Fixture City)')
    .toContain('Fixture City');
  await expect
    .soft(page.locator('header a.cta.book-top'), 'Book a call for Fixture City')
    .toHaveAttribute('href', /^\/fixture-city\/book\//);
  note(`two-city fixture build: home link "${home}"`);
});

row('d7-03-twocity', true, async (page) => {
  // D7-03's two-city leg (d7-ia-spec r4, P13; #97): with two cities launched Home is national, Albion
  // Life stays the launch city's, and a city without its own Advertise page uses /advertise/.
  const want: [string, string][] = [
    ['/', '/advertise/'],
    ['/albion-life/', '/maple-meadows/advertise/'],
    ['/maple-meadows/', '/maple-meadows/advertise/'],
    ['/about/', '/advertise/'],
    ['/fixture-city/book/', '/advertise/'],
  ];
  for (const width of [390, 1440])
    for (const [path, href] of want) {
      await load(page, FIXTURE, path, width);
      const hrefs = await page.evaluate(() =>
        [...document.querySelectorAll('header a, footer a')]
          .filter((a) => /^Advertise( with us)?$/.test(a.textContent?.trim() ?? ''))
          .map((a) => a.getAttribute('href')),
      );
      expect.soft(hrefs.length, `${path} at ${width}: an Advertise link`).toBeGreaterThan(0);
      for (const h of hrefs) expect.soft(h, `${path} at ${width}: Advertise href`).toBe(href);
    }
  note(`two-city fixture build, 390 and 1440: ${want.map(([p, h]) => `${p} → ${h}`).join('; ')}`);
});

for (const width of [320, 390, 768, 1024, 1440, 1920])
  row(`cadv-book-by-closed-${width}`, false, async (page) => {
    const v = await load(page, CLOSED, '/maple-meadows/advertise/', width);
    await expect
      .soft(page.locator('.key-date', { hasText: 'Book by' }), 'no Book by line')
      .toHaveCount(0);
    await expect.soft(page.locator('main'), 'Key dates say Closed').toContainText(/Closed/);
    const card = await page.evaluate(() => {
      const f = document.getElementById('lead-form');
      return {
        inHero: !!f?.closest('.hero-grid, .advertise-hero'),
        bg: f ? getComputedStyle(f).backgroundColor : '',
      };
    });
    expect.soft(card.inHero, 'form in the hero').toBe(true);
    expect.soft(card.bg, 'form card is white').toBe('rgb(255, 255, 255)');
    await common(page, width, v);
    note('one-city build dated the day after the booking deadline (SYMPLY_NOW)');
  });
