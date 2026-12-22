// SC-FOOTER-UNIFORM-01-R2: one footer geometry on every page; only the theme (navy or light) varies. Compares each page's footer edges with the header's.
import { expect, test } from '@playwright/test';

const WIDTHS = [320, 390, 768, 820, 1024, 1280, 1440, 1920];
const PAGES: [string, 'navy' | 'light'][] = [
  ['/', 'navy'],
  ['/book/', 'light'],
  ['/maple-meadows/', 'light'],
  ['/about/', 'light'],
  ['/contact/', 'light'],
  ['/faq/', 'navy'],
];

for (const width of WIDTHS)
  test(`footer geometry matches the header and Home at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const edges: Record<string, number[]> = {};
    const colsBy: Record<string, number[]> = {};
    for (const [path, tone] of PAGES) {
      await page.goto(path);
      const m = await page.evaluate(() => {
        const box = (s: string) => {
          const e = document.querySelector(s) as HTMLElement | null;
          if (!e) return null;
          const cs = getComputedStyle(e);
          const r = e.getBoundingClientRect();
          return {
            l: r.left + parseFloat(cs.paddingLeft),
            r: r.right - parseFloat(cs.paddingRight),
          };
        };
        const cols = [...document.querySelectorAll('.site-footer .grid > nav')].map((n) =>
          Math.round(n.getBoundingClientRect().left),
        );
        const font = getComputedStyle(document.querySelector('.site-footer nav a')!).fontFamily;
        const bg = getComputedStyle(document.querySelector('.site-footer .main')!).backgroundColor;
        return {
          bar: box('.site-header .bar'),
          grid: box('.site-footer .grid'),
          legal: box('.site-footer .legal'),
          bg,
          cols,
          font,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(m.overflow, `${path} overflow`).toBeLessThanOrEqual(0);
      expect(
        m.grid && m.bar && Math.abs(m.grid.l - m.bar.l),
        `${path} left edge`,
      ).toBeLessThanOrEqual(1);
      expect(
        m.grid && m.bar && Math.abs(m.grid.r - m.bar.r),
        `${path} right edge`,
      ).toBeLessThanOrEqual(1);
      expect(
        m.legal && m.grid && Math.abs(m.legal.l - m.grid.l),
        `${path} legal edge`,
      ).toBeLessThanOrEqual(1);
      expect(m.bg === 'rgb(15, 52, 76)', `${path} theme ${tone}`).toBe(tone === 'navy');
      expect(m.font, `${path} footer font`).toContain('Poppins');
      colsBy[path] = m.cols;
      edges[path] = [m.grid!.l, m.grid!.r];
    }
    for (const [p, c] of Object.entries(colsBy))
      expect(c, `${p} column x coordinates vs Home`).toEqual(colsBy['/']);
    const home = edges['/']!;
    for (const [p, e] of Object.entries(edges)) {
      expect(Math.abs(e[0]! - home[0]!), `${p} vs Home left`).toBeLessThanOrEqual(1);
      expect(Math.abs(e[1]! - home[1]!), `${p} vs Home right`).toBeLessThanOrEqual(1);
    }
  });
