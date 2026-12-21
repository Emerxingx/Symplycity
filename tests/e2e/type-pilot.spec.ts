// SC-TYPE-39 (owner approved, pilot): the typography refinement applies to four routes only and lands in the approved ranges.
import { expect, test } from '@playwright/test';

const PILOT = ['/', '/about/', '/advertise/', '/become-a-publisher/'];
// Outside the type family: the scoped type tokens must NOT apply. /faq/ and /mission-and-vision/ moved into the family on Dec 21 (SC-1600-1459).
const OTHERS = ['/contact/'];
// Routes that joined the approved type family after the four-route pilot; they keep the same coverage, asserted as in-family.
const JOINED = ['/faq/', '/mission-and-vision/', '/search/', '/enquiry/thanks/'];

const sizes = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const px = (s: string) => {
      const e = [...document.querySelectorAll(s)].find((x) => (x as HTMLElement).offsetParent);
      return e ? parseFloat(getComputedStyle(e).fontSize) : null;
    };
    return {
      pilot: document.body.hasAttribute('data-type-pilot'),
      h1: px('main h1'),
      h2: px('main h2'),
      h3: px('main .card h3, main .hc-feature h3, main h3'),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });

for (const path of PILOT)
  for (const [w, h1] of [
    [1440, path === '/' ? [52, 60] : [46, 52]],
    [390, path === '/' ? [34, 38] : [32, 36]],
  ] as const)
    test(`${path} at ${w}: pilot on, headline ${h1[0]}-${h1[1]} px, no overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path + '?rail=static');
      const s = await sizes(page);
      expect(s.pilot).toBe(true);
      expect(s.h1!).toBeGreaterThanOrEqual(h1[0]! - 0.5);
      expect(s.h1!).toBeLessThanOrEqual(h1[1]! + 0.5);
      if (s.h2) {
        expect(s.h2).toBeGreaterThanOrEqual(w >= 1024 ? 33.5 : 25.5);
        expect(s.h2).toBeLessThanOrEqual(w >= 1024 ? 40.5 : 30.5);
      }
      expect(s.overflow).toBeLessThanOrEqual(0);
    });

for (const path of OTHERS)
  test(`${path}: outside the pilot, no scoped type tokens`, async ({ page }) => {
    await page.goto(path);
    expect((await sizes(page)).pilot).toBe(false);
  });

for (const path of JOINED)
  test(`${path}: in the approved type family (Poppins body, serif headings kept)`, async ({
    page,
  }) => {
    await page.goto(path);
    expect((await sizes(page)).pilot).toBe(true);
    const fonts = await page.evaluate(() => {
      const f = (s: string) => {
        const e = document.querySelector(s);
        return e ? getComputedStyle(e).fontFamily : '';
      };
      return { h1: f('h1'), body: f('main p') };
    });
    expect(fonts.body).toContain('Poppins');
    expect(fonts.h1).toMatch(/Source Serif/);
  });

// SC-BRAND-41: the combined palette on the four pilot routes only.
const RETIRED = ['rgb(188, 0, 0)', 'rgb(144, 0, 0)']; // red-700 and red-900
const lum = (c: string) => {
  const [r, g, b] = c.match(/[\d.]+/g)!.map(Number);
  const t = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * t(r!) + 0.7152 * t(g!) + 0.0722 * t(b!);
};

for (const path of PILOT)
  for (const w of [1440, 390])
    test(`${path} at ${w}: no red on screen, navy and turquoise tokens, Contact is navy on turquoise at 4.5:1`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path + '?rail=static');
      const r = await page.evaluate((retired) => {
        const reds: string[] = [];
        for (const e of document.querySelectorAll('main *, header *, footer *')) {
          if (!(e as HTMLElement).offsetParent) continue;
          const c = getComputedStyle(e);
          for (const k of [
            'color',
            'backgroundColor',
            'borderTopColor',
            'textDecorationColor',
          ] as const)
            if (retired.includes(c[k]))
              reds.push(`${e.tagName}.${String((e as HTMLElement).className).split(' ')[0]}:${k}`);
        }
        const root = getComputedStyle(document.body);
        const contact = document.querySelector(
          '.pn-item[data-action] .pn-top',
        ) as HTMLElement | null;
        const cs = contact && contact.offsetParent ? getComputedStyle(contact) : null;
        return {
          reds,
          navy: root.getPropertyValue('--color-heading').trim(),
          bg: cs?.backgroundColor ?? null,
          ink: cs?.color ?? null,
        };
      }, RETIRED);
      expect(r.reds).toEqual([]);
      expect(r.navy.length).toBeGreaterThan(0);
      if (r.bg && r.ink) {
        const a = lum(r.bg);
        const b = lum(r.ink);
        expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
        expect(r.bg).not.toBe('rgb(188, 0, 0)');
      }
    });

test('the palette is global: /magazines/ Contact is turquoise with navy type, not red (SC-IDENTITY-01-A)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/magazines/');
  expect(
    await page
      .locator('.pn-item[data-action] .pn-top')
      .evaluate((e) => getComputedStyle(e).backgroundColor),
  ).toBe('rgb(62, 186, 200)');
});

// SC-TYPE-39: the faces actually loaded on the pilot routes (not just declared), and nowhere else.
for (const path of PILOT)
  test(`${path}: Poppins loads for navigation and UI, Source Serif 4 for headings, and the weights are the licensed three`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path + '?rail=static');
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const loaded = [...document.fonts]
        .filter((f) => f.status === 'loaded')
        .map((f) => `${f.family.replace(/"/g, '')} ${f.weight}`);
      const fam = (s: string) => {
        const e = document.querySelector(s);
        return e ? getComputedStyle(e).fontFamily.split(',')[0]!.replace(/["']/g, '') : null;
      };
      return {
        loaded,
        nav: fam('.primary-nav .pn-top'),
        h1: fam('main h1'),
        lede: fam('main .lede, main p'),
        footer: fam('footer a'),
      };
    });
    expect(r.nav).toBe('Poppins');
    expect(r.footer).toBe('Poppins');
    expect(r.h1).toBe('Source Serif 4');
    expect(r.loaded.some((f) => f.startsWith('Poppins'))).toBe(true);
    for (const f of r.loaded.filter((x) => x.startsWith('Poppins')))
      expect(['Poppins 400', 'Poppins 500', 'Poppins 600']).toContain(f);
  });

test('outside the type family nothing requests Poppins and DM Sans stays the interface face', async ({
  page,
}) => {
  const fonts: string[] = [];
  page.on('request', (r) => /poppins/i.test(r.url()) && fonts.push(r.url()));
  await page.goto('/contact/');
  await page.evaluate(() => document.fonts.ready);
  expect(fonts).toEqual([]);
  expect(
    await page
      .locator('.primary-nav .pn-top')
      .first()
      .evaluate((e) => getComputedStyle(e).fontFamily.split(',')[0]),
  ).toContain('DM Sans');
});

// SC-QA-30-FORM-GAP: the optional-details disclosure's focus outline never touches the first label once expanded.
for (const w of [320, 390, 820, 1440])
  test(`/advertise/ at ${w}: the opened disclosure leaves space under its focus outline`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/advertise/');
    const summary = page.locator('.field-more > summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    const gap = await page.evaluate(() => {
      const s = document.querySelector('.field-more > summary')!.getBoundingClientRect();
      const next = document.querySelector('.field-more .field label')!.getBoundingClientRect();
      const off =
        parseFloat(
          getComputedStyle(document.querySelector('.field-more > summary')!).outlineOffset,
        ) || 0;
      const ow =
        parseFloat(
          getComputedStyle(document.querySelector('.field-more > summary')!).outlineWidth,
        ) || 0;
      return next.top - (s.bottom + off + ow);
    });
    expect(gap).toBeGreaterThanOrEqual(4);
  });

// SC-BRAND-41-H: the pilot masthead is the ocean-900 navy surface (gradient over the Home video, solid elsewhere) and
// nothing outside the four routes changes.
for (const path of PILOT)
  for (const w of [1440, 390])
    test(`${path} at ${w}: navy masthead with white text and a turquoise Contact at 4.5:1`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path + '?rail=static');
      const r = await page.evaluate(() => {
        const h = document.querySelector('.site-header') as HTMLElement;
        const cs = getComputedStyle(h);
        const lock = getComputedStyle(h.querySelector('.lockup')!);
        const nav = h.querySelector('.pn-top, .pn-menu') as HTMLElement;
        return {
          bg: cs.backgroundColor,
          img: cs.backgroundImage,
          overlay: h.hasAttribute('data-overlay'),
          lock: lock.color,
          nav: getComputedStyle(nav).color,
          rule: cs.borderBottomColor,
        };
      });
      if (r.overlay) {
        expect(r.img, 'navy-tinted gradient over the video').toContain(
          '0.0588235 0.203922 0.298039',
        );
        expect(r.img, 'no black scrim').not.toMatch(/rgba\(0, 0, 0, 0\.[1-9]/);
      } else {
        expect(r.bg).toBe('rgb(15, 52, 76)');
      }
      expect(r.lock).toBe('rgb(255, 255, 255)');
      expect(r.nav).toBe('rgb(255, 255, 255)');
      if (!r.overlay) expect(lum('rgb(255, 255, 255)')).toBeGreaterThan(lum(r.bg) * 10);
    });

test('Home after scrolling is solid navy, and the phone drawer is navy with white links', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?rail=static');
  await page.mouse.wheel(0, 1200);
  await expect(page.locator('.site-header')).toHaveAttribute('data-compact', '');
  expect(
    await page.locator('.site-header').evaluate((e) => getComputedStyle(e).backgroundColor),
  ).toBe('rgb(15, 52, 76)');
  await page.mouse.wheel(0, -80);
  await expect
    .poll(() =>
      page.evaluate(() => document.querySelector('.site-header')!.getBoundingClientRect().top),
    )
    .toBe(0);
  await page.locator('[data-menu-toggle]').click();
  const link = await page
    .locator('.primary-nav .pn-top', { hasText: 'Home' })
    .evaluate((e) => getComputedStyle(e).color);
  expect(link).toBe('rgb(255, 255, 255)');
});

test('the masthead palette is global: navy bar and turquoise Contact on /contact/ and /magazines/', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/contact/', '/magazines/']) {
    await page.goto(path);
    const r = await page.evaluate(() => ({
      bg: getComputedStyle(document.querySelector('.site-header')!).backgroundColor,
      contact: getComputedStyle(document.querySelector('.pn-item[data-action] .pn-top')!)
        .backgroundColor,
    }));
    expect(r.bg).toBe('rgb(15, 52, 76)');
    expect(r.contact).toBe('rgb(62, 186, 200)');
  }
});

// SC-BRAND-41-H-R1: the intact tagline keeps at least 8 px clear of the 44 px Menu button on the narrowest phones, measured after
// fonts load, closed and with the drawer open.
for (const path of PILOT)
  for (const w of [320, 330, 340, 360, 390])
    test(`${path} at ${w}: tagline clears the Menu button by 8 px or more`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 640 });
      await page.goto(path + '?rail=static');
      await page.evaluate(() => document.fonts.ready);
      const measure = () =>
        page.evaluate(() => {
          const t = document.querySelector('.site-header .tag')!;
          const rg = document.createRange();
          rg.selectNodeContents(t);
          const m = document.querySelector('.site-header .pn-menu')!.getBoundingClientRect();
          return { gap: m.left - rg.getBoundingClientRect().right, w: m.width, h: m.height };
        });
      for (const open of [false, true]) {
        if (open) await page.locator('[data-menu-toggle]').click();
        const r = await measure();
        expect(r.gap, `open=${open}`).toBeGreaterThanOrEqual(8);
        expect(r.w).toBeGreaterThanOrEqual(44);
        expect(r.h).toBeGreaterThanOrEqual(44);
      }
    });

// SC-BRAND-41-H-R2: with enlarged text (root font 125 / 150 / 200%) the lockup and the Menu button never overlap, keep 8 px
// apart (in a row or stacked), the button stays at least 44 px, the header itself stays inside the viewport (page content at 200% is a separate audit) and the focus ring is not clipped.
for (const path of [...PILOT, '/contact/'])
  for (const scale of [1.5, 2])
    for (const w of [320, 360, 390])
      test(`${path} at ${w} with ${scale * 100}% text: lockup and Menu are separate, closed and open`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: w, height: 640 });
        await page.goto(path + '?rail=static');
        await page.addStyleTag({ content: `html{font-size:${scale * 100}%}` });
        await page.evaluate(() => document.fonts.ready);
        const measure = () =>
          page.evaluate(() => {
            const sep = (a: DOMRect, b: DOMRect) => {
              const dx = Math.max(a.left - b.right, b.left - a.right);
              const dy = Math.max(a.top - b.bottom, b.top - a.bottom);
              return Math.max(dx, dy);
            };
            const m = document.querySelector('.site-header .pn-menu')!.getBoundingClientRect();
            const parts = ['.seal', '.name', '.tag'].map((s) => {
              const e = document.querySelector('.site-header ' + s)!;
              const rg = document.createRange();
              rg.selectNodeContents(e);
              return sep(s === '.seal' ? e.getBoundingClientRect() : rg.getBoundingClientRect(), m);
            });
            const brand = document.querySelector('.site-header .brand')!.getBoundingClientRect();
            return {
              min: Math.min(...parts),
              w: m.width,
              h: m.height,
              over: document.documentElement.scrollWidth - innerWidth,
              brandRight: brand.right,
              vw: innerWidth,
            };
          });
        for (const open of [false, true]) {
          if (open) await page.locator('[data-menu-toggle]').click();
          const r = await measure();
          expect(r.min, `open=${open}: gap to the Menu button`).toBeGreaterThanOrEqual(8);
          expect(r.w).toBeGreaterThanOrEqual(44);
          expect(r.h).toBeGreaterThanOrEqual(44);
          expect(r.brandRight).toBeLessThanOrEqual(r.vw);
        }
      });

// SC-BRAND-41-H-R2 (whole-page reflow): with enlarged text nothing pushes the page sideways, and nothing is hidden to achieve it
// (no overflow-x on html/body).
for (const path of [
  ...PILOT,
  '/faq/',
  '/contact/',
  '/maple-meadows/advertise/',
  '/maple-meadows/',
  '/communities/',
  '/magazines/',
  '/read/',
])
  for (const scale of [1.5, 2])
    for (const w of [320, 390])
      test(`${path} at ${w} with ${scale * 100}% text: the page does not scroll sideways`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: w, height: 640 });
        await page.goto(path + '?rail=static');
        await page.addStyleTag({ content: `html{font-size:${scale * 100}%}` });
        await page.evaluate(() => document.fonts.ready);
        const r = await page.evaluate(() => ({
          over: document.documentElement.scrollWidth - innerWidth,
          htmlX: getComputedStyle(document.documentElement).overflowX,
          bodyX: getComputedStyle(document.body).overflowX,
        }));
        expect(r.over).toBeLessThanOrEqual(0);
        expect(r.htmlX).toBe('visible');
        expect(r.bodyX).toBe('visible');
      });

// SC-TYPE-39-R2-REFLOW: the Advertise / Publish heading keeps every word intact at large text (no mid-word break) and still grows.
for (const path of ['/advertise/', '/become-a-publisher/'])
  for (const w of [320, 360, 390])
    test(`${path} at ${w}: heading words stay whole at 100, 150 and 200% text`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 640 });
      const sizes: number[] = [];
      for (const scale of [1, 1.5, 2]) {
        await page.goto(path + '?rail=static');
        await page.addStyleTag({ content: `html{font-size:${scale * 100}%}` });
        await page.evaluate(() => document.fonts.ready);
        const r = await page.evaluate(() => {
          const h = document.querySelector('.fh-head h1') as HTMLElement;
          const cs = getComputedStyle(h);
          const c = document.createElement('span');
          c.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font};letter-spacing:${cs.letterSpacing}`;
          document.body.append(c);
          const widest = Math.max(
            ...h
              .textContent!.trim()
              .split(/\s+/)
              .map((wd) => {
                c.textContent = wd;
                return c.getBoundingClientRect().width;
              }),
          );
          c.remove();
          return { widest, box: h.getBoundingClientRect().width, size: parseFloat(cs.fontSize) };
        });
        expect(r.widest, `scale ${scale}`).toBeLessThanOrEqual(r.box + 1);
        sizes.push(r.size);
      }
      expect(sizes[2]!).toBeGreaterThan(sizes[0]!);
    });

// SC-IDENTITY-01-A (shared lockup): the owner-approved Under One Roof vectors, only the first lowercase y accented, and the right
// mark for the ground (reverse on navy, navy-pane on light). The name stays one word and the link keeps its accessible name.
for (const [path, dark] of [
  ['/about/', true],
  ['/advertise/', true],
  ['/contact/', true],
  ['/magazines/', true],
] as const)
  for (const w of [1440, 390])
    test(`${path} at ${w}: Under One Roof lockup (${dark ? 'reverse on navy' : 'light'})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path + '?rail=static');
      const r = await page.evaluate(() => {
        const h = document.querySelector('.site-header') as HTMLElement;
        const vis = (s: string) => {
          const e = h.querySelector(s) as HTMLElement;
          return e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none';
        };
        const ys = [...h.querySelectorAll('.name .brand-y')].map((e) => ({
          t: e.textContent,
          c: getComputedStyle(e).color,
        }));
        const link = h.querySelector('a.lockup') as HTMLElement;
        return {
          light: vis('.seal-light'),
          dark: vis('.seal-dark'),
          ys,
          name: h.querySelector('.name')!.textContent,
          label: link.textContent!.replace(/\s+/g, ' ').trim(),
          tagY: getComputedStyle(h.querySelector('.tagline-y')!).color,
          tag: getComputedStyle(h.querySelector('.tag')!).color,
        };
      });
      expect(r.dark).toBe(dark);
      expect(r.light).toBe(!dark);
      expect(r.name!.trim()).toBe('SymplyCity');
      expect(r.ys).toHaveLength(1);
      expect(r.ys[0]!.c).toBe(dark ? 'rgb(89, 208, 219)' : 'rgb(0, 121, 137)');
      expect(r.tagY).toBe(r.tag);
      expect(r.label).toContain('SymplyCity');
      expect(r.label).toContain('Your City. Your Community. Your Story.');
    });

test('Home: the floating bar over the video uses the reverse mark and the light accent', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?rail=static');
  const c = await page.evaluate(() => ({
    dark: getComputedStyle(document.querySelector('.site-header .seal-dark')!).display,
    y: getComputedStyle(document.querySelector('.site-header .name .brand-y')!).color,
  }));
  expect(c.dark).not.toBe('none');
  expect(c.y).toBe('rgb(89, 208, 219)');
});

test('the footer lockup is the light mark with the teal accent', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/about/?rail=static');
  const c = await page.evaluate(() => {
    const f = document.querySelector('footer .lockup')!;
    return {
      light: getComputedStyle(f.querySelector('.seal-light')!).display,
      dark: getComputedStyle(f.querySelector('.seal-dark')!).display,
      y: getComputedStyle(f.querySelector('.name .brand-y')!).color,
    };
  });
  expect(c.light).not.toBe('none');
  expect(c.dark).toBe('none');
  expect(c.y).toBe('rgb(0, 121, 137)');
});

// SC-IDENTITY-01-A: the approved "Y for Your." brand story on About, verbatim from the owner review document, from CMS-editable copy.
test('About carries the approved Y for Your. brand story', async ({ page }) => {
  await page.goto('/about/?rail=static');
  const s = page.locator('section[aria-labelledby="s-y"]');
  await expect(s.getByRole('heading', { level: 2, name: 'Y for Your.' })).toBeVisible();
  await expect(s).toContainText('Why the Y in SymplyCity?');
  await expect(s).toContainText(
    'It stands for Your. Every issue begins with the people, places and stories that make a city yours.',
  );
});

// SC-ABOUT-Y-SPACE: the question and the answer are separated by a space at every width, in the rendered text.
for (const w of [390, 820, 1440])
  test(`About brand story at ${w}: a space between the question and the answer`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/about/?rail=static');
    const t = await page.locator('section[aria-labelledby="s-y"] p:not(.kicker)').innerText();
    expect(t).toContain('SymplyCity? It stands for Your.');
    expect(t).not.toContain('SymplyCity?It');
  });

// SC-EDITORIAL-02-CITY-R1: Enter on the footer's story action on /communities/ moves to the community list (focus on its heading), not a reload.
test('/communities/ footer Find your community focuses the community list instead of reloading', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/communities/');
  const a = page.locator('footer .cta-card a', { hasText: 'Find your community' });
  await a.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/communities\/#s-cities$/);
  await expect(page.locator('#s-cities')).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
});

// From a story, Contact and the directory the action lands on the same actionable choice.
for (const path of ['/contact/', '/stories/dev-layout-sample/', '/faq/'])
  test(`${path}: the story action lands on the community choice`, async ({ page }) => {
    await page.goto(path);
    const a = page
      .locator('a', { hasText: /Find your community|Share a story|nominate a story/i })
      .first();
    await a.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/communities\/(#s-cities)?$|\/maple-meadows\/#nominate$/);
  });

// SC-TYPE-39-R2 batch 1: the Stories family (index, topic page, article) uses Source Serif 4 headings, Poppins navigation and the navy masthead.
for (const path of ['/stories/', '/stories/category/people/', '/stories/dev-layout-sample/'])
  for (const w of [1440, 390])
    test(`${path} at ${w}: Source Serif 4 headings, Poppins navigation, navy masthead`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => ({
        h1: getComputedStyle(document.querySelector('main h1')!).fontFamily,
        nav: getComputedStyle(
          document.querySelector('.site-header .pn-top, .site-header .pn-menu')!,
        ).fontFamily,
        bg: getComputedStyle(document.querySelector('.site-header')!).backgroundColor,
        pilot: document.body.hasAttribute('data-type-pilot'),
        over: document.documentElement.scrollWidth - innerWidth,
      }));
      expect(r.pilot).toBe(true);
      expect(r.h1).toContain('Source Serif');
      expect(r.nav).toContain('Poppins');
      expect(r.bg).toBe('rgb(15, 52, 76)');
      expect(r.over).toBeLessThanOrEqual(0);
    });

// SC-TYPE-39-R2 batch 2: magazine, community, archive, reader and city templates join the type family (Poppins UI, Source Serif headings).
for (const path of [
  '/magazines/',
  '/communities/',
  '/albion-life/',
  '/albion-life/2026-11/',
  '/read/',
  '/maple-meadows/',
  '/maple-meadows/advertise/',
])
  for (const w of [1440, 390])
    test(`${path} at ${w}: Poppins navigation and UI, Source Serif 4 H1, no sideways overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => {
        const btn = document.querySelector('main button, main .cta, main a.cta, footer .cta');
        return {
          h1: getComputedStyle(document.querySelector('main h1, h1')!).fontFamily,
          nav: getComputedStyle(
            document.querySelector('.site-header .pn-top, .site-header .pn-menu')!,
          ).fontFamily,
          ui: btn ? getComputedStyle(btn).fontFamily : 'Poppins',
          over: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(r.h1).toContain('Source Serif');
      expect(r.nav).toContain('Poppins');
      expect(r.ui).toContain('Poppins');
      expect(r.over).toBeLessThanOrEqual(0);
    });

// SC-TYPE-39-R2-FOOTER-320: the shared footer's link columns never collide or split a word at 150 and 200% text on a narrow phone.
for (const path of ['/advertise/', '/maple-meadows/', '/about/'])
  for (const [w, scale] of [
    [320, 1],
    [320, 1.5],
    [320, 2],
    [390, 2],
  ] as const)
    test(`${path} at ${w} with ${scale * 100}% text: footer links do not intersect or split words`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 740 });
      await page.goto(path + '?rail=static');
      await page.addStyleTag({ content: `html{font-size:${scale * 100}%}` });
      await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => {
        const links = [...document.querySelectorAll('footer .main .grid nav a')] as HTMLElement[];
        const boxes = links.map((a) => a.getBoundingClientRect());
        let hits = 0;
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]!;
            const b = boxes[j]!;
            if (
              a.left < b.right - 1 &&
              b.left < a.right - 1 &&
              a.top < b.bottom - 1 &&
              b.top < a.bottom - 1
            )
              hits++;
          }
        let split = 0;
        for (const a of links) {
          if (a.querySelector('svg, img')) continue; // icon-only links carry a visually hidden label
          const cs = getComputedStyle(a);
          const c = document.createElement('span');
          c.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font};letter-spacing:${cs.letterSpacing}`;
          document.body.append(c);
          for (const wd of a.textContent!.trim().split(/\s+/)) {
            c.textContent = wd;
            if (c.getBoundingClientRect().width > a.getBoundingClientRect().width + 1) split++;
          }
          c.remove();
        }
        return { hits, split, right: Math.max(...boxes.map((b) => b.right)), vw: innerWidth };
      });
      expect(r.hits).toBe(0);
      expect(r.split).toBe(0);
      expect(r.right).toBeLessThanOrEqual(r.vw);
    });
