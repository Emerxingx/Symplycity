// Which CMS pages reach the sitemap (architect, R1 item 6: /links/ is noindex).
import { describe, expect, it } from 'vitest';
import { cmsPageInSitemap } from '../../src/lib/cms-pages';

describe('cmsPageInSitemap', () => {
  it('lists published pages unless they are hidden from search engines', () => {
    expect(cmsPageInSitemap({ status: 'published' })).toBe(true);
    expect(cmsPageInSitemap({ status: 'published', noindex: false })).toBe(true);
    expect(cmsPageInSitemap({ status: 'published', noindex: true })).toBe(false);
    expect(cmsPageInSitemap({ status: 'draft' })).toBe(false);
  });
});
