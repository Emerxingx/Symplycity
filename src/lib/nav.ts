// Site navigation (ux-spec 01 §3). One list for the header, the mobile menu and the footer, so a
// page added or renamed in PAGES moves everywhere at once.
import { bookingPath, cities } from './cities';
import type { City } from './schemas';
import { PAGES } from './seo';
import { site } from './site';

export interface NavItem {
  href: string;
  label: string;
}

/** "Book a call" target: /book/ is the only booking address; no other page links to Calendly (D13). */
export const BOOK_HREF = '/book/';

export const NOMINATE_HREF = `${PAGES.city.path}#nominate`;

export const PRIMARY_NAV: NavItem[] = [
  { href: PAGES.city.path, label: 'Stories' },
  { href: PAGES.albionLife.path, label: 'Magazines' },
  { href: NOMINATE_HREF, label: 'Nominate' },
  { href: PAGES.advertiseNational.path, label: 'Advertise' },
  { href: PAGES.about.path, label: 'About' },
];

export const FOOTER_COLUMNS: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Read',
    items: [
      { href: PAGES.city.path, label: 'Stories' },
      { href: PAGES.albionLife.path, label: 'Magazines' },
      { href: NOMINATE_HREF, label: 'Nominate a story' },
    ],
  },
  {
    heading: 'For businesses',
    items: [
      { href: PAGES.advertiseNational.path, label: 'Advertise' },
      { href: BOOK_HREF, label: 'Book a call' },
    ],
  },
  {
    heading: 'About',
    items: [
      { href: PAGES.about.path, label: 'About us' },
      { href: PAGES.contact.path, label: 'Contact' },
    ],
  },
];

/**
 * The city named in the header lockup (ux-spec 04 §11.1, P13): on city pages, the Albion Life
 * archive, and Home while only one city is live. National pages show the series name alone.
 */
// TODO(second city): headerCity and headerBookHref assume the one launch city (site.cityPath). When a
// second city launches, resolve the city from the path (cityForPath), or /city-b/ books with this one.
export function headerCity(pagePath: string): string | undefined {
  const cityContext =
    pagePath === '/' ||
    pagePath.startsWith(site.cityPath) ||
    pagePath.startsWith(PAGES.albionLife.path);
  return cityContext ? site.cityName : undefined;
}

/**
 * The header and menu "Book a call" (architect, D22): in city context (the same P13 test as the city
 * line) the city's booking page, which is /<city>/book/ once its publisher has a calendar; else /book/.
 */
export function headerBookHref(pagePath: string, list: City[] = cities): string {
  if (!headerCity(pagePath)) return BOOK_HREF;
  const city = list.find((c) => `/${c.id}/` === site.cityPath);
  return city ? bookingPath(city) : BOOK_HREF;
}

/** aria-current for a nav item: exact page match; anchors (#nominate) are never "current". */
export function isCurrent(itemHref: string, pagePath: string): boolean {
  return !itemHref.includes('#') && itemHref === pagePath;
}
