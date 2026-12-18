// The one path rule shared by the CMS page route and the sitemap (writer: CMS pages were missing from it).
import { describe, expect, it } from 'vitest';
import { cmsPageInSitemap, cmsPageIsLive, cmsPagePath } from '../../src/lib/cms-pages';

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

const TODAY = '2027-01-10';
describe('cmsPageInSitemap (architect, R1 item 6: /links/ is noindex)', () => {
  it('lists published pages unless they are hidden from search engines', () => {
    expect(cmsPageInSitemap({ status: 'published' }, TODAY)).toBe(true);
    expect(cmsPageInSitemap({ status: 'published', noindex: false }, TODAY)).toBe(true);
    expect(cmsPageInSitemap({ status: 'published', noindex: true }, TODAY)).toBe(false);
    expect(cmsPageInSitemap({ status: 'draft' }, TODAY)).toBe(false);
  });
});

describe('scheduled pages (Phase A row 8)', () => {
  it('goes live on its publish day and not before; drafts never', () => {
    expect(cmsPageIsLive({ status: 'scheduled', publish_on: '2027-01-11' }, TODAY)).toBe(false);
    expect(cmsPageIsLive({ status: 'scheduled', publish_on: '2027-01-10' }, TODAY)).toBe(true);
    expect(cmsPageIsLive({ status: 'scheduled', publish_on: '2026-12-01' }, TODAY)).toBe(true);
    expect(cmsPageIsLive({ status: 'scheduled' }, TODAY)).toBe(false);
    expect(cmsPageIsLive({ status: 'draft', publish_on: '2020-01-01' }, TODAY)).toBe(false);
  });
  it('a scheduled page is in the sitemap only once live, and never when hidden from search', () => {
    expect(cmsPageInSitemap({ status: 'scheduled', publish_on: '2027-02-01' }, TODAY)).toBe(false);
    expect(cmsPageInSitemap({ status: 'scheduled', publish_on: '2027-01-01' }, TODAY)).toBe(true);
    expect(
      cmsPageInSitemap({ status: 'scheduled', publish_on: '2027-01-01', noindex: true }, TODAY),
    ).toBe(false);
  });
  it('the page schema requires a publish date for a scheduled page', async () => {
    const { pageSchema } = await import('../../src/lib/blocks');
    const base = {
      title: 'T',
      city: 'site',
      seo: {
        title: 'A title long enough',
        description: 'A description that is long enough to pass the length rule here.',
      },
      blocks: [],
    };
    expect(pageSchema.safeParse({ ...base, status: 'scheduled' }).success).toBe(false);
    const withDate = pageSchema.safeParse({
      ...base,
      status: 'scheduled',
      publish_on: '2027-02-01',
    });
    // blocks must start with a hero, so an empty list fails for another reason; the date rule is the one under test
    const msgs = JSON.stringify(withDate.success ? [] : withDate.error.issues);
    expect(msgs).not.toMatch(/publish date/);
    expect(
      JSON.stringify(pageSchema.safeParse({ ...base, status: 'scheduled' }).error?.issues),
    ).toMatch(/publish date/);
  });
});

describe("a rollback rebuilds against today's date (SC-ROLLBACK-01)", () => {
  const record = { status: 'scheduled', publish_on: '2027-01-15' };
  it('the same record is absent from a build on Jan 14 and present on Jan 15 and 16, in route and sitemap', () => {
    const outputs = ['2027-01-14', '2027-01-15', '2027-01-16'].map((d) => [
      cmsPageIsLive(record, d),
      cmsPageInSitemap(record, d),
    ]);
    expect(outputs).toEqual([
      [false, false],
      [true, true],
      [true, true],
    ]);
  });
  it('so rebuilding a release approved on Jan 14 on Jan 16 differs from the approved output', () => {
    const approved = cmsPageIsLive(record, '2027-01-14');
    const rebuilt = cmsPageIsLive(record, '2027-01-16');
    expect(rebuilt).not.toBe(approved); // the comparison step in the runbook must catch this
  });
});
