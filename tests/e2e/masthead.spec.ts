// SC-NAV-28 masthead behaviour: Home floats over the hero (transparent, protected, light lockup backing) and turns solid and compact
// after scrolling; interior pages are solid and sticky from the start; no layout shift, nothing hidden under the bar, visible focus.
import { expect, test, type Page } from '@playwright/test';

const bg = (page: Page) =>
  page.locator('.site-header').evaluate((el) => getComputedStyle(el).backgroundColor);
const rect = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), height: Math.round(r.height), bottom: Math.round(r.bottom) };
  });

for (const w of [390, 820, 1440]) {
  test(`Home at ${w}: bar floats over the hero, then is solid after scrolling and hides on down / returns on up (SC-NAV-43)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const hero = await rect(page, '.hc-hero');
    expect(hero.top, 'hero starts at the top of the page (no layout shift)').toBe(0);
    expect(await bg(page)).toMatch(/rgba\(0, 0, 0, 0\)|transparent/); // gradient only, no solid fill
    const gradient = await page
      .locator('.site-header')
      .evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(gradient, 'top scrim').toContain('linear-gradient');
    // SC-NAV-28-C: the lockup has no backing, border or shadow, and its letters are light over the video
    const brand = await page.locator('.site-header .brand').evaluate((el) => {
      const cs = getComputedStyle(el);
      const lk = getComputedStyle(el.querySelector('.lockup')!);
      return {
        bg: cs.backgroundColor,
        border: cs.borderTopWidth,
        shadow: cs.boxShadow,
        ink: lk.color,
      };
    });
    expect(brand.bg).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(brand.border).toBe('0px');
    expect(brand.shadow).toBe('none');
    expect(brand.ink).toBe('rgb(255, 255, 255)');
    await page.mouse.wheel(0, 900);
    await expect(page.locator('.site-header')).toHaveAttribute('data-compact', '');
    await expect
      .poll(async () => (await rect(page, '.site-header')).top, {
        message: 'hidden on a deliberate scroll down',
      })
      .toBeLessThan(0);
    await page.mouse.wheel(0, -60);
    await expect
      .poll(async () => (await rect(page, '.site-header')).top, { message: 'back on a scroll up' })
      .toBe(0);
    expect(await bg(page)).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    await page.mouse.wheel(0, -3000);
    await expect(page.locator('.site-header')).not.toHaveAttribute('data-compact', '');
  });
}

for (const w of [390, 1440])
  test(`interior page at ${w}: solid and sticky from the start, content begins below the bar`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/advertise/');
    expect(await bg(page)).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    const bar = await rect(page, '.site-header');
    const main = await rect(page, 'main');
    expect(main.top).toBeGreaterThanOrEqual(bar.bottom - 1);
    await page.mouse.wheel(0, 1200);
    await expect
      .poll(async () => (await rect(page, '.site-header')).top, { message: 'hides on scroll down' })
      .toBeLessThan(0);
    await page.mouse.wheel(0, -60);
    await expect.poll(async () => (await rect(page, '.site-header')).top).toBe(0);
  });

test('opening the phone menu over the hero makes the bar solid and readable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/?rail=static');
  await page.locator('[data-menu-toggle]').click();
  expect(await bg(page)).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  const colour = await page
    .locator('.primary-nav .pn-top', { hasText: 'Communities' })
    .evaluate((el) => getComputedStyle(el).color);
  // Readable means contrast against the now-solid bar (the pilot Home bar is navy with white links), not "not white".
  const lum = (c: string) => {
    const [r, g, b] = c
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map((v) => {
        const x = Number(v) / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [a, b] = [lum(colour), lum(await bg(page))];
  expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
});

test('anchors and keyboard focus are not hidden under the sticky bar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/advertise/#find');
  await page.waitForTimeout(400);
  const gap = await page.evaluate(
    () =>
      document.getElementById('find')!.getBoundingClientRect().top -
      document.querySelector('.site-header')!.getBoundingClientRect().bottom,
  );
  expect(gap).toBeGreaterThanOrEqual(0);
  await page.goto('/faq/');
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
  const hidden = await page.evaluate(() => {
    const e = document.activeElement as HTMLElement;
    return (
      e.getBoundingClientRect().top <
      document.querySelector('.site-header')!.getBoundingClientRect().bottom
    );
  });
  expect(hidden, 'focused control is clear of the bar').toBe(false);
});

for (const w of [390, 1440])
  test(`visible keyboard focus on the masthead controls at ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/faq/');
    let seen = 0;
    for (let i = 0; i < 14 && seen < 5; i++) {
      await page.keyboard.press('Tab');
      const r = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || !e.closest('.site-header')) return null;
        const cs = getComputedStyle(e);
        return { w: parseFloat(cs.outlineWidth), style: cs.outlineStyle, cls: e.className };
      });
      if (r) {
        seen++;
        expect(r.style, String(r.cls)).not.toBe('none');
        expect(r.w, String(r.cls)).toBeGreaterThan(0);
      }
    }
    expect(seen).toBeGreaterThanOrEqual(2);
  });

// SC-HERO-29 / SC-NAV-28-C: the headline is clear of the floating header at short windows and at the standard widths.
for (const [w, h] of [
  [1280, 540],
  [1366, 600],
  [1536, 645],
  [1920, 805],
  [1440, 900],
  [820, 900],
  [430, 932],
  [390, 844],
  [375, 667],
  [320, 640],
] as const)
  test(`Home ${w}x${h}: the headline never meets the header and the hero meets the next section`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?rail=static');
    const m = await page.evaluate(() => {
      const hd = document.querySelector('.site-header')!.getBoundingClientRect();
      const h1 = document.querySelector('.hc-hero h1')!.getBoundingClientRect();
      const hero = document.querySelector('.hc-hero')!.getBoundingClientRect();
      const next = document.querySelector('.hc-hero')!.nextElementSibling!.getBoundingClientRect();
      const lk = document.querySelector('.site-header .lockup')!.getBoundingClientRect();
      const mid = (h1.left + h1.right) / 2;
      return {
        gap: h1.top - hd.bottom,
        lockGap: h1.top - lk.bottom,
        centre: Math.abs(mid - innerWidth / 2),
        seam: Math.abs(next.top - hero.bottom),
        side: Math.max(hero.left, innerWidth - hero.right),
        overflow: document.documentElement.scrollWidth - innerWidth,
        text: (document.querySelector('.hc-hero h1') as HTMLElement).innerText,
      };
    });
    expect(m.gap, 'h1 below the header').toBeGreaterThanOrEqual(8);
    expect(m.lockGap).toBeGreaterThan(0);
    expect(m.centre, 'centred').toBeLessThanOrEqual(2);
    expect(m.seam, 'hero meets the next section').toBeLessThanOrEqual(1);
    expect(m.side, 'full bleed').toBeLessThanOrEqual(0.5);
    expect(m.overflow).toBeLessThanOrEqual(0);
    expect(m.text.replace(/\s+/g, ' ')).toBe('One City. Many Communities. Countless Stories.');
  });

test('the tagline stays on one line in the masthead from 320 to 1920 and the name carries one accent y and the tagline Ys are plain', async ({
  page,
}) => {
  for (const w of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/about/');
    const r = await page.evaluate(() => {
      const tag = document.querySelector('.site-header .tag') as HTMLElement;
      // SC-IDENTITY-01-A: one accented y in the name; the three tagline Ys take the tagline's own colour.
      const ys = [...document.querySelectorAll('.site-header .tagline-y')].map(
        (e) => getComputedStyle(e).color,
      );
      const accents = document.querySelectorAll('.site-header .brand-y').length;
      return {
        lines: Math.round(
          tag.getBoundingClientRect().height / parseFloat(getComputedStyle(tag).lineHeight),
        ),
        ys,
        accents,
        tagColour: getComputedStyle(tag).color,
      };
    });
    expect(r.lines, `one line at ${w}`).toBe(1);
    expect(r.accents).toBe(1);
    expect(r.ys).toEqual([r.tagColour, r.tagColour, r.tagColour]);
  }
});

// SC-HERO-34: the seal and name group share one centre line with the menu button (phone) or the link row (desktop).
for (const [w, h] of [
  [320, 640],
  [390, 844],
  [820, 900],
  [1280, 800],
  [1440, 900],
] as const)
  test(`seal, name and ${w < 1216 ? 'menu button' : 'links'} share a centre line at ${w}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?rail=static');
    const centres = await page.evaluate(
      (menu) => {
        const c = (s: string) => {
          const r = document.querySelector(s)!.getBoundingClientRect();
          return (r.top + r.bottom) / 2;
        };
        return [
          [...document.querySelectorAll('.site-header .lockup .seal')]
            .map((e) => e.getBoundingClientRect())
            .filter((r) => r.width > 0)
            .map((r) => (r.top + r.bottom) / 2)[0]!,
          c('.site-header .lockup .text'),
          c(menu),
        ];
      },
      w < 1216 ? '[data-menu-toggle]' : '.primary-nav .pn-top',
    );
    for (const v of centres) expect(Math.abs(v - centres[0]!)).toBeLessThanOrEqual(1);
  });

// mast1538: no intermediate stacked masthead. The horizontal mark (seal beside name and tagline) is one row at every width, the bar height never jumps across the menu to
// links transition (76em), and the mode flips exactly at 76em, also with browser text enlarged (the media query moves with the text size).
async function mastheadAt(page: Page, w: number) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto('/about/');
  await page.waitForLoadState('load');
  return page.evaluate(() => {
    const seal = document.querySelector('.site-header .seal-light, .site-header .seal-dark')!;
    const visibleSeal = [...document.querySelectorAll('.site-header .seal')].find(
      (e) => e.getBoundingClientRect().width > 0,
    )!;
    const s = visibleSeal.getBoundingClientRect();
    const name = document.querySelector('.site-header .lockup .name')!.getBoundingClientRect();
    const tag = document.querySelector('.site-header .lockup .tag')!.getBoundingClientRect();
    const menu = document.querySelector<HTMLElement>('[data-menu-toggle]')!;
    return {
      header: Math.round(document.querySelector('.site-header')!.getBoundingClientRect().height),
      sealRight: Math.round(s.right),
      sealMid: Math.round(s.top + s.height / 2),
      nameLeft: Math.round(name.left),
      nameTop: Math.round(name.top),
      tagBottom: Math.round(tag.bottom),
      menuShown: menu.getBoundingClientRect().width > 0,
      sw: document.documentElement.scrollWidth,
      iw: innerWidth,
      seal: seal.tagName,
    };
  });
}

test('masthead is one horizontal row at every width from 1100 to 1300, with no jump in bar height beyond the menu/links switch', async ({
  page,
}) => {
  let prev: Awaited<ReturnType<typeof mastheadAt>> | null = null;
  for (const w of [1100, 1151, 1152, 1180, 1215, 1216, 1217, 1250, 1300]) {
    const m = await mastheadAt(page, w);
    expect(m.nameLeft, `name beside the seal at ${w}`).toBeGreaterThanOrEqual(m.sealRight);
    expect(m.nameTop, `name not below the seal at ${w}`).toBeLessThan(m.sealMid);
    expect(
      m.tagBottom - m.nameTop,
      `mark text is the two-line name/tagline block at ${w}`,
    ).toBeLessThan(60);
    expect(m.header, `bar height at ${w}`).toBeLessThanOrEqual(110);
    expect(m.menuShown, `menu button iff below 76em at ${w}`).toBe(w < 1216);
    expect(m.sw).toBeLessThanOrEqual(m.iw);
    if (prev)
      expect(Math.abs(m.header - prev.header), `no height jump at ${w}`).toBeLessThanOrEqual(16);
    prev = m;
  }
});

test('with browser text enlarged the switch still happens at 76em of the enlarged size and the mark stays one row', async ({
  page,
  context,
}) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 24 } }); // 1.5x: 76em is then 1824 px
  for (const w of [1500, 1700, 1850, 2000]) {
    const m = await mastheadAt(page, w);
    expect(m.nameLeft, `name beside the seal at ${w}`).toBeGreaterThanOrEqual(m.sealRight - 1);
    expect(m.menuShown, `menu iff below 76em of 24 px at ${w}`).toBe(w < 1824);
    expect(m.sw).toBeLessThanOrEqual(m.iw);
  }
});
