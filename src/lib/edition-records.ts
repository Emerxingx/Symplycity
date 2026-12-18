// Edition records (Phase A row 5, ITD-07): one JSON file per edition at src/content/editions/<city>/<YYYY-MM>.json,
// edited in the CMS. A record carries the cover, the magazine PDF, the description, its articles and advertisers, and a
// publishing state. Revision history is Git history.
//
// STATUS OF THE WIRING: this module decides what is PUBLIC (publicEditions). The approved Discover our magazines rail and
// the /magazines/ gallery still read src/content/home/home.json, which is an owner-approved baseline and was not changed.
// Feeding them from these records, the digital reader and the archive pages is the next step and needs the owner's
// decision on the rail baseline, the PDF rights per issue (ITD-D01) and a place to host the PDFs.
import { z } from 'zod';
import { imageSchema } from './blocks';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase a-z0-9 slug');
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((s) => !/[<>]/.test(s), 'plain text only (no < or >)');

/** A real calendar day: 2028-02-29 exists, 2027-02-29 and 2027-04-31 do not. */
export function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

export const EDITION_STATUSES = [
  'draft',
  'in_review',
  'scheduled',
  'published',
  'unpublished',
] as const;

export const editionRecordSchema = z
  .object({
    city: slug,
    /** The publication within the city. Usually the city id; a second publication sharing the city has its own id. */
    publication: slug,
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'YYYY-MM'),
    edition_type: z.enum(['monthly', 'annual']),
    title: text(80),
    community: text(120),
    status: z.enum(EDITION_STATUSES),
    /** The day a scheduled edition goes public (a plain local date). */
    release_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD')
      .refine(isRealDate, 'not a real calendar date')
      .optional(),
    cover: imageSchema.optional(),
    /** The magazine PDF: /editions/<city>/<file>.pdf, uploaded through the CMS. */
    pdf: z.string().optional(),
    description: text(300).optional(),
    articles: z.array(slug).default([]),
    advertisers: z.array(slug).default([]),
  })
  .strict()
  .superRefine((e, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (e.status === 'scheduled' && !e.release_date)
      issue('release_date', 'a scheduled edition needs its release date');
    if (e.status === 'published' || e.status === 'scheduled') {
      if (!e.cover) issue('cover', 'a public edition needs its cover');
      if (!e.description) issue('description', 'a public edition needs its description');
    }
    if (e.pdf && !new RegExp(`^/editions/${e.city}/[a-z0-9][a-z0-9._-]*\\.pdf$`).test(e.pdf))
      issue('pdf', `the PDF must be /editions/${e.city}/<file>.pdf`);
  });

export type EditionRecord = z.infer<typeof editionRecordSchema>;

/** Is this edition public on `today` (YYYY-MM-DD)? Drafts, reviews and unpublished editions never are. */
export function isPublic(e: EditionRecord, today: string): boolean {
  if (e.status === 'published') return true;
  return e.status === 'scheduled' && !!e.release_date && e.release_date <= today;
}

/** The public editions of one city (or all), newest month first. The only list a page may show. */
export function publicEditions(records: readonly EditionRecord[], today: string, city?: string) {
  return records
    .filter((e) => isPublic(e, today) && (!city || e.city === city))
    .sort((a, b) => b.month.localeCompare(a.month) || a.city.localeCompare(b.city));
}

/**
 * The file name of an edition (without .json), unique per city, publication, month and type: a monthly and an annual
 * edition of the same month, or two publications sharing a city, never collide. Mirrors the CMS path template.
 */
export const editionFileName = (e: Pick<EditionRecord, 'publication' | 'month' | 'edition_type'>) =>
  `${e.publication}-${e.month}-${e.edition_type}`;
