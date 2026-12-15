import { describe, expect, it } from 'vitest';
import {
  DESCRIPTION_MAX,
  jsonLd,
  longDate,
  organization,
  PAGES,
  robotsTxt,
  sitemapXml,
  TITLE_MAX,
  website,
} from '../../src/lib/seo';
import { site } from '../../src/lib/site';
import { findBannedClaim, findPlaceholder } from '../../src/policy/gates';

describe('page titles and descriptions', () => {
  for (const [name, page] of Object.entries(PAGES)) {
    it(`${name}: title ≤ ${TITLE_MAX}, description ≤ ${DESCRIPTION_MAX}, no banned wording`, () => {
      expect(page.title.length).toBeLessThanOrEqual(TITLE_MAX);
      expect(page.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
      expect(page.description.length).toBeGreaterThanOrEqual(70);
      for (const text of [page.title, page.description]) {
        expect(findPlaceholder(text)).toBeUndefined();
        expect(findBannedClaim(text)).toBeUndefined();
        expect(text).not.toMatch(/\bnews\b|\$\d/i);
      }
    });
  }

  it('titles and paths are unique, lowercase, with a trailing slash', () => {
    const pages = Object.values(PAGES);
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
    for (const { path } of pages) expect(path).toMatch(/^\/([a-z0-9-]+\/)*$/);
  });
});

describe('robots.txt', () => {
  it('disallows everything outside production, with no sitemap', () => {
    for (const target of ['preview', 'utwebqdev'] as const) {
      expect(robotsTxt(target)).toBe('User-agent: *\nDisallow: /\n');
    }
  });

  it('in production blocks training bots, allows search bots and lists the sitemap', () => {
    const txt = robotsTxt('production');
    expect(txt).toContain('User-agent: GPTBot\nDisallow: /');
    expect(txt).toContain('User-agent: Claude-SearchBot');
    expect(txt).toContain('Disallow: /q/');
    expect(txt).toContain('Sitemap: https://www.symplycity.com/sitemap.xml');
    expect(txt).not.toMatch(/User-agent: \*\nDisallow: \/\n/);
  });
});

describe('sitemap and JSON-LD', () => {
  it('lists absolute canonical URLs', () => {
    const xml = sitemapXml(['/', '/about/']);
    expect(xml).toContain('<loc>https://www.symplycity.com/</loc>');
    expect(xml).toContain('<loc>https://www.symplycity.com/about/</loc>');
  });

  it('escapes "<" so JSON-LD cannot close its script tag', () => {
    const out = jsonLd([{ name: '</script><script>alert(1)</script>' }]);
    expect(out).not.toContain('<');
    expect(JSON.parse(out)['@graph'][0].name).toContain('</script>');
  });

  it('describes the organization without a street address', () => {
    const org = organization();
    expect(org['@id']).toBe('https://www.symplycity.com/#org');
    expect(org.telephone).toBe('+17788878465');
    expect(JSON.stringify(org)).not.toMatch(/address/i);
  });

  it('formats content dates without reading the clock', () => {
    expect(longDate('2027-01-04')).toBe('Monday, January 4, 2027');
  });
});

describe('brand name (D21)', () => {
  it('is "SymplyCity.com" in every title and in the schema names; prose keeps the noun', () => {
    expect(site.brandName).toBe('SymplyCity.com');
    expect(site.brandNoun).toBe('SymplyCity');
    for (const page of Object.values(PAGES)) expect(page.title).toContain('SymplyCity.com');
    expect(organization().name).toBe('SymplyCity.com');
    expect(website().name).toBe('SymplyCity.com');
    expect(organization().alternateName).toBe('SymplyCity');
    expect(website().alternateName).toBe('SymplyCity');
  });
});
