// Live smoke check of the production site (launch runbook M15; handoff Appendix F "Production smoke").
// Runs after every production upload (deploy.yml) and on a schedule (uptime.yml). Read-only: GET and
// HEAD requests to the public site, no credentials. Complements the S6 probes (security:probe).
//   node scripts/smoke-live.mjs [--origin https://www.symplycity.com] [--sha <commit>] [--urls file]
//                               [--release security/release-scope.json]
// Exit 0 pass, 1 a check failed, 2 the script itself failed.
import { existsSync, readFileSync } from 'node:fs';
import { connect } from 'node:tls';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const TIMEOUT_MS = 15000;
const APACHE_DEFAULT_404 = /The requested URL was not found on this server|<address>Apache/i;

/** The site's own 404 page: an HTML document, not Apache's default or a bare "404 Not Found". */
export const isBranded404 = (html) => /<html/i.test(html) && !APACHE_DEFAULT_404.test(html);

/**
 * Reads security/release-scope.json (SC-LIVE-92). 'limited': the listed deferred page routes are not
 * built yet, are left out of the sitemap and must answer 404. 'full': nothing is deferred. Throws
 * on anything else, so a broken manifest stops the check (exit 2) instead of silently changing
 * what is expected.
 */
export function loadReleaseScope(text) {
  const raw = JSON.parse(text);
  const deferred = raw.deferred ?? [];
  if (!['limited', 'full'].includes(raw.scope))
    throw new Error(`release scope must be "limited" or "full" (got ${JSON.stringify(raw.scope)})`);
  if (!Array.isArray(deferred) || !deferred.every((p) => /^\/([a-z0-9-]+\/)+$/.test(p)))
    throw new Error('release scope: deferred must be page paths like /faq/');
  if (new Set(deferred).size !== deferred.length)
    throw new Error('release scope: a deferred path is listed twice');
  if (raw.scope === 'full' && deferred.length)
    throw new Error('release scope "full" cannot defer pages');
  if (raw.scope === 'limited' && !deferred.length)
    throw new Error('release scope "limited" must list its deferred pages');
  return { scope: raw.scope, deferred };
}

/** Reads tests/fixtures/urls.json in any of its likely shapes; keeps the production entries. */
export function loadUrlList(text) {
  const raw = JSON.parse(text);
  const list = Array.isArray(raw) ? raw : (raw.urls ?? raw.routes ?? raw.pages ?? []);
  return list
    .map((e) => (typeof e === 'string' ? { path: e } : { ...e, path: e.path ?? e.url }))
    .filter((e) => typeof e.path === 'string' && e.path.startsWith('/'))
    .filter((e) => {
      const targets = e.targets ?? e.env;
      return !Array.isArray(targets) || targets.includes('production');
    })
    .map((e) => ({
      path: e.path,
      status: Number(e.status ?? 200),
      indexable: e.indexable !== false,
    }));
}

/** Days until the certificate served for host expires, and the names it covers. */
export function certInfo(host) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port: 443, servername: host, timeout: TIMEOUT_MS }, () => {
      const cert = socket.getPeerCertificate();
      socket.end();
      if (!socket.authorized) return reject(new Error(`${host}: ${socket.authorizationError}`));
      const days = (Date.parse(cert.valid_to) - Date.now()) / 86400000;
      const names = (cert.subjectaltname ?? '').split(/,\s*/).map((n) => n.replace(/^DNS:/, ''));
      resolve({ days: Math.floor(days), names });
    });
    socket.on('timeout', () => socket.destroy(new Error(`${host}: TLS timeout`)));
    socket.on('error', reject);
  });
}

const covers = (names, host) =>
  names.some((n) => n === host || (n.startsWith('*.') && host.endsWith(n.slice(1))));

const metaRobots = (html) =>
  (html.match(/<meta\b[^>]*name\s*=\s*["']?robots["']?[^>]*>/i) ?? [''])[0];
const canonicalOf = (html) => {
  const tag = (html.match(/<link\b[^>]*rel\s*=\s*["']?canonical["']?[^>]*>/i) ?? [''])[0];
  return (tag.match(/href\s*=\s*["']?([^"'\s>]+)/i) ?? [])[1] ?? null;
};

/**
 * @param {object} o
 * @param {string} o.origin       canonical origin, e.g. https://www.symplycity.com
 * @param {string} [o.apex]       apex origin host that must 301 to origin (default: origin without www.)
 * @param {string} [o.sha]        commit that /version.json must show
 * @param {{path: string, status: number, indexable: boolean}[]} [o.urls]
 * @param {object} o.expected     security/expected-headers.json
 * @param {number} [o.minCertDays]
 * @param {typeof fetch} [o.fetchImpl]
 * @param {typeof certInfo} [o.certImpl]
 * @param {boolean} [o.leadHandler] check /api/lead.php (L10; --no-lead skips it)
 * @param {string[]} [o.deferred] page routes the limited release has not shipped (security/release-scope.json):
 *   each must answer 404 with the branded page and must not be in the sitemap (every sitemap URL
 *   must answer 200). Empty = full release.
 * @returns {Promise<{id: string, ok: boolean, detail: string}[]>}
 */
export async function smokeLive({
  origin,
  apex,
  sha,
  urls = [],
  deferred = [],
  expected,
  minCertDays = 14,
  fetchImpl = fetch,
  certImpl = certInfo,
  leadHandler = true,
}) {
  const base = new URL(origin);
  if (base.protocol !== 'https:') throw new Error(`--origin must be https (got ${origin})`);
  const www = base.host;
  const apexHost = apex ?? www.replace(/^www\./, '');
  const results = [];
  const check = (id, ok, detail) => results.push({ id, ok: Boolean(ok), detail });
  const get = async (url, method = 'GET') => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await fetchImpl(url, {
          method,
          redirect: 'manual',
          headers: { 'user-agent': 'symplycity-smoke-live' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (err) {
        if (attempt >= 3) throw new Error(`${method} ${url}: ${err.message}`, { cause: err });
        await new Promise((r) => setTimeout(r, 2000 * attempt));
      }
    }
  };
  const at = (path) => new URL(path, base).toString();

  // L1 the build identity
  const v = await get(at('/version.json'));
  let version;
  try {
    version = v.status === 200 ? JSON.parse(await v.text()) : null;
  } catch {
    version = null;
  }
  check('L1 version.json', version !== null, `-> ${v.status}${version ? ` ${version.sha}` : ''}`);
  if (version) {
    check('L1 context', version.context === 'production', `context "${version.context}"`);
    if (sha) check('L1 sha', version.sha === sha, `live ${version.sha}, expected ${sha}`);
  }

  // L2/L3 home page and headers
  const home = await get(at('/'));
  const homeHtml = await home.text();
  check('L2 home', home.status === 200, `GET / -> ${home.status}`);
  for (const [name, rule] of Object.entries(expected.headers)) {
    const value = home.headers.get(name);
    let ok = value !== null;
    if (ok && rule.equals) ok = value.toLowerCase() === rule.equals.toLowerCase();
    if (ok && rule.includes) ok = rule.includes.every((frag) => value.includes(frag));
    if (ok && rule.forbid) ok = !rule.forbid.some((re) => new RegExp(re, 'i').test(value));
    check(`L3 ${name}`, ok, value === null ? 'missing' : `"${value}"`);
  }
  const hsts = home.headers.get('strict-transport-security') ?? '';
  check(
    'L3 hsts no preload',
    !/preload/i.test(hsts),
    `"${hsts}" (preload not before Mar 5, handoff R5)`,
  );
  const xrt = home.headers.get('x-robots-tag');
  check('L3 x-robots-tag absent', xrt === null, xrt === null ? 'absent' : `"${xrt}"`);
  check('L3 x-powered-by absent', !home.headers.has('x-powered-by'), 'X-Powered-By');
  const homeMeta = metaRobots(homeHtml);
  check('L3 meta robots', !/noindex/i.test(homeMeta), homeMeta || 'no robots meta');

  // L4 one-hop 301s to https://www (apex, http, path and query kept)
  const hops = [
    [`http://${www}/`, `https://${www}/`],
    [`http://${apexHost}/`, `https://${www}/`],
    [`https://${apexHost}/`, `https://${www}/`],
    [`https://${apexHost}/about/?ref=smoke`, `https://${www}/about/?ref=smoke`],
    [`http://${www}/contact/`, `https://${www}/contact/`],
  ];
  for (const [from, to] of hops) {
    const r = await get(from);
    const loc = r.headers.get('location');
    check(`L4 ${from}`, r.status === 301 && loc === to, `-> ${r.status} ${loc ?? ''}`);
  }

  // L11 R1: /nominate/ is a 302 on this host to the nomination section, UTMs kept before the #
  const nom = await get(at('/nominate/?utm_source=smoke'));
  const nomLoc = nom.headers.get('location');
  const nomTo = nomLoc ? new URL(nomLoc, at('/')) : null;
  check(
    'L11 /nominate/',
    nom.status === 302 &&
      nomTo?.host === www &&
      nomTo.pathname === '/maple-meadows/' &&
      nomTo.search === '?utm_source=smoke' &&
      nomTo.hash === '#nominate',
    `-> ${nom.status} ${nomLoc ?? ''}`,
  );

  // L5 robots.txt: production rules and the sitemap line
  const robots = await get(at('/robots.txt'));
  const robotsTxt = robots.status === 200 ? await robots.text() : '';
  check('L5 robots.txt', robots.status === 200, `-> ${robots.status}`);
  check(
    'L5 robots sitemap line',
    robotsTxt.includes(`Sitemap: ${base.origin}/sitemap.xml`),
    'Sitemap: line',
  );
  const starGroup = robotsTxt.split(/\n\s*\n/).find((g) => /^User-agent:\s*\*\s*$/im.test(g)) ?? '';
  check(
    'L5 robots allows *',
    starGroup !== '' && !/^Disallow:\s*\/\s*$/im.test(starGroup),
    starGroup ? 'User-agent: * is not Disallow: /' : 'no User-agent: * group',
  );

  // L6 sitemap: every <loc> on the canonical origin
  const sm = await get(at('/sitemap.xml'));
  const smXml = sm.status === 200 ? await sm.text() : '';
  const locs = [...smXml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
  check(
    'L6 sitemap.xml',
    sm.status === 200 && locs.length > 0,
    `-> ${sm.status}, ${locs.length} URLs`,
  );
  const offOrigin = locs.filter((l) => !l.startsWith(`${base.origin}/`));
  check('L6 sitemap origin', offOrigin.length === 0, offOrigin.join(' ') || 'all on origin');

  // L7 every sitemap URL and every urls.json entry
  const pages = new Map(
    locs.map((l) => [
      new URL(l).pathname + new URL(l).search,
      {
        status: 200,
        indexable: true,
        inSitemap: true,
      },
    ]),
  );
  for (const u of urls) {
    const prev = pages.get(u.path);
    pages.set(u.path, { ...u, inSitemap: prev?.inSitemap ?? false });
  }
  // L12 a limited release never advertises its deferred pages: one in the sitemap fails here, and
  // is still held to 200 by L7 (no sitemap URL is exempt). Their 404s are checked further down. A
  // urls.json row that claims a deferred page as live contradicts the manifest and fails.
  const deferredSet = new Set(deferred);
  for (const l of locs) {
    const path = new URL(l).pathname;
    if (deferredSet.has(path))
      check(
        `L12 sitemap lists deferred ${path}`,
        false,
        'deferred pages must not be in the sitemap',
      );
  }
  for (const u of urls) {
    if (!deferredSet.has(u.path) || u.status === 404) continue;
    check(`L12 release scope ${u.path}`, false, `urls.json wants ${u.status}; deferred`);
  }
  for (const [path, want] of pages) {
    // A deferred urls.json 404 row outside the sitemap: the L12 404 checks below cover it.
    if (deferredSet.has(path) && !want.inSitemap) continue;
    const r = await get(at(path));
    const html = r.status === 200 ? await r.text() : '';
    check(`L7 ${path}`, r.status === want.status, `-> ${r.status} (want ${want.status})`);
    if (r.status !== 200 || want.status !== 200) continue;
    const noindex = /noindex/i.test(`${r.headers.get('x-robots-tag') ?? ''} ${metaRobots(html)}`);
    if (want.indexable) {
      check(`L7 ${path} indexable`, !noindex, noindex ? 'noindex found' : 'no noindex');
      const canon = canonicalOf(html);
      check(`L7 ${path} canonical`, canon === at(path), `canonical ${canon}`);
    } else {
      check(`L7 ${path} noindex`, noindex, noindex ? 'noindex' : 'indexable but listed as not');
      check(`L7 ${path} not in sitemap`, !want.inSitemap, 'non-indexable URL in sitemap');
    }
  }

  // L8 a real 404 page (ErrorDocument), not Apache's default
  const nf = await get(at(`/zz-smoke-${Math.random().toString(36).slice(2, 8)}/`));
  const nfHtml = await nf.text();
  check('L8 404 status', nf.status === 404, `-> ${nf.status}`);
  const describe404 = (html) =>
    isBranded404(html)
      ? 'site 404 page'
      : APACHE_DEFAULT_404.test(html)
        ? "Apache's default page"
        : `not the site page (${html.length} bytes: ${JSON.stringify(html.slice(0, 40))})`;
  check('L8 404 page', isBranded404(nfHtml), describe404(nfHtml));
  // A missing asset and a missing script keep a plain 404 (never a 200, never a redirect).
  for (const path of ['/_astro/zz-smoke-missing.js', '/api/zz-smoke-missing.php']) {
    const r = await get(at(path));
    check(`L8 404 ${path}`, r.status === 404, `-> ${r.status}`);
  }

  // L12 deferred pages of a limited release: a true 404 with the branded page, never a 200
  for (const path of deferredSet) {
    const r = await get(at(path));
    const html = await r.text();
    const live = r.status === 200 ? ' (live: remove it from security/release-scope.json)' : '';
    check(`L12 deferred ${path}`, r.status === 404, `-> ${r.status} (want 404)${live}`);
    if (r.status !== 404) continue;
    check(`L12 deferred ${path} page`, isBranded404(html), describe404(html));
  }

  // L10 the lead handler (D20): POST only, and a honeypot submission is dropped with a 303 to thanks
  if (leadHandler) {
    const lg = await get(at('/api/lead.php'));
    check('L10 lead GET', lg.status === 405, `GET /api/lead.php -> ${lg.status} (want 405)`);
    const body = new URLSearchParams({
      name: 'Smoke check',
      business: 'Smoke check',
      email: 'smoke@example.com',
      phone: '000 000 0000',
      postal: 'V2X 1A1',
      city: 'other',
      company_website: 'smoke-live honeypot: dropped, never mailed',
    }).toString();
    const lp = await fetchImpl(at('/api/lead.php'), {
      method: 'POST',
      redirect: 'manual',
      headers: {
        origin: base.origin,
        'content-type': 'application/x-www-form-urlencoded',
        'user-agent': 'symplycity-smoke-live',
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const loc = lp.headers.get('location');
    check(
      'L10 lead honeypot',
      lp.status === 303 && loc === '/advertise/thanks/',
      `POST honeypot -> ${lp.status} ${loc ?? ''}`,
    );
  }

  // L9 certificates for both names
  for (const host of [www, apexHost]) {
    try {
      const c = await certImpl(host);
      check(`L9 cert ${host}`, covers(c.names, host), `covers ${c.names.join(', ')}`);
      check(`L9 cert ${host} expiry`, c.days >= minCertDays, `${c.days} days left`);
    } catch (err) {
      check(`L9 cert ${host}`, false, err.message);
    }
  }
  return results;
}

async function main() {
  const { values: opt } = parseArgs({
    options: {
      origin: { type: 'string', default: 'https://www.symplycity.com' },
      apex: { type: 'string' },
      sha: { type: 'string' },
      urls: { type: 'string', default: 'tests/fixtures/urls.json' },
      release: { type: 'string', default: 'security/release-scope.json' },
      'min-cert-days': { type: 'string', default: '14' },
      'no-lead': { type: 'boolean', default: false },
    },
  });
  const expected = JSON.parse(readFileSync('security/expected-headers.json', 'utf8'));
  let urls = [];
  if (existsSync(opt.urls)) urls = loadUrlList(readFileSync(opt.urls, 'utf8'));
  else console.log(`note: ${opt.urls} not found; checking the sitemap URLs only`);
  // No manifest (an older commit, e.g. a rollback) means a full release: every sitemap URL is 200.
  let release = { scope: 'full', deferred: [] };
  if (existsSync(opt.release)) release = loadReleaseScope(readFileSync(opt.release, 'utf8'));
  else console.log(`note: ${opt.release} not found; expecting a full release`);
  console.log(`release scope: ${release.scope} (${release.deferred.length} deferred pages)`);
  const results = await smokeLive({
    origin: opt.origin,
    apex: opt.apex,
    sha: opt.sha,
    urls,
    deferred: release.deferred,
    expected,
    minCertDays: Number(opt['min-cert-days']),
    leadHandler: !opt['no-lead'],
  });
  for (const r of results) console.log(`${r.ok ? '✔' : '✖'} ${r.id}: ${r.detail}`);
  const failed = results.filter((r) => !r.ok);
  console.log(`smoke-live ${opt.origin}: ${failed.length ? `FAIL (${failed.length})` : 'PASS'}`);
  process.exitCode = failed.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`smoke-live error: ${err.message}`);
    process.exitCode = 2;
  });
}
