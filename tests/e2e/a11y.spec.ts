// L4 accessibility (HANDOFF §8.8): axe on every page at 320/360/768/1024/1440 px in light and
// dark, plus forced-colors and reduced-motion runs, reflow at 320 px and the keyboard path.
// Pass = 0 serious or critical axe violations (Appendix D); moderate/minor are listed as
// annotations in the report.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { urls, visit, VIEWPORTS } from './support';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function axe(page: Page, label: string, disable: string[] = []) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(TAGS)
    .disableRules(disable)
    .analyze();
  const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  for (const v of violations.filter((x) => !blocking.includes(x))) {
    test.info().annotations.push({ type: `axe ${v.impact}`, description: `${label}: ${v.id}` });
  }
  const summary = blocking.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(summary, `axe serious/critical on ${label}`).toEqual([]);
}

for (const row of urls.pages) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`axe ${row.path} ${scheme} at ${VIEWPORTS.join('/')}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await visit(page, row.path);
      // One load, then resize: media queries re-apply without a new navigation.
      for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 900 });
        await axe(page, `${row.path} ${scheme} ${width}px`);
      }
    });
  }

  test(`axe ${row.path} forced-colors`, async ({ page, browserName }) => {
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 360, height: 900 });
    await visit(page, row.path);
    // Never a vacuous pass: where the engine can't emulate forced colours the run is skipped (and
    // reported as skipped), and in Chromium, where it can, the emulation must have taken effect.
    const forced = await page.evaluate(() => matchMedia('(forced-colors: active)').matches);
    test.skip(
      !forced && browserName !== 'chromium',
      `${browserName} can't emulate forced colours in Playwright`,
    );
    expect(forced, 'forced-colors emulation took effect').toBe(true);
    // Under forced colours the system palette replaces author colours, so axe's colour-contrast
    // maths (read from author styles) no longer describes what is drawn: skip that one rule here.
    await axe(page, `${row.path} forced-colors`, ['color-contrast']);
  });

  test(`reflow ${row.path} at 320 px (1.4.10)`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await visit(page, row.path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, 'horizontal scroll in CSS px').toBeLessThanOrEqual(0);
  });

  test(`keyboard path ${row.path}: focus visible and in view`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await visit(page, row.path);
    const count = await page
      .locator('a[href], button, input, select, textarea, summary, [tabindex="0"]')
      .count();
    const seen = new Set<string>();
    for (let i = 0; i < count + 1; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(async () => {
        const focused = document.activeElement as HTMLElement | null;
        if (!focused || focused === document.body) return null;
        // A visually hidden control (the banner's pause checkbox) shows its focus on its label.
        const t0 = performance.now();
        const box = focused.getBoundingClientRect();
        const label = (focused as HTMLInputElement).labels?.[0];
        const el = label && (box.width <= 1 || box.height <= 1) ? label : focused;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const ring =
          (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) ||
          cs.boxShadow !== 'none';
        // WebKit scrolls a newly focused element into view at its next rendering update, not
        // synchronously as Chromium does: re-measure for up to 1 s (the requirement is unchanged).
        let box2 = r;
        let waited = 0;
        const inside = (b: DOMRect) =>
          b.bottom > 0 && b.top < innerHeight && b.width > 0 && b.height > 0;
        while (!inside(box2) && waited < 1000) {
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 16)));
          waited = Math.round(performance.now() - t0);
          box2 = el.getBoundingClientRect();
        }
        const inView = inside(box2);
        // Not obscured (2.4.11): the element itself is on top at its centre.
        const top = document.elementFromPoint(
          box2.left + box2.width / 2,
          box2.top + box2.height / 2,
        );
        const covered =
          !!top && top !== el && !el.contains(top) && !top.contains(el) && top !== focused;
        const where = `top ${Math.round(box2.top)} of ${innerHeight}, scrollY ${Math.round(scrollY)}, waited ${waited} ms`;
        return { key: focused.outerHTML.slice(0, 80), ring, inView, covered, where };
      });
      if (!info || seen.has(info.key)) break;
      seen.add(info.key);
      expect.soft(info.ring, `focus ring on ${info.key}`).toBe(true);
      expect.soft(info.inView, `focused element in view: ${info.key} (${info.where})`).toBe(true);
      expect.soft(info.covered, `focused element not covered: ${info.key}`).toBe(false);
    }
    expect(seen.size, 'something is focusable').toBeGreaterThan(0);
  });
}

// Banner rules: ux-spec 06 §3 and 07 D10 (the PR #20 behaviour is canonical). The banner moves on
// phones; checks run at 360 px, where it has to move and still be readable.
const PHONE = { width: 360, height: 740 };
const animation = (page: Page) =>
  page
    .locator('aside[aria-label] a')
    .first()
    .evaluate((el) => getComputedStyle(el.parentElement!).animationName);

test('running banner moves, and a visible control stops it (2.2.2)', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '/');
  expect(await animation(page)).not.toBe('none');
  // The label is the visible control (the checkbox itself may be visually hidden).
  const pause = page.locator('aside[aria-label] label').first();
  await expect(pause).toBeVisible();
  await expect(pause).toHaveText(/pause/i);
  await pause.click();
  expect(await animation(page)).toBe('none');
});

test('running banner stops on link focus', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '/');
  await page.locator('aside[aria-label] a').first().focus();
  expect(await animation(page)).toBe('none');
});

test('running banner pause target is at least 44 px (spec 06 §3)', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '/');
  const label = page.locator('aside[aria-label] label').first();
  const box = (await label.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
});

test('running banner text slot is readable on a phone (architect, M3 review)', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '/');
  const slot = (await page
    .locator('aside[aria-label] a')
    .first()
    .evaluate((a) => {
      return a.closest('aside')!.querySelector('.ticker-window, a')!.getBoundingClientRect().width;
    })) as number;
  expect(slot, 'visible text width at 360 px').toBeGreaterThanOrEqual(280);
});

test('running banner never moves under reduced motion; no pause control', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '/');
  expect(await animation(page)).toBe('none');
  const banner = page.locator('aside[aria-label]').first();
  await expect(banner.locator('input[type="checkbox"]')).toBeHidden();
  await expect(banner.locator('label')).toBeHidden();
});
