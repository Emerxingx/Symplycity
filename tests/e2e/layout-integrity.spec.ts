// Layout integrity (owner directive Dec 18, SC-VR-01/02/03): catches pages that lose their shared stylesheet, cover rows that
// orphan a card, and forms squeezed into a sliver. Measures computed geometry on every main route from 320 to 1920 px plus
// the intermediate widths where a fixed slot first fails (1265-1280). Each route must answer 200 with a main landmark and its
// expected components, so an empty selector can never pass the wrong page. Passing is not visual approval: render and look.
import { expect, test } from '@playwright/test';

/** Route -> components that must exist on it. Routes with a form list it (the form is dev/preview only). */
const ROUTES: Record<string, string[]> = {
  '/': [],
  '/advertise/': ['.pg-channels', '#lead-form'],
  '/become-a-publisher/': ['.pg-channels', '#enquiry-form'],
  '/contact/': ['#enquiry-form'],
  '/about/': [],
  '/mission-and-vision/': [],
  '/magazines/': [],
  '/communities/': [],
  '/maple-meadows/': [],
  '/maple-meadows/advertise/': ['#lead-form'],
  '/albion-life/': [],
  '/faq/': [],
  '/stories/': [],
};
const WIDTHS = [320, 390, 768, 1024, 1265, 1271, 1272, 1280, 1440, 1920];

for (const [route, expected] of Object.entries(ROUTES)) {
  test.describe(route, () => {
    for (const w of WIDTHS) {
      test(`${w}px: styled, contained, no overflow`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: 900 });
        const res = await page.goto(route);
        expect(res?.status(), 'status').toBe(200);
        await expect(page.locator('main#main')).toHaveCount(1);
        for (const sel of expected) await expect(page.locator(sel).first(), sel).toBeAttached();
        // Stable capture: fonts loaded and every image deliberately loaded and decoded.
        await page.evaluate(async () => {
          await document.fonts.ready;
          for (const img of document.images) img.loading = 'eager';
          await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
        });
        const r = await page.evaluate(() => {
          const out: string[] = [];
          const vw = innerWidth;
          if (document.documentElement.scrollWidth > vw) out.push('horizontal overflow');
          for (const el of document.querySelectorAll('.pg-wrap')) {
            const s = getComputedStyle(el);
            if (s.maxWidth === 'none' || parseFloat(s.paddingLeft) < 8)
              out.push('.pg-wrap unstyled');
          }
          for (const el of document.querySelectorAll(
            '.pg-covers, .pg-channels, .pg-cards, .pg-tiles, .rail-track, .pub-list',
          ))
            if (getComputedStyle(el).listStyleType !== 'none') out.push(`bulleted ${el.className}`);
          // Cover rows: each cover 180-280 px wide (below 180 only on phones), and a complete, balanced grid.
          for (const row of document.querySelectorAll('.pg-covers')) {
            const imgs = [...row.querySelectorAll('img')].map((i) => i.getBoundingClientRect());
            if (imgs.some((b) => b.width > 280.5)) out.push('cover wider than 280 px');
            if (vw >= 768 && imgs.some((b) => b.width < 180))
              out.push('cover narrower than 180 px');
            const tops = [
              ...new Set(
                row.querySelectorAll('li') &&
                  [...row.querySelectorAll('li')].map((l) =>
                    Math.round(l.getBoundingClientRect().top),
                  ),
              ),
            ];
            const n = imgs.length;
            const expectedRows = vw >= 896 ? 1 : Math.ceil(n / 2);
            if (n === 4 && tops.length !== expectedRows)
              out.push(`cover rows ${tops.length}, expected ${expectedRows}`);
            for (const b of imgs) if (b.height < 1 || b.width < 1) out.push('broken cover');
            const heading = row.parentElement?.querySelector('h2')?.getBoundingClientRect();
            if (heading && Math.abs(imgs[0]!.left - heading.left) > 2)
              out.push('covers not aligned with heading');
          }
          // Headings are not pressed against the viewport edge.
          for (const h of document.querySelectorAll('main h1, main h2')) {
            const b = h.getBoundingClientRect();
            if (b.width > 0 && (b.left < 12 || b.right > vw - 12)) {
              out.push(`heading at edge: ${h.textContent?.trim().slice(0, 30)}`);
              break;
            }
          }
          for (const img of document.querySelectorAll<HTMLImageElement>('main img')) {
            if (img.getBoundingClientRect().width > vw + 1) out.push('image wider than viewport');
            if (img.complete && img.naturalWidth === 0)
              out.push(`broken image ${img.src.slice(-40)}`);
          }
          // Forms: 280-560 px wide, nothing inside wider than the form (internal overflow), and no split child squeezed.
          for (const f of document.querySelectorAll<HTMLElement>('form.sc-form')) {
            const b = f.getBoundingClientRect();
            // 560 px for every form except the Contact ink panel (736 px, SC-CONTACT-37).
            if (b.width > (f.classList.contains('is-panel') ? 736.5 : 560.5))
              out.push(`form too wide ${Math.round(b.width)}`);
            if (b.width < Math.min(280, vw - 40)) out.push(`form squeezed ${Math.round(b.width)}`);
            if (f.scrollWidth > f.clientWidth + 1)
              out.push(`form internal overflow ${f.scrollWidth}>${f.clientWidth}`);
            for (const c of f.querySelectorAll<HTMLElement>(
              'input:not([type=hidden]), select, textarea, button',
            ))
              if (c.getBoundingClientRect().right > b.right + 1 && c.offsetWidth > 5)
                out.push(`control spills ${c.id}`);
          }
          for (const s of document.querySelectorAll('.pg-split')) {
            for (const child of s.children) {
              if (child.tagName === 'SCRIPT') out.push('script is a direct child of .pg-split');
            }
            if (vw >= 1024)
              for (const child of s.children) {
                const cb = child.getBoundingClientRect();
                if (cb.width < 200) out.push(`split child squeezed ${Math.round(cb.width)}`);
              }
          }
          return out;
        });
        expect(r).toEqual([]);
      });
    }
  });
}
