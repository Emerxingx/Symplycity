import { describe, expect, it } from 'vitest';
import { ALBION_LIFE, latestEdition, monthLabel } from '../../src/lib/past-editions';
import { albionLifePeriodical, jsonLd, PAGES, sitemapXml } from '../../src/lib/seo';
import { findBannedClaim, findPlaceholder } from '../../src/policy/gates';

const text = JSON.stringify(ALBION_LIFE);

describe('Albion Life past editions', () => {
  it('lists the editions newest first, with a 2-4 sentence summary each', () => {
    const months = ALBION_LIFE.editions.map((e) => e.month);
    expect(months).toEqual(['2026-11', '2026-10']);
    expect(latestEdition.month).toBe('2026-11');
    for (const e of ALBION_LIFE.editions) {
      const sentences = e.summary.split(/(?<=[.!?])\s+/).length;
      expect(sentences).toBeGreaterThanOrEqual(2);
      expect(sentences).toBeLessThanOrEqual(4);
      expect(e.topics.length).toBeGreaterThan(3);
    }
  });

  it('carries no figures, prices, placeholders, contact details or retired program names', () => {
    expect(findPlaceholder(text)).toBeUndefined();
    expect(findBannedClaim(text)).toBeUndefined();
    expect(text).not.toMatch(/\$|copies|circulation|readers?hip|@|\d{3}[-. ]\d{3}[-. ]\d{4}/i);
    expect(text).not.toMatch(/trusted advisor|\bnews\b/i);
  });

  it('formats the month without reading the clock', () => {
    expect(monthLabel('2026-11')).toBe('November 2026');
  });
});

describe('Albion Life SEO', () => {
  it('describes a Periodical with one PublicationIssue per edition', () => {
    const p = albionLifePeriodical();
    expect(p['@type']).toBe('Periodical');
    expect(p.hasPart.map((i) => [i['@type'], i.datePublished])).toEqual([
      ['PublicationIssue', '2026-11'],
      ['PublicationIssue', '2026-10'],
    ]);
    expect(() => JSON.parse(jsonLd([p]))).not.toThrow();
  });

  it('is in the sitemap', () => {
    const xml = sitemapXml(Object.values(PAGES).map((p) => p.path));
    expect(xml).toContain('<loc>https://www.symplycity.com/albion-life/</loc>');
  });
});
