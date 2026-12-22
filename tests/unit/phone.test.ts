// The phone number is mandatory and structure-checked on the advertiser and publisher forms (owner, Dec 17; SC-Q1-2027-C).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  isValidPhone,
  normalizePhone,
  PHONE_ERROR,
  PHONE_EXAMPLE,
  PHONE_PATTERN,
} from '../../src/lib/phone';

describe('phone structure', () => {
  it.each([
    ['604 555 0100', '+16045550100'],
    ['(604) 555-0100', '+16045550100'],
    ['(604)555-0100', '+16045550100'],
    ['604.555.0100', '+16045550100'],
    ['604-555-0100', '+16045550100'],
    ['6045550100', '+16045550100'],
    ['1 604 555 0100', '+16045550100'],
    ['1-604-555-0100', '+16045550100'],
    ['+1 604 555 0100', '+16045550100'],
    ['+1 (604) 555-0100', '+16045550100'],
    ['+16045550100', '+16045550100'],
    ['  604  555  0100  ', '+16045550100'],
    ['416 555 0123', '+14165550123'], // not limited to BC
    ['+44 20 7946 0958', '+442079460958'],
    ['+44 (0)20 7946 0958', '+442079460958'],
    ['+61 2 9999 9999', '+61299999999'],
  ])('accepts %s and normalises it to %s', (raw, normal) => {
    expect(isValidPhone(raw)).toBe(true);
    expect(normalizePhone(raw)).toBe(normal);
  });

  it.each([
    [
      '+1 555 0100',
      'the old rule accepted this as international: +1 goes through the North American rules',
    ],
    ['+1--------', 'the old rule accepted this: no digits'],
    ['', 'blank'],
    ['   ', 'blank'],
    ['5550100', 'seven digits'],
    ['555 0100', 'seven digits'],
    ['604 555 010', 'nine digits'],
    ['604 555 01000', 'eleven digits without a leading 1'],
    ['123 456 7890', 'area code starting 1'],
    ['023 456 7890', 'area code starting 0'],
    ['000 000 0000', 'zeros'],
    ['604 155 0100', 'exchange starting 1'],
    ['604 055 0100', 'exchange starting 0'],
    ['611 555 0100', 'area code is an N11 service code'],
    ['604 911 0100', 'exchange is an N11 service code'],
    ['abcdefghij', 'letters'],
    ['604 555 CALL', 'letters'],
    ['604 555 0100 ext 5', 'extension text'],
    ['604-555-0100x', 'trailing letter'],
    ['(604 555 0100', 'unbalanced bracket'],
    ['604) 555 0100', 'unbalanced bracket'],
    ['+', 'plus alone'],
    ['+12', 'incomplete'],
    ['+1 604 555 01', 'incomplete'],
    ['+1 604 555 01000', 'too long for +1'],
    ['+44', 'incomplete'],
    ['+44 20 79', 'too few digits'],
    ['+0 123 456 789', 'country code starting 0'],
    ['+44 20 7946 0958 1234 56', 'more than 15 digits'],
    ['++1 604 555 0100', 'two plus signs'],
    ['6+04 555 0100', 'plus inside'],
    ['604 555 0100 604 555 0100', 'two numbers'],
  ])('rejects %j (%s)', (raw) => {
    expect(isValidPhone(raw)).toBe(false);
    expect(normalizePhone(raw)).toBeNull();
  });

  it('shows the example and the error the owner asked for', () => {
    expect(PHONE_EXAMPLE).toBe('(604) 555-0100');
    expect(PHONE_ERROR).toBe(
      'Include the area code for a 10-digit number, or start an international number with + and the country code.',
    );
    expect(normalizePhone(PHONE_EXAMPLE)).toBe('+16045550100');
  });
});

describe('the same expression everywhere', () => {
  /** The PCRE text between the delimiters of the phone preg_match in a PHP source. */
  const inPhp = (file: string) =>
    readFileSync(file, 'utf8').match(/const PHONE_RE = '\/(.*)\/';/)?.[1];
  const unescape = (s: string) => s.replaceAll("\\'", "'").replaceAll('\\\\', '\\');
  it.each(['public/api/_lead_lib.php', 'public/api/enquiry.php'])(
    '%s holds PHONE_PATTERN exactly',
    (file) => {
      expect(unescape(inPhp(file) ?? '')).toBe(PHONE_PATTERN);
    },
  );
  it('both handlers require a phone and check it (owner decision Dec 18, SC-PA-01D)', () => {
    const lead = readFileSync('public/api/_lead_lib.php', 'utf8');
    expect(lead).toContain("'phone' => [30, true]");
    expect(lead).toContain("$errors[] = 'phone-format'");
    expect(lead).toContain("'Phone' => $clean['phone']");
    const enq = readFileSync('public/api/enquiry.php', 'utf8');
    expect(enq).toContain("'phone' => [30, true]");
    expect(enq).toContain("symply_phone_normalize($clean['phone'])");
  });
  it('the PHP normaliser mirrors normalizePhone (source check; PHP is not installed to run it)', () => {
    for (const file of ['public/api/_lead_lib.php', 'public/api/enquiry.php']) {
      const php = readFileSync(file, 'utf8');
      expect(php).toContain('function symply_phone_normalize');
      expect(php).toMatch(/preg_replace\('\/\\\(\\s\*0\\s\*\\\)\/'/);
    }
  });
  it('Advertise, Contact and Become a Publisher each ask for one required Phone (tel, autocomplete tel)', () => {
    const lead = readFileSync('src/components/advertise/LeadForm.astro', 'utf8');
    expect(lead).toMatch(/id="phone"[\s\S]*?type="tel"[\s\S]*?autocomplete="tel"[\s\S]*?required/);
    expect(lead).toContain('pattern={PHONE_PATTERN}');
    for (const f of [
      'src/components/publisher/PublisherPage.astro',
      'src/pages/contact/index.astro',
    ]) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).toMatch(
        /id: 'phone'[\s\S]*?label: 'Phone'[\s\S]*?type: 'tel'[\s\S]*?auto: 'tel'[\s\S]*?required: true/,
      );
      expect(src, f).toContain('PHONE_PATTERN');
    }
  });
});
