// The footer's mailing address (C1): one line per line of the setting, nothing while unset.
import { describe, expect, it } from 'vitest';
import { addressLines, site } from '../../src/lib/site';

describe('mailing address lines', () => {
  it('splits the setting into trimmed lines and drops blank ones', () => {
    expect(addressLines('PO Box 1\r\n  Maple Ridge BC \n\nV2X 0A1')).toEqual([
      'PO Box 1',
      'Maple Ridge BC',
      'V2X 0A1',
    ]);
  });
  it('is empty while unset or blank, so the footer shows nothing', () => {
    expect(addressLines(undefined)).toEqual([]);
    expect(addressLines('  \n ')).toEqual([]);
    expect(Array.isArray(site.contact.mailingAddress)).toBe(true);
  });
});
