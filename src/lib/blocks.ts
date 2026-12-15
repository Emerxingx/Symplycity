// CMS page blocks (ADR-0004 §5a). One contract for the CMS field config, the policy gates and the
// components in src/components/blocks/ (web-dev). A block type changes only when both owners agree.
// No colour, class, price, address or free-URL fields: styling is a closed variant enum, links are targets.
import { z } from 'astro/zod';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase a-z0-9 slug');
const text = (max: number) => z.string().trim().min(1).max(max);

/** Repo media only (public/media), never a hotlink. */
export const imageSchema = z
  .object({
    src: z
      .string()
      .regex(
        /^\/media\/[a-z0-9/_-]+\.(?:jpe?g|png|webp|avif)$/,
        'an image in /media/ (repo media)',
      ),
    alt: z.string(),
    decorative: z.boolean().default(false),
    credit: z.string().max(80).optional(),
  })
  .strict();

/**
 * Where a link goes. tel/mailto and the booking URL come from Settings; external URLs only through a
 * registered link code (G7). Flat shape (kind + optional path/code) so the CMS can edit it as one object.
 */
export const targetSchema = z
  .object({
    kind: z.enum(['internal', 'book', 'phone', 'email', 'link']),
    path: z
      .string()
      .regex(/^\/(?:[a-z0-9-]+\/)*(?:#[a-z0-9-]+)?$/, 'a site path like /maple-meadows/advertise/')
      .optional(),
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

/** Markdown without raw HTML or h1/h2 (block headings are the h2s). */
const markdown = (max: number) =>
  text(max)
    .refine((s) => !/<[a-z/!]/i.test(s), 'no raw HTML in Markdown')
    .refine((s) => !/^#{1,2}\s/m.test(s), 'headings in text start at ### (h3)');

const block = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.object({ type: z.literal(type), ...shape }).strict();

export const BLOCKS = [
  block('hero', {
    heading: text(90),
    lede: text(240).optional(),
    image: imageSchema.optional(),
    cta: ctaSchema.optional(),
    cta_secondary: ctaSchema.optional(),
  }),
  block('section-heading', { heading: text(90), intro: text(280).optional() }),
  block('rich-text', { body: markdown(8000) }),
  block('image', {
    image: imageSchema,
    caption: text(200).optional(),
    size: z.enum(['content', 'wide']).default('content'),
  }),
  block('image-text', {
    image: imageSchema,
    body: markdown(2000),
    side: z.enum(['left', 'right']).default('left'),
  }),
  block('card-grid', {
    heading: text(90).optional(),
    cards: z
      .array(
        z
          .object({
            title: text(80),
            text: text(240),
            target: targetSchema,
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
    tone: z.enum(['default', 'accent']).default('default'),
  }),
  block('banner', {
    tone: z.enum(['info', 'notice']).default('info'),
    text: text(200),
    target: targetSchema.optional(),
  }),
  block('story-feature', { story: slug, layout: z.enum(['wide', 'split']).default('wide') }),
  block('story-list', {
    heading: text(90).optional(),
    source: z.enum(['latest', 'topic', 'edition', 'manual']),
    topic: slug.optional(),
    edition: z.string().optional(),
    stories: z.array(slug).max(12).optional(),
    limit: z.number().int().min(3).max(12).default(6),
  }),
  block('edition-showcase', {
    edition: z.string().default('latest'),
    show_pdf_link: z.boolean().default(true),
  }),
  block('key-dates', {}),
  block('rates-ask-us', { heading: text(90).optional(), text: text(280).optional() }),
  block('founding-partners', {
    city: slug,
    show: z.enum(['open-categories', 'partners', 'both']).default('both'),
  }),
  block('advertiser-grid', { city: slug, category: slug.optional() }),
  block('offer-list', { city: slug, limit: z.number().int().min(1).max(24).default(6) }),
  block('partner-content', { sponsor: slug, story: slug.optional() }),
  block('people-spotlight', {
    heading: text(90).optional(),
    profiles: z.array(slug).min(1).max(8),
  }),
  block('quote', { profile: slug }),
  block('team-list', {}),
  block('faq', {
    heading: text(90).optional(),
    items: z
      .array(z.object({ q: text(160), a: markdown(1200) }).strict())
      .min(1)
      .max(20),
  }),
  block('video', {
    video_id: z.string().regex(/^[A-Za-z0-9_-]{11}$/, 'an 11-character YouTube video ID'),
    title: text(120),
    transcript: markdown(20000).optional(),
    captions_verified: z.boolean().default(false),
  }),
  block('nominate-cta', { city: slug, heading: text(90).optional(), text: text(280).optional() }),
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
  });

export const pageSchema = z
  .object({
    title: text(90), // the CMS list label; the hero heading is the h1
    city: z.union([slug, z.literal('site')]),
    status: z.enum(['draft', 'published']),
    seo: z.object({ title: text(60), description: text(155) }).strict(),
    blocks: blocksSchema,
  })
  .strict()
  .superRefine((p, ctx) => {
    for (const [i, b] of p.blocks.entries())
      if (b.type === 'video' && !b.transcript && !b.captions_verified)
        ctx.addIssue({
          code: 'custom',
          path: ['blocks', i],
          message: 'a video needs a transcript or captions_verified (Lane C Definition of Done)',
        });
  });

/** The running banner on every page (global, not a block). Dates are read with now() at build time. */
export const bannerSchema = z
  .object({
    text: text(140),
    target: targetSchema.optional(),
    city: slug.optional(), // absent = every page
    active_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    active_to: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    status: z.enum(['draft', 'published']),
  })
  .strict()
  .refine((b) => !b.active_to || b.active_to >= b.active_from, 'active_to is before active_from');

export type Page = z.infer<typeof pageSchema>;
export type Banner = z.infer<typeof bannerSchema>;
