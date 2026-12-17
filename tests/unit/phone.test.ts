// The phone number is mandatory and format-checked on the advertiser and publisher forms (owner, Dec 17).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isValidPhone, PHONE_PATTERN } from '../../src/lib/phone';

describe('phone format', () => {
  it.each([
    '604 555 0100',
    '(604) 555-0100',
    '604.555.0100',
    '+1 604 555 0100',
    '1-604-555-0100',
    '+44 20 7946 0958',
  ])('accepts %s', (n) => expect(isValidPhone(n)).toBe(true));
  it.each(['', '123', 'abcdefghij', '604 555 01', '000 000 0000', '604 555 0100 ext', '+12'])(
    'rejects %s',
    (n) => expect(isValidPhone(n)).toBe(false),
  );
  it('uses the same expression on the server as in the browser', () => {
    const php = readFileSync('public/api/_lead_lib.php', 'utf8');
    const inPhp = php.match(/preg_match\('\/(.*)\/', trim/)?.[1];
    expect(inPhp?.replaceAll('\\', '')).toBe(PHONE_PATTERN.replaceAll('\\', ''));
  });
  it('the server requires the phone', () => {
    expect(readFileSync('public/api/_lead_lib.php', 'utf8')).toContain("'phone' => [20, true]");
  });
  it('the enquiry handler uses the same expression and requires the phone for publishers', () => {
    const php = readFileSync('public/api/enquiry.php', 'utf8');
    const inPhp = php.match(/preg_match\('\/(\^\(.*)\/', \$clean\['phone'\]/)?.[1];
    expect(inPhp?.replaceAll('\\', '')).toBe(PHONE_PATTERN.replaceAll('\\', ''));
    expect(php).toContain("'phone' => [20, true]");
  });
});
