// Site navigation (ux-spec 01 §3). One list for the header, the mobile menu and the footer, so a
// page added or renamed in PAGES moves everywhere at once.
import { PAGES } from './seo';
import { site } from './site';

export interface NavItem {
  href: string;
  label: string;
}

/** "Book a call" target. M7 adds /book/ and points this there (no page links to Calendly directly). */
export const BOOK_HREF = site.booking.url;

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
export function headerCity(pagePath: string): string | undefined {
  const cityContext =
    pagePath === '/' ||
    pagePath.startsWith(site.cityPath) ||
    pagePath.startsWith(PAGES.albionLife.path);
  return cityContext ? site.cityName : undefined;
}

/** aria-current for a nav item: exact page match; anchors (#nominate) are never "current". */
export function isCurrent(itemHref: string, pagePath: string): boolean {
  return !itemHref.includes('#') && itemHref === pagePath;
}
