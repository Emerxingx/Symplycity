// SC-FORM-15: the postal code is mandatory on every business form. One pattern in the browser, one shape in both PHP handlers.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalizePostal, POSTAL_PATTERN } from '../../src/lib/postal';

const re = new RegExp(`^(?:${POSTAL_PATTERN})$`, 'v');

describe('postal code', () => {
  it.each(['V2X 1A1', 'v2x1a1', 'v2x 1a1', 'K1A0B1'])('accepts %s', (v) => {
    expect(re.test(v)).toBe(true);
    expect(normalizePostal(v)).toBe(
      v
        .replace(/\s/g, '')
        .toUpperCase()
        .replace(/^(...)(...)$/, '$1 $2'),
    );
  });
  it.each(['', '   ', 'D2X 1A1', 'V2X 1AA', 'V2X', 'ABCDE', '1234', 'V2X-1A1'])(
    'rejects %j',
    (v) => {
      expect(re.test(v)).toBe(false);
      expect(normalizePostal(v)).toBeNull();
    },
  );
  it('normalises case and spacing', () => {
    expect(normalizePostal(' v2x1a1 ')).toBe('V2X 1A1');
    expect(normalizePostal('v2x   1a1')).toBe('V2X 1A1');
  });
  it('both handlers require it and normalise with the same two shapes', () => {
    const lead = readFileSync('public/api/_lead_lib.php', 'utf8');
    const enq = readFileSync('public/api/enquiry.php', 'utf8');
    expect(lead).toMatch(/'postal' => \[10, true\]/);
    expect(enq).toMatch(/'postal' => \[10, true\]/);
    for (const php of [lead, enq]) {
      expect(php).toContain('[ABCEGHJ-NPRSTVXY]\\d[ABCEGHJ-NPRSTV-Z]\\d[ABCEGHJ-NPRSTV-Z]\\d');
      expect(php).toContain('^\\d{5}(-\\d{4})?$');
    }
    expect(enq).toMatch(/enq_postal\(\$clean\['postal'\]\)/);
  });
});
