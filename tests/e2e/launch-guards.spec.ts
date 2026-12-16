// Launch gate, part 2: the journeys (in-site legs, by link and by keyboard) in every engine, and the
// build-wide rows that exist once in the matrix (D7 guards, brand tagline, footer links, /links/, og),
// which run in Chromium only. Row ids as in launch-matrix.spec.ts: journeys get -ch/-fi/-we from the
// matrix reporter; matrix-row-exact ids are written as they are.
//
// A row whose expectation has a part this build can't show (a two-city fixture, a page not built
// yet) is checked as far as it goes: a failure there is a real FAIL, but if the rest passes the row
// is skipped, so it stays untested rather than passing on half its expectation.
import { expect, test, type Page } from '@playwright/test';
import { urls, visit } from './support';

const LAUNCH = { tag: '@launch' };
const NOMINATE_HREF = '/maple-meadows/#nominate';
/** Pages noindex in every build (urls.json; support.ts doesn't type this key). */
const NOINDEX = (urls as unknown as { noindex: string[] }).noindex;
const ALL_PATHS = [...urls.pages.map((p) => p.path), ...NOINDEX, ...urls.notFound];

function note(text: string) {
  test.info().annotations.push({ type: 'actual', description: text });
}

function exact(id: string, fn: (page: Page) => Promise<void>) {
  test(id, LAUNCH, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'build-wide row: Chromium only in the matrix');
    test.info().annotations.push({ type: 'matrix-row-exact', description: id });
    await fn(page);
  });
}

const built = async (page: Page, path: string) =>
  (await page.request.get(path, { maxRedirects: 0 })).status() === 200;

/**
 * Reach the first element matching `selector` with the Tab key, opening the header menu with Enter
 * when the target is inside it, then activate it with Enter. Returns false if Tab never reaches it.
 */
async function keyboardFollow(page: Page, selector: string): Promise<boolean> {
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate((sel) => {
      const el = document.activeElement;
      if (!el || el === document.body) return 'none';
      if (el.matches(sel)) return 'hit';
      const menu = el.closest('details.menu');
      const all = [...document.querySelectorAll(sel)];
      const shownOutside = all.some(
        (a) => !menu?.contains(a) && a.getBoundingClientRect().height > 0,
      );
      if (
        el.tagName === 'SUMMARY' &&
        menu &&
        !(menu as HTMLDetailsElement).open &&
        all.some((a) => menu.contains(a)) &&
        !shownOutside
      )
        return 'menu';
      return 'other';
    }, selector);
    if (at === 'hit') {
      // Wait for the navigation itself: waitForLoadState resolves at once on the page already loaded.
      const before = page.url();
      const where = await page.evaluate(() => {
        const a = document.activeElement as HTMLAnchorElement;
        const box = a.closest('.menu-panel')
          ? 'menu'
          : a.closest('header')
            ? 'header'
            : a.closest('main')
              ? 'main'
              : 'footer';
        return `${a.getAttribute('href')} in ${box}`;
      });
      await page.keyboard.press('Enter');
      await page.waitForURL((u) => u.href !== before, { timeout: 10_000 }).catch(() => {});
      await page.waitForLoadState('load');
      note(`Enter on ${where} → ${new URL(page.url()).pathname}`);
      return true;
    }
    if (at === 'menu') await page.keyboard.press('Enter');
  }
  return false;
}

/** A visible link matching `selector` (header nav at wide widths, menu panel at narrow ones). */
const visibleLink = (page: Page, selector: string) =>
  page.evaluate((sel) => {
    const v = [...document.querySelectorAll(sel)].find((a) => a.getBoundingClientRect().height > 0);
    if (v) return `a[href="${v.getAttribute('href')}"]`;
    return document.querySelector(sel) ? sel : null;
  }, selector);

async function leg(page: Page, from: string, selector: string, want: RegExp, label: string) {
  await visit(page, from);
  const sel = await visibleLink(page, selector);
  expect.soft(sel, `${label}: a link on ${from}`).not.toBeNull();
  if (!sel) return false;
  const ok = await keyboardFollow(page, `header ${sel}, main ${sel}, footer ${sel}`);
  expect.soft(ok, `${label}: reachable by keyboard on ${from}`).toBe(true);
  expect
    .soft(new URL(page.url()).pathname + new URL(page.url()).hash, `${label}: destination`)
    .toMatch(want);
  return ok;
}

const cityLine = (page: Page) =>
  expect
    .soft(
      page.locator('header').getByRole('link', { name: 'SymplyCity.com Maple Meadows, home' }),
      'city context in the header',
    )
    .toHaveCount(1);

// ---------------------------------------------------------------- journeys, every engine

for (const width of [390, 1440]) {
  test(`j-reader-${width}`, LAUNCH, async ({ page }) => {
    test.info().annotations.push({ type: 'matrix-row', description: `j-reader-${width}` });
    await page.setViewportSize({ width, height: 900 });
    await leg(page, '/', 'a[href="/maple-meadows/"]', /^\/maple-meadows\/$/, 'Stories');
    await cityLine(page);
    await leg(page, '/maple-meadows/', 'a[href="/albion-life/"]', /^\/albion-life\/$/, 'Magazines');
    await cityLine(page);
    // R1 ends the journey at the edition list (PDFs are R2; architect, matrix 0c20e82).
    const editions = await page.locator('main section[id] h2').count();
    expect.soft(editions, 'the edition list on /albion-life/').toBeGreaterThanOrEqual(2);
    note(`home → Stories → Magazines (${editions} editions) by keyboard at ${width}px`);
  });

  test(`j-advertiser-${width}`, LAUNCH, async ({ page }) => {
    test.info().annotations.push({ type: 'matrix-row', description: `j-advertiser-${width}` });
    await page.setViewportSize({ width, height: 900 });
    await leg(page, '/about/', 'a[href="/advertise/"]', /^\/advertise\/$/, 'Advertise');
    await leg(
      page,
      '/advertise/',
      '#find a[href="/maple-meadows/advertise/"]',
      /^\/maple-meadows\/advertise\/$/,
      'locator → city advertise',
    );
    await cityLine(page);
    let posted = false;
    await page.route('**/api/lead.php', (r) => {
      posted = true;
      return r.abort();
    });
    await page.locator('#lead-form button[type="submit"]').click();
    await page.waitForTimeout(300);
    expect.soft(posted, 'nothing sent with required fields empty').toBe(false);
    const focus = await page.evaluate(() => document.activeElement?.id ?? '');
    expect.soft(focus, 'focus moves to the first invalid field').toBe('name');
    note(
      `about → Advertise → locator → city advertise → validation (focus #${focus}) at ${width}px`,
    );
  });

  test(`j-nominate-${width}`, LAUNCH, async ({ page }) => {
    test.info().annotations.push({ type: 'matrix-row', description: `j-nominate-${width}` });
    await page.setViewportSize({ width, height: 900 });
    await leg(page, '/', `a[href="${NOMINATE_HREF}"]`, /^\/maple-meadows\/#nominate$/, 'Nominate');
    await expect.soft(page.locator('h2#nominate'), 'nominate section').toBeVisible();
    const mail = await page.evaluate(
      () =>
        !!document.getElementById('nominate')?.parentElement?.querySelector('a[href^="mailto:"]'),
    );
    expect.soft(mail, 'mailto in the nominate section').toBe(true);
    await cityLine(page);
    note('in-site leg only: /nominate/ (302) is the staging curl rows nominate and nominate-q');
  });
}

// ---------------------------------------------------------------- build-wide rows, Chromium

/** Visit every built page and collect what a guard needs. */
async function eachPage<T>(page: Page, fn: (path: string) => Promise<T>, paths = ALL_PATHS) {
  const out: [string, T][] = [];
  for (const path of paths) {
    await visit(page, path);
    out.push([path, await fn(path)]);
  }
  return out;
}

exact('d7-01', async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const live = await built(page, '/become-a-publisher/');
  const found = await eachPage(page, () =>
    page.evaluate(() => ({
      header: document.querySelectorAll('header a[href^="/become-a-publisher"]').length,
      footer: document.querySelectorAll('footer a[href^="/become-a-publisher"]').length,
    })),
  );
  for (const [path, f] of found) {
    expect.soft(f.header, `${path}: header never links become-a-publisher`).toBe(0);
    expect
      .soft(f.footer, `${path}: footer links it ${live ? 'once' : 'never while draft'}`)
      .toBe(live ? 1 : 0);
  }
  note(
    `/become-a-publisher/ ${live ? 'built' : 'not built (draft)'}; ${found.length} pages checked`,
  );
});

exact('d7-03', async (page) => {
  const city = (p: string) => p.startsWith('/maple-meadows/') || p === '/albion-life/' || p === '/';
  const paths = urls.pages
    .map((p) => p.path)
    .filter((p) => city(p) || ['/about/', '/contact/', '/book/'].includes(p));
  let checked = 0;
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    // Header and menu "Advertise", and the footer cta "Advertise with us" (#97).
    const found = await eachPage(
      page,
      () =>
        page.evaluate(() =>
          [...document.querySelectorAll('header a, footer a')]
            .filter((a) => /^Advertise( with us)?$/.test(a.textContent?.trim() ?? ''))
            .map((a) => a.getAttribute('href')),
        ),
      paths,
    );
    for (const [path, hrefs] of found) {
      const want = city(path) ? '/maple-meadows/advertise/' : '/advertise/';
      expect.soft(hrefs.length, `${path} at ${width}: an Advertise link`).toBeGreaterThan(0);
      for (const h of hrefs) expect.soft(h, `${path} at ${width}: Advertise href`).toBe(want);
    }
    checked = found.length;
  }
  note(`${checked} pages checked at 390 and 1440, one-city build (two-city: row d7-03-twocity)`);
});

exact('d7-04', async (page) => {
  for (const path of ['/advertise/', '/maple-meadows/advertise/']) {
    await visit(page, path);
    const f = await page.evaluate(() => {
      const form = document.getElementById('lead-form') as HTMLFormElement;
      return {
        selects: form.querySelectorAll('select').length,
        cityOptions: [...form.querySelectorAll('select#city option')].map(
          (o) => (o as HTMLOptionElement).value,
        ),
        names: [...form.elements].map((e) => (e as HTMLInputElement).name).filter(Boolean),
      };
    });
    expect.soft(f.selects, `${path}: one select`).toBe(1);
    expect.soft(f.cityOptions.at(-1), `${path}: Other last`).toBe('other');
    expect.soft(f.cityOptions, `${path}: launched city`).toContain('maple-meadows');
    expect
      .soft(
        f.names.filter((n) => /service|interest|heard/i.test(n)),
        `${path}: no extra questions`,
      )
      .toEqual([]);
    note(`${path}: city options ${f.cityOptions.filter(Boolean).join(', ')}`);
  }
});

exact('d7-02', async (page) => {
  // D22: no launched city has a booking_url today, so every Book a call goes to the HQ /book/, whose
  // h1 names no city and whose header shows no city line (d7-02-publisher is excluded).
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const found = await eachPage(page, () =>
      page.evaluate(() =>
        [...document.querySelectorAll('header a.cta.book-top, header .menu-panel a.cta')].map(
          (a) => a.getAttribute('href') ?? '',
        ),
      ),
    );
    for (const [path, hrefs] of found) {
      expect.soft(hrefs.length, `${path} @${width}: header Book a call links`).toBeGreaterThan(0);
      for (const h of hrefs) expect.soft(h, `${path} @${width}: Book a call`).toBe('/book/');
    }
    await visit(page, '/book/');
    await expect
      .soft(page.locator('main h1'), `/book/ @${width}: h1`)
      .toHaveText('Book a call with SymplyCity'); // book/index.astro:16, {site.name} = brand_noun
    await expect
      .soft(page.locator('main h1'), `/book/ @${width}: no city in the h1`)
      .not.toContainText(/Maple|Meadows|Ridge/);
    await expect
      .soft(
        page.locator('header').getByRole('link', { name: 'SymplyCity.com, home', exact: true }),
        `/book/ @${width}: no city line`,
      )
      .toHaveCount(1);
    note(`${width}px: ${found.length} pages, Book a call → /book/`);
  }
});

exact('d7-08', async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const found = await eachPage(page, () =>
    page.evaluate(() => {
      const hrefs = (q: string) =>
        [...document.querySelectorAll(q)].map((a) => a.getAttribute('href') ?? '');
      return {
        desktop: hrefs('header .nav-desktop a, header a.cta.book-top'),
        panel: hrefs('header .menu-panel a'),
      };
    }),
  );
  for (const [path, f] of found) {
    expect.soft(f.desktop.length, `${path}: Book a call + 5 items`).toBe(6);
    for (const h of f.desktop) expect.soft(f.panel, `${path}: menu has ${h}`).toContain(h);
  }
});

exact('d7-09', async (page) => {
  const found = await eachPage(page, () =>
    page.evaluate(() => ({
      named: [...document.querySelectorAll('a')]
        .filter((a) => /^Nominate( a story)?$/.test(a.textContent?.trim() ?? ''))
        .map((a) => a.getAttribute('href')),
      shortLinks: document.querySelectorAll('a[href^="/nominate"]').length,
    })),
  );
  for (const [path, f] of found) {
    for (const h of f.named) expect.soft(h, `${path}: Nominate href`).toBe(NOMINATE_HREF);
    expect.soft(f.shortLinks, `${path}: no in-site /nominate/ link`).toBe(0);
  }
});

exact('d7-10', async (page) => {
  const found = await eachPage(page, () =>
    page.evaluate(() => ({
      dialogs: document.querySelectorAll('dialog, [role="dialog"], [aria-haspopup="dialog"]')
        .length,
      dead: [...document.querySelectorAll('a.cta')].filter((a) =>
        /^(#|javascript:)/i.test(a.getAttribute('href') ?? ''),
      ).length,
    })),
  );
  for (const [path, f] of found) {
    expect.soft(f.dialogs, `${path}: no dialogs`).toBe(0);
    expect.soft(f.dead, `${path}: no dead CTAs`).toBe(0);
  }
});

exact('d7-11', async (page) => {
  const paths = ['/advertise/', '/maple-meadows/advertise/', ...NOINDEX];
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await visit(page, path);
      const f = await page.evaluate(() => {
        const vis = (a: Element | null) => !!a && a.getBoundingClientRect().height > 0;
        return {
          header: vis(document.querySelector('header .nav-desktop a[href="/maple-meadows/"]')),
          menu: !!document.querySelector('header .menu-panel a[href="/maple-meadows/"]'),
          story: [...document.querySelectorAll('footer h2')].some(
            (h) => h.textContent?.trim() === 'Know a story?',
          ),
        };
      });
      if (width >= 1024)
        expect.soft(f.header, `${path} ${width}: Stories in the header`).toBe(true);
      else expect.soft(f.menu, `${path} ${width}: Stories in the menu`).toBe(true);
      expect.soft(f.story, `${path} ${width}: footer Know a story?`).toBe(true);
    }
  }
  if (!(await built(page, '/become-a-publisher/')))
    note('/become-a-publisher/ not built: checked advertise and thanks pages');
});

exact('d7-13', async (page) => {
  const paths = ['/advertise/', '/maple-meadows/advertise/', ...NOINDEX];
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await visit(page, path);
      const stuck = await page.evaluate(() =>
        [...document.querySelectorAll('main *')]
          .filter((el) => ['sticky', 'fixed'].includes(getComputedStyle(el).position))
          .map((el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '')),
      );
      expect.soft(stuck, `${path} ${width}: sticky or fixed inside main`).toEqual([]);
    }
  }
});

exact('brand-tagline', async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/', '/about/']) {
    await visit(page, path);
    const t = await page.evaluate(() => {
      const lines = [...document.querySelectorAll('span.tagline')];
      return lines.map((l) => ({
        text: l.textContent ?? '',
        inverse: !!l.closest('.tone-inverse'),
        ys: [...l.querySelectorAll('.tagline-y')].map((y) => ({
          t: y.textContent,
          c: getComputedStyle(y).color,
        })),
        rest: getComputedStyle(l).color,
        // Designer's ruling (directive §1, black lettering): the line that carries the tagline is black.
        host: getComputedStyle(l.closest('p, h1, h2, h3') ?? l).color,
        stray:
          document.querySelectorAll('.tagline-y').length -
          document.querySelectorAll('span.tagline .tagline-y').length,
      }));
    });
    expect.soft(t.length, `${path}: a tagline display line`).toBeGreaterThan(0);
    for (const l of t) {
      expect
        .soft(l.text, `${path}: tagline text unchanged`)
        .toBe('Your City. Your Community. Your Story.');
      expect
        .soft(
          l.ys.map((y) => y.t),
          `${path}: three Ys`,
        )
        .toEqual(['Y', 'Y', 'Y']);
      const red = l.inverse ? 'rgb(255, 255, 255)' : 'rgb(188, 0, 0)';
      for (const y of l.ys) expect.soft(y.c, `${path}: Y colour`).toBe(red);
      expect
        .soft(l.rest, `${path}: rest of the line`)
        .toBe(l.inverse ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)');
      expect
        .soft(l.host, `${path}: the line carrying the tagline`)
        .toBe(l.inverse ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)');
      expect.soft(l.stray, `${path}: no .tagline-y outside a tagline`).toBe(0);
    }
    note(`${path}: ${t.length} tagline line(s)`);
  }
  // Every other lede on a light ground keeps the body colour (designer: only the tagline line is black).
  for (const path of ['/', '/about/', '/advertise/thanks/']) {
    await visit(page, path);
    const others = await page.evaluate(() =>
      [...document.querySelectorAll('.lede')]
        .filter((p) => !p.querySelector('span.tagline') && !p.closest('.tone-inverse'))
        .map((p) => getComputedStyle(p).color),
    );
    for (const c of others) expect.soft(c, `${path}: other lede colour`).toBe('rgb(51, 51, 51)');
  }
});

exact('footer-legal-links', async (page) => {
  // The footer About column, exactly, on every page (R1, DEF-ARCH-2, #98): labels, hrefs and order.
  const want = [
    'About us /about/',
    'Contact /contact/',
    'Editorial standards /about/standards/',
    'Accessibility /accessibility/',
  ];
  const found = await eachPage(page, () =>
    page.evaluate(() =>
      [...document.querySelectorAll('footer nav[aria-label="About"] a')].map(
        (a) => `${a.textContent?.trim()} ${a.getAttribute('href')}`,
      ),
    ),
  );
  for (const [path, links] of found)
    expect.soft(links, `${path}: footer About column`).toEqual(want);
  for (const p of ['/about/standards/', '/accessibility/'])
    expect.soft(await built(page, p), `${p} is built`).toBe(true);
  note(`footer About column checked on ${found.length} pages: ${want.join(', ')}`);
});

exact('links', async (page) => {
  if (!(await built(page, '/links/'))) test.skip(true, '/links/ not in this build');
  await visit(page, '/links/');
  await expect
    .soft(page.locator('meta[name="robots"]'), 'noindex')
    .toHaveAttribute('content', /noindex/);
  const cards = await page
    .locator('main a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect
    .soft([...cards].sort(), 'the four links')
    .toEqual(
      [
        '/albion-life/',
        '/maple-meadows/',
        '/maple-meadows/#nominate',
        '/maple-meadows/advertise/',
      ].sort(),
    );
  for (const h of cards)
    if (h && !h.includes('#')) expect.soft(await built(page, h), `${h} exists`).toBe(true);
  await expect.soft(page.locator('header.site-header'), 'site header').toHaveCount(1);
  await expect.soft(page.locator('footer'), 'site footer').toHaveCount(1);
  const navLinks = await eachPage(page, () =>
    page.locator('header a[href="/links/"], footer a[href="/links/"]').count(),
  );
  for (const [path, n] of navLinks) expect.soft(n, `${path}: no nav link to /links/`).toBe(0);
  // The sitemap part is row sitemap-pr87 (production build).
});

// #102 (Avi, Dec 16): every y of SymplyCity is red in headings; on a #111 band it takes the heading's
// colour (red there is 2.82:1). Rendered values, not the source.
exact('brand-y-dark', async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit(page, '/advertise/');
  const dark = await page.evaluate(() => {
    const h = document.querySelector('.tone-inverse h1');
    return {
      heading: h ? getComputedStyle(h).color : '',
      ys: [...(h?.querySelectorAll('.brand-y') ?? [])].map((y) => getComputedStyle(y).color),
    };
  });
  expect.soft(dark.ys.length, '/advertise/ dark h1: three wrapped ys').toBe(3);
  for (const c of dark.ys) expect.soft(c, '/advertise/ dark h1: y colour').toBe(dark.heading);
  expect.soft(dark.heading, '/advertise/ dark h1 colour').toBe('rgb(255, 255, 255)');
  await visit(page, '/about/');
  const light = await page.evaluate(() =>
    [...document.querySelectorAll('main h1 .brand-y')].map((y) => getComputedStyle(y).color),
  );
  expect.soft(light.length, '/about/ h1: three wrapped ys').toBe(3);
  for (const c of light) expect.soft(c, '/about/ h1: y colour').toBe('rgb(188, 0, 0)');
  const lockup = await page.locator('footer img').first().getAttribute('src');
  expect
    .soft(lockup ?? '', 'footer lockup is the red-y inverse lockup')
    .toMatch(/symplycity-lockup-inverse-red-y\b/);
  note(
    `dark h1 ${dark.heading}, ys ${dark.ys.join(' ')}; /about/ ys ${light.join(' ')} ; footer ${lockup}`,
  );
});

// The wrapped ys must not split the name: accessible name and rendered text read as one word in
// every engine. (Playwright's accessible-name computation and innerText; not a screen reader.)
test('brand-y-names', LAUNCH, async ({ page }) => {
  test.info().annotations.push({ type: 'matrix-row', description: 'brand-y-names' });
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [path, name] of <[string, string][]>[
    ['/advertise/', 'Advertise with SymplyCity.com'],
    ['/about/', 'About SymplyCity'],
  ]) {
    await visit(page, path);
    await expect
      .soft(page.getByRole('heading', { level: 1, name, exact: true }), `${path}: h1 name`)
      .toHaveCount(1);
    expect.soft((await page.locator('main h1').innerText()).trim(), `${path}: h1 text`).toBe(name);
  }
  note('h1 names: "Advertise with SymplyCity.com", "About SymplyCity"');
});

exact('og', async (page) => {
  await visit(page, '/');
  const og = await page.evaluate(async () => {
    const img = new Image();
    img.src = '/og/home.png';
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let white = 0,
      black = 0,
      red = 0;
    for (let i = 0; i < d.length; i += 16) {
      const [r, gg, b] = [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0];
      if (r > 245 && gg > 245 && b > 245) white++;
      else if (r < 40 && gg < 40 && b < 40) black++;
      else if (r > 150 && gg < 40 && b < 40) red++;
    }
    const n = d.length / 16;
    const corner = [d[0], d[1], d[2]];
    return {
      w: img.naturalWidth,
      h: img.naturalHeight,
      white: white / n,
      black: black / n,
      red: red / n,
      corner,
    };
  });
  expect.soft([og.w, og.h], '1200x630').toEqual([1200, 630]);
  expect.soft(og.corner, 'white ground').toEqual([255, 255, 255]);
  expect.soft(og.white, 'mostly white').toBeGreaterThan(0.5);
  expect.soft(og.black, 'black type').toBeGreaterThan(0.005);
  expect.soft(og.red, 'red accent').toBeGreaterThan(0.0005);
  note(
    `og ${og.w}x${og.h}; white ${(og.white * 100).toFixed(1)}%, black ${(og.black * 100).toFixed(2)}%, red ${(og.red * 100).toFixed(2)}%`,
  );
});
