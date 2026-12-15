// S4 forms (scripts/security/static-checks.mjs): every form needs a honeypot field the gate knows.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { forms } from './static-checks.mjs';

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
