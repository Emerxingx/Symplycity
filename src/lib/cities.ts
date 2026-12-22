// The cities advertisers can choose (D20): every city entry, validated, with the ones that take
// advertising (status selling or live) grouped by country and region for the locator's no-JS list.
// New cities appear here, in the lead form and on the thanks routes without code changes.
import { citySchema, type City } from './schemas';
import settingsJson from '../content/settings/site.json';
import { settingsSchema } from './schemas';

const files = import.meta.glob<{ default: unknown }>('../content/cities/*.json', { eager: true });
const settings = settingsSchema.parse(settingsJson);

export const cities: City[] = Object.values(files)
  .map((f) => citySchema.parse(f.default))
  .sort((a, b) => a.title_name.localeCompare(b.title_name));

/** A city that takes advertising now (selling or live). Also what "launched" means for Home's city
 *  line (P13, nav.ts contextCity): one rule, so the two cannot drift apart. */
export const takesAdvertising = (c: City): boolean => c.status === 'selling' || c.status === 'live';

/** Cities that take advertising now. */
export const advertisingCities = cities.filter(takesAdvertising);

/** Cities an advertiser may choose on the enquiry forms: those that take advertising, plus announced cities with
 *  explicit prelaunch enquiries (routed to Head Office). One rule for the form, the thanks pages and the route table
 *  (scripts/write-lead-routes.mjs applies the same one). */
export const takesEnquiries = (c: City): boolean =>
  takesAdvertising(c) || c.prelaunch_enquiries === true;
export const enquiryCities = cities.filter(takesEnquiries);

const COUNTRY = { CA: 'Canada', US: 'United States' } as const;
const REGION: Record<string, string> = {
  AB: 'Alberta',
  BC: 'British Columbia',
  MB: 'Manitoba',
  NB: 'New Brunswick',
  NL: 'Newfoundland and Labrador',
  NS: 'Nova Scotia',
  NT: 'Northwest Territories',
  NU: 'Nunavut',
  ON: 'Ontario',
  PE: 'Prince Edward Island',
  QC: 'Quebec',
  SK: 'Saskatchewan',
  YT: 'Yukon',
};

/** Country → region → cities, in the order the locator lists them. US regions show their code. */
export function citiesByRegion(list: City[] = advertisingCities) {
  const out: { country: string; regions: { region: string; cities: City[] }[] }[] = [];
  for (const code of ['CA', 'US'] as const) {
    const mine = list.filter((c) => c.country === code);
    if (!mine.length) continue;
    const regions = [...new Set(mine.map((c) => c.region))].sort().map((r) => ({
      region: REGION[r] ?? r,
      cities: mine.filter((c) => c.region === r),
    }));
    out.push({ country: COUNTRY[code], regions });
  }
  return out;
}

/** Cities whose publisher books calls on their own calendar: each gets /<city>/book/ (D22). */
export function bookingCities(list: City[] = advertisingCities): City[] {
  return list.filter(
    (c) => c.publisher?.booking_url && (c.status === 'selling' || c.status === 'live'),
  );
}

/** A city's booking page: /<city>/book/ when its publisher has a calendar, else HQ's /book/. */
export function bookingPath(city: City): string {
  return bookingCities([city]).length ? `/${city.id}/book/` : '/book/';
}

/** The city a page belongs to, from its first path segment (/maple-meadows/…); none on site pages. */
export function cityForPath(path: string, list: City[] = cities): City | undefined {
  const id = /^\/([a-z0-9-]+)\//.exec(path)?.[1];
  return list.find((c) => c.id === id);
}

/** Who answers a city's leads: its publisher, else HQ (EmerXing Media, the Settings contact). */
export function cityContact(city: City) {
  return {
    name: city.publisher?.display_name ?? settings.legal_entity,
    email: city.publisher?.lead_email ?? settings.contact.email,
    /** Always a page on this site: no page links to Calendly directly (D13, D22). */
    bookingUrl: bookingPath(city),
  };
}
