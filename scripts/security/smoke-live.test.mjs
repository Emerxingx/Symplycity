// M15: scripts/smoke-live.mjs passes on a healthy fake production site and fails, naming the check,
// on each seeded fault. Run: npm run test:security (node:test, no network).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadUrlList, smokeLive } from '../smoke-live.mjs';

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

async function run(s, opts = {}) {
  const fetchImpl = async (url, init = {}) => {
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
  const certImpl = async (host) => {
    if (!s.certs[host]) throw new Error(`${host}: unable to verify the first certificate`);
    return s.certs[host];
  };
  const results = await smokeLive({
    origin: WWW,
    sha: SHA,
    expected,
    fetchImpl,
    certImpl,
    ...opts,
  });
  return results.filter((r) => !r.ok).map((r) => r.id);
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
  test('deferred pages must stay 404 and out of the sitemap (SC-LIVE-92)', async () => {
    const deferred = ['/faq/', '/magazines/'];
    assert.deepEqual(await run(site(), { deferred }), []);
  });
  test('a deferred page that is live, or listed in the sitemap, fails', async () => {
    const live = site();
    live.pages['/faq/'] = { body: page('/faq/') };
    assert.deepEqual(await run(live, { deferred: ['/faq/'] }), ['L7 /faq/ deferred, answers 404']);
    const listed = site();
    listed.pages['/sitemap.xml'].body = listed.pages['/sitemap.xml'].body.replace(
      '</urlset>',
      '<url><loc>' + WWW + '/faq/</loc></url></urlset>',
    );
    assert.ok(
      (await run(listed, { deferred: ['/faq/'] })).includes('L7 /faq/ deferred, not in sitemap'),
    );
  });
  test('full scope passes no deferred list, so a sitemap page that 404s still fails', async () => {
    const s = site();
    s.pages['/sitemap.xml'].body = s.pages['/sitemap.xml'].body.replace(
      '</urlset>',
      '<url><loc>' + WWW + '/faq/</loc></url></urlset>',
    );
    assert.ok((await run(s, {})).includes('L7 /faq/'));
  });
  test('refuses a plain-http origin', async () => {
    await assert.rejects(smokeLive({ origin: 'http://www.symplycity.com', expected }), /https/);
  });
});
