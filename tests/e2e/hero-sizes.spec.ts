// Priority 05 (85d2fed): a page hero must not download an image far larger than the box it fills. Below 64em the photo is
// height-bound by the 18rem box, so it is at most max(100vw, 27rem) wide; the browser then picks the nearest candidate for the
// device pixel ratio. This pins the selected candidate to at most 1.7x what the displayed size needs.
import { expect, test } from '@playwright/test';

const ROUTES = [
  '/stories/',
  '/albion-life/',
  '/faq/',
  '/communities/',
  '/accessibility/',
  '/book/',
];
const CASES: [number, number][] = [
  [320, 1],
  [390, 1],
  [390, 2],
  [390, 3],
  [820, 1],
  [820, 2],
];

for (const route of ROUTES)
  for (const [width, dpr] of CASES)
    test(`${route} hero at ${width} CSS px, DPR ${dpr}: image transfer matches the displayed size`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({
        viewport: { width, height: 800 },
        deviceScaleFactor: dpr,
      });
      const page = await ctx.newPage();
      await page.goto(route);
      const r = await page.evaluate(async () => {
        const img = document.querySelector<HTMLImageElement>('.ph-media img');
        if (!img) return null;
        await img.decode().catch(() => undefined);
        const box = img.getBoundingClientRect();
        // The picture is height-bound when the box is narrower than the photograph's ratio allows.
        const ratio = img.naturalWidth / img.naturalHeight;
        const shown = Math.max(box.width, box.height * ratio);
        let selected = 0;
        for (const el of Array.from(img.parentElement?.querySelectorAll('source, img') ?? [])) {
          const set = el.getAttribute('srcset') ?? '';
          for (const part of set.split(',')) {
            const [url, d] = part.trim().split(/\s+/);
            if (url && img.currentSrc.endsWith(url.split('/').pop() ?? '#') && d)
              selected = parseInt(d, 10);
          }
        }
        return { shown, selected, current: img.currentSrc.split('/').pop() };
      });
      expect(r, `${route} has a page hero image`).not.toBeNull();
      const needed = (r as { shown: number }).shown * dpr;
      const sel = (r as { selected: number }).selected;
      expect(sel, 'selected srcset width found').toBeGreaterThan(0);
      expect(sel).toBeLessThanOrEqual(Math.max(needed * 1.7, 520));
      await ctx.close();
    });
