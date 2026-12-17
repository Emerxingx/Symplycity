// The edition announcement (owner directive Dec 17): chosen from the homepage rail data, never hard-coded.
// "Latest edition" is the newest released edition (status published or archive); "Coming soon" lists the
// editions still marked upcoming, earliest first, and never offers them as readable. A new magazine or a new
// city appears by editing src/content/home/home.json (CMS "Homepage"), with no change to a template.
import { cardText, type RailEdition } from './editions';

export interface AnnouncementLink {
  label: string;
  href: string;
}

export interface Announcement {
  /** The label before the title: "Latest edition" or "Coming soon". */
  label: string;
  upcoming: boolean;
  title: string;
  /** "November 2026", "Annual City Edition: 2027". */
  edition: string;
  datetime: string;
  /** The community or geography covered. */
  community: string;
  links: AnnouncementLink[];
}

export const ARCHIVE_FALLBACK = '/magazines/';
// One compact line (owner directive Dec 17): upcoming titles are never announced as available; the cards
// below already show them as Coming soon.
const MAX_UPCOMING = 0;

const released = (e: RailEdition) => e.status !== 'upcoming';
const rank = (e: RailEdition) => (e.status === 'published' ? 1 : 0);

/** The newest released edition: latest month first, a published edition ahead of an archive one in the same month. */
export function latestReleased(editions: readonly RailEdition[]): RailEdition | undefined {
  return editions
    .filter(released)
    .sort((a, b) => b.month.localeCompare(a.month) || rank(b) - rank(a))[0];
}

/** Editions still marked upcoming, earliest first. */
export function upcomingEditions(editions: readonly RailEdition[]): RailEdition[] {
  return editions.filter((e) => !released(e)).sort((a, b) => a.month.localeCompare(b.month));
}

function describe(e: RailEdition, label: string): Announcement {
  const t = cardText(e);
  const links: AnnouncementLink[] = t.upcoming
    ? [{ label: 'About the magazine', href: e.href }]
    : [
        { label: 'View edition', href: e.edition_href ?? e.href },
        { label: 'Magazine archive', href: e.archive_href ?? ARCHIVE_FALLBACK },
      ];
  return {
    label,
    upcoming: t.upcoming,
    title: t.title,
    edition: t.edition,
    datetime: t.datetime,
    community: t.label,
    links,
  };
}

/** The announcement rows: the latest released edition, then what is coming soon. */
export function announcements(editions: readonly RailEdition[]): Announcement[] {
  const latest = latestReleased(editions);
  return [
    ...(latest ? [describe(latest, 'Latest edition')] : []),
    ...upcomingEditions(editions)
      .slice(0, MAX_UPCOMING)
      .map((e) => describe(e, 'Coming soon')),
  ];
}
