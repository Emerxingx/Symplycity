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
import { common, note, sheetsLoaded } from './launch/common';
import { isOwnUrl } from './origin';
import { visit } from './support';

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

function findDeadline(o: unknown): string | null {
  if (!o || typeof o !== 'object') return null;
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (k === 'booking_deadline' && typeof v === 'string') return v;
    const r = findDeadline(v);
    if (r) return r;
  }
  return null;
}

async function load(page: Page, width: number, path: string) {
  await page.setViewportSize({ width, height: 900 });
  const v = await visit(page, path);
  if (v.status === 404 && !path.includes('no-such') && !path.includes('does-not-exist'))
    test.skip(true, `${path} is not in this build`);
  return v;
}

/** The header menu and the moving banner switch at 64em: those states exist below 1024 px only
 * (matrix 0c20e82 excludes them at 1024 and up, so no test is generated there). */
const NARROW = WIDTHS.filter((w) => w < 1024);

/** One test per width; the title is the matrix id without the engine. */
function rows(
  base: string,
  fn: (page: Page, width: number) => Promise<void>,
  widths: readonly number[] = WIDTHS,
) {
  for (const width of widths)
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
      inHero: !!f?.closest('.hero-grid, .advertise-hero'),
      bg: f ? getComputedStyle(f).backgroundColor : '',
    };
  });
  expect.soft(card.inHero, 'form in the hero').toBe(true);
  expect.soft(card.bg, 'form card is white').toBe('rgb(255, 255, 255)');
  // Preselected in the HTML (an error state may refill the visitor's own choice over it).
  expect
    .soft(
      await page
        .locator('select#city option[value="maple-meadows"]')
        .evaluate((o) => (o as HTMLOptionElement).defaultSelected),
      'city preselected',
    )
    .toBe(true);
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

/** The focused element, for the row's actual: tag#id.class. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const e = document.activeElement;
    return e
      ? `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className ? '.' + String(e.className).split(' ')[0] : ''}`
      : 'none';
  });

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
    // R1: the built list of editions (covers wait on Avi's Q4; PDFs are R2). Architect, matrix 0c20e82.
    check: async (page) => {
      const eds = await page.evaluate(() =>
        [...document.querySelectorAll('main section[id]')].map((s) => ({
          id: s.id,
          h2: !!s.querySelector('h2')?.textContent?.trim(),
          published: /Published:/.test(s.textContent ?? ''),
          summary: [...s.querySelectorAll('p')].some(
            (p) => !/Published:/.test(p.textContent ?? '') && !!p.textContent?.trim(),
          ),
          list: s.querySelectorAll('ul li').length,
        })),
      );
      expect.soft(eds.length, 'at least two editions').toBeGreaterThanOrEqual(2);
      for (const e of eds) {
        expect.soft(e.h2, `${e.id}: heading`).toBe(true);
        expect.soft(e.published, `${e.id}: Published line`).toBe(true);
        expect.soft(e.summary, `${e.id}: summary`).toBe(true);
        expect.soft(e.list, `${e.id}: Inside this edition list`).toBeGreaterThan(0);
      }
      await expect
        .soft(
          page.locator('main a[href="/maple-meadows/advertise/"]'),
          'How advertising works link',
        )
        .not.toHaveCount(0);
      const book = page.locator('main a.cta', { hasText: 'Book a meeting' });
      await expect
        .soft(book, 'Book a meeting (#106: was Book a Founding Partner call)')
        .toHaveCount(1);
      const href = await book
        .first()
        .getAttribute('href')
        .catch(() => null);
      if (href) expect.soft((await page.request.get(href)).status(), `${href} opens`).toBe(200);
      note(`${eds.length} editions: ${eds.map((e) => e.id).join(', ')}`);
    },
  },
  { key: 'standards', url: '/about/standards/', check: async () => {} },
  {
    key: 'a11y',
    url: '/accessibility/',
    // D21a: the site is light-only, so the statement must not claim a dark mode.
    check: async (page) => {
      expect
        .soft(await page.locator('main').innerText(), 'no dark-mode claim')
        .not.toMatch(/dark mode/i);
    },
  },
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
    // The menu control below 64em, the desktop nav from 64em (1024 px) up.
    const narrow = width < 1024;
    const summary = page.locator('header details.menu > summary');
    const desktop = page.locator('header .nav-desktop');
    if (narrow) {
      await expect.soft(summary, 'menu control below 1024').toBeVisible();
      await expect.soft(desktop, 'no desktop nav below 1024').toBeHidden();
    } else {
      await expect.soft(summary, 'no menu control from 1024').toBeHidden();
      await expect.soft(desktop, 'desktop nav from 1024').toBeVisible();
    }
    await common(page, width, v);
  });

  rows(
    `${key}-menu-open`,
    async (page, width) => {
      const v = await load(page, width, url);
      await expectPage(page);
      const summary = page.locator('header details.menu > summary');
      await expect.soft(summary, 'menu control shown').toBeVisible();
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
          // Shown links only (a link hidden at this width has no box); each listed with its height.
          const small = [...panel.querySelectorAll('a')]
            .map((a) => ({ a, h: a.getBoundingClientRect().height }))
            .filter(({ h }) => h > 0 && h < 24)
            .map(({ a, h }) => `${a.getAttribute('href')} ${h.toFixed(1)}px`);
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
        expect.soft(m.small, 'panel links under 24 px').toEqual([]);
        note(`menu open: summary ${m.summaryH}px; panel ${m.panel.length} links`);
      }
      await common(page, width, v);
    },
    NARROW,
  );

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

rows(
  'home-banner-paused',
  async (page, width) => {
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
  },
  NARROW,
);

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
    note(`focus after load: ${await focused(page)}`);
    await expect.soft(summary, 'error summary focused').toBeFocused();
    const links = await summary
      .locator('a')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect.soft(links.sort(), 'summary links to each field').toEqual(['#email', '#name']);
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
    // Close the browser's own "please fill in" bubble before the common hover checks: in Firefox
    // at 320/390 the hover on the dark band's secondary button never took while it was up. Nothing
    // else is open in this row, and focus stays on #name.
    await page.keyboard.press('Escape');
    await common(
      page,
      width,
      v,
      // BLOCKED, not passed (QA, architect agreed Dec 18; still needs a manual Firefox check or
      // Avi's waiver): adv only, 320 and 390, this one role, as seen in runs 50350016577,
      // 50352144277 and 50354317920 (cadv never showed it). The same role's hover colour is
      // checked on this row in chromium and webkit, and in firefox on every other row.
      prefix === 'adv'
        ? {
            hoverBlocked: {
              engine: 'firefox',
              role: 'button_secondary_inverse',
              widths: [320, 390],
              why: 'automation: Firefox applies no :hover after a native-validation submit',
            },
          }
        : {},
    );
  });

  rows(`${prefix}-send-error`, async (page, width) => {
    await presetSaved(page);
    const v = await load(page, width, `${url}?errors=send#lead-form`);
    await expectPage(page);
    await expect.soft(page.locator('#send-error'), 'send error shown').toBeVisible();
    note(`focus after load: ${await focused(page)}`);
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
  note(`before the early tap: ${await sheetsLoaded(page)}`);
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
