import { afterEach, describe, expect, it } from 'vitest';
import {
  deliveryMonths,
  leadOffer,
  linkTarget,
  liveOffers,
  seatCounts,
} from '../../src/lib/derive';
import { now, today } from '../../src/lib/now';
import type { Advertiser, Category, Link, Offer, RateCard } from '../../src/lib/schemas';
import seedCard from '../../src/content/rate-cards/maple-meadows-2027-01-04.json';
import seedLinks from '../../src/content/links/maple-meadows.json';

const card = seedCard as RateCard;

describe('leadOffer', () => {
  it('is null while every price is unconfirmed (the seed: "Ask us")', () => {
    expect(leadOffer({ ...card, status: 'published' })).toBeNull();
  });
  it('is the lowest confirmed price on a published card only', () => {
    const prices = card.prices.map((p) => ({ ...p, confirmed: p.position === 'half-page' }));
    expect(leadOffer({ ...card, status: 'published', prices })).toBe(
      Math.min(...prices.filter((p) => p.confirmed).map((p) => p.amount!)),
    );
    expect(leadOffer({ ...card, prices })).toBeNull();
  });
});

describe('seatCounts', () => {
  const cat = (id: string, extra: Partial<Category> = {}): Category => ({
    id,
    name: id,
    definition: 'x',
    owner_group: 'g',
    seats: 1,
    visibility: 'public',
    ...extra,
  });
  const adv = (category: string, status: Advertiser['status']) =>
    ({ category, status }) as Advertiser;
  it('derives open, hold and taken and skips qa categories', () => {
    const cats = [
      cat('a'),
      cat('b', { status_override: { status: 'hold', until: '2027-01-10' } }),
      cat('c'),
      cat('d', { visibility: 'qa' }),
    ];
    expect(seatCounts(cats, [adv('c', 'signed')], '2026-12-13')).toEqual({
      total: 3,
      open: 1,
      hold: 1,
      taken: 1,
    });
    expect(seatCounts(cats, [adv('c', 'signed')], '2027-01-11')).toEqual({
      total: 3,
      open: 2,
      hold: 0,
      taken: 1,
    });
  });
});

describe('deliveryMonths', () => {
  it('cycles the rotation from its start month', () => {
    const rotation = { start_month: '2027-03', sequence: ['z1', 'z2', 'z3', 'z4'] };
    expect(deliveryMonths(rotation, 'z1', 2027)).toEqual(['2027-03', '2027-07', '2027-11']);
    expect(deliveryMonths(rotation, 'z4', 2028)).toEqual(['2028-02', '2028-06', '2028-10']);
  });
});

describe('links', () => {
  it('sends mm-letter-01 to the advertise page with the postcard UTMs', () => {
    const link = seedLinks.links.find((l) => l.code === 'mm-letter-01') as Link;
    expect(linkTarget(link, 'https://www.symplycity.com')).toBe(
      'https://www.symplycity.com/maple-meadows/advertise/?utm_source=postcard&utm_medium=qr&utm_campaign=mm-founders-2027&utm_content=mm-letter-01',
    );
  });
});

describe('liveOffers and now()', () => {
  afterEach(() => delete process.env.SYMPLY_NOW);
  it('honours SYMPLY_NOW and drops expired or unconfirmed offers', () => {
    process.env.SYMPLY_NOW = '2026-12-13T12:00:00-08:00';
    expect(now().toISOString()).toBe('2026-12-13T20:00:00.000Z');
    expect(today()).toBe('2026-12-13');
    const base = {
      valid_from: '2026-12-01',
      valid_to: '2026-12-31',
      status: 'published',
      confirmed_in_writing_on: '2026-11-20',
    };
    const offers = [
      { ...base, code: 'A' },
      { ...base, code: 'B', valid_to: '2026-12-12' },
      { ...base, code: 'C', confirmed_in_writing_on: undefined },
    ] as Offer[];
    expect(liveOffers(offers, today()).map((o) => o.code)).toEqual(['A']);
  });
  it('keeps a date-only SYMPLY_NOW on that calendar day', () => {
    process.env.SYMPLY_NOW = '2027-01-04';
    expect(today()).toBe('2027-01-04');
    expect(today('America/New_York')).toBe('2027-01-04');
    expect(now().toISOString().slice(0, 10)).toBe('2027-01-04');
  });
  it('rejects an invalid SYMPLY_NOW', () => {
    process.env.SYMPLY_NOW = 'not-a-date';
    expect(() => now()).toThrow(/SYMPLY_NOW/);
  });
});
