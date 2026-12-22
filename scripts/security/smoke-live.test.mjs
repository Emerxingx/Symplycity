// M15: scripts/smoke-live.mjs passes on a healthy fake production site and fails, naming the check,
// on each seeded fault. Run: npm run test:security (node:test, no network).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { isBranded404, loadReleaseScope, loadUrlList, smokeLive } from '../smoke-live.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const expected = JSON.parse(readFileSync(join(REPO, 'security/expected-headers.json'), 'utf8'));
const WWW = 'https://www.symplycity.com';
const SHA = 'a'.repeat(40);

const HEADERS = {
  'content-security-policy':
    "default-src 'self'; script-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'strict-transport-security': 'max-age=31536000',
};
const page = (path, extra = '') =>
  `<!doctype html><html><head><link rel="canonical" href="${WWW}${path}">${extra}</head><body></body></html>`;

/** A healthy production site; each test breaks one thing. */
function site() {
  const pages = {
    '/version.json': { body: JSON.stringify({ sha: SHA, context: 'production' }) },
    '/': { body: page('/') },
    '/about/': { body: page('/about/') },
    '/contact/': { body: page('/contact/') },
    '/links/': { body: page('/links/', '<meta name="robots" content="noindex, follow">') },
    '/robots.txt': {
      body: `User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /q/\n\nSitemap: ${WWW}/sitemap.xml\n`,
    },
    '/sitemap.xml': {
      body: `<urlset><url><loc>${WWW}/</loc></url><url><loc>${WWW}/about/</loc></url><url><loc>${WWW}/contact/</loc></url></urlset>`,
    },
  };
  const redirects = {};
  for (const from of [
    'http://www.symplycity.com/',
    'http://symplycity.com/',
    'https://symplycity.com/',
  ])
    redirects[from] = `${WWW}/`;
  redirects['https://symplycity.com/about/?ref=smoke'] = `${WWW}/about/?ref=smoke`;
  redirects['http://www.symplycity.com/contact/'] = `${WWW}/contact/`;
  redirects[`${WWW}/nominate/?utm_source=smoke`] = {
    status: 302,
    location: '/maple-meadows/?utm_source=smoke#nominate',
  };
  const certs = {
    'www.symplycity.com': { days: 80, names: ['symplycity.com', 'www.symplycity.com'] },
    'symplycity.com': { days: 80, names: ['symplycity.com', 'www.symplycity.com'] },
  };
  const lead = (init) =>
    init.method === 'POST' && /company_website=/.test(init.body) && init.headers.origin === WWW
      ? new Response(null, { status: 303, headers: { location: '/advertise/thanks/' } })
      : new Response('Method not allowed', { status: init.method === 'POST' ? 403 : 405 });
  return { pages, redirects, certs, headers: { ...HEADERS }, notFound: page('/404/'), lead };
}

const fakeFetch =
  (s) =>
  async (url, init = {}) => {
    if (url === `${WWW}/api/lead.php` && s.lead) return s.lead(init);
    if (s.redirects[url] !== undefined) {
      const to = s.redirects[url];
      const { status, location } = typeof to === 'string' ? { status: 301, location: to } : to;
      return new Response(null, { status, headers: { location } });
    }
    const u = new URL(url);
    const p = u.origin === WWW ? s.pages[u.pathname + u.search] : undefined;
    if (!p)
      return new Response(s.notFound, { status: 404, headers: { 'content-type': 'text/html' } });
    return new Response(p.body, {
      status: p.status ?? 200,
      headers: { ...s.headers, ...p.headers },
    });
  };

/** Every result of a smoke run against the fake site s. */
function results(s, opts = {}) {
  const certImpl = async (host) => {
    if (!s.certs[host]) throw new Error(`${host}: unable to verify the first certificate`);
    return s.certs[host];
  };
  return smokeLive({
    origin: WWW,
    sha: SHA,
    expected,
    fetchImpl: fakeFetch(s),
    certImpl,
    ...opts,
  });
}

/** The ids of the failed checks. */
async function run(s, opts = {}) {
  return (await results(s, opts)).filter((r) => !r.ok).map((r) => r.id);
}

describe('smoke-live', () => {
  test('passes on a healthy site', async () => {
    assert.deepEqual(await run(site()), []);
  });
  test('urls.json entries are checked, non-indexable pages need noindex', async () => {
    const urls = loadUrlList(
      JSON.stringify({
        urls: ['/contact/', { path: '/links/', indexable: false }, { path: '/gone/', status: 404 }],
      }),
    );
    assert.deepEqual(await run(site(), { urls }), []);
    const s = site();
    s.pages['/links/'].body = page('/links/');
    assert.deepEqual(await run(s, { urls }), ['L7 /links/ noindex']);
  });
  const faults = {
    'no lead handler': [(s) => delete s.lead, 'L10 lead GET'],
    'lead handler mails the honeypot': [
      (s) =>
        (s.lead = () =>
          new Response(null, {
            status: 303,
            headers: { location: '/maple-meadows/advertise/thanks/' },
          })),
      'L10 lead honeypot',
    ],
    'wrong sha': [
      (s) => (s.pages['/version.json'].body = '{"sha":"b","context":"production"}'),
      'L1 sha',
    ],
    'staging build': [
      (s) => (s.pages['/version.json'].body = `{"sha":"${SHA}","context":"staging"}`),
      'L1 context',
    ],
    'missing CSP': [
      (s) => delete s.headers['content-security-policy'],
      'L3 content-security-policy',
    ],
    'hsts preload': [
      (s) => (s.headers['strict-transport-security'] += '; preload'),
      'L3 hsts no preload',
    ],
    'staging noindex header': [
      (s) => (s.headers['x-robots-tag'] = 'noindex, nofollow'),
      'L3 x-robots-tag absent',
    ],
    'apex not redirected': [
      (s) => delete s.redirects['https://symplycity.com/'],
      'L4 https://symplycity.com/',
    ],
    'nominate not redirected': [
      (s) => delete s.redirects[`${WWW}/nominate/?utm_source=smoke`],
      'L11 /nominate/',
    ],
    'nominate utms inside the fragment': [
      (s) =>
        (s.redirects[`${WWW}/nominate/?utm_source=smoke`].location =
          '/maple-meadows/#nominate?utm_source=smoke'),
      'L11 /nominate/',
    ],
    'staging robots': [
      (s) => (s.pages['/robots.txt'].body = 'User-agent: *\nDisallow: /\n'),
      'L5 robots sitemap line',
    ],
    'no sitemap': [(s) => delete s.pages['/sitemap.xml'], 'L6 sitemap.xml'],
    'wrong canonical': [(s) => (s.pages['/about/'].body = page('/')), 'L7 /about/ canonical'],
    "apache's 404": [
      (s) =>
        (s.notFound =
          '<html><h1>Not Found</h1><p>The requested URL was not found on this server.</p>'),
      'L8 404 page',
    ],
    // SC-LIVE-92: what GoDaddy production answered for missing URLs despite ErrorDocument.
    'bare 13-byte 404': [(s) => (s.notFound = '404 Not Found'), 'L8 404 page'],
    'missing asset answers 200': [
      (s) => (s.pages['/_astro/zz-smoke-missing.js'] = { body: page('/') }),
      'L8 404 /_astro/zz-smoke-missing.js',
    ],
    'missing api script answers 200': [
      (s) => (s.pages['/api/zz-smoke-missing.php'] = { body: '' }),
      'L8 404 /api/zz-smoke-missing.php',
    ],
    'expiring cert': [(s) => (s.certs['symplycity.com'].days = 3), 'L9 cert symplycity.com expiry'],
    'no apex cert': [(s) => delete s.certs['symplycity.com'], 'L9 cert symplycity.com'],
  };
  for (const [name, [breakIt, id]] of Object.entries(faults)) {
    test(`fails on ${name}`, async () => {
      const s = site();
      breakIt(s);
      assert.ok((await run(s)).includes(id), `expected ${id}`);
    });
  }
  test('refuses a plain-http origin', async () => {
    await assert.rejects(smokeLive({ origin: 'http://www.symplycity.com', expected }), /https/);
  });
});

// SC-LIVE-92: a limited release leaves its unbuilt PAGES out of the sitemap; they must be true
// branded 404s, and every sitemap URL must still answer 200.
describe('smoke-live release scope', () => {
  /** A limited release: /faq/ and /magazines/ have no page and are not in the sitemap. */
  const limited = () => site();
  /** The sitemap wrongly advertises the deferred pages. */
  function advertised() {
    const s = site();
    s.pages['/sitemap.xml'].body = s.pages['/sitemap.xml'].body.replace(
      '</urlset>',
      `<url><loc>${WWW}/faq/</loc></url><url><loc>${WWW}/magazines/</loc></url></urlset>`,
    );
    return s;
  }
  const deferred = ['/faq/', '/magazines/'];

  test('a limited release passes when its deferred pages are branded 404s', async () => {
    assert.deepEqual(await run(limited(), { deferred }), []);
  });
  test('a deferred page in the sitemap fails, and its 404 still fails the sitemap 200', async () => {
    const failed = await run(advertised(), { deferred });
    for (const id of [
      'L12 sitemap lists deferred /faq/',
      'L12 sitemap lists deferred /magazines/',
      'L7 /faq/',
      'L7 /magazines/',
    ])
      assert.ok(failed.includes(id), `expected ${id} in ${failed}`);
  });
  test('a deferred page in the sitemap fails even if it answers 200', async () => {
    const s = advertised();
    s.pages['/faq/'] = { body: page('/faq/') };
    s.pages['/magazines/'] = { body: page('/magazines/') };
    const failed = await run(s, { deferred });
    assert.ok(failed.includes('L12 sitemap lists deferred /faq/'), String(failed));
    assert.ok(failed.includes('L12 deferred /faq/'), String(failed));
  });
  test('deferred pages are checked as 404s outside the sitemap', async () => {
    const s = site();
    s.pages['/faq/'] = { body: page('/faq/') };
    assert.deepEqual(await run(s, { deferred: ['/faq/'] }), ['L12 deferred /faq/']);
  });
  test('a full release (no deferred pages) wants every sitemap URL to be 200', async () => {
    const failed = await run(advertised());
    assert.ok(failed.includes('L7 /faq/') && failed.includes('L7 /magazines/'), String(failed));
  });
  test('a shipped page left in deferred fails, naming the manifest', async () => {
    const s = limited();
    s.pages['/faq/'] = { body: page('/faq/') };
    const bad = (await results(s, { deferred })).filter((r) => !r.ok);
    assert.deepEqual(
      bad.map((r) => r.id),
      ['L12 deferred /faq/'],
    );
    assert.match(bad[0].detail, /release-scope\.json/);
  });
  test('a bare 404 on a deferred page fails', async () => {
    const s = limited();
    s.notFound = '404 Not Found';
    const failed = await run(s, { deferred });
    for (const id of ['L8 404 page', 'L12 deferred /faq/ page', 'L12 deferred /magazines/ page'])
      assert.ok(failed.includes(id), `expected ${id} in ${failed}`);
  });
  test('a non-deferred sitemap URL that 404s still fails in a limited release', async () => {
    const s = limited();
    delete s.pages['/about/'];
    assert.deepEqual(await run(s, { deferred }), ['L7 /about/']);
  });
  test('a urls.json row that wants a deferred page live contradicts the release', async () => {
    const urls = loadUrlList(JSON.stringify({ pages: [{ path: '/faq/' }] }));
    const failed = await run(limited(), { deferred, urls });
    assert.deepEqual(failed, ['L12 release scope /faq/']);
  });

  test('loadReleaseScope accepts limited and full manifests', () => {
    assert.deepEqual(loadReleaseScope('{"scope":"full","deferred":[]}'), {
      scope: 'full',
      deferred: [],
    });
    assert.deepEqual(loadReleaseScope('{"scope":"limited","deferred":["/faq/"]}').deferred, [
      '/faq/',
    ]);
  });
  test('loadReleaseScope refuses a manifest that would change what is checked', () => {
    for (const bad of [
      '{"deferred":["/faq/"]}',
      '{"scope":"partial","deferred":["/faq/"]}',
      '{"scope":"full","deferred":["/faq/"]}',
      '{"scope":"limited","deferred":[]}',
      '{"scope":"limited","deferred":["/faq"]}',
      '{"scope":"limited","deferred":["https://www.symplycity.com/faq/"]}',
      '{"scope":"limited","deferred":["/faq/","/faq/"]}',
    ])
      assert.throws(() => loadReleaseScope(bad), Error, bad);
  });
  test('the committed manifest is valid', () => {
    const text = readFileSync(join(REPO, 'security/release-scope.json'), 'utf8');
    assert.doesNotThrow(() => loadReleaseScope(text));
  });
  test('isBranded404 tells the site page from bare and Apache default bodies', () => {
    assert.equal(isBranded404(page('/404/')), true);
    assert.equal(isBranded404('404 Not Found'), false);
    assert.equal(isBranded404('<html><address>Apache Server</address></html>'), false);
  });
});
