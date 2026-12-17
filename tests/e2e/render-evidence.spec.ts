// Full-page screenshots of redesigned pages at desktop, tablet and phone widths, for owner review and
// before/after records. Runs only when RENDER_EVIDENCE=<output folder> is set; it asserts nothing visual.
import { mkdirSync } from 'node:fs';
import { test } from '@playwright/test';
import { visit } from './support';

const out = process.env['RENDER_EVIDENCE'];
const pages = (process.env['RENDER_PAGES'] ?? '/become-a-publisher/').split(',');
const widths = [1440, 820, 390];

test.skip(!out, 'set RENDER_EVIDENCE to a folder to capture screenshots');

for (const path of pages) {
  for (const width of widths) {
    test(`render ${path} at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await visit(page, path);
      await page.evaluate(async () => {
        for (const img of Array.from(document.images)) {
          img.loading = 'eager';
          await img.decode().catch(() => undefined);
        }
      });
      mkdirSync(out as string, { recursive: true });
      const name = path.replaceAll('/', '_').replace(/^_|_$/g, '') || 'home';
      await page.screenshot({ path: `${out}/${name}-${width}.png`, fullPage: true });
    });
  }
}
