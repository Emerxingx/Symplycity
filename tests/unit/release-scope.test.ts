// SC-CLOSE-04 P04: the release view of the search index offers only release-scope routes and cleared editions.
import { describe, expect, it } from 'vitest';
import { inReleaseScope, RELEASE_PATHS } from '../../src/lib/release-scope';

describe('release scope', () => {
  it('holds the 14-page release routes minus the 404 plus the approved candidates, with no duplicates', () => {
    expect(new Set(RELEASE_PATHS).size).toBe(RELEASE_PATHS.length);
    for (const p of ['/', '/maple-meadows/', '/advertise/', '/book/', '/about/standards/'])
      expect(inReleaseScope(p)).toBe(true);
  });
  it('ignores a fragment and refuses routes outside the scope', () => {
    expect(inReleaseScope('/maple-meadows/#nominate')).toBe(true);
    for (const p of [
      '/faq/',
      '/mission-and-vision/',
      '/albion-life/2026-10/',
      '/albion-life/2026-11/',
      '/langley/',
      '/coquitlam/',
      '/search/',
      '/stories/',
      '/read/',
      '/privacy/',
    ])
      expect(inReleaseScope(p)).toBe(false);
  });
});
