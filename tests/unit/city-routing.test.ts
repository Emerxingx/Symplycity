// Decision D20: advertisers anywhere SymplyCity runs (Canada and the US); leads go to the city's publisher.
import { describe, expect, it } from 'vitest';
import cityJson from '../../src/content/cities/maple-meadows.json';
import { bookingCities, bookingPath, cityContact } from '../../src/lib/cities';
import { citySchema } from '../../src/lib/schemas';
import { gateContent, loadSnapshot } from '../../src/policy/run';

const base = citySchema.parse(cityJson);
const ok = (patch: object) => citySchema.safeParse({ ...base, ...patch }).success;
const us = { country: 'US', region: 'WA', locale: 'en-US', currency: 'USD' };

describe('city booking pages (D22)', () => {
  const pub = {
    display_name: 'Test Publisher Media',
    lead_email: 'ads@test-publisher.example',
    booking_url: 'https://calendly.com/test-publisher/intro',
  };
  const selling = { ...base, status: 'selling' as const };
  it('accepts a Calendly booking page only, without a query', () => {
    expect(ok({ publisher: pub })).toBe(true);
    for (const booking_url of [
      'https://bookings.evil.example/test-publisher',
      'https://calendly.com.evil.example/x',
      'https://calendly.com/',
      'https://calendly.com/test?utm_source=x',
      'http://calendly.com/test',
    ])
      expect(ok({ publisher: { ...pub, booking_url } }), booking_url).toBe(false);
  });
  it('gives a selling city with a publisher calendar its own /<city>/book/', () => {
    const city = citySchema.parse({ ...selling, publisher: pub });
    expect(bookingCities([city]).map((c) => c.id)).toEqual(['maple-meadows']);
    expect(bookingPath(city)).toBe('/maple-meadows/book/');
    expect(cityContact(city).bookingUrl).toBe('/maple-meadows/book/');
  });
  it('sends every other city to /book/, never to Calendly directly', () => {
    const noCalendar = citySchema.parse(selling);
    const planned = citySchema.parse({ ...base, status: 'planned', publisher: pub });
    for (const city of [noCalendar, planned]) {
      expect(bookingCities([city])).toEqual([]);
      expect(bookingPath(city)).toBe('/book/');
      expect(cityContact(city).bookingUrl).toBe('/book/');
    }
  });
});

describe('city routing fields', () => {
  it('serves Maple Ridge and Pitt Meadows postal prefixes', () => {
    expect(base.service_area?.postal_prefixes).toEqual(['V2W', 'V2X', 'V3Y', 'V4R']);
  });
  it('accepts real province and state codes only', () => {
    expect(ok({ region: 'ON', service_area: { postal_prefixes: ['M5V'] } })).toBe(true);
    expect(ok({ region: 'XX' })).toBe(false);
    expect(ok({ ...us, service_area: { postal_prefixes: ['98101', '982'] } })).toBe(true);
    expect(ok({ ...us, region: 'BC', service_area: { postal_prefixes: ['98101'] } })).toBe(false);
  });
  it('lists each code once per city, not inside its own wider prefix (QA)', () => {
    const area = (p: string[]) => ok({ ...us, service_area: { postal_prefixes: p } });
    expect(area(['981', '982'])).toBe(true);
    expect(area(['981', '981'])).toBe(false);
    expect(area(['981', '98101'])).toBe(false);
    expect(area(['98101', '981'])).toBe(false);
    expect(area(['98101', '98102'])).toBe(true);
    expect(ok({ service_area: { postal_prefixes: ['V2W', 'v2w'] } })).toBe(false); // case-folded
  });
  it('lists all 50 states and DC, each with its ZIP area', async () => {
    const { US_ZIP_AREAS, US_REGIONS } = await import('../../src/lib/schemas');
    expect(US_REGIONS.size).toBe(51);
    for (const digits of Object.values(US_ZIP_AREAS)) expect(digits).toMatch(/^\d{1,2}$/);
  });
  it('checks a ZIP against the state by its first digit (QA)', () => {
    const area = (region: string, p: string[]) =>
      ok({ ...us, region, service_area: { postal_prefixes: p } });
    expect(area('WA', ['981', '98201'])).toBe(true);
    expect(area('WA', ['10001'])).toBe(false); // a New York ZIP in Washington
    expect(area('NY', ['100', '063'])).toBe(true); // Fishers Island
    expect(area('TX', ['750', '885'])).toBe(true); // El Paso
    expect(area('DC', ['200', '569'])).toBe(true);
    expect(area('CA', ['100'])).toBe(false);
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
  it("fails a ZIP inside another city's 3-digit prefix, either way round (QA)", () => {
    const city = (id: string, p: string[]) => ({
      ...base,
      ...us,
      id,
      service_area: { postal_prefixes: p },
    });
    const overlaps = (out: { message: string; severity: string }[]) =>
      out.filter((v) => v.severity === 'error' && v.message.includes('two homes'));
    expect(overlaps(run([city('a', ['981']), city('b', ['98101'])]))).toHaveLength(1);
    expect(overlaps(run([city('a', ['98101']), city('b', ['981'])]))).toHaveLength(1);
    expect(overlaps(run([city('a', ['981']), city('b', ['982', '98299'])]))).toHaveLength(0);
    expect(overlaps(run([city('a', ['98101']), city('b', ['98102'])]))).toHaveLength(0);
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
