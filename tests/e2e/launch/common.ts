// The common part of every launch-matrix page row (row `expected` up to EXP_VIS): D21 roles with
// hover, no overflow, no clipped heading, tap targets, text contrast, one h1, web fonts loaded, no
// third party, no console errors. Shared by launch-matrix.spec.ts and launch-fixtures.spec.ts.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { audit, checkRoles, hoverState, type Role } from './audit';

export const D21 = JSON.parse(readFileSync('docs/design/d21-expected-values.json', 'utf8')) as {
  viewports_exact: [number, number, number];
  roles: Record<string, Role>;
  fonts: { editorial: string; interface: string };
};
/** Font sizes are exact at 360/768/1280 and hold from 1280 up (d21 $comment). */
export function sizeIndex(width: number): number | null {
  const [a, b, c] = D21.viewports_exact;
  if (width >= c) return 2;
  if (width === b) return 1;
  if (width === a) return 0;
  return null;
}

export function note(text: string) {
  test.info().annotations.push({ type: 'actual', description: text });
}

/**
 * Let running CSS transitions end before computed values are read: a row that clicked or hovered
 * (submit, send-error, the book facade) otherwise reads a button mid-way between its resting and
 * hover background (base.css transition var(--dur-fast)). The state itself is not changed: focus
 * stays where the row left it; only the pointer moves off the page. Infinite animations (the ticker)
 * are not transitions and are not waited for.
 */
/** Every linked stylesheet has loaded (a synchronous read, polled from the test side), up to 10 s. */
export async function sheetsLoaded(page: Page): Promise<string> {
  const start = Date.now();
  for (;;) {
    const pending = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).filter(
          (l) => !l.sheet,
        ).length,
    );
    if (!pending) return `stylesheets in ${Date.now() - start} ms`;
    if (Date.now() - start > 10_000) return `${pending} stylesheet(s) not loaded after 10 s`;
    await page.waitForTimeout(50);
  }
}

export async function settle(page: Page): Promise<string> {
  // A row that reads styles before the stylesheet arrives (book-script-not-ready, waitUntil
  // 'commit') starts every .cta's background transition from transparent when it lands; with
  // book.js held the page is not loaded and Firefox/WebKit barely advance it (run 50347528020:
  // rgba(0, 0, 0, 0) and rgba(188, 0, 0, 0.7) after 3 s). So stylesheets first.
  const sheets = await sheetsLoaded(page);
  await page.mouse.move(0, 0);
  // Polled from the test side with synchronous reads (no promise or timer in the page), so it also
  // works with JavaScript off.
  // Counts every transition and every finite CSS animation that has not finished, including one
  // just created and still pending (WebKit, book-script-not-ready-390: an a.cta read at
  // rgba(188, 0, 0, 0.51), part-way in from transparent). The infinite ticker is never counted.
  const busy = () =>
    page.evaluate(
      () =>
        document.getAnimations().filter((a) => {
          if (a.playState === 'finished' || a.playState === 'idle') return false;
          if (a instanceof CSSTransition) return true;
          return a instanceof CSSAnimation && a.effect?.getTiming().iterations !== Infinity;
        }).length,
    );
  const start = Date.now();
  await page.waitForTimeout(50); // one style update, so a transition the row just started exists
  let n = await busy();
  while (Date.now() - start < 3000 && n > 0) {
    await page.waitForTimeout(50);
    n = await busy();
  }
  return n ? `${sheets}; ${n} animation(s) still running after 3 s` : sheets;
}

/** The common part of every page row. */
export async function common(
  page: Page,
  width: number,
  v: { thirdParty: string[]; consoleErrors: string[] },
  opts: {
    allowThirdParty?: string[];
    /** One role's hover the browser under automation does not apply, at the widths seen: engine
     *  (project name), role, widths, why. */
    hoverBlocked?: { engine: string; role: string; widths: number[]; why: string };
  } = {},
) {
  note(`settled: ${await settle(page)}`);
  // Colour reads see the end state, not a frame part-way through a transition. Firefox and WebKit
  // froze .cta's background-color transition (base.css) while book.js held the load and after the
  // native-validation submit (runs 50347528020, 50350016577), whatever we waited. Transitions only,
  // the same idea as Playwright's animations: 'disabled'; expected values are unchanged and no D21
  // check is about motion. Inserted with a synchronous DOM write, so it also works with JS off;
  // removed at the end of common(), so the rest of the row runs as the page does.
  await page.evaluate(() => {
    const st = document.createElement('style');
    st.id = 'qa-no-transitions';
    st.textContent = '*, *::before, *::after { transition: none !important; }';
    document.head.append(st);
  });
  const a = await audit(page);
  expect
    .soft(a.sw, `horizontal overflow (scrollWidth vs ${a.iw}); ${a.over.join(', ')}`)
    .toBe(a.iw);
  expect.soft(a.over, 'elements past the right edge').toEqual([]);
  expect.soft(a.h1n, 'one h1').toBe(1);
  expect.soft(a.clipped, 'clipped h1-h3').toEqual([]);
  expect.soft(a.taps, 'tap targets under 44 px').toEqual([]);
  expect.soft(a.contrast, 'text contrast failures').toEqual([]);
  for (const f of [D21.fonts.editorial, D21.fonts.interface])
    expect.soft(a.fontsLoaded, `${f} loaded`).toContain(f);
  const roles = await checkRoles(page, D21.roles, sizeIndex(width));
  expect.soft(roles.bad, 'D21 role values').toEqual([]);
  expect.soft(roles.checks, 'D21 role assertions made').toBeGreaterThan(0);
  let hovers = 0;
  for (const name of roles.hover) {
    const role = D21.roles[name];
    if (!role) continue;
    const target = page.locator(`[data-qa-hover="${name}"]`);
    if (!(await target.isVisible())) continue;
    await target.hover();
    hovers++;
    // Firefox after a native-validation submit (adv-client-validation-320/390): pointer on the
    // target, :hover false. One more real move on the target, as a user's hand makes; the note says
    // when it was needed. Expected colours are unchanged.
    if (!(await target.evaluate((el) => el.matches(':hover')))) {
      const b = await target.boundingBox();
      if (b) {
        await page.mouse.move(b.x + b.width / 2 + 1, b.y + b.height / 2 + 1);
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      }
      note(`${name}: :hover took only after a second move`);
    }
    // Up to 5 s for the hover transition; a failure reports the last value read and what is under
    // the pointer (a native popup or another element would show here).
    for (const [k, want] of [
      ['background', role.hover_background],
      ['color', role.hover_color],
    ] as const) {
      if (!want) continue;
      const start = Date.now();
      let got = '';
      let on = false;
      while (Date.now() - start < 5000) {
        got = (await hoverState(page, name))[k];
        on = await target.evaluate((el) => el.matches(':hover'));
        if (got === want && on) break;
        await page.waitForTimeout(100);
      }
      const blocked = opts.hoverBlocked;
      if (
        blocked &&
        test.info().project.name === blocked.engine &&
        name === blocked.role &&
        blocked.widths.includes(width) &&
        !on &&
        (await target.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !!e && (el === e || el.contains(e));
        }))
      ) {
        // Only this symptom: the pointer is on the target and the browser applies no :hover. A wrong
        // colour while :hover matches, or anything over the target, still fails.
        test.info().annotations.push({
          type: 'blocked',
          description: `${name} hover ${k} not checked: ${blocked.why} (read ${got}, :hover false, pointer on the target)`,
        });
        continue;
      }
      if (got !== want || !on) {
        // What is under the pointer at the target's centre, and whether it is the target itself.
        const under = await target.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (!e) return 'nothing';
          if (el === e || el.contains(e)) return 'the target';
          return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className).split(' ').slice(0, 2).join('.')}`;
        });
        expect
          .soft(`${got}, :hover ${on}`, `${name} hover ${k} (under the pointer: ${under})`)
          .toBe(`${want}, :hover true`);
      }
    }
  }
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.getElementById('qa-no-transitions')?.remove());
  const third = v.thirdParty.filter((u) => !(opts.allowThirdParty ?? []).includes(u));
  expect.soft(third, 'third-party requests').toEqual([]);
  expect.soft(v.consoleErrors, 'console errors').toEqual([]);
  note(
    `scrollWidth ${a.sw}/${a.iw}; h1 ${a.h1n}; overflow ${a.over.length}; clipped ${a.clipped.length}; ` +
      `taps<44 ${a.taps.length}; contrast fails ${a.contrast.length}; fonts ${a.fontsLoaded.join('+')} (${a.fontsWait}); ` +
      `D21 ${roles.checks} assertions, ${roles.bad.length} mismatches, ${hovers} hovers` +
      (roles.bad.length ? ` (${roles.bad.slice(0, 3).join('; ')})` : ''),
  );
}
