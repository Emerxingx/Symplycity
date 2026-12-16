// The web-font swap moves nothing (C2, directive §4.2; ruling: late-font CLS ≤ 0.001 per page).
//
// The site's web fonts are held back 800 ms, so each page first paints in its calibrated fallback
// fonts (src/styles/base.css), then swaps. The fallbacks are metric-matched (size-adjust, ascent and
// descent overrides), so the swap should shift nothing. CI runs this on Linux, where the fallbacks
// are Liberation and Noto/DejaVu; Windows uses Georgia and Arial. Third parties are aborted, and
// a layout shift right after input doesn't count (the page gets no input here).
import { expect, test } from '@playwright/test';
import { isOwnUrl } from './origin';

const PAGES = [
  '/',
  '/maple-meadows/',
  '/maple-meadows/advertise/',
  '/advertise/',
  '/book/',
  '/contact/',
  '/about/',
  '/albion-life/',
];
const WIDTHS = [360, 1280];
/** Late-font CLS budget per page (orchestrator ruling on #89: the 21c29bb bar, both widths). */
const MAX_CLS = 0.001;
const HOLD_MS = 800;

for (const width of WIDTHS) {
  for (const path of PAGES) {
    test(`the web-font swap moves nothing: ${path} at ${width} px`, async ({
      page,
      browserName,
    }) => {
      // Layout-shift entries are a Chromium API; elsewhere this would pass on no data, so it's skipped.
      test.skip(browserName !== 'chromium', 'no layout-shift API in this engine');
      await page.setViewportSize({ width, height: width === 360 ? 780 : 800 });
      await page.route(
        (u) => !isOwnUrl(u.href) && u.protocol !== 'data:',
        (r) => r.abort(),
      );
      let held = 0;
      await page.route(/\.woff2(\?.*)?$/, async (route) => {
        held += 1;
        await new Promise((r) => setTimeout(r, HOLD_MS));
        await route.continue();
      });
      await page.addInitScript(() => {
        const g = window as unknown as { __cls: number; __src: string[] };
        g.__cls = 0;
        g.__src = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as unknown as {
            value: number;
            hadRecentInput: boolean;
            sources: { node: Node | null }[];
          }[]) {
            if (e.hadRecentInput) continue;
            g.__cls += e.value;
            for (const s of e.sources) {
              const n = s.node;
              const cls =
                n instanceof Element && typeof n.className === 'string' && n.className.trim()
                  ? `.${n.className.trim().split(/\s+/).join('.')}`
                  : '';
              g.__src.push(
                n instanceof Element
                  ? `${n.tagName.toLowerCase()}${n.id ? `#${n.id}` : ''}${cls}`
                  : '#text',
              );
            }
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });

      await page.goto(path, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      // Let the layout-shift observer report the swap: two frames, then a short settle.
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
      await page.waitForTimeout(300);

      const r = await page.evaluate(() => {
        const g = window as unknown as { __cls: number; __src: string[] };
        return {
          cls: g.__cls,
          sources: [...new Set(g.__src)].slice(0, 6),
          loaded: [...document.fonts].filter((f) => f.status === 'loaded').length,
        };
      });
      // Not vacuous: the web fonts were requested, held, and are in use after the swap.
      expect(held, 'web-font requests held back').toBeGreaterThan(0);
      expect(r.loaded, 'web fonts loaded after the hold').toBeGreaterThan(0);
      test.info().annotations.push({
        type: 'late-font CLS',
        description: `${path} ${width}px: ${r.cls.toFixed(4)} (${r.sources.join(', ') || 'no shifts'})`,
      });
      // Also in the CI log, passing rows included: the html report is not uploaded, so the margin
      // under the bound is only readable here.
      console.log(
        `[late-font CLS] ${path} ${width}px: ${r.cls.toFixed(4)} (${r.sources.join(', ') || 'no shifts'})`,
      );
      expect(
        r.cls,
        `late-font CLS on ${path} at ${width}px; shifted: ${r.sources.join(', ') || 'none'}`,
      ).toBeLessThanOrEqual(MAX_CLS);
    });
  }
}
