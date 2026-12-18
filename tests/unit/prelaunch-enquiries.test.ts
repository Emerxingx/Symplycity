// SC-Q1-2027-B: Langley and Coquitlam can be chosen on the advertiser forms before launch, routed to Head Office,
// while their launch state stays "planned". The PHP handler cannot run here (PHP is not installed); the routing
// function below is a TypeScript MODEL of lead_route() in public/api/_lead_lib.php, checked against that source,
// and the generated table is the real output of scripts/write-lead-routes.mjs.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cities, enquiryCities, advertisingCities, takesAdvertising } from '../../src/lib/cities';
import { citySchema } from '../../src/lib/schemas';

const files = readdirSync('src/content/cities').filter((f) => f.endsWith('.json'));
const raw = files.map((f) => JSON.parse(readFileSync(`src/content/cities/${f}`, 'utf8')));
const settings = JSON.parse(readFileSync('src/content/settings/site.json', 'utf8'));
import { leadRoutes as leadRoutesRaw } from '../../scripts/write-lead-routes.mjs';
type Table = {
  hqCities: Record<string, string>;
  cities: Record<string, { prefixes: string[] }>;
  hq: { email: string };
  localPages: string[];
};
const routes = (...args: unknown[]) =>
  (leadRoutesRaw as unknown as (...a: unknown[]) => unknown)(...args) as Table;
const table = routes(raw, 'production', settings, ['maple-meadows']);

/** MODEL of lead_route(): explicit HQ city first; otherwise a known publisher city; "other" or unknown falls to postal, then HQ. */
function route(city: string, postal: string) {
  if (table.hqCities[city]) return { to: 'hq', city };
  let slug: string | null = city !== 'other' && table.cities[city] ? city : null;
  if (!slug) {
    const p = postal.replace(/ /g, '').toUpperCase();
    let best = 0;
    for (const [s, c] of Object.entries(table.cities) as [string, { prefixes: string[] }][])
      for (const x of c.prefixes)
        if (x.length > best && p.startsWith(x)) {
          slug = s;
          best = x.length;
        }
  }
  return slug ? { to: 'publisher', city: slug } : { to: 'hq', city: null };
}

describe('prelaunch enquiry cities', () => {
  it('Langley and Coquitlam are planned (not selling or live) yet selectable, once each, next to the existing choice', () => {
    for (const id of ['langley', 'coquitlam']) {
      const c = cities.find((x) => x.id === id)!;
      expect(c.status).toBe('planned');
      expect(takesAdvertising(c)).toBe(false);
      expect(advertisingCities.map((x) => x.id)).not.toContain(id);
    }
    expect(enquiryCities.map((c) => `${c.title_name}, ${c.region}`)).toEqual([
      'Coquitlam, BC',
      'Langley, BC',
      'Maple Meadows, BC',
    ]);
  });
  it('the form lists each once and keeps Other; the city source is the one validated list', () => {
    const form = readFileSync('src/components/advertise/LeadForm.astro', 'utf8');
    expect(form).toContain('enquiryCities.map');
    expect(form).toContain('value="other"');
    expect(new Set(enquiryCities.map((c) => c.id)).size).toBe(enquiryCities.length);
    for (const c of raw) expect(citySchema.safeParse(c).success, c.id).toBe(true);
  });
  it('an announced city without the explicit flag is not offered', () => {
    const t = routes(
      [{ ...raw[0], id: 'x', status: 'planned', prelaunch_enquiries: false }],
      'production',
      settings,
    );
    expect(Object.keys(t.hqCities)).toEqual([]);
    expect(Object.keys(t.cities)).toEqual([]);
  });
  it('the generated table sends both to Head Office, not to any publisher, with no invented prefix', () => {
    expect(Object.keys(table.hqCities).sort()).toEqual(['coquitlam', 'langley', 'maple-meadows']);
    expect(Object.keys(table.cities)).toEqual([]); // no publisher is assigned to any city yet
    expect(table.hq.email).toBe(settings.contact.email);
    for (const id of ['langley', 'coquitlam'])
      expect(raw.find((c) => c.id === id).service_area).toBeUndefined();
  });
  it('a publisher block on an announced city is ignored until the city is selling or live', () => {
    const pub = {
      display_name: 'P',
      lead_email: 'p@example.com',
      booking_url: 'https://calendly.com/p/x',
    };
    const t = routes(
      [{ ...raw[0], id: 'y', status: 'planned', prelaunch_enquiries: true, publisher: pub }],
      'production',
      settings,
    );
    expect(Object.keys(t.cities)).toEqual([]);
    expect(Object.keys(t.hqCities)).toEqual(['y']);
  });
  it('routing model: an explicit choice survives an unrelated postal prefix and never becomes Other', () => {
    const pub = {
      display_name: 'M',
      lead_email: 'm@example.com',
      booking_url: 'https://calendly.com/m/x',
    };
    const t = routes(
      [
        { ...raw.find((c) => c.id === 'maple-meadows'), status: 'selling', publisher: pub },
        ...raw.filter((c) => c.id !== 'maple-meadows'),
      ],
      'production',
      settings,
    );
    const model = (city: string, postal: string) => {
      if (t.hqCities[city]) return `hq:${city}`;
      let slug: string | null = city !== 'other' && t.cities[city] ? city : null;
      if (!slug) {
        const p = postal.replace(/ /g, '').toUpperCase();
        for (const [s, c] of Object.entries(t.cities) as [string, { prefixes: string[] }][])
          if (c.prefixes.some((x) => p.startsWith(x))) slug = s;
      }
      return slug ?? 'hq:none';
    };
    expect(model('langley', 'V2W 1A1')).toBe('hq:langley'); // V2W is Maple Meadows' prefix
    expect(model('coquitlam', 'V2X 1A1')).toBe('hq:coquitlam');
    expect(model('maple-meadows', 'V3J 1A1')).toBe('maple-meadows');
    expect(model('other', 'V2W 1A1')).toBe('maple-meadows'); // Other still uses the postal match
    expect(model('nonsense', 'Z9Z 9Z9')).toBe('hq:none'); // unknown falls to Head Office
    expect(route('langley', 'V2W 1A1')).toEqual({ to: 'hq', city: 'langley' });
  });
  it('the PHP handler checks an explicit Head Office city before any postal match, and only redirects to pages that exist', () => {
    const php = readFileSync('public/api/_lead_lib.php', 'utf8');
    expect(php.indexOf("isset($routes['hqCities'][$slug])")).toBeGreaterThan(-1);
    expect(php.indexOf("isset($routes['hqCities'][$slug])")).toBeLessThan(
      php.indexOf("$slug === 'other'"),
    );
    expect(php).toContain("$routes['localPages']");
    expect(table.localPages).toEqual(['maple-meadows']);
  });
});
