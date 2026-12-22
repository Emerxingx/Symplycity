// The homepage content (src/content/home/home.json), edited in the CMS "Homepage" file collection.
// One schema for the CMS config, the build and the components. Images go through src/lib/media.ts;
// video files live in public/media/video/. Anything under dev-placeholder/ is development-only art
// and fails a production build (src/lib/placeholder.ts).
import { z } from 'astro/zod';
import homeJson from '../content/home/home.json';
import { ctaSchema, imageSchema } from './blocks';
import { assertNotPlaceholderInProduction, isPlaceholder } from './placeholder';
import { railView } from './rail-mode';

const text = (max: number) => z.string().trim().min(1).max(max);
const videoPath = z
  .string()
  .regex(/^\/media\/video\/[a-z0-9._-]+\.(?:mp4|webm)$/, '/media/video/x.mp4');
const month = z.string().regex(/^\d{4}-\d{2}$/, 'yyyy-mm');

export const homeSchema = z
  .object({
    hero: z
      .object({
        /** The only text over the video (owner directive SC-HERO-29): one headline, nothing else. */
        heading: text(60),
        /** SC-HOME-MB-01: one short sentence and one primary action under the headline. */
        lede: text(200).optional(),
        cta: ctaSchema.optional(),
        /** HOME-V1-10: the second, contrasting action beside the primary one. */
        cta2: ctaSchema.optional(),
        /** The closing phrase of the headline that is set in italics (it must end the heading). */
        emphasis: text(60).optional(),
        image: imageSchema,
        image_mobile: imageSchema.optional(),
        video: z
          .object({
            mp4: videoPath.optional(),
            webm: videoPath.optional(),
            poster: imageSchema,
            /** Accessible name of the loop, for the pause control. */
            description: text(120),
            approved: z.boolean().default(false),
          })
          .strict()
          .refine((v) => v.mp4 || v.webm, 'a video needs an mp4 or a webm file')
          .optional(),
      })
      .strict(),
    rail: z
      .object({
        heading: text(60),
        editions: z
          .array(
            z
              .object({
                /** The publication's own title, never prefixed with the corporate brand ("Maple Meadows"). */
                title: text(60),
                /** Monthly and historical editions: the community or communities covered. Annual: the city's geography. */
                community: text(60),
                /** monthly = one community zone's monthly edition; annual = the Annual City Edition; historical = a past title. */
                /** Omitted for a quarter-only preview: monthly vs annual is not decided and must not be inferred. A month entry
                 *  without one is monthly. */
                edition_type: z.enum(['monthly', 'annual', 'historical']).optional(),
                /** Exactly one of month and quarter. */
                month: month.optional(),
                /** An upcoming title announced for a quarter only (no month, no issue number): "Coming Q1 2027". */
                quarter: z
                  .object({
                    year: z.number().int().min(2026).max(2100),
                    quarter: z.number().int().min(1).max(4),
                  })
                  .strict()
                  .optional(),
                /** Shows a small visible "Preview" marker: the artwork is a provisional stand-in, not the final cover. */
                preview: z.boolean().optional(),
                /** "upcoming" tiles show no reading action: the issue is not published yet. */
                status: z.enum(['published', 'archive', 'upcoming']),
                /** Omitted while no approved cover exists: the card shows a clearly labelled coming-soon panel. */
                cover: imageSchema.optional(),
                /** Required, with the link text, for every card except a quarter-only preview (which links nowhere). */
                href: z
                  .string()
                  .regex(/^\/[a-z0-9/-]*$/)
                  .optional(),
                action: text(40).optional(),
                /** The edition's own page, where one exists (the card links here). Falls back to href. */
                edition_href: z
                  .string()
                  .regex(/^\/[a-z0-9/-]*$/)
                  .optional(),
              })
              .strict()
              .superRefine((e, ctx) => {
                const issue = (message: string, path: string) =>
                  ctx.addIssue({ code: 'custom', message, path: [path] });
                if (!!e.month === !!e.quarter)
                  issue('give either a month or a quarter, not both and not neither', 'month');
                if (e.quarter) {
                  if (e.status !== 'upcoming')
                    issue('a quarter-only entry must be upcoming', 'status');
                  // Only "annual" may accompany a quarter (the owner confirmed Langley and Coquitlam are Annual City Editions).
                  if (e.edition_type && e.edition_type !== 'annual')
                    issue('a quarter-only entry may only be an annual edition', 'edition_type');
                  if (e.href || e.edition_href || e.action)
                    issue('a quarter-only entry has no link', 'href');
                } else if (!e.href || !e.action) issue('a card needs a link and link text', 'href');
              }),
          )
          .min(1)
          .max(24),
      })
      .strict(),
    /** SC-HOME-MB-01: the tight centred introduction under the cover strip (city-neutral) and its one Communities link. */
    intro: z
      .object({
        heading: text(60).optional(),
        emphasis: text(60).optional(),
        text: text(200),
        cta: ctaSchema,
      })
      .strict()
      .optional(),
    /** SC-HOME-MB-01 items 04 to 10: the sections between the cover strip and the footer. Text is approved copy; images are owned photographs. */
    mb: z
      .object({
        split: z
          .object({
            kicker: text(30).optional(),
            heading: text(80),
            text: text(200),
            image: imageSchema,
            choices: z
              .array(
                z
                  .object({ label: text(20), heading: text(60), text: text(220), cta: ctaSchema })
                  .strict(),
              )
              .length(3),
          })
          .strict(),
        features: z
          .array(
            z
              .object({ kicker: text(40), heading: text(60), cta: ctaSchema, image: imageSchema })
              .strict(),
          )
          .length(2),
        band: z.object({ heading: text(60), text: text(220), cta: ctaSchema }).strict(),
        about: z
          .object({
            kicker: text(40),
            heading: text(60),
            text: text(260),
            /** HOME-V1-10: the signature line under the explanation. */
            tagline: text(60).optional(),
            cta: ctaSchema,
            image: imageSchema,
          })
          .strict(),
        faq: z
          .object({
            heading: text(40),
            items: z
              .array(
                z
                  .object({
                    q: text(120),
                    a: text(400),
                    /** An internal link inside the expanded answer. */
                    cta: ctaSchema.optional(),
                  })
                  .strict(),
              )
              .min(3)
              .max(8),
            /** "View All FAQs" beside the questions. */
            cta: ctaSchema.optional(),
          })
          .strict(),
        /** HOME-V1-10 section 09: three permanent themes (two photographic cards, then a text card). */
        themes: z
          .object({
            kicker: text(40),
            heading: text(60),
            text: text(200),
            cards: z
              .array(
                z
                  .object({
                    heading: text(40),
                    text: text(160),
                    cta: ctaSchema,
                    image: imageSchema.optional(),
                  })
                  .strict(),
              )
              .length(3),
          })
          .strict()
          .optional(),
        contact: z
          .object({
            heading: text(60),
            text: text(200),
            image: imageSchema,
            cta: ctaSchema.optional(),
            cta2: ctaSchema.optional(),
          })
          .strict(),
      })
      .strict()
      .optional(),
    panels: z
      .array(
        z
          .object({
            audience: text(30),
            heading: text(80),
            cta: ctaSchema,
            image: imageSchema,
          })
          .strict(),
      )
      .length(3),
    featured: z
      .object({
        kicker: text(40),
        heading: text(60),
        dek: text(80),
        text: text(400),
        cta: ctaSchema,
        image: imageSchema,
      })
      .strict(),
    /** Wide image under the header on inner pages (21:9). */
    bands: z
      .object({
        maple_meadows: imageSchema,
        about: imageSchema,
        advertise: imageSchema,
        contact: imageSchema,
        albion_life: imageSchema,
      })
      .strict(),
    /** Supporting photos on inner pages (3:2 unless noted). */
    figures: z
      .object({
        community: imageSchema,
        process: imageSchema,
        team: imageSchema,
        nominate: imageSchema,
        advertise: imageSchema,
        publisher: imageSchema,
        archive: imageSchema,
      })
      .strict(),
    stories: z
      .array(
        z
          .object({
            category: text(40),
            headline: text(120),
            month,
            source: text(60),
            href: z.string().regex(/^\/[a-z0-9/-]*(#[a-z0-9-]+)?$/),
            /** Visible action when the story has no article of its own: where the reader will land (SC-STORY-20). */
            action: text(48).optional(),
            image: imageSchema,
          })
          .strict(),
      )
      .min(3)
      .max(9),
  })
  .strict();

export type Home = z.infer<typeof homeSchema>;
export const home: Home = homeSchema.parse(homeJson);

export type BandName = keyof Home['bands'];

/** Cleared originals that stand in for a band whose preview photograph is not approved (the same pictures the protected release uses). Only
 *  the release view (railView in rail-mode.ts) uses them; the preview inventory in home.json stays as it is. */
const RELEASE_BAND_FALLBACK: Partial<Record<BandName, Home['bands'][BandName]>> = {
  advertise: {
    src: 'original-photos/maple-ridge-lake-reflection.jpg',
    alt: 'A calm lake reflecting clouds and forested hills in Maple Ridge',
    decorative: false,
    focus: 'centre',
  },
  contact: {
    src: 'original-photos/pitt-meadows-autumn-trees.jpg',
    alt: 'Autumn trees in Pitt Meadows',
    decorative: false,
    focus: 'centre',
  },
};

/** A page band's image for the current view: the release view swaps an unapproved preview photograph for its cleared original, when one is named. */
export function bandImage(
  name: BandName,
  view: 'preview' | 'release' = railView(),
): Home['bands'][BandName] {
  const band = home.bands[name];
  if (view === 'release' && isPlaceholder(band.src)) return RELEASE_BAND_FALLBACK[name] ?? band;
  return band;
}

const used: string[] = [
  home.hero.image.src,
  home.hero.image_mobile?.src,
  home.hero.video?.poster.src,
  ...(home.mb?.themes?.cards.flatMap((c) => (c.image ? [c.image.src] : [])) ?? []),
  ...railForView(home.rail, railView()).editions.flatMap((e) => (e.cover ? [e.cover.src] : [])),
  ...home.panels.map((p) => p.image.src),
  home.featured.image.src,
  ...Object.keys(home.bands).map((k) => bandImage(k as BandName).src),
  ...Object.values(home.figures).map((f) => f.src),
  ...home.stories.map((s) => s.image.src),
].filter((s): s is string => Boolean(s));
for (const src of used) if (isPlaceholder(src)) assertNotPlaceholderInProduction(src);
if (home.hero.video && !home.hero.video.approved)
  assertNotPlaceholderInProduction('The hero video (approved is false)');

/** The only source folder the release rail draws from: the owner-authorised 2027 promo covers. Selection is by this source, never by the preview flag. */
export const APPROVED_PROMO_DIR = 'promo/';

/** The rail for a view (see railView in rail-mode.ts): release drops every edition that needs a preview-only cover. Derived from the data,
 *  never a second list, so a cover cleared later (moved out of the preview folders) joins the release rail on its own. */
export function railForView(rail: Home['rail'], view: 'preview' | 'release'): Home['rail'] {
  if (view === 'preview') return rail;
  return {
    ...rail,
    editions: rail.editions.filter(
      (e) => e.cover && e.cover.src.startsWith(APPROVED_PROMO_DIR) && !isPlaceholder(e.cover.src),
    ),
  };
}

/** One named approved promo cover from the release rail, selected by its source file, never by position. Undefined when it is absent, so a caller omits
 *  the figure instead of falling back to a preview asset. */
export function promoCover(
  rail: Home['rail'],
  src: string,
): Home['rail']['editions'][number]['cover'] {
  return railForView(rail, 'release').editions.find((e) => e.cover?.src === src)?.cover;
}

export const MAPLE_MEADOWS_2027_PROMO = 'promo/maple-meadows-2027-annual-promo-cover.jpg';
