// D20 lead handler: the route table generator, and the real public/api/lead.php run under PHP's
// built-in server with a mail spool instead of mail(). Run: npm run test:security.
// Without a `php` binary the PHP cases skip locally; in CI (CI=true) they fail instead.
import { spawn, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { leadRoutes, routesPhp } from '../write-lead-routes.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CITY = {
  id: 'maple-meadows',
  title_name: 'Maple Meadows',
  status: 'selling',
  country: 'CA',
  service_area: { postal_prefixes: ['V2X', 'v2w', 'V3Y'] },
  publisher: {
    display_name: 'EmerXing Media',
    lead_email: 'publisher@example.com',
    booking_url: 'https://calendly.com/emerxing',
  },
};
const US = {
  id: 'seattle-north',
  status: 'live',
  country: 'US',
  service_area: { postal_prefixes: ['981'] },
  publisher: {
    display_name: 'North',
    lead_email: 'north@example.com',
    booking_url: 'https://calendly.com/n',
  },
};
const US5 = {
  ...US,
  id: 'seattle-core',
  service_area: { postal_prefixes: ['98101'] },
  publisher: { ...US.publisher, lead_email: 'core@example.com' },
};
const US5_ROUTE = {
  email: 'core@example.com',
  name: 'North',
  country: 'US',
  booking_url: 'https://calendly.com/n',
  prefixes: ['98101'],
};
const SETTINGS = {
  contact: { email: 'info@emerxing.com' },
  booking: { calendly_url: 'https://calendly.com/emerxing' },
};
const table = (target) => leadRoutes([CITY, US], target, SETTINGS);
/**
 * 981 and 98101 can't both come out of the generator (or pass gCities). This table adds seattle-core
 * by hand so the PHP longest-prefix fallback in lead_route() is still tested.
 */
const overlapTable = (target) => {
  const t = table(target);
  return { ...t, cities: { ...t.cities, 'seattle-core': US5_ROUTE } };
};

describe('write-lead-routes', () => {
  test('routes selling and live cities with a lead email; marks staging off production', () => {
    const planned = { ...CITY, id: 'later', status: 'planned', service_area: {} };
    const noPublisher = { ...CITY, id: 'quiet', publisher: undefined, service_area: {} };
    const t = leadRoutes([CITY, planned, noPublisher], 'production', SETTINGS);
    assert.equal(t.staging, false);
    assert.equal(t.hq.email, 'info@emerxing.com');
    assert.deepEqual(Object.keys(t.cities), ['maple-meadows']);
    assert.deepEqual(Object.keys(t.hqCities), ['quiet']);
    assert.deepEqual(t.cities['maple-meadows'].prefixes, ['V2X', 'V2W', 'V3Y']);
    assert.equal(leadRoutes([CITY], 'preview', SETTINGS).staging, true);
  });
  test('rejects a bad email, prefix, booking URL or a prefix in two cities', () => {
    const pub = CITY.publisher;
    const bad = (c) => () => leadRoutes([c], 'production', SETTINGS);
    assert.throws(bad({ ...CITY, publisher: { ...pub, lead_email: 'a@b' } }), /not an address/);
    assert.throws(bad({ ...CITY, service_area: { postal_prefixes: ['V2'] } }), /prefixes/);
    assert.throws(
      bad({ ...CITY, publisher: { ...pub, booking_url: 'http://x.example' } }),
      /https/,
    );
    assert.throws(
      () => leadRoutes([CITY, { ...CITY, id: 'twin' }], 'production', SETTINGS),
      /in both/,
    );
  });
  test('rejects one prefix inside another, in either order, but allows sibling ZIPs', () => {
    assert.throws(
      () => leadRoutes([US, US5], 'production', SETTINGS),
      /98101 \(seattle-core\) overlaps 981 \(seattle-north\)/,
    );
    assert.throws(
      () => leadRoutes([US5, US], 'production', SETTINGS),
      /981 \(seattle-north\) overlaps 98101/,
    );
    const inCity = { ...US, service_area: { postal_prefixes: ['981', '98101'] } };
    assert.throws(() => leadRoutes([inCity], 'production', SETTINGS), /overlaps/);
    const sibling = { ...US5, id: 'seattle-east', service_area: { postal_prefixes: ['98102'] } };
    const t = leadRoutes([US5, sibling], 'production', SETTINGS);
    assert.deepEqual(Object.keys(t.cities), ['seattle-core', 'seattle-east']);
  });
  test('the PHP file guards direct requests and embeds the table as a nowdoc', () => {
    const php = routesPhp(table('production'));
    assert.match(php, /defined\('SYMPLY_LEAD'\)/);
    assert.match(php, /<<<'JSON'\n\{.*\}\nJSON, true/s);
  });
});

describe('lead.php test seams', () => {
  test('SYMPLY_* settings are read only under the php -S test server', () => {
    const src = readFileSync(join(REPO, 'public', 'api', 'lead.php'), 'utf8');
    const reads = src.match(/getenv\([^)]*\)/g) ?? [];
    // HOME (the home dir fallback), the SYMPLY_LEAD_TEST gate and the gated getenv($name).
    assert.deepEqual(
      reads.sort(),
      ['getenv($name)', "getenv('HOME')", "getenv('SYMPLY_LEAD_TEST')"].sort(),
    );
    assert.match(
      src,
      /if \(PHP_SAPI !== 'cli-server' \|\| !getenv\('SYMPLY_LEAD_TEST'\)\) \{\n\s+return '';/,
    );
  });
});

const hasPhp = spawnSync('php', ['-v']).status === 0;
const skip = !hasPhp && !process.env.CI ? 'php not installed (CI runs these)' : false;

// In CI a missing php must fail loudly, never skip or pass silently.
test('php is available for the handler tests', { skip }, () => {
  assert.ok(hasPhp, 'php is required in CI to run the lead.php cases (ubuntu-latest ships it)');
});

const freePort = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

/** Starts the handler under `php -S` in its own temp tree; returns helpers. */
async function startHandler(
  table,
  rateLimit = 5,
  { salt = 'test-salt-0123456789', brokenMail = false } = {},
) {
  const root = mkdtempSync(join(tmpdir(), 'lead-'));
  const web = join(root, 'web');
  const priv = join(root, 'private');
  mkdirSync(join(web, 'api'), { recursive: true });
  mkdirSync(priv);
  if (salt) writeFileSync(join(priv, 'config.php'), `<?php return ['salt' => '${salt}'];\n`);
  for (const f of ['lead.php', '_lead_lib.php'])
    copyFileSync(join(REPO, 'public', 'api', f), join(web, 'api', f));
  writeFileSync(join(web, 'api', '_routes.php'), routesPhp(table));
  // brokenMail: the spool path is a directory, so the spooled mail write fails exactly like a refused mail() would.
  const spool = brokenMail ? root : join(root, 'mail.jsonl');
  const port = await freePort();
  const child = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', web], {
    env: {
      ...process.env,
      SYMPLY_LEAD_TEST: '1',
      SYMPLY_RATE_LIMIT: String(rateLimit),
      SYMPLY_PRIVATE_DIR: priv,
      SYMPLY_MAIL_SPOOL: spool,
    },
    stdio: 'ignore',
  });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`${base}/api/lead.php`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  const post = (fields, headers = {}) =>
    fetch(`${base}/api/lead.php`, {
      method: 'POST',
      redirect: 'manual',
      headers: { origin: base, 'content-type': 'application/x-www-form-urlencoded', ...headers },
      body: new URLSearchParams(fields).toString(),
    });
  const mails = () =>
    existsSync(spool)
      ? readFileSync(spool, 'utf8')
          .trim()
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l))
      : [];
  const leads = (sub = '') => {
    const dir = join(priv, sub, 'leads');
    if (!existsSync(dir)) return [];
    const month = new Date().toISOString().slice(0, 7);
    const f = join(dir, `${month}.jsonl`);
    return existsSync(f)
      ? readFileSync(f, 'utf8')
          .trim()
          .split('\n')
          .map((l) => JSON.parse(l))
      : [];
  };
  const stop = () => {
    child.kill();
    rmSync(root, { recursive: true, force: true });
  };
  return { base, priv, post, mails, leads, stop };
}

let n = 0;
const lead = (extra = {}) => ({
  name: 'QA Test',
  business: 'QA TEST Co',
  email: 'qa@example.com',
  phone: '604 555 0100',
  postal: 'v2x 1a1',
  city: 'maple-meadows',
  message: `test ${++n}`,
  t: String(Date.now() - 30000),
  ...extra,
});

describe('lead.php', { skip }, () => {
  let h;
  // overlapTable: the hand-built 981 + 98101 pair, for the PHP longest-prefix fallback.
  before(async () => (h = await startHandler(overlapTable('production'), 100)));
  after(() => h?.stop());

  test('GET is 405; cross-origin is 403; unknown field is 400; big body is 413', async () => {
    assert.equal((await fetch(`${h.base}/api/lead.php`)).status, 405);
    assert.equal((await h.post(lead(), { origin: 'https://evil.example' })).status, 403);
    assert.equal((await h.post({ ...lead(), to: 'x@evil.example' })).status, 400);
    assert.equal((await h.post({ ...lead(), message: 'x'.repeat(20000) })).status, 413);
    assert.equal(h.mails().length, 0);
  });
  test('the honeypot is dropped silently', async () => {
    const r = await h.post(lead({ company_website: 'http://spam.example' }));
    assert.equal(r.status, 303);
    assert.equal(r.headers.get('location'), '/advertise/thanks/');
    assert.equal(h.mails().length, 0);
    assert.equal(h.leads().length, 0);
  });
  test('every failing field comes back at once, as codes only', async () => {
    const r = await h.post(lead({ name: '', email: 'nope', postal: 'DX1 1A1', phone: 'call me' }));
    assert.equal(r.status, 303);
    assert.equal(
      r.headers.get('location'),
      '/maple-meadows/advertise/?errors=name,email-format,phone-format,postal-format#lead-form',
    );
  });
  test('a missing or blank postal code is refused and nothing is stored or mailed (SC-FORM-15)', async () => {
    const before = h.mails().length;
    for (const postal of ['', '   ']) {
      const r = await h.post(lead({ postal }));
      assert.equal(r.status, 303);
      assert.match(r.headers.get('location'), /\?errors=postal#lead-form$/);
    }
    assert.equal(h.mails().length, before);
  });
  test('postal case and spacing are normalised in the record and the mail (SC-FORM-15)', async () => {
    await h.post(lead({ postal: ' v2x1a1 ' }));
    assert.equal(h.leads().at(-1).postal, 'V2X 1A1');
    assert.match(h.mails().at(-1).text, /Postal: {12}V2X 1A1/);
  });
  test('a valid lead is stored, then mailed to head office only: no publisher recipient and no Cc (SC-FORM-14C)', async () => {
    const r = await h.post(lead({ utm_source: 'postcard' }));
    assert.equal(r.headers.get('location'), '/maple-meadows/advertise/thanks/');
    const m = h.mails().at(-1);
    assert.equal(m.to, 'info@emerxing.com');
    assert.ok(!('Cc' in m.headers) && !('Bcc' in m.headers));
    assert.doesNotMatch(m.body + m.text + m.html, /publisher@example\.com/);
    assert.equal(m.headers.From, 'SymplyCity leads <leads@symplycity.com>');
    assert.equal(m.headers['Reply-To'], 'qa@example.com');
    assert.match(m.text, /Postal: {12}V2X 1A1/);
    assert.doesNotMatch(m.text, /consent/i);
    assert.match(m.text, /source=postcard/);
    assert.match(
      m.headers['Content-Type'],
      /^multipart\/alternative; boundary="lead-[0-9a-f]{24}"$/,
    );
    assert.match(m.body, /Content-Transfer-Encoding: base64/);
    assert.match(m.html, /S<span style="color:#BC0000">y<\/span>mpl/);
    assert.match(m.html, /'DM Sans', Arial/);
    assert.match(m.html, /'Source Serif 4', Georgia/);
    assert.doesNotMatch(m.html, /<img|<link|@import|https?:\/\/(?!calendly)/i);
    const rec = h.leads().at(-1);
    assert.equal(rec.routed, 'maple-meadows');
    assert.ok(!('consent' in rec) && !('consent_v' in rec), 'no marketing permission is recorded');
    for (const k of ['t', 'company_website', 'ip', 'user_agent']) assert.ok(!(k in rec), k);
  });
  test('"other" routes by postal prefix; no match goes to HQ as a new market', async () => {
    let r = await h.post(lead({ city: 'other', postal: 'V3Y 2B2' }));
    assert.equal(r.headers.get('location'), '/maple-meadows/advertise/thanks/');
    r = await h.post(lead({ city: 'other', postal: '10001' }));
    assert.equal(r.headers.get('location'), '/advertise/thanks/');
    const m = h.mails().at(-1);
    assert.equal(m.to, 'info@emerxing.com');
    assert.match(m.subject, /new market/);
    assert.deepEqual(h.leads().at(-1).tags, ['new-market']);
  });
  test('US ZIPs: a 5-digit prefix wins over its 3-digit prefix (fallback; the generator refuses it)', async () => {
    await h.post(lead({ city: 'other', postal: '98101-1234' }));
    assert.equal(h.mails().at(-1).to, 'info@emerxing.com');
    await h.post(lead({ city: 'other', postal: '98115' }));
    assert.equal(h.mails().at(-1).to, 'info@emerxing.com');
  });
  test('header injection is neutralised; fast and no-JS submissions are tagged, not dropped', async () => {
    await h.post(lead({ business: 'Evil\r\nBcc: victim@example.com', t: String(Date.now()) }));
    let m = h.mails().at(-1);
    assert.doesNotMatch(m.subject, /[\r\n]/);
    assert.ok(!('Bcc' in m.headers));
    await h.post(
      lead({ name: '<script>alert(1)</script>', message: '<b onclick="x">hi</b>\nline 2' }),
    );
    const x = h.mails().at(-1).html;
    assert.doesNotMatch(x, /<script>|<b onclick/);
    assert.match(x, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(x, /&lt;b onclick=&quot;x&quot;&gt;hi&lt;\/b&gt;<br>/);
    assert.match(m.text, /Tags: fast/);
    await h.post(lead({ t: '' }));
    m = h.mails().at(-1);
    assert.match(m.text, /Tags: nojs/);
  });
  test('more than 3 links is dropped silently, like the honeypot', async () => {
    const before = h.mails().length;
    const links = 'see http://a.example http://b.example www.c.example https://d.example';
    const r = await h.post(lead({ message: links }));
    assert.equal(r.headers.get('location'), '/advertise/thanks/');
    assert.equal(h.mails().length, before);
  });
  test('an error goes back to the page in `return`, only when it is an advertise page', async () => {
    const bad = { name: '', city: 'maple-meadows' };
    let r = await h.post(lead({ ...bad, return: '/advertise/' }));
    assert.equal(r.headers.get('location'), '/advertise/?errors=name#lead-form');
    for (const evil of [
      '//evil.example/',
      'https://evil.example/',
      '/nowhere/advertise/',
      '/advertise/x',
    ]) {
      r = await h.post(lead({ ...bad, return: evil }));
      assert.equal(
        r.headers.get('location'),
        '/maple-meadows/advertise/?errors=name#lead-form',
        evil,
      );
    }
  });
  test('the library and route table are not reachable directly', async () => {
    for (const f of ['_lead_lib.php', '_routes.php'])
      assert.equal((await fetch(`${h.base}/api/${f}`)).status, 404, f);
  });
});

describe('lead.php with an HQ-managed city (selling, no publisher yet)', { skip }, () => {
  let h;
  const hqTable = () => leadRoutes([{ ...CITY, publisher: undefined }], 'production', SETTINGS);
  before(async () => (h = await startHandler(hqTable(), 100)));
  after(() => h?.stop());

  test('the city is accepted, stored and mailed to HQ, not rejected as city-format', async () => {
    const r = await h.post(lead());
    assert.equal(r.status, 303);
    assert.equal(r.headers.get('location'), '/maple-meadows/advertise/thanks/');
    const m = h.mails().at(-1);
    assert.equal(m.to, 'info@emerxing.com');
    assert.doesNotMatch(m.subject, /new market/);
    assert.match(m.subject, /HQ \/ Maple Meadows/);
    const rec = h.leads().at(-1);
    assert.ok(rec, 'the lead is stored');
    assert.ok(!(rec.tags ?? []).includes('new-market'));
  });
  test('an error on the city page goes back to that page', async () => {
    const r = await h.post(lead({ name: '', return: '/maple-meadows/advertise/' }));
    assert.match(
      r.headers.get('location'),
      /^\/maple-meadows\/advertise\/\?errors=name#lead-form$/,
    );
  });
});

describe('lead.php retention', { skip }, () => {
  test('lead files older than 12 months are purged on the next lead', async () => {
    const h = await startHandler(table('production'));
    try {
      const dir = join(h.priv, 'leads');
      mkdirSync(dir, { recursive: true });
      const old = new Date();
      old.setUTCMonth(old.getUTCMonth() - 13);
      const oldFile = join(dir, `${old.toISOString().slice(0, 7)}.jsonl`);
      const recent = new Date();
      recent.setUTCMonth(recent.getUTCMonth() - 6);
      const keptFile = join(dir, `${recent.toISOString().slice(0, 7)}.jsonl`);
      writeFileSync(oldFile, '{}\n');
      writeFileSync(keptFile, '{}\n');
      await h.post(lead());
      assert.equal(existsSync(oldFile), false);
      assert.equal(existsSync(keptFile), true);
    } finally {
      h.stop();
    }
  });
});

describe('lead.php salt and rate-limit storage', { skip }, () => {
  test('without a salt it fails closed: a bare 500, nothing stored, mailed or hashed', async () => {
    for (const salt of ['', 'short']) {
      const h = await startHandler(table('production'), 5, { salt });
      try {
        const r = await h.post(lead());
        assert.equal(r.status, 500, `salt=${JSON.stringify(salt)}`);
        assert.equal((await r.text()).trim(), 'Server error');
        // The honeypot (smoke-live L10) fails closed too, so a missing salt shows at deploy.
        assert.equal((await h.post(lead({ company_website: 'x' }))).status, 500);
        assert.equal(h.mails().length, 0);
        assert.equal(h.leads().length, 0);
        assert.equal(existsSync(join(h.priv, 'ratelimit')), false);
      } finally {
        h.stop();
      }
    }
  });
  test('rate-limit files untouched for over an hour are deleted on the next lead', async () => {
    const h = await startHandler(table('production'));
    try {
      const rl = join(h.priv, 'ratelimit');
      mkdirSync(rl, { recursive: true });
      const stale = join(rl, `${'a'.repeat(64)}.json`);
      const fresh = join(rl, `${'b'.repeat(64)}.json`);
      writeFileSync(stale, '{}');
      writeFileSync(fresh, '{}');
      const old = (Date.now() - 2 * 3600 * 1000) / 1000;
      utimesSync(stale, old, old);
      await h.post(lead());
      assert.equal(existsSync(stale), false);
      assert.equal(existsSync(fresh), true);
      assert.equal(readdirSync(rl).length, 2); // fresh + this lead's own file
    } finally {
      h.stop();
    }
  });
});

describe('lead.php staging separation', { skip }, () => {
  test('staging leads and rate-limit files go to staging/, production ones never do', async () => {
    const stg = await startHandler(table('preview'));
    try {
      // A request cannot pick the folder: an extra field is refused before anything is written.
      assert.equal((await stg.post({ ...lead(), staging: '0' })).status, 400);
      await stg.post(lead());
      assert.equal(stg.leads('staging').length, 1);
      assert.equal(stg.leads().length, 0);
      assert.equal(readdirSync(join(stg.priv, 'staging', 'ratelimit')).length, 1);
      assert.equal(existsSync(join(stg.priv, 'ratelimit')), false);
    } finally {
      stg.stop();
    }
    const prod = await startHandler(table('production'));
    try {
      await prod.post(lead());
      assert.equal(prod.leads().length, 1);
      assert.equal(existsSync(join(prod.priv, 'staging')), false);
    } finally {
      prod.stop();
    }
  });
  test('the staging folder is created only for a lead that passed validation', async () => {
    const h = await startHandler(table('preview'));
    try {
      await h.post(lead({ company_website: 'x' })); // honeypot
      await h.post(lead({ name: '' })); // invalid
      assert.equal(existsSync(join(h.priv, 'staging')), false);
    } finally {
      h.stop();
    }
  });
});

describe('lead.php limits', { skip }, () => {
  let h;
  before(async () => (h = await startHandler(table('preview'))));
  after(() => h?.stop());

  test('staging mails only HQ, marked [STAGING]', async () => {
    await h.post(lead());
    const m = h.mails().at(-1);
    assert.equal(m.to, 'info@emerxing.com');
    assert.match(m.subject, /^\[STAGING\]/);
    assert.ok(!('Cc' in m.headers));
  });
  test('a duplicate within 10 minutes and the 6th lead in an hour send nothing', async () => {
    const same = lead();
    await h.post(same);
    await h.post(same);
    for (let i = 0; i < 4; i++) await h.post(lead());
    const r = await h.post(lead());
    assert.equal(r.status, 303);
    assert.equal(h.mails().length, 5); // 1 + 1 (dupe dropped) + 3 (the 4th is over the limit) = 5
  });
});

// SC-1600-1358 / 1413: the lead_ok cookie. It echoes the random per-submission token the form posts ("sub"), and ONLY when the lead was STORED. Never on
// throttled or duplicate answers, the honeypot, validation errors, or a lead that was mailed but not stored. Needs php; fails in CI, skips locally.
describe('lead.php lead_ok cookie', { skip }, () => {
  const TOKEN = 'a1b2c3d4e5f60718293a4b5c';
  const cookie = (r) => r.headers.getSetCookie().filter((c) => c.startsWith('lead_ok='));
  const tbl = () => overlapTable('production');

  test('a stored lead echoes this submission token, SameSite=Lax, about two minutes, and nothing else', async () => {
    const h = await startHandler(tbl(), 100);
    try {
      const r = await h.post(lead({ sub: TOKEN }));
      assert.equal(r.status, 303);
      const c = cookie(r);
      assert.equal(c.length, 1);
      assert.match(c[0], new RegExp(`^lead_ok=${TOKEN};`));
      assert.match(c[0], /SameSite=Lax/i);
      assert.match(c[0], /Path=\//);
      assert.doesNotMatch(c[0], /HttpOnly/i); // the thanks page reads it
      assert.doesNotMatch(c[0], /qa@example\.com|QA Test|604/); // no personal data
      assert.equal(h.leads().length, 1);
    } finally {
      h.stop();
    }
  });
  test('no token, or a badly shaped one, sets no cookie (the lead is still stored)', async () => {
    const h = await startHandler(tbl(), 100);
    try {
      for (const sub of [
        undefined,
        '',
        '1',
        'ZZZZZZZZZZZZZZZZZZZZZZZZ',
        TOKEN.toUpperCase(),
        'a'.repeat(33),
      ]) {
        const r = await h.post(lead(sub === undefined ? {} : { sub }));
        assert.equal(r.status, 303);
        assert.deepEqual(cookie(r), [], String(sub));
      }
      assert.equal(h.leads().length, 6);
    } finally {
      h.stop();
    }
  });
  test('the honeypot and validation errors set no cookie', async () => {
    const h = await startHandler(tbl(), 100);
    try {
      assert.deepEqual(
        cookie(await h.post(lead({ sub: TOKEN, company_website: 'http://spam.example' }))),
        [],
      );
      const bad = await h.post(lead({ sub: TOKEN, email: 'not-an-email' }));
      assert.match(bad.headers.get('location'), /errors=/);
      assert.deepEqual(cookie(bad), []);
      assert.equal(h.leads().length, 0);
    } finally {
      h.stop();
    }
  });
  test('a duplicate and an over-the-limit lead are answered like a success but set no cookie', async () => {
    const h = await startHandler(tbl(), 2);
    try {
      const same = lead({ sub: TOKEN });
      assert.equal(cookie(await h.post(same)).length, 1); // stored
      assert.deepEqual(cookie(await h.post({ ...same, sub: 'b'.repeat(24) })), []); // duplicate
      assert.equal(cookie(await h.post(lead({ sub: 'c'.repeat(24) }))).length, 1); // 2nd, still within the limit
      assert.deepEqual(cookie(await h.post(lead({ sub: 'd'.repeat(24) }))), []); // over the limit: nothing stored
      assert.equal(h.leads().length, 2);
      assert.equal(h.mails().length, 2);
    } finally {
      h.stop();
    }
  });
  test('storage works but mail fails: the lead is stored, so the cookie is set', async () => {
    const h = await startHandler(tbl(), 100, { brokenMail: true });
    try {
      const r = await h.post(lead({ sub: TOKEN }));
      assert.equal(r.status, 303);
      assert.match(r.headers.get('location'), /advertise\/thanks\/$/);
      assert.equal(cookie(r).length, 1);
      assert.equal(h.leads().length, 1);
    } finally {
      h.stop();
    }
  });
  test('mail works but storage fails: no cookie, so the visitor keeps the draft', async () => {
    const h = await startHandler(tbl(), 100);
    try {
      writeFileSync(join(h.priv, 'leads'), 'a file where the leads folder should be');
      const r = await h.post(lead({ sub: TOKEN }));
      assert.equal(r.status, 303);
      assert.equal(h.mails().length, 1);
      assert.equal(h.leads().length, 0);
      assert.deepEqual(cookie(r), []);
    } finally {
      h.stop();
    }
  });
  test('neither storage nor mail works: the form shows the error card and no cookie is set', async () => {
    const h = await startHandler(tbl(), 100, { brokenMail: true });
    try {
      writeFileSync(join(h.priv, 'leads'), 'a file where the leads folder should be');
      const r = await h.post(lead({ sub: TOKEN }));
      assert.match(r.headers.get('location'), /errors=send/);
      assert.deepEqual(cookie(r), []);
    } finally {
      h.stop();
    }
  });
});
