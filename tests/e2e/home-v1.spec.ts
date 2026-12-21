// HOME-V1-10 (owner-approved homepage copy v1.0, Dec 20): the ten sections in order with their exact public copy and destinations.
// R1: no new visible pause controls. R2: section 09 ends with its three actions only.
import { expect, test, type Page } from '@playwright/test';

const norm = (t: string | null) => (t ?? '').replace(/\s+/g, ' ').trim();
const text = async (page: Page, sel: string) => norm(await page.locator(sel).first().textContent());

test('Home sections 01 to 10: exact approved copy', async ({ page }) => {
  await page.goto('/?rail=static');
  expect(await text(page, '.hc-hero h1')).toBe('One City. Many Communities. Countless Stories.');
  await expect(page.locator('.hc-hero h1 em')).toHaveText('Countless Stories.');
  expect(await text(page, '.hc-intro-heading')).toBe('The heart of every city is its people.');
  await expect(page.locator('.hc-intro-heading em')).toHaveText('is its people.');
  expect(await text(page, '.hc-intro-text')).toBe(
    'SymplyCity celebrates the people, places and local businesses that give every community its character, through stories told in their own words.',
  );
  await expect(page.locator('.hc-intro a')).toHaveText('Discover SymplyCity');
  await expect(page.locator('.hc-intro a')).toHaveAttribute('href', '/about/');

  expect(await text(page, '#hc-sel')).toBe('Discover what’s possible with SymplyCity.');
  const panels = await page
    .locator('.hc-choose details')
    .evaluateAll((ds) =>
      ds.map((d) =>
        [
          d.querySelector('summary')!.textContent,
          d.querySelector('h3')!.textContent,
          d.querySelector('p')!.textContent,
          d.querySelector('a')!.textContent,
          d.querySelector('a')!.getAttribute('href'),
        ].map((x) => (x ?? '').trim()),
      ),
    );
  expect(panels).toEqual([
    [
      'Read',
      'Discover the people behind your city.',
      'Meet the neighbours, explore local places and find practical advice for everyday life.',
      'Explore Our Magazines',
      '/magazines/',
    ],
    [
      'Advertise',
      'Build your brand where you do business.',
      'Introduce your business to local readers through community magazines, storytelling and social media.',
      'Explore Advertising',
      '/advertise/',
    ],
    [
      'Publish',
      'Become a voice for your community.',
      'Bring SymplyCity to your city and build relationships with the people and businesses that make it unique.',
      'Become a Publisher',
      '/become-a-publisher/',
    ],
  ]);
  await expect(page.locator('.hc-choose details').first()).toHaveAttribute('open', '');

  const feats = await page
    .locator('.hc-feat')
    .evaluateAll((fs) =>
      fs.map((f) => [
        f.querySelector('.kicker')!.textContent!.trim(),
        f.querySelector('h2')!.textContent!.trim(),
        f.querySelector('a')!.textContent!.trim(),
        f.querySelector('a')!.getAttribute('href'),
      ]),
    );
  expect(feats).toEqual([
    ['Maple Ridge & Pitt Meadows', 'Maple Meadows', 'Discover More', '/maple-meadows/'],
    ['Where our story began', 'Albion Life', 'Discover More', '/albion-life/'],
  ]);

  expect(await text(page, '#hc-band')).toBe('Trust is at the heart of every story.');
  expect(await text(page, '.hc-band-text')).toBe(
    'We tell local stories with care and respect the privacy of those we feature. Your story. Our responsibility.',
  );
  await expect(page.locator('.hc-band-text strong')).toHaveText('Your story.');
  await expect(page.locator('.hc-band-text em')).toHaveText('Our responsibility.');
  await expect(page.locator('.hc-band a')).toHaveAttribute('href', '/about/standards/');
  expect(await text(page, '.hc-band a')).toBe('Our Editorial Standards →');

  expect(await text(page, '.hc-about .kicker')).toBe('The story behind our name');
  expect(await text(page, '#hc-about')).toBe('One letter. An entire philosophy.');
  expect(await text(page, '.hc-about-text')).toBe('The Y in SymplyCity stands for Your.');
  expect(await text(page, '.hc-about-tagline')).toBe('Your City. Your Community. Your Story.');
  await expect(page.locator('.hc-about a')).toHaveAttribute('href', '/about/');
  expect(await text(page, '.hc-about a')).toBe('Discover Our Story →');

  expect(await text(page, '#hc-faq')).toBe('Curious about SymplyCity?');
  await expect(page.locator('.hc-faq-head a')).toHaveAttribute('href', '/faq/');
  expect(await text(page, '.hc-faq-head a')).toBe('View All FAQs →');

  expect(await text(page, '.hc-themes .kicker')).toBe('The SymplyCity difference');
  expect(await text(page, '#hc-themes')).toBe('The power of local storytelling.');
  expect(await text(page, '.hc-themes-head p:last-child')).toBe(
    'Every community has people worth recognising, businesses worth discovering and stories worth sharing.',
  );

  expect(await text(page, '#hc-contact')).toBe('Be part of your city’s story.');
  expect(await text(page, '.hc-contact-text')).toBe(
    'Whether you have a story to share, a business to grow or a community to champion, we’d love to hear from you.',
  );
});

test('Home FAQ: seven questions, all closed, one open at a time, links inside the answers', async ({
  page,
}) => {
  await page.goto('/?rail=static');
  const qs = page.locator('.hc-faq-list details');
  expect(await qs.count()).toBe(7);
  expect(await page.locator('.hc-faq-list details[open]').count()).toBe(0);
  expect(await qs.locator('summary').allTextContents()).toEqual([
    'What is SymplyCity?',
    'What makes SymplyCity different?',
    'Is SymplyCity free to read?',
    'Where can I find SymplyCity magazines?',
    'How can I share a story or nominate someone?',
    'How can my business advertise with SymplyCity?',
    'Can I become a SymplyCity publisher?',
  ]);
  await qs.nth(3).locator('summary').click();
  await qs.nth(4).locator('summary').click();
  expect(await page.locator('.hc-faq-list details[open]').count()).toBe(1);
  await expect(qs.nth(4)).toHaveAttribute('open', '');
  const links = await qs.evaluateAll((ds) =>
    ds.map((d) => d.querySelector('a')?.getAttribute('href') ?? null),
  );
  expect(links).toEqual([
    null,
    null,
    null,
    '/magazines/',
    '/contact/',
    '/advertise/',
    '/become-a-publisher/',
  ]);
  // each answer's link sits inside its own panel (hidden until it is open)
  await expect(qs.nth(3).locator('a')).toBeHidden();
  // answers
  await qs.nth(0).locator('summary').click();
  expect(norm(await qs.nth(0).locator('p').first().textContent())).toBe(
    'SymplyCity is a family of free community magazines published by EmerXing Media, celebrating the people, places and businesses that shape each community and the city.',
  );
});

test('Home section 09: three themes in order, two photos then a navy card, only the three approved actions', async ({
  page,
}) => {
  await page.goto('/?rail=static');
  const cards = await page.locator('.hc-theme').evaluateAll((cs) =>
    cs.map((c) => ({
      photo: !!c.querySelector('img'),
      h: c.querySelector('h3')!.textContent!.trim(),
      t: c.querySelectorAll('p')[0]!.textContent!.trim(),
      a: [...c.querySelectorAll('a')].map((a) => [a.textContent!.trim(), a.getAttribute('href')]),
    })),
  );
  expect(cards).toEqual([
    {
      photo: true,
      h: 'Celebrating Local Heroes',
      t: 'Recognising the everyday heroes who make a difference in their communities.',
      a: [['Nominate a Local Hero →', '/contact/']],
    },
    {
      photo: true,
      h: 'Building Local Brands',
      t: 'Helping local businesses become known, recognised and trusted by the people they serve.',
      a: [['Explore Advertising →', '/advertise/']],
    },
    {
      photo: false,
      h: 'Connecting Communities',
      t: 'Bringing people, businesses and communities together through meaningful stories.',
      a: [['Discover Our Mission →', '/mission-and-vision/']],
    },
  ]);
  // R2: nothing else in the section is a link (no "Explore All Stories")
  expect(await page.locator('.hc-themes a').count()).toBe(3);
  await expect(page.getByText('Explore All Stories')).toHaveCount(0);
});

test('Home section 10: Get in Touch and Book a Meeting', async ({ page }) => {
  await page.goto('/?rail=static');
  const acts = await page
    .locator('.hc-contact a')
    .evaluateAll((as) => as.map((a) => [a.textContent!.trim(), a.getAttribute('href')]));
  expect(acts).toEqual([
    ['Get in Touch', '/contact/'],
    ['Book a Meeting', '/book/'],
  ]);
});

for (const w of [1440, 820, 390, 320])
  test(`Home at ${w}: hero buttons ${w < 480 ? 'stacked' : 'side by side'}, no sideways overflow, no new pause control`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/?rail=static');
    const g = await page.evaluate(() => {
      const [a, b] = [...document.querySelectorAll('.hc-hero-action')].map((e) =>
        e.getBoundingClientRect(),
      );
      const pauses = [...document.querySelectorAll('main button, main [role="button"]')].filter(
        (b) =>
          /pause|play/i.test(`${b.textContent} ${b.getAttribute('aria-label') ?? ''}`) &&
          !b.closest('[data-rail]'),
      ).length;
      return {
        a: [a!.left, a!.top, a!.bottom],
        b: [b!.left, b!.top, b!.bottom],
        over: document.documentElement.scrollWidth - innerWidth,
        pauses,
      };
    });
    if (w < 480) expect(g.b[1]).toBeGreaterThanOrEqual(g.a[2]! - 1);
    else expect(Math.abs(g.a[1]! - g.b[1]!)).toBeLessThanOrEqual(2);
    expect(g.over).toBeLessThanOrEqual(0);
    expect(g.pauses, 'no visible pause control inside the page body of the hero or sections').toBe(
      0,
    );
  });

// HOME-FAQ-0355 / HOME-0433-REFLOW: a question is one wrapping text child (the brand letters never become separate flex items), the toggle stays
// visible, and the last answer open at doubled text never widens the page.
for (const [w, size] of [
  [1440, '16px'],
  [820, '16px'],
  [390, '16px'],
  [320, '16px'],
  [320, '32px'],
] as const)
  test(`Home FAQ at ${w} px (${size} root): whole question text, open answers inside the page`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 740 });
    await page.goto('/?rail=static');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const qs = page.locator('.hc-faq-list details');
    const n = await qs.count();
    for (const i of [0, 1, n - 1]) {
      await qs.nth(i).locator('summary').click();
      const g = await qs.nth(i).evaluate((d) => {
        const s = d.querySelector('summary')!;
        const kids = [...s.children].map((c) => c.className);
        const r = s.getBoundingClientRect();
        const t = s.querySelector('.hc-nm')!.getBoundingClientRect();
        return {
          kids,
          textRight: t.right,
          summaryRight: r.right,
          over: document.documentElement.scrollWidth - innerWidth,
          ys: s.querySelectorAll('.brand-y').length,
        };
      });
      expect(g.kids, 'one text child').toEqual(['hc-nm']);
      expect(g.textRight).toBeLessThanOrEqual(g.summaryRight + 0.5);
      expect(g.over).toBeLessThanOrEqual(0);
    }
    // every visible plain "SymplyCity" in the main content carries its first-y accent
    const plain = await page.evaluate(() => {
      const out: string[] = [];
      const w = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const el = n.parentElement!;
        if (
          /SymplyCity/.test(n.textContent ?? '') &&
          !el.closest('script,style,[hidden],[aria-hidden="true"]')
        )
          out.push(`${el.tagName}.${el.className}: ${n.textContent!.trim().slice(0, 50)}`);
      }
      return out;
    });
    expect(plain, 'plain unaccented brand names').toEqual([]);
  });

// HOME-0149: at default text size each hero sentence stays on one line on a 320 and 390 phone.
for (const w of [320, 390])
  test(`Home hero at ${w}: each headline sentence stays on one line at default text size`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 700 });
    await page.goto('/?rail=static');
    const r = await page.evaluate(() =>
      [...document.querySelectorAll('.hc-hero h1 .hc-sn')].map((s) => {
        const b = s.getBoundingClientRect();
        const lh = parseFloat(getComputedStyle(s).lineHeight);
        return {
          t: s.textContent,
          lines: Math.round(b.height / lh),
          right: b.right,
          vw: innerWidth,
        };
      }),
    );
    for (const x of r) {
      expect(x.lines, x.t ?? '').toBe(1);
      expect(x.right).toBeLessThanOrEqual(x.vw);
    }
  });

// HOME-0528-FOCUS / HOME-0543: at 740x320 (and with doubled text) Tab past the last phone-menu link closes the panel, lands on the first page control
// (Explore Our Magazines), brings it fully into view and stays there; Shift+Tab returns to the Menu button. Home only: another page is left alone.
for (const size of ['16px', '32px'])
  test(`Home 740x320 (${size} root): Tab out of the phone menu leaves focus visible, reverse Tab returns`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 740, height: 320 });
    await page.goto('/');
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const menu = page.getByRole('button', { name: /menu/i }).first();
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    let left = false;
    for (let i = 0; i < 20 && !left; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(250);
      left = await page.evaluate(() => !document.activeElement?.closest('header'));
    }
    expect(left, 'focus left the masthead').toBe(true);
    for (const wait of [300, 2000]) {
      await page.waitForTimeout(wait);
      const r = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement;
        const b = a.getBoundingClientRect();
        return {
          name: (a.textContent ?? '').trim(),
          top: b.top,
          bottom: b.bottom,
          vh: innerHeight,
        };
      });
      expect(r.name).toBe('Explore Our Magazines');
      expect(r.top).toBeGreaterThanOrEqual(0);
      expect(r.bottom).toBeLessThanOrEqual(r.vh);
    }
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.activeElement?.closest('header') !== null)).toBe(
      true,
    );
  });

test('another page is not scrolled by the Home focus correction', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 320 });
  await page.goto('/about/');
  const menu = page.getByRole('button', { name: /menu/i }).first();
  await menu.focus();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => !document.activeElement?.closest('header'))) break;
  }
  const y0 = await page.evaluate(() => scrollY);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY)).toBe(y0);
});

// HOME-FOOTER-0613: the live homepage closing and footer are one composition: centred invitation, brand+contact+social column, three link groups, a separate
// legal strip, the publisher named once. Every other page keeps the shared footer (Connect column, email in the legal line).
for (const w of [1440, 820, 390, 320])
  test(`Home footer at ${w}: grouped, publisher named once, nothing overflows`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/?rail=static');
    const g = await page.evaluate(() => {
      const f = document.querySelector('.site-footer')!;
      const heads = [...f.querySelectorAll('nav h2, .reach h2')].map((h) => h.textContent!.trim());
      const hrefs = [...f.querySelectorAll('a')].map((a) => a.getAttribute('href'));
      const c = document.querySelector('.hc-contact-body')!.getBoundingClientRect();
      return {
        heads,
        hrefs,
        pub: (f.textContent!.match(/EmerXing Media/g) ?? []).length,
        mail: hrefs.filter((h) => h === 'mailto:info@emerxing.com').length,
        legalHasMail: !!f.querySelector('.legal a[href^="mailto:"]'),
        over: document.documentElement.scrollWidth - innerWidth,
        centred: Math.abs(c.left + c.width / 2 - innerWidth / 2) < 2,
      };
    });
    expect(g.heads).toEqual(['Explore', 'Get involved', 'About']);
    expect(g.pub).toBe(1);
    expect(g.mail).toBe(1);
    expect(g.legalHasMail).toBe(false);
    expect(g.hrefs).toEqual(
      expect.arrayContaining(['/contact/', '/about/standards/', '/#hc-faq', '/accessibility/']),
    );
    expect(g.hrefs.filter((h) => h === '/contact/').length).toBe(2); // Contact Us and Submit a story
    expect(g.over).toBeLessThanOrEqual(0);
    expect(g.centred).toBe(true);
  });

test('another page keeps the shared footer with its Connect column and the email in the legal line', async ({
  page,
}) => {
  await page.goto('/about/');
  const f = page.locator('.site-footer');
  await expect(f.locator('nav h2', { hasText: 'Connect' })).toHaveCount(1);
  await expect(f.locator('.legal a[href^="mailto:"]')).toHaveCount(1);
});
