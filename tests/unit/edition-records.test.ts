/* eslint-disable @typescript-eslint/no-explicit-any -- the CMS config is untyped JS */
import { describe, expect, it } from 'vitest';
import {
  editionFileName,
  editionRecordSchema,
  isRealDate,
  isPublic,
  publicEditions,
  type EditionRecord,
} from '../../src/lib/edition-records';
import { cmsConfig } from '../../cms/config.mjs';

const cover = { src: 'media/langley/cover.jpg', alt: 'The cover of the January edition' };
const base = {
  city: 'langley',
  publication: 'langley',
  month: '2027-01',
  edition_type: 'monthly',
  title: 'SymplyCity: Langley',
  community: 'Langley City',
  status: 'draft',
};
const parse = (o: Record<string, unknown>) => editionRecordSchema.safeParse({ ...base, ...o });
const rec = (o: Record<string, unknown>) => editionRecordSchema.parse({ ...base, ...o });

describe('edition records (synthetic)', () => {
  it('accepts a draft with nothing else, and a published edition with cover and description', () => {
    expect(parse({}).success).toBe(true);
    expect(
      parse({
        status: 'published',
        cover,
        description: 'Stories from Langley.',
        pdf: '/editions/langley/2027-01.pdf',
      }).success,
    ).toBe(true);
  });
  it('requires cover and description to be public, and a release date to be scheduled', () => {
    expect(parse({ status: 'published' }).success).toBe(false);
    expect(parse({ status: 'published', cover }).success).toBe(false);
    expect(parse({ status: 'scheduled', cover, description: 'x' }).success).toBe(false);
    expect(
      parse({ status: 'scheduled', cover, description: 'x', release_date: '2027-01-05' }).success,
    ).toBe(true);
  });
  it('keeps the PDF inside its own city folder and rejects markup, bad months and unknown keys', () => {
    expect(parse({ pdf: '/editions/other/2027-01.pdf' }).success).toBe(false);
    expect(parse({ pdf: 'https://example.com/a.pdf' }).success).toBe(false);
    expect(parse({ pdf: '/editions/langley/../x.pdf' }).success).toBe(false);
    expect(parse({ title: '<b>x</b>' }).success).toBe(false);
    expect(parse({ month: '2027-13' }).success).toBe(false);
    expect(parse({ extra: 1 }).success).toBe(false);
  });
  it('lists only public editions: published, or scheduled once its date has come; never draft, review or unpublished', () => {
    const pub = (o: Record<string, unknown>): EditionRecord =>
      rec({ cover, description: 'd', ...o });
    const all = [
      pub({ month: '2027-01', status: 'published' }),
      pub({ month: '2027-02', status: 'scheduled', release_date: '2027-02-01' }),
      pub({ month: '2027-03', status: 'scheduled', release_date: '2027-03-01' }),
      rec({ month: '2027-04', status: 'draft' }),
      rec({ month: '2027-05', status: 'in_review' }),
      pub({ month: '2027-06', status: 'unpublished' }),
      pub({ month: '2027-01', city: 'abbotsford', status: 'published' }),
    ];
    const ids = (today: string, city?: string) =>
      publicEditions(all, today, city).map((e) => `${e.city}:${e.month}`);
    expect(ids('2027-02-01')).toEqual(['langley:2027-02', 'abbotsford:2027-01', 'langley:2027-01']);
    expect(ids('2027-02-28', 'langley')).toEqual(['langley:2027-02', 'langley:2027-01']);
    expect(ids('2027-03-01', 'langley')).toEqual([
      'langley:2027-03',
      'langley:2027-02',
      'langley:2027-01',
    ]);
    expect(isPublic(all[3]!, '2099-01-01')).toBe(false); // a draft never becomes public by waiting
  });
});

describe('the CMS edition form', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows', 'langley'] });
  const col = config.collections.find((c: { name: string }) => c.name === 'editions') as any;
  it('lists exactly the keys of the schema, with the same statuses, and one file per city and month', () => {
    expect(col.fields.map((f: any) => f.name).sort()).toEqual(
      Object.keys((editionRecordSchema as unknown as { shape: object }).shape).sort(),
    );
    const status = col.fields.find((f: any) => f.name === 'status');
    expect([...status.options].sort()).toEqual(
      ['draft', 'in_review', 'scheduled', 'published', 'unpublished'].sort(),
    );
    expect(status.default).toBe('draft');
    expect(col.path).toBe('{{city}}/{{publication}}-{{month}}-{{edition_type}}');
    expect(col.fields.find((f: any) => f.name === 'city').options).toEqual([
      'maple-meadows',
      'langley',
    ]);
    expect(col.fields.find((f: any) => f.name === 'pdf')).toMatchObject({
      widget: 'hidden', // PDF uploads are off
    });
  });
});

describe('who may save an edition (scope check)', () => {
  it('a publisher changes only their own city; Head Office uploads PDFs', async () => {
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    const v = mod.violation as (...a: any[]) => string | undefined;
    expect(v('src/content/editions/langley/2027-01.json', 'publisher', 'langley')).toBeUndefined();
    expect(v('src/content/editions/abbotsford/2027-01.json', 'publisher', 'langley')).toMatch(
      /not in editions\/langley/,
    );
    expect(v('src/content/editions/abbotsford/2027-01.json', 'editor', 'langley')).toBeUndefined();
    expect(v('public/editions/langley/2027-01.pdf', 'publisher', 'langley')).toMatch(/not content/);
    expect(v('public/editions/langley/2027-01.pdf', 'editor', 'langley')).toMatch(/not content/);
  });
});

describe('edition identity and dates (SC-ED-ID-01)', () => {
  it('a monthly and an annual edition of one month, and two publications in one city, get distinct files', () => {
    const files = [
      { publication: 'langley', month: '2027-01', edition_type: 'monthly' },
      { publication: 'langley', month: '2027-01', edition_type: 'annual' },
      { publication: 'langley-sports', month: '2027-01', edition_type: 'monthly' },
      { publication: 'langley', month: '2027-02', edition_type: 'monthly' },
    ].map((e) => editionFileName(e as never));
    expect(new Set(files).size).toBe(files.length);
    expect(files[1]).toBe('langley-2027-01-annual');
  });
  it('the CMS path template builds the same name as editionFileName', () => {
    const config = cmsConfig({ cityIds: ['langley'] });
    const col = config.collections.find((c: { name: string }) => c.name === 'editions') as any;
    const e = {
      city: 'langley',
      publication: 'langley-sports',
      month: '2027-03',
      edition_type: 'annual',
    };
    const built = col.path.replace(/\{\{(\w+)\}\}/g, (_: string, k: keyof typeof e) => e[k]);
    expect(built).toBe(`langley/${editionFileName(e as never)}`);
  });
  it('two publications sharing a city are both saved under that city, so the city publisher scope cannot tell them apart', async () => {
    // Documented limit: the CMS scope check works per city folder. Separating publications inside one city is the job of the
    // publication-access policy (src/lib/portal/publication-access.ts), which is a model until a backend enforces it.
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    const v = mod.violation as (...a: any[]) => string | undefined;
    expect(
      v('src/content/editions/langley/langley-sports-2027-01-monthly.json', 'publisher', 'langley'),
    ).toBeUndefined();
  });
  it('accepts real calendar dates, including leap days, and rejects the rest', () => {
    for (const d of ['2028-02-29', '2000-02-29', '2027-02-28', '2027-12-31'])
      expect(isRealDate(d), d).toBe(true);
    for (const d of [
      '2027-02-29',
      '2100-02-29',
      '2027-04-31',
      '2027-13-01',
      '2027-00-10',
      '2027-1-01',
    ])
      expect(isRealDate(d), d).toBe(false);
    const sched = { status: 'scheduled', cover, description: 'd' };
    expect(parse({ ...sched, release_date: '2028-02-29' }).success).toBe(true);
    expect(parse({ ...sched, release_date: '2027-02-29' }).success).toBe(false);
  });
  it('requires a publication id', () => {
    const rest: Record<string, unknown> = { ...base };
    delete rest.publication;
    expect(editionRecordSchema.safeParse(rest).success).toBe(false);
  });
});
