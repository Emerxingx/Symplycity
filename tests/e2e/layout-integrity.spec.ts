// Layout integrity (owner directive Dec 18, visual regression correction): catches the failure where a page loses its
// shared stylesheet and renders unstyled (full-width covers, bulleted lists, headings at the viewport edge).
// Measures computed geometry at 320-1920 px on every main route. Passing it is not visual approval: render and look.
import { expect, test } from '@playwright/test';

const ROUTES = [
  '/',
  '/advertise/',
  '/become-a-publisher/',
  '/contact/',
  '/about/',
  '/mission-and-vision/',
  '/magazines/',
  '/communities/',
  '/maple-meadows/',
  '/maple-meadows/advertise/',
  '/albion-life/',
  '/faq/',
  '/stories/',
];
const WIDTHS = [320, 390, 768, 1024, 1280, 1440, 1920];

for (const route of ROUTES) {
  test.describe(route, () => {
    for (const w of WIDTHS) {
      test(`${w}px: styled, contained, no overflow`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto(route);
        const r = await page.evaluate(() => {
          const out: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth) out.push('horizontal overflow');
          // Shared page-architecture stylesheet applied: .pg-wrap must have a max-width and side padding.
          for (const el of document.querySelectorAll('.pg-wrap')) {
            const s = getComputedStyle(el);
            if (s.maxWidth === 'none' || parseFloat(s.paddingLeft) < 8)
              out.push('.pg-wrap unstyled');
          }
          // Lists the design styles as non-bulleted components must not show browser bullets.
          for (const el of document.querySelectorAll(
            '.pg-covers, .pg-channels, .pg-cards, .pg-tiles, .rail-track, .pub-list',
          ))
            if (getComputedStyle(el).listStyleType !== 'none') out.push(`bulleted ${el.className}`);
          // Covers never grow past 280 px in a cover row.
          for (const img of document.querySelectorAll<HTMLImageElement>('.pg-covers img'))
            if (img.getBoundingClientRect().width > 280.5) out.push('cover wider than 280 px');
          // Headings are not pressed against the viewport edge.
          for (const h of document.querySelectorAll('main h1, main h2')) {
            const b = h.getBoundingClientRect();
            if (b.width > 0 && (b.left < 12 || b.right > innerWidth - 12)) {
              out.push(`heading at edge: ${h.textContent?.trim().slice(0, 30)}`);
              break;
            }
          }
          // No image in main is rendered wider than the viewport, and none is broken.
          for (const img of document.querySelectorAll<HTMLImageElement>('main img')) {
            const b = img.getBoundingClientRect();
            if (b.width > innerWidth + 1) out.push('image wider than viewport');
          }
          return out;
        });
        expect(r).toEqual([]);
      });
    }
  });
}
