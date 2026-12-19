import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// PHP is not installed here, so the handler is checked as text: these rules must stay in the file.
// A real run on the staging server is still needed before the forms go live (docs/runbooks/enquiry-handler.md).
const php = readFileSync('public/api/enquiry.php', 'utf8');

describe('api/enquiry.php (static checks; NOT a runtime test)', () => {
  it('accepts POST only and checks the origin', () => {
    expect(php).toContain("'POST'");
    expect(php).toContain('405');
    expect(php).toContain('HTTP_ORIGIN');
  });
  it('allow-lists fields and rejects unknown ones', () => {
    expect(php).toContain('array_diff(array_keys($_POST)');
    expect(php).toContain('400');
  });
  it('fails closed without a salt and private folder', () => {
    expect(php).toMatch(/strlen\(\$salt\) < 16/);
  });
  it('never says thanks when nothing was stored or sent', () => {
    expect(php).toContain('if (!$stored && !$sent)');
    expect(php.indexOf('if (!$stored && !$sent)')).toBeLessThan(
      php.lastIndexOf("enq_redirect($sent ? '/enquiry/thanks/' : '/enquiry/saved/')"),
    );
  });
  it('validates server side with a 422 and no redirect to thanks', () => {
    expect(php).toContain('422');
    expect(php).toContain('privacy consent is required');
  });
  it('shows the thanks page once, only after the enquiry was stored or mailed', () => {
    const done = [
      ...php.matchAll(/enq_redirect\(\$sent \? '\/enquiry\/thanks\/' : '\/enquiry\/saved\/'\)/g),
    ];
    expect(done).toHaveLength(1);
    expect(done[0]!.index).toBeGreaterThan(php.indexOf('if (!$stored && !$sent)'));
    expect(php.match(/enq_redirect\('\/enquiry\/thanks\//g)).toBeNull();
  });
  it('answers bot trap, link filter and rate limit with a page that says nothing was sent', () => {
    for (const marker of [
      'We could not accept this message',
      'Too many messages came from this connection',
    ]) {
      expect(php).toContain(marker);
    }
    expect(php.match(/Nothing was sent/g)?.length).toBeGreaterThanOrEqual(4);
    expect(php).toContain('429');
    expect(php).not.toMatch(/enq_redirect\([^)]*\); \/\/ (the one silent drop|link spam)/);
  });
  it('only redirects to fixed paths (no open redirect)', () => {
    for (const m of php.matchAll(/enq_redirect\(([^)]*)\)/g))
      expect(m[1]).toMatch(
        /^'\/enquiry\/thanks\/'$|^string \$path$|^\$sent \? '\/enquiry\/thanks\/' : '\/enquiry\/saved\/'$/,
      );
    expect(php).toContain("'/become-a-publisher/' : '/contact/'");
  });
  it('matches the form field ids', () => {
    for (const id of [
      'enquiry_type',
      'message',
      'full_name',
      'city',
      'background',
      'additional',
      'community',
    ]) {
      expect(php).toContain(`'${id}'`);
    }
    for (const gone of ['first_name', 'last_name', 'subject', 'why', 'timeline', 'organization'])
      expect(php, gone).not.toContain(`'${gone}' =>`);
  });
});
