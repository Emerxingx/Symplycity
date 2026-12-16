// S-02 acceptance: the static stage exits 1 on each of 10 seeded violations and 0 when clean;
// the deployed stage passes on a protected preview and fails when the CSP header is removed.
// Run: npm run test:security (node:test, no extra dependencies).
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createTcpServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GATE = join(REPO, 'scripts', 'security-gate.mjs');
const temps = [];
after(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })));

function gate(args, env = {}) {
  return new Promise((done) => {
    execFile(
      process.execPath,
      [GATE, ...args],
      { env: { ...process.env, ...env } },
      (err, stdout, stderr) => done({ code: err ? err.code : 0, out: `${stdout}${stderr}` }),
    );
  });
}

const page = (body, head = '<meta name="robots" content="noindex, nofollow">') =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8">${head}<title>t</title></head><body>${body}</body></html>`;
const form = (inputs) =>
  page(
    `<form method="post" action="/thanks/" netlify-honeypot="bot-field"><input name="bot-field">${inputs}</form>`,
  );

/** A clean miniature project: the real security/ config plus a tiny src/ and dist/. */
function cleanFixture() {
  const root = mkdtempSync(join(tmpdir(), 'sc-gate-'));
  temps.push(root);
  cpSync(join(REPO, 'security'), join(root, 'security'), { recursive: true });
  const files = {
    'package.json': JSON.stringify({ scripts: { dev: 'astro dev' } }),
    'src/pages/index.astro': '---\nconst t = "hi";\n---\n<p>{t}</p>\n',
    'public/robots.txt': 'User-agent: *\nDisallow: /\n',
    'dist/index.html': page('<p>hi</p><a href="https://calendly.com/emerxing">Book</a>'),
    'dist/contact/index.html': form('<label><input type="checkbox" name="consent"> Yes</label>'),
    'dist/_astro/index.js': 'console.log(1);\n',
  };
  for (const [path, text] of Object.entries(files)) write(root, path, text);
  return root;
}
function write(root, path, data) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), data);
}

// Minimal JPEG whose Exif IFD0 holds a GPS IFD pointer (tag 0x8825).
const tiff = Buffer.from('49492a000800000001002588040001000000' + '1a000000' + '00000000', 'hex');
const app1 = Buffer.concat([
  Buffer.from([0xff, 0xe1, 0, 2 + 6 + tiff.length]),
  Buffer.from('Exif\0\0', 'latin1'),
  tiff,
]);
const gpsJpeg = Buffer.concat([Buffer.from([0xff, 0xd8]), app1, Buffer.from([0xff, 0xd9])]);

const SEEDED = {
  'source map': ['S4', (r) => write(r, 'dist/_astro/index.js.map', '{}'), /index\.js\.map/],
  '.env in dist': [
    'S4',
    (r) => write(r, 'dist/.env', 'X=1'),
    /\.env must not be in the build output/,
  ],
  'set:html': ['S3', (r) => write(r, 'src/pages/raw.astro', '<div set:html={x} />'), /set-html/],
  'reCAPTCHA URL': [
    'S3',
    (r) =>
      write(
        r,
        'src/components/F.astro',
        '<script src="https://www.google.com/recaptcha/api.js"></script>',
      ),
    /recaptcha/,
  ],
  'missing preview noindex': [
    'S4',
    (r) => write(r, 'dist/about/index.html', page('<p>a</p>', '')),
    /about\/index\.html has no <meta name="robots"/,
  ],
  'type=file': [
    'S4',
    (r) => write(r, 'dist/submit/index.html', form('<input type="file" name="photo">')),
    /file upload/,
  ],
  'pre-ticked consent box': [
    'S4',
    (r) => write(r, 'dist/join/index.html', form('<input type="checkbox" name="consent" checked>')),
    /pre-ticked checkbox "consent"/,
  ],
  'GPS EXIF': [
    'S4',
    (r) => write(r, 'public/images/porch.jpg', gpsJpeg),
    /porch\.jpg has GPS EXIF/,
  ],
  'unlisted endpoint': [
    'S4',
    (r) => write(r, 'netlify/functions/hello.mjs', 'export default () => new Response("hi");'),
    /netlify\/functions\/hello\.mjs is a server endpoint not listed/,
  ],
};

describe('security-gate --stage static', () => {
  test('passes on a clean fixture', async () => {
    const r = await gate([
      '--stage',
      'static',
      '--root',
      cleanFixture(),
      '--skip-build',
      '--only',
      'S3,S4',
    ]);
    assert.equal(r.code, 0, r.out);
  });

  test('passes S3 grep rules on the real skeleton', async () => {
    const r = await gate(['--stage', 'static', '--root', REPO, '--only', 'S3']);
    assert.equal(r.code, 0, r.out);
  });

  for (const [name, [group, seed, expected]] of Object.entries(SEEDED)) {
    test(`fails on seeded violation: ${name}`, async () => {
      const root = cleanFixture();
      seed(root);
      const r = await gate(['--stage', 'static', '--root', root, '--skip-build', '--only', group]);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, expected);
    });
  }

  test('fails on seeded violation: listening dev port', async () => {
    const server = createTcpServer().listen(0, '127.0.0.1');
    await new Promise((ok) => server.once('listening', ok));
    try {
      const { port } = server.address();
      const r = await gate([
        '--stage',
        'static',
        '--root',
        cleanFixture(),
        '--only',
        'S5',
        '--ports',
        String(port),
      ]);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, new RegExp(`port ${port} pid \\d+`));
    } finally {
      await new Promise((ok) => server.close(ok));
    }
  });
});

describe('security-gate --stage deployed', () => {
  const PASS = randomUUID(); // throwaway credential for the in-process fake preview only
  const HEADERS = {
    'content-security-policy':
      "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-frame-options': 'DENY',
    'cross-origin-opener-policy': 'same-origin',
    'permissions-policy': 'camera=(), geolocation=(), microphone=()',
    'x-robots-tag': 'noindex, nofollow',
  };
  async function fakePreview(
    drop = [],
    override = {},
    nominate = '/maple-meadows/#nominate',
    nominateQuery = 'beforeHash',
  ) {
    const want = `Basic ${Buffer.from(`qa:${PASS}`).toString('base64')}`;
    const home = page('<script type="module" src="/_astro/app.js"></script>');
    const server = createHttpServer((req, res) => {
      const headers = Object.fromEntries(
        Object.entries({ ...HEADERS, ...override }).filter(([k]) => !drop.includes(k)),
      );
      if (req.headers.authorization !== want) return res.writeHead(401, headers).end('auth');
      const [path, query] = req.url.split('?');
      if (/^\/nominate\/?$/.test(path))
        return nominate
          ? res
              .writeHead(302, {
                ...headers,
                // `appendQuery` mimics Apache's default (query after the whole target, # included)
                location: query
                  ? nominateQuery === 'appendQuery'
                    ? `${nominate}?${query}`
                    : nominate.replace('#', `?${query}#`)
                  : nominate,
              })
              .end()
          : res.writeHead(404, headers).end('Not found');
      res.writeHead(req.url === '/' ? 200 : 404, headers).end(req.url === '/' ? home : 'Not found');
    });
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    return server;
  }
  const probe = async (server) =>
    gate(
      [
        '--stage',
        'deployed',
        '--target',
        'preview',
        '--url',
        `http://127.0.0.1:${server.address().port}/`,
      ],
      {
        GATE_PREVIEW_AUTH: `qa:${PASS}`,
      },
    );

  test('passes on a protected preview', async () => {
    const server = await fakePreview();
    try {
      const r = await probe(server);
      assert.equal(r.code, 0, r.out);
    } finally {
      server.closeAllConnections();
      await new Promise((ok) => server.close(ok));
    }
  });

  test('fails when /nominate/ is not redirected, or leaves the host (R1)', async () => {
    for (const [nominate, want, mode] of [
      [null, /FAIL\s+S6\.11 \/nominate\/\s+-> 404/],
      ['https://evil.example/maple-meadows/#nominate', /FAIL\s+S6\.7 GET \/nominate\//],
      // UTMs inside the fragment, as Apache does by default with a # in the target
      [
        '/maple-meadows/#nominate',
        /FAIL\s+S6\.11 \/nominate\/\?utm_source=instagram.*#nominate\?utm/,
        'appendQuery',
      ],
    ]) {
      const server = await fakePreview([], {}, nominate, mode);
      try {
        const r = await probe(server);
        assert.equal(r.code, 1, r.out);
        assert.match(r.out, want);
      } finally {
        server.closeAllConnections();
        await new Promise((ok) => server.close(ok));
      }
    }
  });

  test('fails when the CSP header is removed', async () => {
    const server = await fakePreview(['content-security-policy']);
    try {
      const r = await probe(server);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /FAIL\s+S6\.3 content-security-policy\s+missing/);
    } finally {
      server.closeAllConnections();
      await new Promise((ok) => server.close(ok));
    }
  });

  test('fails when the CSP allows unsafe-inline scripts', async () => {
    const weak = `${HEADERS['content-security-policy']}; script-src 'self' 'unsafe-inline'`;
    const server = await fakePreview([], { 'content-security-policy': weak });
    try {
      const r = await probe(server);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /FAIL\s+S6\.3 content-security-policy/);
    } finally {
      server.closeAllConnections();
      await new Promise((ok) => server.close(ok));
    }
  });
});

describe('gaps found in review', () => {
  const GAPS = {
    'innerHTML +=': ['S3', (r) => write(r, 'src/a.ts', 'el.innerHTML += x;'), /inner-html/],
    'GPS in XMP': [
      'S4',
      (r) => write(r, 'public/p.png', '\x89PNG....<exif:GPSLatitude>49</exif:GPSLatitude>'),
      /p\.png has GPS/,
    ],
    'GPS in a src/assets original': [
      'S4',
      (r) => write(r, 'src/assets/team/someone.jpg', gpsJpeg),
      /someone\.jpg has GPS EXIF/,
    ],
    'srcset origin': [
      'S4',
      (r) =>
        write(r, 'dist/s/index.html', page('<img srcset="https://evil.example/a.jpg 2x" alt="">')),
      /evil\.example/,
    ],
    'dotfile in dist': ['S4', (r) => write(r, 'dist/.htpasswd', 'x'), /\.htpasswd must not be/],
  };
  for (const [name, [group, seed, expected]] of Object.entries(GAPS)) {
    test(`fails on ${name}`, async () => {
      const root = cleanFixture();
      seed(root);
      const r = await gate(['--stage', 'static', '--root', root, '--skip-build', '--only', group]);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, expected);
    });
  }

  test('deploy target: only the Netlify production context is production', async () => {
    const { deployTarget } = await import('../../src/lib/deploy-target.ts');
    const n = (CONTEXT, DEPLOY_TARGET) => deployTarget({ NETLIFY: 'true', CONTEXT, DEPLOY_TARGET });
    assert.equal(n('deploy-preview', 'production'), 'preview');
    assert.equal(n('branch-deploy', 'utwebqdev'), 'utwebqdev');
    assert.equal(n('production', 'utwebqdev'), 'production');
    assert.equal(deployTarget({}), 'preview');
    assert.throws(() => deployTarget({ DEPLOY_TARGET: 'prod' }));
  });
});

describe('S1 signatures fallback', () => {
  const npmOut =
    'npm error invalid json response body at https://registry.npmjs.org/-/npm/v1/attestations/tinybench@6.2.5 reason: Unexpected token';
  test('names the package npm could not read', async () => {
    const sig = await import('./registry-signatures.mjs');
    assert.equal(sig.unparseableAttestation(npmOut), 'tinybench@6.2.5');
    assert.equal(sig.unparseableAttestation('npm error something else'), null);
  });
  test('accepts only a live waiver of at most 30 days', async () => {
    const { findWaiver } = await import('./registry-signatures.mjs');
    const today = new Date('2026-12-14T00:00:00Z');
    const w = (line) => findWaiver([line], 'tinybench@6.2.5', today);
    assert.equal(w('tinybench@6.2.5 | 2027-01-13 | cdn').expires, '2027-01-13');
    assert.match(w('tinybench@6.2.5 | 2026-12-01 | cdn'), /expired/);
    assert.match(w('tinybench@6.2.5 | 2027-03-01 | cdn'), /past 30 days/);
    assert.match(w('tinybench@6.2.5 | 2027-01-13 |'), /malformed/);
    assert.match(findWaiver([], 'x@1', today), /no waiver/);
  });
  test('reads registry packages from the lockfile', async () => {
    const { lockedPackages } = await import('./registry-signatures.mjs');
    const lock = {
      packages: {
        '': { name: 'root' },
        'node_modules/@a/b': {
          version: '1.0.0',
          resolved: 'https://registry.npmjs.org/@a/b/-/b-1.0.0.tgz',
          integrity: 'sha512-x',
        },
        'node_modules/local': { link: true, resolved: 'packages/local' },
      },
    };
    assert.deepEqual(lockedPackages(lock), [
      { name: '@a/b', version: '1.0.0', integrity: 'sha512-x' },
    ]);
  });
  test("keeps npm's whole verdict, so a bad signature and a bad attestation read differently", async () => {
    const { npmSignatureSummary } = await import('./registry-signatures.mjs');
    const att = [
      'audited 581 packages in 9s',
      '',
      '580 packages have verified registry signatures',
      '',
      '\x1b[31m1 package has an invalid attestation:\x1b[39m',
      '',
      '@fontsource-variable/source-serif-4@5.3.2 (https://registry.npmjs.org/)',
      '',
      'Someone might have tampered with this package since it was published on the registry!',
      '',
    ].join('\n');
    assert.equal(
      npmSignatureSummary(att),
      '1 package has an invalid attestation: | @fontsource-variable/source-serif-4@5.3.2 (https://registry.npmjs.org/) | Someone might have tampered with this package since it was published on the registry!',
    );
    const sig = att.replace(
      '1 package has an invalid attestation:',
      '1 package has an invalid registry signature:',
    );
    assert.match(
      npmSignatureSummary(sig),
      /^1 package has an invalid registry signature: \| @fontsource/,
    );
    assert.equal(
      npmSignatureSummary('a\nb\nnpm error x\nnpm error y\nnpm error z'),
      'npm error x | npm error y | npm error z',
    );
  });
  test('finds the sigstore library inside npm', async () => {
    const { npmSigstore } = await import('./registry-signatures.mjs');
    assert.equal(typeof npmSigstore()?.verify, 'function');
    assert.equal(npmSigstore('/nowhere/bin/node'), null);
  });
  test('S1 re-runs npm a bounded number of times, and a late pass needs a second opinion', async () => {
    const { flaggedPackages, recheckSignatures } = await import('./registry-signatures.mjs');
    const verdict = [
      '657 packages have verified registry signatures',
      '1 package has an invalid attestation:',
      '@astrojs/check@0.9.12 (https://registry.npmjs.org/)',
      'Someone might have tampered with this package since it was published on the registry!',
    ].join('\n');
    assert.deepEqual(flaggedPackages(verdict), ['@astrojs/check@0.9.12']);
    const bad = { code: 1, out: verdict };
    const good = { code: 0, out: 'audited 658 packages' };
    const runs = (...results) => {
      const queue = [...results];
      return { runNpm: async () => queue.shift() ?? assert.fail('ran npm too often') };
    };
    const asked = [];
    const verifies =
      (findings = [], checked = 1) =>
      async (only) => {
        asked.push(only ? [...only] : undefined);
        return { checked, attested: checked, findings };
      };
    const opts = { delayMs: 0, tries: 3 };

    // flaky: npm passes on run 2 and the gate's own check agrees
    let r = await recheckSignatures(bad, { ...opts, ...runs(good), verify: verifies() });
    assert.equal(r.status, 'PASS');
    assert.match(
      r.detail,
      /failed run 1 \(1 package has an invalid attestation: .*\) and passed run 2; the gate's own check verified @astrojs\/check@0.9.12/,
    );
    assert.deepEqual(asked.at(-1), ['@astrojs/check@0.9.12']);

    // npm passes later, but the gate's own check finds a problem: FAIL
    r = await recheckSignatures(bad, {
      ...opts,
      ...runs(bad, good),
      verify: verifies(['@astrojs/check@0.9.12 publish/v0.1 attestation: does not verify (x)']),
    });
    assert.equal(r.status, 'FAIL');
    assert.match(
      r.detail,
      /passed run 3, but the gate's own check of @astrojs\/check@0.9.12 failed: .*does not verify/,
    );

    // the flagged package isn't in the lockfile (nothing checked): FAIL, never a silent pass
    r = await recheckSignatures(bad, { ...opts, ...runs(good), verify: verifies([], 0) });
    assert.equal(r.status, 'FAIL');
    assert.match(r.detail, /found 0 of 1 in the lockfile/);

    // the gate's own check can't run: ERROR
    r = await recheckSignatures(bad, {
      ...opts,
      ...runs(good),
      verify: async () => {
        throw new Error('sigstore not found');
      },
    });
    assert.equal(r.status, 'ERROR');

    // npm fails every run: FAIL after exactly `tries` runs, with npm's verdict
    r = await recheckSignatures(bad, { ...opts, ...runs(bad, bad), verify: verifies() });
    assert.equal(r.status, 'FAIL');
    assert.match(
      r.detail,
      /^failed all 3 runs: 1 package has an invalid attestation: \| @astrojs\/check@0.9.12/,
    );

    // QA's probe: a verdict whose package line the gate can't parse must not count as "no package"
    const drifted = { code: 1, out: '1 package has an invalid attestation:\n\nevil-pkg@9.9.9' };
    assert.deepEqual(flaggedPackages(drifted.out), []);
    r = await recheckSignatures(drifted, {
      ...opts,
      ...runs(good),
      verify: verifies(['evil-pkg@9.9.9: x'], 658),
    });
    assert.equal(r.status, 'FAIL');
    assert.match(r.detail, /own check of every locked package .* failed: evil-pkg@9.9.9: x/);
    assert.equal(asked.at(-1), undefined, 'checks the whole lockfile, no `only` filter');
    let whole;
    r = await recheckSignatures(drifted, {
      ...opts,
      ...runs(good),
      verify: async (only) => ((whole = only), { checked: 658, attested: 245, findings: [] }),
    });
    assert.equal(whole, null);
    assert.equal(r.status, 'PASS');
    assert.match(
      r.detail,
      /verified every locked package \(npm's verdict named none the gate could read\)/,
    );
    r = await recheckSignatures(drifted, { ...opts, ...runs(good), verify: verifies([], 0) });
    assert.equal(r.status, 'FAIL');

    // no output on run 1, clean run 2: npm verified everything itself, and named nothing to re-check
    r = await recheckSignatures(
      { code: 1, out: '' },
      { ...opts, ...runs(good), verify: () => assert.fail('nothing to verify') },
    );
    assert.equal(r.status, 'PASS');
    assert.match(
      r.detail,
      /exited 1 with no output; re-run it\) and passed run 2; npm named no package/,
    );
  });
  test('the fallback can check just the packages npm flagged', async () => {
    const { verifyRegistrySignatures } = await import('./registry-signatures.mjs');
    const realFetch = globalThis.fetch;
    const fetched = [];
    globalThis.fetch = async (url) => {
      fetched.push(String(url));
      return new Response(JSON.stringify({ keys: [] }), { status: 200 });
    };
    try {
      const lock = {
        packages: {
          'node_modules/a': {
            version: '1.0.0',
            resolved: 'https://registry.npmjs.org/a/-/a-1.0.0.tgz',
            integrity: 'sha512-x',
          },
          'node_modules/b': {
            version: '2.0.0',
            resolved: 'https://registry.npmjs.org/b/-/b-2.0.0.tgz',
            integrity: 'sha512-y',
          },
        },
      };
      const r = await verifyRegistrySignatures(lock, {
        only: new Set(['b@2.0.0']),
        sigstore: { verify: async () => {} },
      });
      assert.equal(r.checked, 1);
      assert.ok(
        fetched.some((u) => u.endsWith('/b/2.0.0')) && !fetched.some((u) => u.endsWith('/a/1.0.0')),
      );
    } finally {
      globalThis.fetch = realFetch;
    }
  });
  test('S1 names an npm run that failed with no output', async () => {
    const { s1FailureDetail } = await import('./registry-signatures.mjs');
    assert.equal(s1FailureDetail('', 1), 'npm audit signatures exited 1 with no output; re-run it');
    assert.equal(
      s1FailureDetail('  \n', -1, 'spawn npm ENOENT'),
      'npm audit signatures exited -1 with no output (spawn npm ENOENT); re-run it',
    );
    assert.match(
      s1FailureDetail('1 package has an invalid attestation:\nx@1 (r)', 1),
      /^1 package/,
    );
  });
  test('the fallback refuses to run without sigstore, before any network call', async () => {
    const { verifyRegistrySignatures } = await import('./registry-signatures.mjs');
    const realFetch = globalThis.fetch;
    globalThis.fetch = () => assert.fail('no network call expected');
    try {
      await assert.rejects(
        verifyRegistrySignatures({ packages: {} }, { sigstore: null }),
        /sigstore not found inside npm/,
      );
    } finally {
      globalThis.fetch = realFetch;
    }
  });
  test('the fallback: signatures, waiver, and attestations listed but none served', async () => {
    const { generateKeyPairSync, sign } = await import('node:crypto');
    const { verifyRegistrySignatures } = await import('./registry-signatures.mjs');
    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const key = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
    const integrity = `sha512-${Buffer.from('d').toString('base64')}`;
    const signed = (id) =>
      sign('sha256', Buffer.from(`${id}:${integrity}`), privateKey).toString('base64');
    const pkg = (name) => ({
      version: '1.0.0',
      resolved: `https://registry.npmjs.org/${name}/-/${name}-1.0.0.tgz`,
      integrity,
    });
    const lock = {
      packages: {
        'node_modules/good': pkg('good'),
        'node_modules/empty': pkg('empty'),
        'node_modules/waived': pkg('waived'),
        'node_modules/forged': pkg('forged'),
      },
    };
    const att = (n) => ({ url: `https://registry.npmjs.org/-/npm/v1/attestations/${n}@1.0.0` });
    const docs = {
      good: { signatures: [{ keyid: 'k', sig: signed('good@1.0.0') }] },
      empty: {
        signatures: [{ keyid: 'k', sig: signed('empty@1.0.0') }],
        attestations: att('empty'),
      },
      waived: {
        signatures: [{ keyid: 'k', sig: signed('waived@1.0.0') }],
        attestations: att('waived'),
      },
      forged: { signatures: [{ keyid: 'k', sig: signed('other@1.0.0') }] },
    };
    const realFetch = globalThis.fetch;
    const fetched = [];
    globalThis.fetch = async (url) => {
      fetched.push(String(url));
      const body = String(url).endsWith('/-/npm/v1/keys')
        ? { keys: [{ keyid: 'k', key, expires: null }] }
        : String(url).includes('/attestations/')
          ? { attestations: [] }
          : { dist: { integrity, ...docs[String(url).split('/').at(-2)] } };
      return new Response(JSON.stringify(body), { status: 200 });
    };
    try {
      const r = await verifyRegistrySignatures(lock, {
        waived: 'waived@1.0.0',
        sigstore: { verify: async () => {} },
      });
      assert.deepEqual(r.findings.sort(), [
        'empty@1.0.0: the registry lists attestations but served none',
        'forged@1.0.0: invalid registry signature (keyid k)',
      ]);
      assert.equal(r.checked, 4);
      assert.equal(r.attested, 0);
      assert.ok(
        !fetched.some((u) => u.includes('/attestations/waived')),
        'waived attestations skipped',
      );
    } finally {
      globalThis.fetch = realFetch;
    }
  });
  test('checks each attestation the way pacote does, before and through sigstore', async () => {
    const { checkAttestations } = await import('./registry-signatures.mjs');
    const pkg = {
      name: '@a/b',
      version: '1.0.0',
      integrity: `sha512-${Buffer.from('digest').toString('base64')}`,
    };
    const hex = Buffer.from('digest').toString('hex');
    const bundle = ({
      name = 'pkg:npm/%40a/b@1.0.0',
      sha512 = hex,
      keyid = 'k1',
      t = 1700000000,
    } = {}) => ({
      dsseEnvelope: {
        payload: Buffer.from(JSON.stringify({ subject: [{ name, digest: { sha512 } }] })).toString(
          'base64',
        ),
        signatures: [{ keyid, sig: 'x' }],
      },
      verificationMaterial: { tlogEntries: [{ integratedTime: String(t) }] },
    });
    const att = (b, type = 'https://github.com/npm/attestation/tree/main/specs/publish/v0.1') => [
      { predicateType: type, bundle: b },
    ];
    const keys = new Map([
      ['k1', { keyid: 'k1', pemkey: 'PEM', expires: null }],
      ['old', { keyid: 'old', pemkey: 'PEM', expires: '2020-01-01T00:00:00Z' }],
    ]);
    const seen = [];
    const ok = { verify: async (b, o) => seen.push(o.keySelector?.()) };
    const ctx = { keys, sigstore: ok, tufCachePath: 'x' };
    assert.deepEqual(await checkAttestations(pkg, att(bundle()), ctx), []);
    assert.deepEqual(seen, ['PEM']); // the publish attestation is checked against npm's key
    assert.deepEqual(
      await checkAttestations(
        pkg,
        att(bundle({ keyid: '' }), 'https://slsa.dev/provenance/v1'),
        ctx,
      ),
      [],
    );
    const one = async (b, c = ctx) => (await checkAttestations(pkg, att(b), c)).join();
    assert.match(
      await one(bundle({ name: 'pkg:npm/%40a/b@2.0.0' })),
      /publish\/v0.1 attestation: signed for pkg:npm\/%40a\/b@2.0.0/,
    );
    assert.match(
      await one(bundle({ sha512: 'ff' })),
      /signed digest differs from the lockfile integrity/,
    );
    assert.match(await one(bundle({ keyid: 'nope' })), /no registry key nope/);
    assert.match(await one(bundle({ keyid: 'old' })), /key old expired/);
    const failing = {
      ...ctx,
      sigstore: {
        verify: async () => {
          throw new Error('signature mismatch');
        },
      },
    };
    assert.match(
      await one(bundle(), failing),
      /@a\/b@1.0.0 publish\/v0.1 attestation: does not verify \(signature mismatch\)/,
    );
  });
});
