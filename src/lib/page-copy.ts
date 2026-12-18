// Editable copy for the coded pages (Phase A row 4, ITD-07). The text of a page lives in src/data/page-copy/<page>.json,
// is validated here, and is edited in the CMS (owner only). The page templates, layout, images and links stay in code,
// so an edit can change words but never the design, the brand or the structure. Plain text only: no HTML, no scripts.
import { z } from 'zod';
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
