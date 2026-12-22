// Smoke check for the CMS admin origin after an upload (SC-CMS-HOST-REDIRECT-2313). Read-only GET/HEAD requests, no credentials.
// Usage: node scripts/smoke-cms.mjs --origin https://cms.symplycity.com --sha <commit>
import { pathToFileURL } from 'node:url';

/** Pure check over fetch-like responses so the redirect rules are unit-tested offline. Returns a list of failures (empty = pass). */
export async function smokeCms({ origin, sha = '', fetchFn = fetch }) {
  const host = new URL(origin).host;
  const fail = [];
  for (const path of ['/', '/config.yml']) {
    // Plain HTTP must go to HTTPS on the SAME host and path: one hop, no folder prefix repeated.
    const res = await fetchFn(`http://${host}${path}`, { method: 'HEAD', redirect: 'manual' });
    const loc = res.headers.get('location') ?? '';
    if (![301, 302, 308].includes(res.status))
      fail.push(`http ${path}: expected a redirect, got ${res.status}`);
    else if (loc !== `https://${host}${path}`)
      fail.push(
        `http ${path}: redirects to ${loc}, expected https://${host}${path} (no repeated folder prefix)`,
      );
  }
  const root = await fetchFn(`${origin}/`, { redirect: 'manual' });
  if (root.status !== 200) fail.push(`https /: expected 200, got ${root.status}`);
  const cfg = await fetchFn(`${origin}/config.yml`, { redirect: 'manual' });
  if (cfg.status !== 200) fail.push(`https /config.yml: expected 200, got ${cfg.status}`);
  if (!/noindex/i.test(root.headers.get('x-robots-tag') ?? ''))
    fail.push('x-robots-tag noindex missing');
  if (!(root.headers.get('content-security-policy') ?? '').includes("default-src 'self'"))
    fail.push('content-security-policy missing');
  if (sha) {
    const v = await fetchFn(`${origin}/cms-version.json`, { redirect: 'manual' });
    const body = v.status === 200 ? await v.text() : '';
    if (!body.includes(sha)) fail.push(`cms-version.json does not show ${sha}`);
  }
  return fail;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // A flag that is absent or has no value is undefined, never the next token or argv[0].
  const arg = (n) => {
    const i = process.argv.indexOf(n);
    const v = i === -1 ? undefined : process.argv[i + 1];
    return v === undefined || v.startsWith('--') ? undefined : v;
  };
  const origin = arg('--origin');
  if (!origin) {
    console.error('usage: smoke-cms.mjs --origin https://host [--sha <commit>]');
    process.exit(2);
  }
  const failures = await smokeCms({ origin, sha: arg('--sha') });
  if (failures.length) {
    for (const f of failures) console.error(`FAIL ${f}`);
    process.exit(1);
  }
  console.log('cms smoke check passed');
}
