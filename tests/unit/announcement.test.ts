import { describe, expect, it } from 'vitest';
import { announcements, latestReleased, upcomingEditions } from '../../src/lib/announcement';
import type { RailEdition } from '../../src/lib/editions';
import { home } from '../../src/lib/home';

const e = (o: Partial<RailEdition>): RailEdition => ({
  title: 'T',
  community: 'C',
  edition_type: 'monthly',
  month: '2026-01',
  status: 'published',
  href: '/t/',
  action: 'About',
  ...o,
});

describe('edition announcement', () => {
  it('picks the newest released edition from the data, never an upcoming one', () => {
    const list = [
      e({ title: 'A', month: '2026-10', status: 'archive' }),
      e({ title: 'B', month: '2026-11', status: 'archive' }),
      e({ title: 'C', month: '2027-01', status: 'upcoming' }),
    ];
    expect(latestReleased(list)?.title).toBe('B');
  });

  it('prefers a published edition over an archive one in the same month, and follows new releases', () => {
    const list = [
      e({ title: 'Old', month: '2026-12', status: 'archive' }),
      e({ title: 'New', month: '2026-12', status: 'published' }),
    ];
    expect(latestReleased(list)?.title).toBe('New');
    // a later release replaces it with no template change
    expect(latestReleased([...list, e({ title: 'Next', month: '2027-02' })])?.title).toBe('Next');
  });

  it('lists the next upcoming edition (earliest first) and marks it Coming soon with no reading link', () => {
    const list = [
      e({ title: 'Annual', month: '2027-01', status: 'upcoming', edition_type: 'annual' }),
      e({ title: 'Dec', month: '2026-12', status: 'upcoming' }),
      e({ title: 'Nov', month: '2026-11', status: 'archive' }),
    ];
    expect(upcomingEditions(list).map((x) => x.title)).toEqual(['Dec', 'Annual']);
    const rows = announcements(list);
    expect(rows.map((r) => r.label)).toEqual(['Latest edition', 'Coming soon']);
    const soon = rows.filter((r) => r.upcoming);
    for (const r of soon) expect(r.links.map((l) => l.label)).toEqual(['About the magazine']);
  });

  it('uses the edition and archive destinations when given, and the magazines index otherwise', () => {
    const [row] = announcements([
      e({ title: 'X', edition_href: '/x/2026-11/', archive_href: '/x/' }),
      e({ title: 'Y', month: '2025-01' }),
    ]);
    expect(row?.links).toEqual([
      { label: 'View edition', href: '/x/2026-11/' },
      { label: 'Magazine archive', href: '/x/' },
    ]);
    const [plain] = announcements([e({})]);
    expect(plain?.links[1]).toEqual({ label: 'Magazine archive', href: '/magazines/' });
  });

  it('the real data announces a released edition first and no upcoming title as readable', () => {
    const rows = announcements(home.rail.editions);
    expect(rows[0]?.label).toBe('Latest edition');
    expect(rows[0]?.upcoming).toBe(false);
    for (const r of rows.filter((x) => x.upcoming)) {
      expect(r.links.map((l) => l.label)).not.toContain('View edition');
    }
  });
});
