// The one path rule shared by the CMS page route and the sitemap (writer: CMS pages were missing from it).
import { describe, expect, it } from 'vitest';
import { cmsPageInSitemap, cmsPagePath } from '../../src/lib/cms-pages';

describe('cmsPagePath', () => {
  it('serves site pages at /<slug>/ and city pages under their city', () => {
    expect(cmsPagePath('site/accessibility')).toBe('/accessibility/');
    expect(cmsPagePath('site/about/standards')).toBe('/about/standards/');
    expect(cmsPagePath('maple-meadows/nominate')).toBe('/maple-meadows/nominate/');
  });
  it('refuses a page outside a city or site folder', () => {
    expect(() => cmsPagePath('orphan')).toThrow(/city or site folder/);
  });
});

describe('cmsPageInSitemap (architect, R1 item 6: /links/ is noindex)', () => {
  it('lists published pages unless they are hidden from search engines', () => {
    expect(cmsPageInSitemap({ status: 'published' })).toBe(true);
    expect(cmsPageInSitemap({ status: 'published', noindex: false })).toBe(true);
    expect(cmsPageInSitemap({ status: 'published', noindex: true })).toBe(false);
    expect(cmsPageInSitemap({ status: 'draft' })).toBe(false);
  });
});
