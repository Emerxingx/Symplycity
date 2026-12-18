// SC-Q1-2027-A: Langley and Coquitlam are announced for a quarter, with no month, issue number, edition type or link.
import { describe, expect, it } from 'vitest';
import { cardText } from '../../src/lib/editions';
import { homeSchema, type Home } from '../../src/lib/home';
import home from '../../src/content/home/home.json';

type Entry = Home['rail']['editions'][number];
const entry = (o: Record<string, unknown>) => ({
  title: 'Langley',
  community: 'Langley, BC',
  status: 'upcoming',
  ...o,
});
const parse = (editions: unknown[]) =>
  homeSchema.safeParse({ ...home, rail: { ...home.rail, editions } });

describe('quarter-only rail entries', () => {
  it('the committed rail keeps the four existing entries in order and adds Langley and Coquitlam after the upcoming cards, before the archive', () => {
    const e = parse(home.rail.editions);
    expect(e.success).toBe(true);
    const titles = home.rail.editions.map((x) => `${x.title}|${x.status}`);
    expect(titles).toEqual([
      'Maple Meadows|upcoming',
      'Maple Meadows|upcoming',
      'Langley|upcoming',
      'Coquitlam|upcoming',
      'Albion Life|archive',
      'Albion Life|archive',
    ]);
    expect(home.rail.editions.slice(0, 2).map((x) => (x as Entry).month)).toEqual([
      '2027-01',
      '2026-12',
    ]);
  });
  it('labels the card exactly and shows no month, link or datetime', () => {
    const t = cardText(entry({ quarter: { year: 2027, quarter: 1 } }) as Entry);
    expect(t).toMatchObject({
      title: 'Langley',
      label: 'Langley, BC',
      edition: 'Coming Q1 2027',
      datetime: null,
      upcoming: true,
      annual: false,
    });
    expect(
      cardText(
        entry({
          title: 'Coquitlam',
          community: 'Coquitlam, BC',
          quarter: { year: 2027, quarter: 1 },
        }) as Entry,
      ).edition,
    ).toBe('Coming Q1 2027');
  });
  it('requires exactly one of month and quarter', () => {
    const q = { year: 2027, quarter: 1 };
    expect(parse([entry({ quarter: q })]).success).toBe(true);
    expect(parse([entry({ quarter: q, month: '2027-01' })]).success).toBe(false);
    expect(parse([entry({})]).success).toBe(false);
  });
  it('a quarter-only entry is upcoming, has no edition type (not inferred), and no link', () => {
    const q = { year: 2027, quarter: 1 };
    expect(parse([entry({ quarter: q, status: 'published' })]).success).toBe(false);
    expect(parse([entry({ quarter: q, edition_type: 'monthly' })]).success).toBe(false);
    expect(parse([entry({ quarter: q, href: '/langley/', action: 'x' })]).success).toBe(false);
  });
  it('rejects a bad quarter or year; a month card still needs its link', () => {
    expect(parse([entry({ quarter: { year: 2027, quarter: 5 } })]).success).toBe(false);
    expect(parse([entry({ quarter: { year: 2027, quarter: 0 } })]).success).toBe(false);
    expect(parse([entry({ month: '2027-01' })]).success).toBe(false);
    expect(parse([entry({ month: '2027-01', href: '/x/', action: 'About' })]).success).toBe(true);
  });
  it('no fictitious date, cover or PDF is stored for the new cities', () => {
    for (const x of home.rail.editions.filter((e) => ['Langley', 'Coquitlam'].includes(e.title))) {
      expect(Object.keys(x).sort()).toEqual(['community', 'quarter', 'status', 'title']);
    }
  });
});
