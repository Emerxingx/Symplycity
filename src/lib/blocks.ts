// CMS page blocks (ADR-0004 §5a). One contract for the CMS field config, the policy gates and the
// components in src/components/blocks/ (web-dev). A block type changes only when both owners agree.
// No colour, class, price, address or free-URL fields: styling is a closed variant enum, links are targets.
import { z } from 'astro/zod';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase a-z0-9 slug');
const text = (max: number) => z.string().trim().min(1).max(max);
/** A real calendar date, yyyy-mm-dd (not just the shape: 2027-13-40 fails). */
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'a date like 2027-01-04')
  .refine((d) => {
    const [y, m, day] = d.split('-').map(Number) as [number, number, number];
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    return days !== undefined && day >= 1 && day <= days;
  }, 'not a real date');
/** A site path like /maple-meadows/advertise/, optionally with an #anchor. */
const INTERNAL_PATH = /^\/(?:[a-z0-9-]+\/)*(?:#[a-z0-9-]+)?$/;
/** Camera file names are not alt text (G4). */
const FILENAME = /\.(jpe?g|png|gif|webp|avif|svg|heic)$|^(img|dsc|pxl)[_-]?\d+/i;

/**
 * Why Markdown would link off the site, or undefined. Links in text are site paths or #anchors only:
 * external links go through a block target with a registered code (G7), phone and email through Settings.
 */
export function findFreeLink(md: string): string | undefined {
  if (/!\[/.test(md)) return 'an image in text (use an image block)';
  if (/^ {0,3}\[[^\]]+\]:/m.test(md)) return 'a reference-style link definition';
  for (const m of md.matchAll(/\]\(\s*<?([^)\s>]*)/g)) {
    const url = m[1] ?? '';
    if (!INTERNAL_PATH.test(url) && !/^#[a-z0-9-]+$/.test(url))
      return `link "${url.slice(0, 60)}" (only site paths like /maple-meadows/ or #anchors)`;
  }
  const bare = md.match(/\b(?:https?:\/\/|www\.|mailto:|tel:|javascript:)\S*/i);
  if (bare) return `"${bare[0].slice(0, 60)}" (an address in text)`;
}

/** Where the camera points when a crop is needed (maps to object-position). */
export const FOCUS = ['centre', 'top', 'bottom', 'left', 'right', 'attention'] as const;

/**
 * A repo image (media producer's shape). `src` is relative to src/assets and goes through Astro's image
 * pipeline (src/lib/media.ts); CMS uploads are stored as media/<city>/<file>. Never a hotlink.
 * Alt text: G4 (at least 5 characters, not a filename); "" only when decorative.
 */
export const imageSchema = z
  .object({
    src: z
      .string()
      .regex(
        /^[a-z0-9/._-]+\.(?:jpg|png|svg)$/,
        'a file under src/assets, like media/maple-meadows/x.jpg',
      )
      .refine(
        (src) => src.split('/').every((part) => part !== '' && part !== '.' && part !== '..'),
        'a plain path relative to src/assets',
      ),
    alt: z.string().trim().max(125),
    decorative: z.boolean().default(false),
    credit: z.string().trim().min(1).max(80).optional(),
    focus: z.enum(FOCUS).default('centre'),
  })
  .strict()
  .refine((i) => i.decorative || (i.alt.length >= 5 && !FILENAME.test(i.alt)), {
    message: 'describe what is shown (alt text, not a file name), or mark the image decorative',
    path: ['alt'],
  });

/**
 * Where a link goes. tel/mailto and the booking URL come from Settings; external URLs only through a
 * registered link code (G7). Flat shape (kind + optional path/code) so the CMS can edit it as one object.
 */
export const targetSchema = z
  .object({
    kind: z.enum(['internal', 'book', 'email', 'link']),
    path: z.string().regex(INTERNAL_PATH, 'a site path like /maple-meadows/advertise/').optional(),
    code: z.string().optional(),
  })
  .strict()
  .superRefine((t, ctx) => {
    if (t.kind === 'internal' && !t.path)
      ctx.addIssue({ code: 'custom', message: 'an internal link needs a path' });
    if (t.kind === 'link' && !t.code)
      ctx.addIssue({ code: 'custom', message: 'a link target needs a registered link code' });
    if (t.kind !== 'internal' && t.path)
      ctx.addIssue({ code: 'custom', message: 'only internal links take a path' });
    if (t.kind !== 'link' && t.code)
      ctx.addIssue({ code: 'custom', message: 'only link targets take a code' });
  });

export const ctaSchema = z.object({ label: text(40), target: targetSchema }).strict();

/** Markdown without raw HTML, h1/h2 (either style) or off-site links (block headings are the h2s). */
const markdown = (max: number) =>
  text(max)
    .refine((s) => !/<[a-z/!]/i.test(s), 'no raw HTML in Markdown')
    .refine(
      (s) => !/^#{1,2}\s/m.test(s) && !/^\S.*\n {0,3}(?:=+|-+)[ \t]*$/m.test(s),
      'headings in text start at ### (h3)',
    )
    .superRefine((s, ctx) => {
      const why = findFreeLink(s);
      if (why) ctx.addIssue({ code: 'custom', message: `no off-site links in text: ${why}` });
    });

/** A word budget from the UX spec (08 §2): copy that runs long breaks the card layout. */
const words = (max: number, chars = max * 12) =>
  text(chars).refine((s) => s.split(/\s+/).length <= max, `at most ${max} words`);

const tone = z.enum(['default', 'inverse']).default('default');

const block = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.object({ type: z.literal(type), ...shape }).strict();

/** R1: the 13 blocks the launch pages need (UX spec 08 §1), and city-list. R2 blocks come with their collections. */
export const BLOCKS = [
  block('hero', {
    heading: text(90),
    lede: text(400).optional(), // the answer-first intro, 40–60 words on indexable pages
    image: imageSchema.optional(),
    image_mobile: imageSchema.optional(), // the 4:5 crop; without it the main image is cropped at `focus`
    cta: ctaSchema.optional(),
    cta_secondary: ctaSchema.optional(),
    /** photo = the image fills the band behind centred white type; split = text beside the image. */
    layout: z.enum(['split', 'photo']).default('split'),
    tone,
  }),
  block('section-heading', { heading: text(90), intro: text(280).optional() }),
  block('rich-text', {
    body: markdown(8000),
    width: z.enum(['text', 'wide']).default('text'),
  }),
  block('image', {
    image: imageSchema,
    caption: text(200).optional(),
    size: z.enum(['content', 'wide']).default('content'),
  }),
  block('card-grid', {
    heading: words(8).optional(),
    style: z.enum(['cards', 'numbered']).default('cards'),
    cards: z
      .array(
        z
          .object({
            title: words(6),
            text: words(45),
            target: targetSchema.optional(), // set = the whole card is a link
            image: imageSchema.optional(),
          })
          .strict(),
      )
      .min(2)
      .max(6),
  }),
  block('cta-band', {
    heading: text(90),
    text: text(280),
    cta: ctaSchema,
    cta_secondary: ctaSchema.optional(),
    tone,
  }),
  block('banner', {
    tone: z.enum(['info', 'notice']).default('info'),
    text: words(60),
    target: targetSchema.optional(),
  }),
  block('edition-showcase', {
    layout: z.enum(['feature', 'strip']).default('feature'),
    edition: z.string().default('latest'),
    heading: text(90).optional(),
    text: words(50).optional(),
    show_pdf_link: z.boolean().default(true),
  }),
  /** Every city that takes advertising, read from src/content/cities: a new city needs no page edit. */
  block('city-list', { heading: text(90).optional(), intro: text(280).optional() }),
  block('key-dates', {}),
  block('rates-ask-us', { heading: text(90).optional(), text: text(280).optional() }),
  block('team-list', {}),
  block('faq', {
    heading: text(90).optional(),
    items: z
      .array(z.object({ q: text(160), a: markdown(1200) }).strict())
      .min(1)
      .max(20),
  }),
  block('nominate-cta', {
    city: slug,
    heading: text(90).optional(),
    text: text(280).optional(),
    tone,
  }),
] as const;

export const blockSchema = z.discriminatedUnion('type', BLOCKS);
export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block['type'];
/** One block's props by type, for the components: `BlockOf<'hero'>`. */
export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;
export const BLOCK_TYPES = BLOCKS.map((b) => b.shape.type.value) as BlockType[];

/** Exactly one hero, first: its heading is the page's only h1. */
export const blocksSchema = z
  .array(blockSchema)
  .min(1)
  .superRefine((blocks, ctx) => {
    const heroes = blocks.filter((b) => b.type === 'hero').length;
    if (blocks[0]?.type !== 'hero' || heroes !== 1)
      ctx.addIssue({
        code: 'custom',
        message: 'a page has exactly one hero block, and it is first',
      });
    for (const [i, b] of blocks.entries())
      if (b.type === 'hero' && b.layout === 'photo' && !b.image)
        ctx.addIssue({
          code: 'custom',
          path: [i, 'image'],
          message: 'a photo hero needs an image',
        });
  });

export const pageSchema = z
  .object({
    title: text(90), // the CMS list label; the hero heading is the h1
    city: z.union([slug, z.literal('site')]),
    status: z.enum(['draft', 'scheduled', 'published']),
    /** For a scheduled page: the first day it is public (YYYY-MM-DD, Vancouver time). The site is static, so the page
     *  appears at the first build on or after that day. Staging rebuilds daily; production changes only on a manual release. */
    publish_on: isoDate.optional(),
    seo: z.object({ title: text(60), description: text(155) }).strict(),
    noindex: z.boolean().optional(), // true = never indexed (meta robots, out of the sitemap); absent = indexable
    blocks: blocksSchema,
  })
  .strict()
  .refine((p) => p.status !== 'scheduled' || !!p.publish_on, {
    message: 'a scheduled page needs a publish date',
    path: ['publish_on'],
  });

/** The running banner on every page (global, not a block). Dates are read with now() at build time. */
export const bannerSchema = z
  .object({
    text: text(140),
    target: targetSchema.optional(),
    city: slug.optional(), // absent = every page
    active_from: isoDate,
    active_to: isoDate.optional(),
    status: z.enum(['draft', 'published']),
  })
  .strict()
  .refine((b) => !b.active_to || b.active_to >= b.active_from, 'active_to is before active_from');

export type Page = z.infer<typeof pageSchema>;
export type Banner = z.infer<typeof bannerSchema>;
