// SC-CLOSE-01 P01: the release view of the /magazines/ rail holds only cleared covers, derived from the data.
import { describe, expect, it } from 'vitest';
import { home, railForView } from '../../src/lib/home';
import { railView } from '../../src/lib/rail-mode';
import { isPlaceholder } from '../../src/lib/placeholder';

describe('rail view', () => {
  it('production and RAIL_VIEW=release select the release view, anything else the preview', () => {
    expect(railView({ DEPLOY_TARGET: 'production' })).toBe('release');
    expect(railView({ CONTEXT: 'production' })).toBe('release');
    expect(railView({ RAIL_VIEW: 'release' })).toBe('release');
    expect(railView({})).toBe('preview');
    expect(railView({ DEPLOY_TARGET: 'e2e' })).toBe('preview');
  });
  it('preview keeps the whole inventory', () => {
    expect(railForView(home.rail, 'preview').editions).toHaveLength(home.rail.editions.length);
  });
  it('release has no preview-only cover and is exactly the two 2027 promos', () => {
    const r = railForView(home.rail, 'release').editions;
    for (const e of r) {
      expect(e.cover?.src.startsWith('promo/')).toBe(true);
      expect(isPlaceholder(e.cover?.src ?? '')).toBe(false);
    }
    expect(r.map((e) => e.cover?.src)).toEqual([
      'promo/maple-meadows-2027-annual-promo-cover.jpg',
      'promo/langley-2027-annual-promo-cover.jpg',
    ]);
  });
  it('release links only to routes in the release set, and the Langley promo links nowhere', () => {
    const r = railForView(home.rail, 'release').editions;
    for (const e of r)
      for (const h of [e.href, e.edition_href]) if (h) expect(['/maple-meadows/']).toContain(h);
    expect(r.find((e) => e.title === 'Langley')?.href).toBeUndefined();
  });
  it('does not mutate the source rail', () => {
    const n = home.rail.editions.length;
    railForView(home.rail, 'release');
    expect(home.rail.editions).toHaveLength(n);
  });
});
