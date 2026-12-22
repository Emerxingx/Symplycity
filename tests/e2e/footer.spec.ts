// One footer on every page (owner, Dec 22, 2026): the homepage's, in the same colours, type and layout at every size.
import { expect, test, type Page } from '@playwright/test';
import { urls } from './support';

/** What a visitor sees of the shared footer: words, colours, type, and where each part sits. */
const footer = (page: Page) =>
  page.locator('.site-footer .main .grid').evaluate((grid) => {
    const main = grid.parentElement!;
    const top = grid.getBoundingClientRect().top;
    return {
      ground: getComputedStyle(main).backgroundColor,
      parts: [
        ...grid.querySelectorAll(
          '.lockup, .seal-dark, address, .mail, .follow h3, .follow a, .upcoming, h2, nav a',
        ),
      ].map((e) => {
        const b = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        const at = [b.left, b.top - top, b.width, b.height].map(Math.round);
        return `${e.textContent!.replace(/\s+/g, ' ').trim()} | ${at} | ${s.color} ${s.fontFamily} ${s.fontSize}`;
      }),
    };
  });

for (const [name, width] of [
  ['phone', 390],
  ['tablet', 820],
  ['laptop', 1440],
] as const)
  test(`every page has the homepage footer on a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const home = await footer(page);
    expect(home.ground).toBe('rgb(15, 52, 76)');
    expect(home.parts.length).toBeGreaterThan(20);
    for (const { path } of urls.pages) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(await footer(page), path).toEqual(home);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        `${path} sideways scroll`,
      ).toBeLessThanOrEqual(0);
    }
  });

for (const width of [360, 390, 430])
  test(`the phone footer shares one left edge and two even columns at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const x = await page.locator('.site-footer .main').evaluate((main) => {
      const left = (e: Element) => Math.round(e.getBoundingClientRect().left);
      const navs = [...main.querySelectorAll('.grid nav')];
      return {
        brand: ['.seal-dark', 'address', '.mail', '.follow h3', '.follow svg', '.legal p'].map(
          (q) => left(main.querySelector(q)!),
        ),
        groups: navs.map((n) => [n, ...n.querySelectorAll('h2, a')].map(left)),
        tops: navs.map((n) => Math.round(n.getBoundingClientRect().top)),
      };
    });
    for (const l of x.brand) expect(Math.abs(l - 16)).toBeLessThanOrEqual(1);
    expect(x.groups.map((g) => new Set(g).size)).toEqual([1, 1, 1, 1]);
    const [a, b, c, d] = x.groups.map((g) => g[0]!);
    expect([a, c]).toEqual([16, 16]);
    expect(b).toBe(d);
    expect([x.tops[0], x.tops[2]]).toEqual([x.tops[1], x.tops[3]]);
  });
