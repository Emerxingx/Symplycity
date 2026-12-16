// Site constants for the holding page, read from the validated Settings and City content (P-05).
// Name style is decision 14 (B5, due Mon Dec 21); default "SymplyCity".
import settingsJson from '../content/settings/site.json';
import cityJson from '../content/cities/maple-meadows.json';
import { citySchema, settingsSchema } from './schemas';

const settings = settingsSchema.parse(settingsJson);

/** The business mailing address as lines (one per line of the setting); none when unset or blank. */
export const addressLines = (value: string | undefined): string[] =>
  (value ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
const city = citySchema.parse(cityJson);

/** A sales date the launch pages print; missing data stops the build instead of a blank date. */
function salesDate(key: 'booking_opens' | 'booking_deadline' | 'artwork_deadline'): string {
  const value = city.sales?.[key];
  if (!value) throw new Error(`cities/${city.id}.json: sales.${key} is required by the site pages`);
  return value;
}

export const site = {
  /** Prose and attributive uses ("a SymplyCity publication"). */
  name: settings.brand_noun,
  /** The brand itself (D21): titles, OG, schema, wordmark, footer ©. */
  brandName: settings.brand_name,
  brandNoun: settings.brand_noun,
  title: city.display_title,
  /** The city's own name ("Maple Meadows") and its hub path, for city-context headers (P13). */
  cityName: city.title_name,
  cityPath: `/${city.id}/`,
  placeLabel: city.seo_place_label,
  tagline: settings.tagline,
  publisherLine: settings.publisher_line,
  contact: {
    email: settings.contact.email,
    phoneDisplay: settings.contact.phone_display,
    phoneHref: settings.contact.phone_href,
    /** Shown in every page's footer once set (C1, Avi: footer only); empty means nothing is shown. */
    mailingAddress: addressLines(settings.contact.mailing_address),
  },
  booking: { url: settings.booking.calendly_url },
  sales: {
    booking_opens: salesDate('booking_opens'),
    booking_deadline: salesDate('booking_deadline'),
    artwork_deadline: salesDate('artwork_deadline'),
  },
} as const;
