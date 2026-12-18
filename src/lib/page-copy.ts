// Editable copy for the coded pages (Phase A row 4, ITD-07). The text of a page lives in src/data/page-copy/<page>.json,
// is validated here, and is edited in the CMS (owner only). The page templates, layout, images and links stay in code,
// so an edit can change words but never the design, the brand or the structure. Plain text only: no HTML, no scripts.
import { z } from 'zod';
import aboutJson from '../data/page-copy/about.json';
import advertiseJson from '../data/page-copy/advertise.json';
import publisherJson from '../data/page-copy/become-a-publisher.json';
import contactJson from '../data/page-copy/contact.json';
import missionJson from '../data/page-copy/mission-and-vision.json';

/** Plain text: no angle brackets, so markup cannot be smuggled into a page. */
const text = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => !/[<>]/.test(s), 'plain text only (no < or >)');

const heading = text(120);
const kicker = text(40);
const paragraph = text(600);

export const missionCopySchema = z
  .object({
    hero: z.object({ kicker, title: text(80), lede: text(200), cta_label: text(40) }).strict(),
    vision: z.object({ kicker, heading, body: paragraph }).strict(),
    mission: z.object({ kicker, heading, body: paragraph }).strict(),
    promise: z
      .object({
        kicker,
        heading,
        items: z.array(z.object({ heading: text(60), text: text(300) }).strict()).length(3),
      })
      .strict(),
    how: z
      .object({
        kicker,
        heading,
        lead: text(200),
        principles: z.array(text(200)).min(1).max(8),
        standards_label: text(60),
      })
      .strict(),
  })
  .strict();

export const missionCopy = missionCopySchema.parse(missionJson);

export const aboutCopySchema = z
  .object({
    hero: z.object({ kicker, cta_label: text(40) }).strict(),
    who: z.object({ kicker, heading, second_paragraph: paragraph }).strict(),
    channels: z
      .object({
        kicker,
        heading,
        items: z.array(z.object({ heading: text(40), text: text(200) }).strict()).length(4),
      })
      .strict(),
    how: z
      .object({
        kicker,
        heading,
        promises: z.array(text(200)).min(1).max(8),
        standards_label: text(60),
      })
      .strict(),
    team: z.object({ kicker, heading }).strict(),
    take_part: z
      .object({
        heading,
        text: paragraph,
        story_label: text(40),
        advertise_label: text(40),
        publisher_label: text(40),
      })
      .strict(),
  })
  .strict();

export const aboutCopy = aboutCopySchema.parse(aboutJson);

/** The Contact form's fields, consent wording and the address it posts to stay in code: they must match the handler. */
export const contactCopySchema = z
  .object({
    hero: z.object({ kicker, lede: text(400) }).strict(),
    doors: z
      .object({
        kicker,
        heading,
        items: z.array(z.object({ label: text(40), text: text(200) }).strict()).length(3),
      })
      .strict(),
    form: z.object({ heading: text(60), submit_label: text(30) }).strict(),
    aside: z.object({ heading: text(60) }).strict(),
  })
  .strict();

export const contactCopy = contactCopySchema.parse(contactJson);

/** Advertise (national). Lead form, city locator, covers, rates and links stay in code. "{brand}" is replaced by the
 *  brand name at build time, so a rename never needs a text edit. */
const card = z.object({ title: text(80), text: text(240) }).strict();
export const advertiseCopySchema = z
  .object({
    hero: z.object({ kicker, lede: text(400), form_intro: text(200) }).strict(),
    benefits: z.object({ heading, cards: z.array(card).length(3) }).strict(),
    steps: z.object({ heading, cards: z.array(card).length(3) }).strict(),
    channels: z
      .object({
        kicker,
        heading,
        items: z
          .array(z.object({ name: text(40), what: text(200), status: text(80) }).strict())
          .length(4),
      })
      .strict(),
    faq: z
      .object({
        heading,
        items: z
          .array(z.object({ q: text(120), a: text(400) }).strict())
          .min(1)
          .max(10),
      })
      .strict(),
    cta: z.object({ heading: text(80), text: text(160) }).strict(),
  })
  .strict();

export const advertiseCopy = advertiseCopySchema.parse(advertiseJson);

/** Replaces the {brand} token in editable copy. */
export const withBrand = (s: string, brand: string) => s.replaceAll('{brand}', brand);

/** Become a Publisher. The enquiry form (fields, consent wording, handler address), covers and links stay in code. No fees,
 *  earnings, territories or training may be invented here: none are approved (the dist audit also checks the built page). */
export const publisherCopySchema = z
  .object({
    hero: z.object({ kicker, title: text(80), lede: text(300) }).strict(),
    why: z
      .object({
        kicker,
        heading,
        cards: z.array(z.object({ title: text(60), text: text(240) }).strict()).length(3),
      })
      .strict(),
    role: z
      .object({
        kicker,
        heading,
        items: z.array(z.object({ lead: text(60), text: text(240) }).strict()).length(4),
      })
      .strict(),
    model: z
      .object({
        kicker,
        heading,
        items: z
          .array(z.object({ name: text(40), what: text(240), status: text(120) }).strict())
          .length(4),
      })
      .strict(),
    who: z.object({ kicker, heading, items: z.array(text(120)).min(1).max(6) }).strict(),
    support: z
      .object({
        kicker,
        heading,
        before_link: text(200),
        link_label: text(60),
        after_link: text(200),
      })
      .strict(),
    start: z
      .object({
        kicker,
        heading,
        cards: z.array(z.object({ title: text(60), text: text(240) }).strict()).length(3),
      })
      .strict(),
    magazines: z.object({ kicker, heading }).strict(),
    faq: z
      .object({
        heading,
        items: z
          .array(z.object({ q: text(120), a: text(400) }).strict())
          .min(1)
          .max(10),
      })
      .strict(),
  })
  .strict();

export const publisherCopy = publisherCopySchema.parse(publisherJson);
