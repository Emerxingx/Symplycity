// Site navigation (ux-spec 01 §3). One list for the header, the mobile menu and the footer, so a
// page added or renamed in PAGES moves everywhere at once.
import { z } from 'zod';
import navData from '../data/navigation.json';
import { bookingPath, cities, cityForPath, takesAdvertising } from './cities';
import { devOnly } from './dev-only';
import type { City } from './schemas';
import { PAGES } from './seo';
import { site } from './site';

export interface NavItem {
  href: string;
  label: string;
}

/** "Book a call" target: /book/ is the only booking address; no other page links to Calendly (D13). */
export const BOOK_HREF = '/book/';

/** CMS pages (src/content/pages/site/): every page links them from the footer (R1, DEF-ARCH-2). */
export const STANDARDS_HREF = '/about/standards/';
export const ACCESSIBILITY_HREF = '/accessibility/';

export const NOMINATE_HREF = `${PAGES.city.path}#nominate`;

/** The national Advertise page; in a city's context the header, menu and footer swap in navAdvertiseHref. */
export const ADVERTISE_HREF = PAGES.advertiseNational.path;

export const STORIES_HREF = '/stories/';
export const PUBLISHER_HREF = '/become-a-publisher/';

/** Corporate navigation (owner decision, Dec 16): Home first, then audience-oriented destinations. */
export const PRIMARY_NAV: NavItem[] = [
  { href: '/', label: 'Home' },
  { href: PAGES.communities.path, label: 'Our Communities' },
  { href: PAGES.magazines.path, label: 'Our Magazines' },
  { href: STORIES_HREF, label: 'Stories & Lifestyle' },
  { href: ADVERTISE_HREF, label: 'Advertise With Us' },
  { href: PUBLISHER_HREF, label: 'Become a Publisher' },
  { href: PAGES.about.path, label: 'About Us' },
  { href: PAGES.contact.path, label: 'Contact Us' },
].filter((item) => devOnly() || item.href !== STORIES_HREF);

const navItem = z
  .object({
    label: z.string().min(2).max(40),
    href: z.string().regex(/^\/[a-z0-9\-/]*(#[a-z0-9-]+)?$/, 'an internal address like /about/'),
    dev_only: z.boolean().optional(),
  })
  .strict();
const navGroup = z
  .object({ heading: z.string().min(2).max(40), items: z.array(navItem).min(1).max(12) })
  .strict();
/** src/data/navigation.json: the Menu and footer, editable in the CMS (owner only). */
export const navigationSchema = z
  .object({
    menu: z.array(navGroup).min(1).max(5),
    footer: z.array(navGroup).min(1).max(6),
  })
  .strict();
const navigation = navigationSchema.parse(navData);
const shown = (groups: z.infer<typeof navGroup>[]) =>
  groups.map((g) => ({
    heading: g.heading,
    items: g.items
      .filter((i) => devOnly() || !i.dev_only)
      .map((i) => ({ href: i.href, label: i.label })),
  }));

/** The expanded Menu, grouped (owner directive Dec 17), read from src/data/navigation.json. Home stays first.
 *  Advertiser and Publisher Login are left out until the portals and the user-portal integration are ready (owner, Dec 17). */
export function menuGroups(advertiseHref: string): { heading: string; items: NavItem[] }[] {
  return shown(navigation.menu).map((g) => ({
    ...g,
    items: g.items.map((i) => (i.href === ADVERTISE_HREF ? { ...i, href: advertiseHref } : i)),
  }));
}

export const FOOTER_COLUMNS: { heading: string; items: NavItem[] }[] = shown(navigation.footer);

/**
 * The page's city context (ux-spec 04 §11.1, P13; architect, ux-spec 07): a city's own pages belong to
 * that city, from the path, so /city-b/ is never Maple Meadows. The Albion Life archive belongs to the
 * launch city (site.cityPath). Home does too, but only while exactly one city is launched (selling or
 * live, P13): with two, Home is national, with no city line and /book/. National pages have none.
 */
function contextCity(pagePath: string, list: City[]): City | undefined {
  const own = cityForPath(pagePath, list);
  if (own) return own;
  // "Launched" = takes advertising (selling or live), the advertisingCities rule (P13, ux-spec 07).
  const launched = list.filter(takesAdvertising);
  const launch =
    pagePath.startsWith(PAGES.albionLife.path) || (pagePath === '/' && launched.length === 1);
  return launch ? list.find((c) => `/${c.id}/` === site.cityPath) : undefined;
}

/** The city named in the header lockup (P13); national pages show the series name alone. */
export function headerCity(pagePath: string, list: City[] = cities): string | undefined {
  return contextCity(pagePath, list)?.title_name;
}

/**
 * The header and menu "Book a call" (architect, D22): in city context (the same P13 test as the city
 * line) the city's booking page, which is /<city>/book/ once its publisher has a calendar; else /book/.
 */
export function headerBookHref(pagePath: string, list: City[] = cities): string {
  const city = contextCity(pagePath, list);
  return city ? bookingPath(city) : BOOK_HREF;
}

/**
 * Advertise in the header, menu and footer (architect, D7-03 and P13, DEF-ARCH-6): in city context (the
 * same test as the city line) that city's Advertise page; on national pages /advertise/. Only Maple
 * Meadows has a city Advertise page so far, so another city's context uses /advertise/, which finds it.
 */
export function navAdvertiseHref(pagePath: string, list: City[] = cities): string {
  const city = contextCity(pagePath, list);
  const own = city && `/${city.id}/advertise/`;
  return own === PAGES.advertise.path ? own : ADVERTISE_HREF;
}

/** aria-current for a nav item: exact page match; anchors (#nominate) are never "current". */
export function isCurrent(itemHref: string, pagePath: string): boolean {
  if (itemHref.includes('#')) return false;
  if (itemHref === '/') return pagePath === '/'; // Home is only itself
  return pagePath === itemHref || pagePath.startsWith(itemHref); // a section stays current on its subpages
}
