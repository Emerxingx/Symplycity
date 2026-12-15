// ADR-0004 §7d: a publisher changes only their own city; editors never touch owner-only data or code.
import { describe, expect, it } from 'vitest';
import { check, diffKeys, roleOf } from '../../scripts/check-cms-scope.mjs';

const config = {
  owners: ['Emerxingx'],
  editors: ['test-editor'],
  publishers: { 'maple-meadows': ['test-mm-publisher'], langley: ['test-langley-publisher'] },
};
// A banner that is new on the PR (null on base) with `banner` as its city on head.
const run = (login: string, files: string[], banner?: string) =>
  check(config, login, files, (_f: string, side: string) => (side === 'base' ? null : banner))
    .problems as string[];
/** A banner edit: its city before (base) and after (head); null = the file doesn't exist there. */
const bannerEdit = (before: string | null | undefined, after: string | null | undefined) =>
  check(
    config,
    'test-langley-publisher',
    ['src/content/banners/b.json'],
    (_f: string, side: string) => (side === 'base' ? before : after),
  ).problems as string[];

describe('cms-scope', () => {
  it("lets a publisher change only their own city's lead contact and service area", () => {
    const city = (keys: string[] | undefined, login = 'test-langley-publisher', file = 'langley') =>
      check(
        config,
        login,
        [`src/content/cities/${file}.json`],
        () => undefined,
        () => keys,
      ).problems as string[];
    expect(city(['publisher', 'service_area'])).toEqual([]);
    expect(city(['advertise_intro'])).toEqual([]);
    expect(city(['publisher', 'colourway'])).toHaveLength(1);
    expect(city(['status'])).toHaveLength(1);
    expect(city(undefined)).toHaveLength(1); // adding or removing a city
    expect(city(['publisher'], 'test-langley-publisher', 'maple-meadows')).toHaveLength(1);
    expect(city(['publisher'], 'test-editor')).toHaveLength(1);
    expect(city(['colourway'], 'Emerxingx')).toEqual([]);
  });
  it('compares top-level keys', () => {
    expect(diffKeys({ a: 1, b: { c: 2 } }, { a: 1, b: { c: 3 }, d: 4 })).toEqual(['b', 'd']);
  });
  it('knows each role, case-insensitively', () => {
    expect(roleOf(config, 'emerxingx')).toEqual({ role: 'owner' });
    expect(roleOf(config, 'test-editor')).toEqual({ role: 'editor' });
    expect(roleOf(config, 'Test-Langley-Publisher')).toEqual({
      role: 'publisher',
      city: 'langley',
    });
    expect(roleOf(config, 'dependabot[bot]')).toEqual({ role: 'none' });
  });
  it("lets a publisher change their own city's content and media", () => {
    expect(
      run('test-langley-publisher', [
        'src/content/pages/langley/index.json',
        'src/content/stories/langley/a-local-maker.json',
        'src/content/advertisers/langley/a-bakery.json',
        'src/content/categories/langley.json',
        'src/assets/media/langley/maker.jpg',
      ]),
    ).toEqual([]);
  });
  it("fails a publisher who touches another city's files", () => {
    expect(
      run('test-langley-publisher', ['src/content/pages/maple-meadows/index.json']),
    ).toHaveLength(1);
    expect(
      run('test-langley-publisher', ['src/content/categories/maple-meadows.json']),
    ).toHaveLength(1);
    expect(run('test-langley-publisher', ['src/assets/media/maple-meadows/x.jpg'])).toHaveLength(1);
    expect(run('test-langley-publisher', ['src/content/pages/langley.json'])).toHaveLength(1);
  });
  it('keeps owner-only data and code away from publishers and editors', () => {
    for (const who of ['test-langley-publisher', 'test-editor']) {
      expect(run(who, ['src/content/rate-cards/langley-2027.json'])).toHaveLength(1);
      expect(run(who, ['src/content/links/langley.json'])).toHaveLength(1);
      expect(run(who, ['src/content/cities/langley.json'])).toHaveLength(1);
      expect(run(who, ['src/content/settings/site.json'])).toHaveLength(1);
      expect(run(who, ['.github/cms-scope.json'])).toHaveLength(1);
      expect(run(who, ['src/lib/blocks.ts'])).toHaveLength(1);
    }
  });
  it('lets an editor work across cities', () => {
    expect(
      run('test-editor', [
        'src/content/pages/langley/index.json',
        'src/content/stories/maple-meadows/x.json',
        'src/content/banners/winter.json',
        'src/assets/media/site/x.jpg',
      ]),
    ).toEqual([]);
  });
  it('treats only src/assets/media/<city>/ as CMS media', () => {
    expect(run('test-editor', ['src/assets/stories/x/01-lead.jpg'])).toHaveLength(1);
    expect(run('test-editor', ['src/assets/media/x.jpg'])).toHaveLength(1);
  });
  it("never lets a publisher take over another city's banner or a site-wide one (QA)", () => {
    expect(bannerEdit('langley', 'langley')).toEqual([]); // edit their own
    expect(bannerEdit('langley', null)).toEqual([]); // delete their own
    expect(bannerEdit('maple-meadows', 'langley')).toHaveLength(1); // retarget another city's
    expect(bannerEdit(undefined, 'langley')).toHaveLength(1); // retarget a site-wide banner
    expect(bannerEdit('maple-meadows', null)).toHaveLength(1); // delete another city's
    expect(bannerEdit(undefined, null)).toHaveLength(1); // delete a site-wide banner
    expect(bannerEdit('langley', undefined)).toHaveLength(1); // make their own site-wide
  });
  it("allows a publisher's banner only for their own city", () => {
    expect(run('test-langley-publisher', ['src/content/banners/b.json'], 'langley')).toEqual([]);
    expect(run('test-langley-publisher', ['src/content/banners/b.json'], undefined)).toHaveLength(
      1,
    );
    expect(
      run('test-langley-publisher', ['src/content/banners/b.json'], 'maple-meadows'),
    ).toHaveLength(1);
  });
  it('does not limit the owner or authors without a CMS role', () => {
    expect(run('Emerxingx', ['src/content/rate-cards/x.json', 'src/lib/blocks.ts'])).toEqual([]);
    expect(run('dependabot[bot]', ['package-lock.json'])).toEqual([]);
  });
});
