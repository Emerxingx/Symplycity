// S4 checks in scripts/security/static-checks.mjs: forms (honeypot) and noindex by target.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { forms, noindex } from './static-checks.mjs';

const root = mkdtempSync(join(tmpdir(), 's4-forms-'));
after(() => rmSync(root, { recursive: true, force: true }));

let n = 0;
/** Builds a one-page dist with this form and returns the S4 forms findings. */
function check(formHtml) {
  const dist = join(root, `d${++n}`);
  mkdirSync(join(dist, 'advertise'), { recursive: true });
  writeFileSync(
    join(dist, 'advertise', 'index.html'),
    `<!doctype html><html><body><main>${formHtml}</main></body></html>`,
  );
  return forms(dist);
}

const hidden = 'tabindex="-1" autocomplete="off" aria-hidden="true"';

describe('S4 forms honeypot', () => {
  test('a form whose only honeypot is company_website (the lead form) passes', () => {
    const f = check(
      `<form method="post" action="/api/lead.php"><input name="company_website" ${hidden}>` +
        '<input name="email" type="email"></form>',
    );
    assert.deepEqual(f, []);
  });
  test('a form with no honeypot still fails', () => {
    const f = check(
      '<form method="post" action="/api/lead.php"><input name="email" type="email"></form>',
    );
    assert.deepEqual(f, ['advertise/index.html form has no honeypot field']);
  });
  test('a name that only starts with company_website is not a honeypot', () => {
    const f = check('<form method="post" action="/x"><input name="company_website_url"></form>');
    assert.deepEqual(f, ['advertise/index.html form has no honeypot field']);
  });
  test('the existing honeypots still pass', () => {
    assert.deepEqual(check('<form method="post"><input name="bot-field"></form>'), []);
    assert.deepEqual(check('<form method="post"><input name="website_url"></form>'), []);
  });
});

/** Builds a dist from {path: html} and returns the S4 noindex findings for the target. */
function checkNoindex(pages, target) {
  const dist = join(root, `n${++n}`);
  for (const [path, html] of Object.entries(pages)) {
    mkdirSync(join(dist, path, '..'), { recursive: true });
    writeFileSync(join(dist, path), html);
  }
  return noindex(dist, target);
}
const NOINDEX =
  '<!doctype html><html><head><meta name="robots" content="noindex, nofollow"></head></html>';
const INDEX = '<!doctype html><html><head><title>t</title></head></html>';
const allowed = JSON.parse(
  readFileSync(new URL('../../src/policy/noindex-allowed.json', import.meta.url), 'utf8'),
);

describe('S4 noindex in production (the allow-list G9 shares)', () => {
  test('404, links, search and both lead-form thanks pages may stay noindex', () => {
    const pages = {
      '404.html': NOINDEX,
      'links/index.html': NOINDEX,
      'search/index.html': NOINDEX,
      'advertise/thanks/index.html': NOINDEX,
      'maple-meadows/advertise/thanks/index.html': NOINDEX,
      'index.html': INDEX,
    };
    assert.deepEqual(checkNoindex(pages, 'production'), []);
    for (const f of allowed.files) assert.ok(f in pages, `${f} from the shared list is tested`);
  });
  test('any other noindex page still fails, look-alike thanks paths included', () => {
    const bad = [
      'index.html',
      'advertise/index.html',
      'maple-meadows/advertise/index.html',
      'a/b/advertise/thanks/index.html',
      'advertise/thanks/extra/index.html',
    ];
    const f = checkNoindex(Object.fromEntries(bad.map((p) => [p, NOINDEX])), 'production');
    assert.deepEqual(f.sort(), bad.map((p) => `${p} is noindex in a production build`).sort());
  });
  test('outside production every page, allow-listed or not, must be noindex', () => {
    const f = checkNoindex(
      { '404.html': INDEX, 'advertise/thanks/index.html': NOINDEX },
      'preview',
    );
    assert.deepEqual(f, [
      '404.html has no <meta name="robots" content="noindex"> (target preview)',
    ]);
  });
});
