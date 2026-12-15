// Decision D20: advertisers anywhere SymplyCity runs (Canada and the US); leads go to the city's publisher.
import { describe, expect, it } from 'vitest';
import cityJson from '../../src/content/cities/maple-meadows.json';
import { citySchema } from '../../src/lib/schemas';
import { gateContent, loadSnapshot } from '../../src/policy/run';

const base = citySchema.parse(cityJson);
const ok = (patch: object) => citySchema.safeParse({ ...base, ...patch }).success;
const us = { country: 'US', region: 'WA', locale: 'en-US', currency: 'USD' };

describe('city routing fields', () => {
  it('serves Maple Ridge and Pitt Meadows postal prefixes', () => {
    expect(base.service_area?.postal_prefixes).toEqual(['V2W', 'V2X', 'V3Y', 'V4R']);
  });
  it('accepts real province and state codes only', () => {
    expect(ok({ region: 'ON', service_area: { postal_prefixes: ['M5V'] } })).toBe(true);
    expect(ok({ region: 'XX' })).toBe(false);
    expect(ok({ ...us, service_area: { postal_prefixes: ['98101', '981'] } })).toBe(true);
    expect(ok({ ...us, region: 'BC', service_area: { postal_prefixes: ['98101'] } })).toBe(false);
  });
  it('checks postal prefixes against the country and province', () => {
    const area = (p: string[], extra: object = {}) =>
      ok({ ...extra, service_area: { postal_prefixes: p } });
    expect(area(['v2x'])).toBe(true); // stored upper-case
    expect(area(['M5V'])).toBe(false); // an Ontario prefix in BC
    expect(area(['V2'])).toBe(false);
    expect(area(['VDX'])).toBe(false);
    expect(area(['98101'], us)).toBe(true);
    expect(area(['V2X'], us)).toBe(false);
    expect(area(['9810'], us)).toBe(false);
  });
  it('needs a service area once a city is selling, and locale and currency to match the country', () => {
    const rest = { ...base, service_area: undefined };
    expect(citySchema.safeParse({ ...rest, status: 'selling' }).success).toBe(false);
    expect(citySchema.safeParse({ ...rest, status: 'planned' }).success).toBe(true);
    expect(ok({ currency: 'USD' })).toBe(false);
  });
  it('holds a business contact only, with an https booking URL', () => {
    const pub = { display_name: 'Test Publisher Media', lead_email: 'ads@test-publisher.example' };
    expect(ok({ publisher: { ...pub, booking_url: 'https://calendly.com/test/intro' } })).toBe(
      true,
    );
    expect(ok({ publisher: { ...pub, booking_url: 'http://calendly.com/test' } })).toBe(false);
    expect(
      ok({
        publisher: { ...pub, lead_email: 'not-an-email', booking_url: 'https://calendly.com/t' },
      }),
    ).toBe(false);
    expect(
      ok({
        publisher: { ...pub, booking_url: 'https://calendly.com/t', home_address: '1 Main St' },
      }),
    ).toBe(false);
  });
});

describe('city routing gates', () => {
  const run = (cities: object[]) => {
    const snap = loadSnapshot('src/content');
    snap.cities = cities.map((data, i) => ({ id: `c${i}`, file: `cities/c${i}.json`, data }));
    return gateContent(snap, { context: 'local', today: '2026-12-14' });
  };
  it('fails a postal prefix claimed by two cities', () => {
    const out = run([base, { ...base, id: 'other' }]);
    expect(out.some((v) => v.message.includes('already served'))).toBe(true);
  });
  it('warns when the lead inbox looks personal', () => {
    const publisher = {
      display_name: 'Test Publisher',
      lead_email: 'someone@gmail.com',
      booking_url: 'https://calendly.com/test/intro',
    };
    const out = run([{ ...base, publisher }]);
    expect(out.find((v) => v.message.includes('looks personal'))?.severity).toBe('warn');
  });
});
