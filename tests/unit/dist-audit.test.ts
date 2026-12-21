// The dist audit (scripts/dist-audit.mjs) must pass a clean page and name each broken rule.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const ORIGIN = 'https://www.symplycity.com';

// A complete link-preview set; audit() writes og/card.png into every test dist.
const OG = `<meta property="og:image" content="${ORIGIN}/og/card.png">
<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630"><meta property="og:image:alt" content="A card">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${ORIGIN}/og/card.png">`;

function page(path: string, opts: { head?: string; body?: string; og?: string } = {}) {
  return `<!doctype html><html lang="en-CA"><head>
<meta name="robots" content="noindex, nofollow">
<title>A clean page | SymplyCity</title>
<meta name="description" content="A page that follows every rule.">
<link rel="canonical" href="${ORIGIN}${path}">
<meta property="og:type" content="website"><meta property="og:locale" content="en_CA">
<meta property="og:title" content="t"><meta property="og:description" content="d">
<meta property="og:url" content="${ORIGIN}${path}">
${opts.og ?? OG}
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage","@id":"${ORIGIN}${path}#webpage"}]}</script>
${opts.head ?? ''}</head><body><a href="#main">Skip to content</a><header><nav aria-label="Main"><a href="/">Home</a></nav></header>
<main id="main"><h1>Heading</h1><p>Local stories.</p>${opts.body ?? ''}</main><footer>EmerXing Media</footer></body></html>`;
}

const root = mkdtempSync(join(tmpdir(), 'dist-audit-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));
// The audit reads the site settings for the footer mailing address. Fixture pages have no footer, so
// they run against settings with no address; the address tests pass their own (SETTINGS_JSON).
const NO_ADDRESS = join(root, 'settings-no-address.json');
writeFileSync(NO_ADDRESS, JSON.stringify({ contact: {} }));

function audit(
  name: string,
  files: Record<string, string>,
  paths: string[],
  env: Record<string, string> = {},
) {
  const dist = join(root, name);
  mkdirSync(join(dist, 'og'), { recursive: true });
  writeFileSync(join(dist, 'og', 'card.png'), 'png');
  for (const [rel, html] of Object.entries(files)) {
    mkdirSync(join(dist, rel, '..'), { recursive: true });
    writeFileSync(join(dist, rel), html);
  }
  const urls = join(root, `${name}.json`);
  writeFileSync(
    urls,
    JSON.stringify({ pages: paths.map((path) => ({ path, indexable: true })), machine: [] }),
  );
  const r = spawnSync(process.execPath, ['scripts/dist-audit.mjs', dist], {
    env: { ...process.env, URLS_JSON: urls, SETTINGS_JSON: NO_ADDRESS, ...env },
    encoding: 'utf8',
  });
  return { code: r.status, out: r.stdout + r.stderr };
}

const notFound = { '404.html': page('/404.html') };

// Each case spawns a node process; under a loaded machine that can pass 5 s. This is a runtime budget,
// not an assertion: every expectation is unchanged (QA, Dec 15).
describe('dist audit', { timeout: 30_000 }, () => {
  describe('magazine PDFs stay out of the public output unless approved (SC-ED-PDF-01)', () => {
    const approved = (name: string, list: string[]) => {
      const f = join(root, `${name}-approved.json`);
      writeFileSync(f, JSON.stringify({ approved: list }));
      return { APPROVED_PDFS_JSON: f };
    };
    const pages = { 'index.html': page('/'), ...notFound };
    it('fails a draft, scheduled or rights-blocked PDF that reached dist', () => {
      const r = audit(
        'pdf-bad',
        { ...pages, 'editions/langley/draft.pdf': '%PDF' },
        ['/'],
        approved('pdf-bad', []),
      );
      expect(r.out).toContain('[pdf] /editions/langley/draft.pdf');
      expect(r.code).toBe(1);
    });
    it('passes a PDF the owner has listed, and fails its sibling that is not listed', () => {
      const list = approved('pdf-ok', ['/editions/langley/2027-01.pdf']);
      const ok = audit('pdf-ok', { ...pages, 'editions/langley/2027-01.pdf': '%PDF' }, ['/'], list);
      expect(ok.out).toContain('0 errors');
      const both = audit(
        'pdf-both',
        {
          ...pages,
          'editions/langley/2027-01.pdf': '%PDF',
          'editions/langley/2027-02.pdf': '%PDF',
        },
        ['/'],
        list,
      );
      expect(both.out).toContain('[pdf] /editions/langley/2027-02.pdf');
      expect(both.code).toBe(1);
    });
    it('passes a site with no PDF, and the committed list is empty until the owner approves a release', async () => {
      expect(audit('pdf-none', pages, ['/'], approved('pdf-none', [])).code).toBe(0);
      const { readFileSync } = await import('node:fs');
      expect(JSON.parse(readFileSync('src/data/approved-pdfs.json', 'utf8'))).toEqual({
        approved: [],
      });
    });
  });

  it('passes a page that follows every rule', () => {
    const r = audit('clean', { 'index.html': page('/'), ...notFound }, ['/']);
    expect(r.out).toContain('0 errors');
    expect(r.code).toBe(0);
  });

  const broken: [string, string, { head?: string; body?: string }][] = [
    ['h1', '2 <h1> elements', { body: '<h1>Second</h1>' }],
    ['wording', '"News"', { body: '<p>Local News</p>' }],
    ['prices', 'price text', { body: '<p>From $220 a month</p>' }],
    ['placeholder', 'placeholder', { body: '<p>[TO CONFIRM]</p>' }],
    ['claims', 'banned wording', { body: '<p>valued at more</p>' }],
    ['inline-script', 'inline <script>', { body: '<script>alert(1)</script>' }],
    [
      'third-party',
      'https://www.googletagmanager.com',
      {
        head: '<script src="https://www.googletagmanager.com/gtag/js"></script>',
      },
    ],
    ['links', 'broken internal link', { body: '<a href="/missing/">x</a>' }],
    ['tagline', 'without the red Ys', { body: '<p>Your City. Your Community. Your Story.</p>' }],
    [
      'tagline',
      'without the red Ys',
      { body: '<p class="lede">SymplyCity. Your City. Your Community. Your Story.</p>' },
    ],
    ['brand-y', 'without the red ys', { body: '<h2>About SymplyCity</h2>' }],
    ['contact', 'retired corporate phone number', { body: '<a href="tel:+17788878465">call</a>' }],
    ['alt', 'filename alt', { body: '<img src="/a.jpg" alt="IMG_4031.jpg" width="1" height="1">' }],
    ['cls', 'without width/height', { body: '<img src="/a.jpg" alt="A family on a porch">' }],
    [
      'json-ld',
      'FAQPage',
      {
        head: '<script type="application/ld+json">{"@graph":[{"@type":"FAQPage"}]}</script>',
      },
    ],
  ];
  for (const [rule, text, opts] of broken) {
    it(`fails [${rule}]`, () => {
      const r = audit(`broken-${rule}`, { 'index.html': page('/', opts), ...notFound }, ['/']);
      expect(r.out).toContain(`[${rule}]`);
      expect(r.out).toContain(text);
      expect(r.code).toBe(1);
    });
  }

  it('fails [third-party] for a protocol-relative URL', () => {
    const opts = { head: '<script src="//www.googletagmanager.com/gtag/js"></script>' };
    const r = audit('broken-protocol-relative', { 'index.html': page('/', opts), ...notFound }, [
      '/',
    ]);
    expect(r.out).toContain('[third-party]');
    expect(r.out).toContain('//www.googletagmanager.com/gtag/js');
    expect(r.code).toBe(1);
  });

  it('fails [third-party] for backslash forms that browsers read as //', () => {
    for (const [i, src] of [
      '/\\evil.example/x.js',
      '\\\\evil.example/x.js',
      '\\/evil.example/x.js',
    ].entries()) {
      const opts = { head: `<script src="${src}"></script>` };
      const r = audit(`broken-backslash-${i}`, { 'index.html': page('/', opts), ...notFound }, [
        '/',
      ]);
      expect(r.out, src).toContain('[third-party]');
      expect(r.code, src).toBe(1);
    }
  });

  it('passes a protocol-relative URL to an allowed origin', () => {
    const opts = {
      body: '<iframe src="//www.youtube-nocookie.com/embed/x" title="Video"></iframe>',
    };
    const r = audit('ok-protocol-relative', { 'index.html': page('/', opts), ...notFound }, ['/']);
    expect(r.out).not.toContain('[third-party]');
  });

  it('passes a tagline whose initial Ys are wrapped (TaglineText.astro)', () => {
    const y = '<span class="tagline-y">Y</span>';
    const body = `<p>${y}our City. ${y}our Community. ${y}our Story.</p>`;
    const r = audit('tagline-ok', { 'index.html': page('/', { body }), ...notFound }, ['/']);
    expect(r.out).toContain('0 errors');
  });

  it('fails a space after the red Y, which would read "Y our"', () => {
    const y = '<span class="tagline-y" data-astro-cid-x>Y</span> ';
    const body = `<p>${y}our City. ${y}our Community. ${y}our Story.</p>`;
    const r = audit('tagline-space', { 'index.html': page('/', { body }), ...notFound }, ['/']);
    expect(r.out).toContain('Y our');
    expect(r.code).toBe(1);
  });

  it('passes the tagline quoted inside a sentence, which stays one colour (BRAND-GUIDELINES §4)', () => {
    const body =
      '<p>Our promise, "Your City. Your Community. Your Story.", guides every issue.</p>';
    const r = audit('tagline-quoted', { 'index.html': page('/', { body }), ...notFound }, ['/']);
    expect(r.out).toContain('0 errors');
  });

  it('passes a heading whose SymplyCity ys are wrapped (BrandText.astro)', () => {
    const y = '<span class="brand-y" data-astro-cid-x>y</span>';
    const body = `<h2>About S${y}mpl${y}Cit${y}.com</h2><p>SymplyCity in prose stays one colour.</p>`;
    const r = audit('brand-y-ok', { 'index.html': page('/', { body }), ...notFound }, ['/']);
    expect(r.out).toContain('0 errors');
  });

  describe('heading brand accent, per occurrence and position', () => {
    const y = '<span class="brand-y" data-astro-cid-x>y</span>';
    const run = (tag: string, body: string) =>
      audit(`brand-y-${tag}`, { 'index.html': page('/', { body }), ...notFound }, ['/']);
    it('passes the first-y-only form, also twice in one heading', () => {
      expect(run('first', `<h2>S${y}mplyCity</h2>`).out).toContain('0 errors');
      expect(run('first2', `<h2>S${y}mplyCity and S${y}mplyCity</h2>`).out).toContain('0 errors');
      expect(run('mixed', `<h2>S${y}mplyCity and S${y}mpl${y}Cit${y}</h2>`).out).toContain(
        '0 errors',
      );
    });
    it('fails a wrap on the wrong y', () => {
      expect(run('wrong', `<h2>Sympl${y}City</h2>`).out).toContain('right places');
      expect(run('wrong2', `<h2>SymplyCit${y}</h2>`).out).toContain('right places');
    });
    it('fails a second name left plain', () => {
      expect(run('plain2', `<h2>S${y}mplyCity and SymplyCity</h2>`).out).toContain('right places');
    });
    it('fails a stray wrapped y outside the name', () => {
      expect(run('stray', `<h2>S${y}mplyCity is simpl${y}</h2>`).out).toContain('right places');
    });
  });

  it('fails a built page missing from urls.json', () => {
    const files = { 'index.html': page('/'), 'about/index.html': page('/about/'), ...notFound };
    const r = audit('unlisted', files, ['/']);
    expect(r.out).toContain('built but missing from urls.json');
    expect(r.code).toBe(1);
  });

  describe('Calendly only on booking pages (D13, D22)', () => {
    const cities = join(root, 'cities');
    mkdirSync(cities, { recursive: true });
    const city = (status: string, booking_url?: string) =>
      JSON.stringify({ status, publisher: booking_url ? { booking_url } : undefined });
    writeFileSync(join(cities, 'testville.json'), city('selling', 'https://calendly.com/t/intro'));
    writeFileSync(join(cities, 'plannedton.json'), city('planned', 'https://calendly.com/p/intro'));
    const env = { CITIES_DIR: cities };
    const frame = '<iframe src="https://calendly.com/t/intro" title="Book a Meeting"></iframe>';
    const box = '<div id="booking-frame" data-src="https://calendly.com/t/intro"></div>';
    const link = '<a href="https://calendly.com/t/intro">calendar</a>';

    it('lets /<city>/book/ hold the click-to-load box and link Calendly, and counts it as listed', () => {
      const files = {
        'index.html': page('/'),
        'testville/book/index.html': page('/testville/book/', { body: box + link }),
        ...notFound,
      };
      const r = audit('city-book', files, ['/'], env);
      expect(r.out).toContain('0 errors');
      expect(r.code).toBe(0);
    });

    it('fails a Calendly iframe in the HTML even on a booking page: it loads on click (D24)', () => {
      const files = {
        'index.html': page('/'),
        'testville/book/index.html': page('/testville/book/', { body: frame }),
        ...notFound,
      };
      const r = audit('calendly-built-frame', files, ['/'], env);
      expect(r.out).toContain('[calendly-frame]');
      expect(r.code).toBe(1);
    });

    it('fails a Calendly box or link anywhere else', () => {
      for (const [name, body] of [
        ['box', box],
        ['link', link],
      ] as const) {
        const files = { 'index.html': page('/', { body }), ...notFound };
        const r = audit(`calendly-${name}`, files, ['/'], env);
        expect(r.out).toContain('[calendly-link]');
        expect(r.code).toBe(1);
      }
    });

    it('gives a planned city no booking page', () => {
      const files = {
        'index.html': page('/'),
        'plannedton/book/index.html': page('/plannedton/book/', { body: box }),
        ...notFound,
      };
      const r = audit('planned-book', files, ['/'], env);
      expect(r.out).toContain('built but missing from urls.json');
      expect(r.out).toContain('[calendly-link]');
      expect(r.code).toBe(1);
    });
  });

  const ogBroken: [string, string, string][] = [
    ['og-none', 'missing og:image', OG.replace(/<meta property="og:image" [^>]*>/, '')],
    ['og-unbuilt', 'not a built file', OG.replaceAll('/og/card.png', '/og/gone.png')],
    ['og-host', 'must be absolute', OG.replaceAll(ORIGIN, 'https://example.com')],
    ['og-alt', 'missing og:image:alt', OG.replace(/<meta property="og:image:alt"[^>]*>/, '')],
    ['og-card', 'summary_large_image', OG.replace('summary_large_image', 'summary')],
  ];
  it.each(ogBroken)('fails a bad link preview: %s', (name, message, og) => {
    const r = audit(name, { 'index.html': page('/', { og }), ...notFound }, ['/']);
    expect(r.out).toContain(message);
    expect(r.code).toBe(1);
  });

  it('fails a non-production page without noindex', () => {
    const html = page('/').replace('<meta name="robots" content="noindex, nofollow">', '');
    const r = audit('indexable', { 'index.html': html, ...notFound }, ['/']);
    expect(r.out).toContain('[robots]');
    expect(r.code).toBe(1);
  });

  describe('mailing address (C1)', () => {
    const settings = (address?: string) => {
      const file = join(root, `settings-${address ? 'set' : 'unset'}.json`);
      writeFileSync(file, JSON.stringify({ contact: address ? { mailing_address: address } : {} }));
      return { SETTINGS_JSON: file };
    };
    const footer = (inner: string) => ({
      body: `<address class="mailing-address" data-astro-cid-x>${inner}</address>`,
    });
    const set = settings('PO Box 1 & 2\nMaple Ridge BC');
    const both = (inner: string) => ({
      'index.html': page('/', footer(inner)),
      '404.html': page('/404.html', footer(inner)),
    });

    it('passes the set address in every footer, & escaped and lines split by <br>', () => {
      const r = audit('address-ok', both('PO Box 1 &amp; 2<br>Maple Ridge BC'), ['/'], set);
      expect(r.out).toContain('0 errors');
    });
    it('fails a page without the set address', () => {
      const r = audit('address-missing', { 'index.html': page('/'), ...notFound }, ['/'], set);
      expect(r.out).toContain('missing from the footer');
      expect(r.code).toBe(1);
    });
    it('fails an address that differs from the setting', () => {
      const r = audit('address-differs', both('PO Box 9<br>Maple Ridge BC'), ['/'], set);
      expect(r.out).toContain('differs from the setting');
    });
    it('fails an address shown while none is set', () => {
      const r = audit('address-unset', both('PO Box 1'), ['/'], settings());
      expect(r.out).toContain('none is set');
    });
  });
});
