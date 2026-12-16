// Launch gate (LAUNCH-PLAN-DEC16 §0): every launch page and state at the six matrix widths, run in
// each engine project. Test titles are the matrix row ids without the engine suffix; the matrix
// reporter (tests/e2e/launch/matrix-reporter.ts) adds -ch, -fi or -we from the project and writes
// { id: { status, actual, evidence } } for docs/qa/symplycity/gen_matrix.py.
//
// Every row asserts the common part of its `expected` (D21 roles, no overflow, no clipped heading,
// tap targets >= 44 px, text contrast, one h1, web fonts loaded, no third party) and its page- and
// state-specific part. A row that can't be checked in this build is skipped, so it stays untested;
// a skip is never a pass. Fictional values only; the lead form is never submitted to the handler.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { audit, checkRoles, hoverState, type Role } from './launch/audit';
import { isOwnUrl } from './origin';
import { visit } from './support';

const D21 = JSON.parse(readFileSync('docs/design/d21-expected-values.json', 'utf8')) as {
  viewports_exact: [number, number, number];
  roles: Record<string, Role>;
  fonts: { editorial: string; interface: string };
};
const WIDTHS = [320, 390, 768, 1024, 1440, 1920] as const;
const LAUNCH = { tag: '@launch' };
const CITY = JSON.parse(readFileSync('src/content/cities/maple-meadows.json', 'utf8'));
const NOMINATE_HREF = '/maple-meadows/#nominate';
/** Fictional saved form values (sessionStorage 'lead-form', as lead-form.js writes them). */
const SAVED = {
  name: 'Fixture Person',
  business: 'Fixture Bakery',
  email: 'fixture@example.com',
  phone: '6045550100',
  postal: 'V2X 0A1',
  city: 'other',
  message: '',
};

/** Font sizes are exact at 360/768/1280 and hold from 1280 up (d21 $comment). */
function sizeIndex(width: number): number | null {
  const [a, b, c] = D21.viewports_exact;
  if (width >= c) return 2;
  if (width === b) return 1;
  if (width === a) return 0;
  return null;
}

function findDeadline(o: unknown): string | null {
  if (!o || typeof o !== 'object') return null;
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (k === 'booking_deadline' && typeof v === 'string') return v;
    const r = findDeadline(v);
    if (r) return r;
  }
  return null;
}

function note(text: string) {
  test.info().annotations.push({ type: 'actual', description: text });
}

/** The common part of every page row. */
async function common(
  page: Page,
  width: number,
  v: { thirdParty: string[]; consoleErrors: string[] },
  opts: { allowThirdParty?: string[] } = {},
) {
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
    if (role.hover_background)
      await expect
        .poll(async () => (await hoverState(page, name)).background, {
          message: `${name} hover background`,
        })
        .toBe(role.hover_background)
        .catch((e) => expect.soft(String(e).split('\n')[0], `${name} hover`).toBe(''));
    if (role.hover_color)
      await expect
        .poll(async () => (await hoverState(page, name)).color, { message: `${name} hover colour` })
        .toBe(role.hover_color)
        .catch((e) => expect.soft(String(e).split('\n')[0], `${name} hover`).toBe(''));
  }
  await page.mouse.move(0, 0);
  const third = v.thirdParty.filter((u) => !(opts.allowThirdParty ?? []).includes(u));
  expect.soft(third, 'third-party requests').toEqual([]);
  expect.soft(v.consoleErrors, 'console errors').toEqual([]);
  note(
    `scrollWidth ${a.sw}/${a.iw}; h1 ${a.h1n}; overflow ${a.over.length}; clipped ${a.clipped.length}; ` +
      `taps<44 ${a.taps.length}; contrast fails ${a.contrast.length}; fonts ${a.fontsLoaded.join('+')}; ` +
      `D21 ${roles.checks} assertions, ${roles.bad.length} mismatches, ${hovers} hovers` +
      (roles.bad.length ? ` (${roles.bad.slice(0, 3).join('; ')})` : ''),
  );
}

async function load(page: Page, width: number, path: string) {
  await page.setViewportSize({ width, height: 900 });
  const v = await visit(page, path);
  if (v.status === 404 && !path.includes('no-such') && !path.includes('does-not-exist'))
    test.skip(true, `${path} is not in this build`);
  return v;
}

/** One test per width; the title is the matrix id without the engine. */
function rows(base: string, fn: (page: Page, width: number) => Promise<void>) {
  for (const width of WIDTHS)
    test(`${base}-${width}`, LAUNCH, async ({ page }) => {
      test.info().annotations.push({ type: 'matrix-row', description: `${base}-${width}` });
      await fn(page, width);
    });
}

// ---------------------------------------------------------------- page-specific expectations

const homeLine = async (page: Page) => {
  const name = 'SymplyCity.com Maple Meadows, home';
  await expect
    .soft(page.locator('header').getByRole('link', { name, exact: true }), 'header city line (P13)')
    .toHaveCount(1);
};

const expectHome = async (page: Page) => {
  await expect
    .soft(page.locator('main a[href="/maple-meadows/"]').first(), 'stories link')
    .toBeVisible();
  await expect
    .soft(page.locator('main a.cta[href^="/book/"]').first(), 'Book a call button')
    .toBeVisible();
  await homeLine(page);
};

const expectCity = async (page: Page) => {
  const h = page.locator('h2#nominate');
  await expect.soft(h, 'Nominate a story heading').toHaveText(/Nominate a story/);
  const mail = await page.evaluate(() => {
    const h = document.getElementById('nominate');
    const scope = h?.closest('section') ?? h?.parentElement;
    return !!scope?.querySelector('a[href^="mailto:"]');
  });
  expect.soft(mail, 'nominate section has a mailto link').toBe(true);
  await expect
    .soft(page.locator('header a.cta.book-top'), 'Book a call header button')
    .toHaveAttribute('href', /^\/book\//);
  await homeLine(page);
};

const leadFormBasics = async (page: Page) => {
  const form = page.locator('form#lead-form');
  await expect.soft(form, 'lead form').toHaveAttribute('action', '/api/lead.php');
  await expect.soft(form.locator('select#city'), 'one city select').toHaveCount(1);
};

const expectAdv = async (page: Page) => {
  await expect
    .soft(page.locator('#find a[href="/maple-meadows/advertise/"]'), 'locator city link')
    .toHaveCount(1);
  await leadFormBasics(page);
  await expect.soft(page.locator('main'), 'Ask us (rates)').toContainText(/Ask us/i);
  const price = await page.locator('main').innerText();
  expect.soft(price.match(/\$\s?\d/g) ?? [], 'no prices').toEqual([]);
};

const expectCadv = async (page: Page) => {
  await leadFormBasics(page);
  const card = await page.evaluate(() => {
    const f = document.getElementById('lead-form');
    return {
      inHero: !!f?.closest('.advertise-hero, .hero, .block-hero'),
      bg: f ? getComputedStyle(f).backgroundColor : '',
    };
  });
  expect.soft(card.inHero, 'form in the hero').toBe(true);
  expect.soft(card.bg, 'form card is white').toBe('rgb(255, 255, 255)');
  await expect.soft(page.locator('select#city'), 'city preselected').toHaveValue('maple-meadows');
  const deadline = findDeadline(CITY);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver' }).format(
    new Date(),
  );
  const open = !!deadline && today <= deadline;
  await expect
    .soft(
      page.locator('.key-date', { hasText: 'Book by' }),
      `Book by shown while open (${deadline})`,
    )
    .toHaveCount(open ? 1 : 0);
  note(`booking deadline ${deadline}, today ${today}: ${open ? 'open' : 'closed'}`);
};

const presetSaved = (page: Page) =>
  page.addInitScript((saved) => {
    try {
      sessionStorage.setItem('lead-form', JSON.stringify(saved));
    } catch {
      /* storage off */
    }
  }, SAVED);

const fieldsEmpty = async (page: Page) => {
  for (const n of ['name', 'business', 'email'])
    await expect
      .soft(page.locator(`#${n}`), `${n} not refilled without an error return`)
      .toHaveValue('');
};

const fieldsRefilled = async (page: Page) => {
  for (const n of ['name', 'business', 'email'] as const)
    await expect
      .soft(page.locator(`#${n}`), `${n} refilled from sessionStorage`)
      .toHaveValue(SAVED[n]);
};

// ---------------------------------------------------------------- the pages

type Page_ = { key: string; url: string; check: (page: Page) => Promise<void> };
const SIMPLE: Page_[] = [
  { key: 'about-default', url: '/about/', check: async () => {} },
  {
    key: 'contact-default',
    url: '/contact/',
    check: async (page) => {
      for (const [sel, what] of [
        ['a[href^="tel:"]', 'phone'],
        ['a[href^="mailto:"]', 'email'],
        ['a[href^="/book/"]', 'book'],
        [`a[href="${NOMINATE_HREF}"]`, 'nominate'],
      ])
        expect.soft(await page.locator(`main ${sel}`).count(), `${what} link`).toBeGreaterThan(0);
    },
  },
  {
    key: 'albion-default',
    url: '/albion-life/',
    check: async (page) => {
      await expect.soft(page.locator('.cover-tile').first(), 'cover tiles').toBeVisible();
      const pdfs = await page
        .locator('main a[href$=".pdf"]')
        .evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
      expect.soft(pdfs.length, 'edition PDF links').toBeGreaterThan(0);
      for (const href of pdfs) {
        const r = await page.request.get(href);
        expect.soft(r.status(), `${href} opens`).toBe(200);
        expect.soft(r.headers()['content-type'] ?? '', `${href} is a PDF`).toContain('pdf');
      }
    },
  },
  { key: 'standards', url: '/about/standards/', check: async () => {} },
  { key: 'a11y', url: '/accessibility/', check: async () => {} },
  { key: 'links', url: '/links/', check: async () => {} },
];

for (const p of SIMPLE)
  rows(p.key, async (page, width) => {
    const v = await load(page, width, p.url);
    expect.soft(v.status, 'status').toBe(200);
    await p.check(page);
    await common(page, width, v);
  });

for (const [key, url] of [
  ['404a-not', '/this-page-does-not-exist/'],
  ['404b-not', '/maple-meadows/no-such-story/'],
] as const)
  rows(key, async (page, width) => {
    const v = await load(page, width, url);
    expect.soft(v.status, 'real 404 status').toBe(404);
    if (key === '404a-not') {
      const help = await page
        .locator('main a')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect.soft(help, 'help links include Home').toContain('/');
      expect.soft(help.length, 'help links').toBeGreaterThanOrEqual(2);
    }
    // A 404 is a console error in every engine (the document's own status), not a page fault.
    await common(page, width, {
      ...v,
      consoleErrors: v.consoleErrors.filter((e) => !/404/.test(e)),
    });
  });

// Home and city: default, menu-open, reduced motion; home banner paused; city #nominate.
for (const [key, url, expectPage] of [
  ['home', '/', expectHome],
  ['city', '/maple-meadows/', expectCity],
] as const) {
  rows(`${key}-default`, async (page, width) => {
    const v = await load(page, width, url);
    await expectPage(page);
    await common(page, width, v);
  });

  rows(`${key}-menu-open`, async (page, width) => {
    const v = await load(page, width, url);
    await expectPage(page);
    const summary = page.locator('header details.menu > summary');
    if (await summary.isVisible()) {
      await summary.click();
      await expect
        .soft(page.locator('header details.menu'), 'menu open')
        .toHaveAttribute('open', '');
      const m = await page.evaluate(() => {
        const s = document.querySelector('header details.menu > summary')!;
        const panel = document.querySelector('header .menu-panel')!;
        const r = panel.getBoundingClientRect();
        const hrefs = (q: string) =>
          [...document.querySelectorAll(q)].map((a) => a.getAttribute('href') ?? '');
        const small = [...panel.querySelectorAll('a')].filter(
          (a) => a.getBoundingClientRect().height < 24,
        ).length;
        return {
          summaryH: s.getBoundingClientRect().height,
          name: s.textContent?.trim() ?? '',
          fits: r.left >= -0.5 && r.right <= document.documentElement.clientWidth + 0.5,
          panel: hrefs('header .menu-panel a'),
          desktop: hrefs('header .nav-desktop a, header a.cta.book-top'),
          small,
        };
      });
      expect.soft(m.summaryH, 'Menu summary height').toBeGreaterThanOrEqual(44);
      expect.soft(m.name, 'summary named Menu').toContain('Menu');
      expect.soft(m.fits, 'panel fits the width').toBe(true);
      for (const h of m.desktop) expect.soft(m.panel, `panel has ${h}`).toContain(h);
      expect.soft(m.small, 'panel links under 24 px').toBe(0);
      note(`menu open: summary ${m.summaryH}px; panel ${m.panel.length} links`);
    } else {
      await expect.soft(page.locator('header .nav-desktop'), 'desktop nav instead').toBeVisible();
      note('no menu control at this width: desktop nav shown (state does not apply)');
    }
    await common(page, width, v);
  });

  rows(`${key}-reduced-motion`, async (page, width) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const v = await load(page, width, url);
    await expectPage(page);
    const motion = await page.evaluate(() => ({
      running: document
        .getAnimations()
        .filter((a) => a.playState === 'running')
        .map((a) => (a as CSSAnimation).animationName ?? 'animation'),
      smooth: getComputedStyle(document.documentElement).scrollBehavior === 'smooth',
    }));
    expect.soft(motion.running, 'running animations under reduced motion').toEqual([]);
    expect.soft(motion.smooth, 'smooth scrolling under reduced motion').toBe(false);
    expect
      .soft(await page.locator('aside[aria-label] label:visible').count(), 'no pause control shown')
      .toBe(0);
    await common(page, width, v);
  });
}

rows('home-banner-paused', async (page, width) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const v = await load(page, width, '/');
  await expectHome(page);
  const banner = page.locator('aside[aria-label]').first();
  await expect.soft(banner, 'running banner').toBeVisible();
  const anim = () =>
    banner
      .locator('a')
      .first()
      .evaluate((a) => getComputedStyle(a.parentElement!).animationName);
  const label = banner.locator('label').first();
  if (await label.isVisible()) {
    await label.click();
    expect.soft(await anim(), 'paused').toBe('none');
    const box = await label.boundingBox();
    expect
      .soft(Math.min(box?.width ?? 0, box?.height ?? 0), 'pause target')
      .toBeGreaterThanOrEqual(44);
    note('banner paused with its visible control');
  } else {
    expect.soft(await anim(), 'no motion without a pause control').toBe('none');
    note('banner does not move at this width; no pause control');
  }
  await common(page, width, v);
});

rows('city-nominate', async (page, width) => {
  const v = await load(page, width, NOMINATE_HREF);
  await expectCity(page);
  await page.waitForFunction(() => location.hash === '#nominate');
  const at = await page.evaluate(() => {
    const h = document.getElementById('nominate')!;
    const r = h.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + Math.min(r.width / 2, 40), r.top + r.height / 2);
    return {
      top: r.top,
      inView: r.top >= 0 && r.bottom <= innerHeight,
      onTop: !!top && h.contains(top),
    };
  });
  expect.soft(at.inView, 'Nominate heading in view after the jump').toBe(true);
  expect.soft(at.onTop, 'not under the header').toBe(true);
  note(`#nominate top at ${Math.round(at.top)} px`);
  await common(page, width, v);
});

// Advertise, national and city. The handler is never called: any POST to it is aborted and fails.
for (const [prefix, url, expectPage] of [
  ['adv', '/advertise/', expectAdv],
  ['cadv', '/maple-meadows/advertise/', expectCadv],
] as const) {
  rows(`${prefix}-default`, async (page, width) => {
    await presetSaved(page);
    const v = await load(page, width, url);
    await expectPage(page);
    await fieldsEmpty(page);
    await common(page, width, v);
  });

  rows(`${prefix}-validation-errors`, async (page, width) => {
    await presetSaved(page);
    const v = await load(page, width, `${url}?errors=name,email-format#lead-form`);
    await expectPage(page);
    const summary = page.locator('#lead-errors');
    await expect.soft(summary, 'error summary shown').toBeVisible();
    await expect.soft(summary, 'error summary focused').toBeFocused();
    await expect
      .soft(summary.locator('a'), 'summary links to each field')
      .toHaveAttribute('href', /^#(name|email)$/);
    expect.soft(await summary.locator('a').count(), 'two summary links').toBe(2);
    for (const n of ['name', 'email']) {
      await expect
        .soft(page.locator(`#${n}`), `${n} invalid`)
        .toHaveAttribute('aria-invalid', 'true');
      await expect.soft(page.locator(`#${n}-error`), `${n} message`).toBeVisible();
    }
    await fieldsRefilled(page);
    await common(page, width, v);
  });

  rows(`${prefix}-client-validation`, async (page, width) => {
    let posted = false;
    await page.route('**/api/lead.php', (r) => {
      posted = true;
      return r.abort();
    });
    const v = await load(page, width, url);
    await expectPage(page);
    await page.locator('#lead-form button[type="submit"]').click();
    await page.waitForTimeout(300);
    expect.soft(posted, 'nothing sent while required fields are empty').toBe(false);
    const state = await page.evaluate(() => ({
      valid: (document.getElementById('lead-form') as HTMLFormElement).checkValidity(),
      focus: document.activeElement?.id ?? '',
    }));
    expect.soft(state.valid, 'form invalid').toBe(false);
    expect.soft(state.focus, 'focus on the first invalid field').toBe('name');
    note(`client validation: native constraint validation, focus #${state.focus}`);
    await common(page, width, v);
  });

  rows(`${prefix}-send-error`, async (page, width) => {
    await presetSaved(page);
    const v = await load(page, width, `${url}?errors=send#lead-form`);
    await expectPage(page);
    await expect.soft(page.locator('#send-error'), 'send error shown').toBeVisible();
    await expect.soft(page.locator('#send-error'), 'send error focused').toBeFocused();
    await expect
      .soft(page.locator('#send-error a[href^="mailto:"]'), 'email fallback')
      .toHaveCount(1);
    await fieldsRefilled(page);
    await common(page, width, v);
  });

  test.describe(`${prefix} without JavaScript`, () => {
    test.use({ javaScriptEnabled: false });
    rows(`${prefix}-noscript`, async (page, width) => {
      const v = await load(page, width, url);
      await expectPage(page);
      await expect.soft(page.locator('#lead-form'), 'form works without JS').toBeVisible();
      await expect.soft(page.locator('#lead-errors'), 'no empty error summary').toBeHidden();
      await fieldsEmpty(page);
      await common(page, width, v);
    });
  });
}

rows('adv-no-match', async (page, width) => {
  const v = await load(page, width, '/advertise/');
  await expectAdv(page);
  await page.locator('#find a[href="#lead-form"]').click();
  await page.waitForFunction(() => location.hash === '#lead-form');
  await expect
    .soft(page.locator('select#city option[value="other"]'), 'Other option')
    .toHaveCount(1);
  await page.locator('select#city').selectOption('other');
  await expect.soft(page.locator('select#city'), 'city Other').toHaveValue('other');
  await fieldsEmpty(page);
  await common(page, width, v);
});

// Thanks pages: noindex, and the saved form values are cleared.
for (const [key, url] of [
  ['thx-default', '/advertise/thanks/'],
  ['cthx-default', '/maple-meadows/advertise/thanks/'],
] as const)
  rows(key, async (page, width) => {
    await presetSaved(page);
    const v = await load(page, width, url);
    await expect
      .soft(page.locator('meta[name="robots"]'), 'noindex')
      .toHaveAttribute('content', /noindex/);
    const left = await page.evaluate(() => sessionStorage.getItem('lead-form'));
    expect.soft(left, 'stored form values cleared').toBeNull();
    await common(page, width, v);
  });

// /book/ (D22/D24): no third party before the click; fallback link above the box.
const BOOK = '/book/';
const fallbackAbove = async (page: Page) => {
  const f = await page.evaluate(() => {
    const p = document.querySelector('p.fallback');
    const box = document.getElementById('booking-frame') ?? document.querySelector('.booking');
    return {
      link: !!p?.querySelector('a[href^="https://calendly.com/"]'),
      // Without JS the box isn't shown (booking-noscript.css), so there is nothing to be above.
      above:
        !!p &&
        (!box ||
          box.getBoundingClientRect().height === 0 ||
          p.getBoundingClientRect().top < box.getBoundingClientRect().top),
    };
  });
  expect.soft(f.link, 'fallback booking link').toBe(true);
  expect.soft(f.above, 'fallback link above the box').toBe(true);
};
const stubCalendly = (page: Page) =>
  page.route(
    (u) => !isOwnUrl(u.href) && u.protocol !== 'data:',
    (route) =>
      new URL(route.request().url()).hostname === 'calendly.com'
        ? route.fulfill({
            status: 200,
            contentType: 'text/html',
            body: '<!doctype html><title>stub</title>',
          })
        : route.abort(),
  );

rows('book-facade', async (page, width) => {
  await stubCalendly(page);
  const v = await load(page, width, BOOK);
  await expect.soft(page.locator('iframe'), 'no frame before the click').toHaveCount(0);
  await expect.soft(page.locator('#booking-frame button'), 'Show the calendar ready').toBeEnabled();
  await fallbackAbove(page);
  await common(page, width, v);
});

rows('book-calendar', async (page, width) => {
  await stubCalendly(page);
  const v = await load(page, width, BOOK);
  const src = await page.locator('#booking-frame').getAttribute('data-src');
  await fallbackAbove(page);
  await page.locator('#booking-frame button').click();
  const frame = page.locator('iframe.booking-iframe');
  await expect.soft(frame, 'one frame after the click').toHaveCount(1);
  await expect.soft(frame, 'frame title').toHaveAttribute('title', /.+/);
  await expect.soft(frame, 'focus moves to the frame').toBeFocused();
  await expect
    .soft(page.locator('p.fallback a[href^="https://calendly.com/"]'), 'fallback kept')
    .toHaveCount(1);
  note(
    'Calendly answered by a stub: the frame and page around it are checked, not Calendly content',
  );
  await common(page, width, v, { allowThirdParty: src ? [src] : [] });
});

rows('book-script-not-ready', async (page, width) => {
  await page.setViewportSize({ width, height: 900 });
  await stubCalendly(page);
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/js/book.js', async (route) => {
    await held;
    await route.continue();
  });
  const third: string[] = [];
  page.on('request', (r) => {
    if (!isOwnUrl(r.url()) && !r.url().startsWith('data:')) third.push(r.url());
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BOOK, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.readyState !== 'loading');
  const button = page.locator('#booking-frame button');
  await expect.soft(button, 'button disabled until book.js runs').toBeDisabled();
  await button.click({ force: true });
  await fallbackAbove(page);
  await common(page, width, { thirdParty: third, consoleErrors: errors });
  release();
  await page.waitForLoadState('load');
  await expect.soft(button, 'enabled once ready').toBeEnabled();
  await expect.soft(page.locator('iframe'), 'early tap did nothing').toHaveCount(0);
});

test.describe('book without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  rows('book-noscript', async (page, width) => {
    const v = await load(page, width, BOOK);
    await expect.soft(page.locator('iframe'), 'no frame').toHaveCount(0);
    await expect.soft(page.locator('#booking-frame button'), 'no dead button').toBeHidden();
    await expect
      .soft(page.locator('p.fallback a[href^="https://calendly.com/"]'), 'fallback books')
      .toBeVisible();
    await fallbackAbove(page);
    await common(page, width, v);
  });
});
