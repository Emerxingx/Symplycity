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

/** Corporate (city-neutral) pages send a nominator to choose their community first; a city's own pages go straight to its form. */
export const NOMINATE_CHOOSE_HREF = PAGES.contact.path; // limited release: no communities index page yet
export function nominateHref(path: string): string {
  return path.startsWith(`${PAGES.city.path}`) ? NOMINATE_HREF : NOMINATE_CHOOSE_HREF;
}

/** The national Advertise page; in a city's context the header, menu and footer swap in navAdvertiseHref. */
export const ADVERTISE_HREF = PAGES.advertiseNational.path;

export const STORIES_HREF = '/stories/';
export const PUBLISHER_HREF = '/become-a-publisher/';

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
/**
 * A primary-navigation entry (owner directive SC-NAV-28): always a direct link (href). Optional secondary choices (items) open from a
 * separate adjacent control, so the label itself is never a dead disclosure. `action` marks the one brand-red button;
 * `mobile_only` shows an entry in the phone menu only (Home).
 */
const primaryEntry = z
  .object({
    label: z.string().min(2).max(20),
    href: navItem.shape.href,
    items: z.array(navItem).min(1).max(8).optional(),
    action: z.boolean().optional(),
    mobile_only: z.boolean().optional(),
  })
  .strict();
/** src/data/navigation.json: the primary entries and the footer, editable in the CMS (owner only). */
export const navigationSchema = z
  .object({
    primary: z
      .array(primaryEntry)
      .min(1)
      .max(8)
      .refine((p) => p.filter((e) => e.action).length <= 1, 'at most one red action button'),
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

export interface PrimaryEntry {
  label: string;
  /** The entry's own page. */
  href: string;
  /** Secondary choices behind a separate control. */
  items?: NavItem[];
  /** The one brand-red button. */
  action?: boolean;
  /** Phone menu only. */
  mobileOnly?: boolean;
}

/**
 * The visible primary navigation (owner directive SC-NAV-28, Dec 19): Magazines, Communities, Advertise, Publish, About, Search and one Contact action, from
 * src/data/navigation.json. Advertise links follow the page's city (navAdvertiseHref) except Find Your Magazine, which lives only on
 * the national page; Book a Call follows headerBookHref. Items marked dev_only show in preview only.
 */
export function primaryNav(advertiseHref: string, bookHref: string): PrimaryEntry[] {
  const fix = (i: NavItem): NavItem => {
    if (i.href === BOOK_HREF) return { ...i, href: bookHref };
    if (i.href.startsWith(ADVERTISE_HREF) && !i.href.includes('#find'))
      return { ...i, href: advertiseHref + i.href.slice(ADVERTISE_HREF.length) };
    return i;
  };
  return navigation.primary.map((e) => ({
    label: e.label,
    href: fix({ href: e.href, label: e.label }).href,
    ...(e.action ? { action: true } : {}),
    ...(e.mobile_only ? { mobileOnly: true } : {}),
    ...(e.items
      ? {
          items: e.items
            .filter((i) => devOnly() || !i.dev_only)
            .map((i) => fix({ href: i.href, label: i.label })),
        }
      : {}),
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
  // Home is corporate (SC-NAV-28-A): it never inherits a city, so Advertise and Book a Call stay national there.
  const launch = pagePath.startsWith(PAGES.albionLife.path) && launched.length >= 1;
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
