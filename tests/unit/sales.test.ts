import { afterEach, describe, expect, it, vi } from 'vitest';
import { today } from '../../src/lib/now';
import { bookingOpen } from '../../src/lib/sales';

describe('bookingOpen', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is open before and on the deadline, closed the day after', () => {
    expect(bookingOpen('2027-02-12', '2027-02-11')).toBe(true);
    expect(bookingOpen('2027-02-12', '2027-02-12')).toBe(true);
    expect(bookingOpen('2027-02-12', '2027-02-13')).toBe(false);
  });

  it('follows a frozen now() either side of the date', () => {
    vi.stubEnv('SYMPLY_NOW', '2027-02-12');
    expect(bookingOpen('2027-02-12', today('America/Vancouver'))).toBe(true);
    vi.stubEnv('SYMPLY_NOW', '2027-02-13');
    expect(bookingOpen('2027-02-12', today('America/Vancouver'))).toBe(false);
  });

  it('refuses dates that are not YYYY-MM-DD', () => {
    expect(() => bookingOpen('Feb 12', '2027-02-11')).toThrow(/YYYY-MM-DD/);
  });
});
