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
      php.lastIndexOf("enq_redirect('/enquiry/thanks/')"),
    );
  });
  it('validates server side with a 422 and no redirect to thanks', () => {
    expect(php).toContain('422');
    expect(php).toContain('privacy consent is required');
  });
  it('only redirects to fixed paths (no open redirect)', () => {
    const targets = [...php.matchAll(/enq_redirect\(([^)]*)\)/g)].map((m) => m[1]);
    for (const t of targets) expect(t).toMatch(/^'\/enquiry\/thanks\/'$|^string \$path$|^\$/);
    expect(php).toContain("'/become-a-publisher/' : '/contact/'");
  });
  it('matches the form field ids', () => {
    for (const id of [
      'first_name',
      'last_name',
      'enquiry_type',
      'subject',
      'message',
      'full_name',
      'city',
      'why',
      'timeline',
      'background',
      'organization',
      'community',
    ]) {
      expect(php).toContain(`'${id}'`);
    }
  });
});
