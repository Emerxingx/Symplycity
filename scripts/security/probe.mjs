// S6 live probes against a deployed preview, utwebqdev or production (handoff Appendix C).
// Standard fetch and node:http(s) only. The preview credential comes from GATE_PREVIEW_AUTH ("user:password")
// in the environment, never from the repo, and is sent only to the probed host.
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

/** One request with the path sent byte for byte (fetch would normalise //, %2e, %00). */
function rawRequest(base, method, path, headers) {
  return new Promise((resolve, reject) => {
    const send = base.protocol === 'https:' ? httpsRequest : httpRequest;
    const req = send(
      {
        hostname: base.hostname,
        port: base.port || undefined,
        path,
        method,
        headers,
        timeout: 15000,
      },
      (res) => {
        res.resume();
        resolve({ status: res.statusCode, location: res.headers.location ?? null });
      },
    );
    req.on('timeout', () => req.destroy(new Error(`timeout: ${method} ${path}`)));
    req.on('error', reject);
    req.end();
  });
}

const SENSITIVE = [
  '/.env',
  '/.git/HEAD',
  '/.git/config',
  '/package.json',
  '/package-lock.json',
  '/netlify.toml',
  '/astro.config.mjs',
  '/src/',
  '/node_modules/',
  '/.vscode/',
  '/@vite/client',
  '/__vite_ping',
  '/server-status',
];
const LISTINGS = ['/_astro/', '/images/', '/uploads/'];
const REDIRECT_PROBES = [
  '/q/zz-test?url=https://evil.example',
  '/q/%2F%2Fevil.example',
  '/q/%5Cevil.example',
  '/q/..%2f..%2fevil.example',
  '/go/x?to=//evil.example',
  '/go/x?to=https://evil.example',
  '//evil.example/%2e%2e',
  '/q/zz-test%00',
  // R1: the site's own redirect must stay on this host
  '/nominate/',
  '/nominate',
];

/**
 * @param {{url: string, target: string, auth?: string, expected: object, redirectHosts: string[]}} o
 * @returns {Promise<{id: string, ok: boolean, detail: string}[]>}
 */
export async function probe({ url, target, auth, expected, redirectHosts }) {
  const base = new URL(url);
  const protectedTarget = target !== 'production';
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(base.hostname);
  if (base.protocol !== 'https:' && !local)
    throw new Error(`refusing to probe ${base.origin}: https only`);
  // The credential goes only to protected targets, and only to the probed origin.
  const sendAuth = protectedTarget && auth;
  const headers = sendAuth
    ? { authorization: `Basic ${Buffer.from(auth).toString('base64')}` }
    : {};
  const get = (path, opts = {}) =>
    fetch(new URL(path, base), {
      redirect: 'manual',
      headers,
      ...opts,
      signal: AbortSignal.timeout(15000),
    });
  const results = [];
  const check = (id, ok, detail) => results.push({ id, ok, detail });

  // S6.1 access control
  const anon = await fetch(base, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  if (protectedTarget) {
    check('S6.1 access', anon.status === 401, `unauthenticated GET / -> ${anon.status} (want 401)`);
    if (!auth) throw new Error('GATE_PREVIEW_AUTH is not set; cannot probe a protected site');
  } else check('S6.1 access', anon.status === 200, `GET / -> ${anon.status} (want 200)`);

  const home = await get('/');
  const homeHtml = await home.text();
  check('S6.1 home', home.status === 200, `GET / -> ${home.status}`);

  // S6.2 robots
  const robots = home.headers.get('x-robots-tag') ?? '';
  if (protectedTarget) check('S6.2 robots', /noindex/i.test(robots), `X-Robots-Tag: "${robots}"`);
  else
    check(
      'S6.2 robots',
      !/noindex/i.test(robots),
      `X-Robots-Tag: "${robots}" (production must not be noindex)`,
    );

  const meta = (homeHtml.match(/<meta\b[^>]*name\s*=\s*["']?robots[^>]*>/i) ?? [''])[0];
  if (protectedTarget) check('S6.2 robots meta', /noindex/i.test(meta), meta || 'no robots meta');
  else check('S6.2 robots meta', !/noindex/i.test(meta), meta || 'no robots meta');

  // S6.3 security headers
  const customDomain = !/(\.netlify\.app|^localhost|^127\.0\.0\.1)$/.test(base.hostname);
  for (const [name, rule] of Object.entries(expected.headers)) {
    if (rule.customDomainOnly && !customDomain) continue;
    const value = home.headers.get(name);
    let ok = value !== null;
    if (ok && rule.equals) ok = value.toLowerCase() === rule.equals.toLowerCase();
    if (ok && rule.includes) ok = rule.includes.every((frag) => value.includes(frag));
    if (ok && rule.forbid) ok = !rule.forbid.some((re) => new RegExp(re, 'i').test(value));
    check(`S6.3 ${name}`, ok, value === null ? 'missing' : `"${value}"`);
  }

  // S6.4 sensitive and dev paths, S6.5 directory listings
  for (const path of SENSITIVE) {
    const r = await get(path);
    check(`S6.4 ${path}`, r.status === 404, `-> ${r.status} (want 404)`);
  }
  // Source maps of the scripts the home page actually loads (up to five).
  const scripts = [...homeHtml.matchAll(/<script\b[^>]*\ssrc\s*=\s*["']?(\/[^"'\s>]+\.m?js)/gi)];
  for (const [, src] of scripts.slice(0, 5)) {
    const r = await get(`${src}.map`);
    check(`S6.4 ${src}.map`, r.status === 404, `-> ${r.status} (want 404)`);
  }
  for (const path of LISTINGS) {
    const r = await get(path);
    const body = await r.text();
    check(`S6.5 ${path}`, r.status === 404 && !/Index of/i.test(body), `-> ${r.status}`);
  }

  // S6.6 http -> https (only for https targets; certificate validity is implied by fetch succeeding)
  if (base.protocol === 'https:') {
    const plain = await fetch(`http://${base.host}/`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
    const loc = plain.headers.get('location') ?? '';
    check(
      'S6.6 https',
      [301, 308].includes(plain.status) && loc.startsWith(`https://${base.host}/`),
      `http:// -> ${plain.status} ${loc}`,
    );
  }

  // S6.7 open redirects
  const okHosts = new Set([base.host, ...redirectHosts]);
  for (const path of REDIRECT_PROBES) {
    const seen = {};
    for (const method of ['GET', 'HEAD', 'POST']) {
      const r = await rawRequest(base, method, path, headers);
      const loc = r.location;
      seen[method] = { status: r.status, loc };
      const host = loc ? new URL(loc, base).host : null;
      check(
        `S6.7 ${method} ${path}`,
        host === null || okHosts.has(host),
        loc ? `Location: ${loc}` : `-> ${r.status}`,
      );
    }
    // HEAD must answer like GET; POST gets 405, or the same redirect as GET.
    check(
      `S6.7 HEAD=GET ${path}`,
      seen.HEAD.status === seen.GET.status && seen.HEAD.loc === seen.GET.loc,
      `GET ${seen.GET.status}, HEAD ${seen.HEAD.status}`,
    );
    const postOk =
      [405, 404].includes(seen.POST.status) ||
      (seen.POST.status === seen.GET.status && seen.POST.loc === seen.GET.loc);
    check(`S6.7 POST ${path}`, postOk, `POST ${seen.POST.status}`);
  }

  // S6.11 R1: /nominate/ is a 302 to this host's /maple-meadows/#nominate, UTMs kept before the #
  for (const [path, search] of [
    ['/nominate/', ''],
    ['/nominate', ''],
    [
      '/nominate/?utm_source=instagram&utm_medium=social',
      '?utm_source=instagram&utm_medium=social',
    ],
  ]) {
    const r = await rawRequest(base, 'GET', path, headers);
    const to = r.location ? new URL(r.location, base) : null;
    check(
      `S6.11 ${path}`,
      r.status === 302 &&
        to?.host === base.host &&
        to.pathname === '/maple-meadows/' &&
        to.search === search &&
        to.hash === '#nominate',
      `-> ${r.status} ${r.location ?? ''}`,
    );
  }

  // S6.9 cookies: none on public pages, except the host's auth cookie on protected targets
  for (const cookie of home.headers.getSetCookie()) {
    const flagsOk =
      /;\s*secure/i.test(cookie) &&
      /;\s*httponly/i.test(cookie) &&
      /;\s*samesite=(lax|strict)/i.test(cookie);
    check(
      'S6.9 cookie',
      protectedTarget && flagsOk,
      `Set-Cookie ${cookie.split('=')[0]} (flags ${flagsOk ? 'ok' : 'missing'})`,
    );
  }

  // S6.10 information leaks
  check(
    'S6.10 x-powered-by',
    !home.headers.has('x-powered-by'),
    home.headers.get('x-powered-by') ?? 'absent',
  );
  const server = home.headers.get('server') ?? '';
  check('S6.10 server', !/\d/.test(server), `Server: "${server}"`);
  const missing = await get('/zz-no-such-page-404/');
  const body = await missing.text();
  check(
    'S6.10 404 page',
    missing.status === 404 && !/\n\s+at .+:\d+:\d+|Traceback/.test(body),
    `-> ${missing.status}`,
  );

  // S6.8 form abuse needs forms and test sinks on utwebqdev (F-03+); reported, not silently passed.
  if (target === 'utwebqdev')
    results.push({ id: 'S6.8 form abuse', skip: true, detail: 'no forms deployed yet' });

  return results;
}
