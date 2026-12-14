// Numbers sales quote are derived from one source, never typed twice (architect §4.1 principle 6).
import type { Advertiser, Category, Link, Offer, RateCard } from './schemas';

/**
 * Decision B1 (Avi, 2026-12-14): the public site always says "Ask us". Rate-card prices are shown
 * only in presentations, never on the site, even once confirmed. G5 also fails any build whose
 * output contains a rate-card amount. Changing this needs a new decision from Avi.
 */
export const PRICES_ON_SITE = false;

/** A price as the site may show it: always null ("Ask us") while PRICES_ON_SITE is false. */
export function displayPrice(price: RateCard['prices'][number]): number | null {
  if (!PRICES_ON_SITE) return null;
  return price.confirmed && price.amount !== null ? price.amount : null;
}

/** The lead "from $X" offer: always null ("Ask us") while PRICES_ON_SITE is false. */
export function leadOffer(card: RateCard): number | null {
  if (!PRICES_ON_SITE || card.status !== 'published') return null;
  const shown = card.prices.map(displayPrice).filter((a): a is number => a !== null);
  return shown.length ? Math.min(...shown) : null;
}

export type SeatStatus = 'open' | 'hold' | 'taken';
const TAKEN = new Set<Advertiser['status']>(['signed', 'active']);

/** open / hold / taken for one category seat, from advertisers and any dated hold. */
export function seatStatus(
  category: Category,
  advertisers: Advertiser[],
  today: string,
): SeatStatus {
  const mine = advertisers.filter((a) => a.category === category.id);
  if (mine.some((a) => TAKEN.has(a.status))) return 'taken';
  if (mine.some((a) => a.status === 'hold')) return 'hold';
  const override = category.status_override;
  return override && override.until >= today ? 'hold' : 'open';
}

/** "N of M open" for the public board; qa categories are left out. M is positions_total. */
export function seatCounts(categories: Category[], advertisers: Advertiser[], today: string) {
  const counts = { total: 0, open: 0, hold: 0, taken: 0 };
  for (const c of categories.filter((c) => c.visibility === 'public')) {
    counts.total += c.seats;
    counts[seatStatus(c, advertisers, today)] += c.seats;
  }
  return counts;
}

/** Months (YYYY-MM) of `year` in which `zone` gets its edition, from the city rotation. */
export function deliveryMonths(
  rotation: { start_month: string; sequence: string[] },
  zone: string,
  year: number,
) {
  const [y0, m0] = rotation.start_month.split('-').map(Number) as [number, number];
  const months: string[] = [];
  for (let m = 1; m <= 12; m++) {
    const offset = (year - y0) * 12 + (m - m0);
    if (offset < 0) continue;
    if (rotation.sequence[offset % rotation.sequence.length] === zone)
      months.push(`${year}-${String(m).padStart(2, '0')}`);
  }
  return months;
}

/** UTM parameters for a register entry; utm_content is always the code. */
export function linkUtm(link: Link) {
  return {
    utm_source: link.utm.source,
    utm_medium: link.utm.medium,
    utm_campaign: link.utm.campaign,
    utm_content: link.code,
  };
}

/** The redirect target for a register entry, with its UTMs. */
export function linkTarget(link: Link, site: string): string {
  const base =
    link.destination.type === 'internal'
      ? new URL(link.destination.path, site)
      : new URL(link.destination.url);
  for (const [k, v] of Object.entries(linkUtm(link))) base.searchParams.set(k, v);
  return base.toString();
}

/** Offers the site may render on `today`: published, confirmed in writing and in date (G6). */
export function liveOffers(offers: Offer[], today: string): Offer[] {
  return offers.filter(
    (o) =>
      o.status === 'published' &&
      !!o.confirmed_in_writing_on &&
      o.valid_from <= today &&
      o.valid_to >= today,
  );
}
