import { describe, expect, it } from 'vitest';
import { checkCodes } from '../../scripts/check-link-codes.mjs';

const L = (code: string, o: Record<string, unknown> = {}) => ({
  code,
  kind: 'qr',
  placement: `Postcard ${code}`,
  destination: { type: 'internal', path: `/${code}/` },
  status: 'active',
  ...o,
});
const reg = (city: string, ...links: unknown[]) => ({ city, links });
type Registers = Record<string, { city: string; links: unknown[] } | null>;
const check = (b: Registers, h: Registers): string[] => checkCodes(b, h);

describe('printed link codes are protected (synthetic registers)', () => {
  const base = { 'a.json': reg('a', L('a-1'), L('a-2')), 'b.json': reg('b', L('b-1')) };

  it('passes when nothing changed, a code is added, or a code is retired and kept', () => {
    expect(check(base, base)).toEqual([]);
    expect(check(base, { ...base, 'a.json': reg('a', L('a-1'), L('a-2'), L('a-3')) })).toEqual([]);
    expect(
      check(base, {
        ...base,
        'a.json': reg('a', L('a-1', { status: 'retired', retired_to: '/x/' }), L('a-2')),
      }),
    ).toEqual([]);
  });
  it('passes a new city register', () => {
    expect(check(base, { ...base, 'c.json': reg('c', L('c-1')) })).toEqual([]);
  });
  it('fails when a code is deleted', () => {
    const p = check(base, { ...base, 'a.json': reg('a', L('a-1')) });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/a-2.*deleted/);
  });
  it('fails when a code is renamed, and says to retire it instead', () => {
    const p = check(base, { ...base, 'a.json': reg('a', L('a-1'), { ...L('a-2'), code: 'a-9' }) });
    expect(p[0]).toMatch(/a-2.*renamed to "a-9"/);
  });
  it('fails when a code moves to another city register', () => {
    const p = check(base, { 'a.json': reg('a', L('a-1')), 'b.json': reg('b', L('b-1'), L('a-2')) });
    expect(p[0]).toMatch(/a-2.*moved to b\.json/);
  });
  it('fails when a register is removed or its city is changed', () => {
    expect(check(base, { 'a.json': base['a.json'] })[0]).toMatch(/b\.json.*removed/);
    expect(check(base, { ...base, 'b.json': reg('a', L('b-1')) })[0]).toMatch(/city changed/);
  });
  it('ignores an empty base register, and a base file that could not be read', () => {
    expect(check({ 'z.json': reg('z') }, {})).toEqual([]);
    expect(check({ 'z.json': null }, {})).toEqual([]);
  });
});
