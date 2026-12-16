import { describe, expect, it } from 'vitest';
import { editionsFeed, homeFeed } from '../../src/lib/public-feeds';

const FORBIDDEN = /email|phone|lead|password|token|secret|advertiser|draft|reader|approved/i;
const keys = (v: unknown, out: string[] = []): string[] => {
  if (Array.isArray(v)) v.forEach((x) => keys(x, out));
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      out.push(k);
      keys(x, out);
    }
  return out;
};

describe('public feeds', () => {
  it('expose only allow-listed fields, never private or draft ones', () => {
    for (const feed of [homeFeed(), editionsFeed()]) {
      for (const k of keys(feed)) expect(k).not.toMatch(FORBIDDEN);
    }
  });

  it('serialise to JSON and carry content', () => {
    expect(JSON.parse(JSON.stringify(homeFeed())).magazines.length).toBeGreaterThan(0);
    expect(
      editionsFeed().editions.every((e) => /^\/albion-life\/\d{4}-\d{2}\/$/.test(e.href)),
    ).toBe(true);
  });
});
