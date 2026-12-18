// Digital magazine reader data (supplementary §05). One issue = a list of page images, optional
// clickable regions (approved ads), a download permission and a link to the accessible text version.
// "approved: false" issues are development-only: a production build fails (src/lib/placeholder.ts).
import { z } from 'astro/zod';
import devIssue from '../content/reader/dev-issue.json';
import mapleMeadowsDec2026Json from '../content/reader/maple-meadows-2026-12.json';
import { imageSchema } from './blocks';
import { assertNotPlaceholderInProduction } from './placeholder';

const internal = z.string().regex(/^\/[a-z0-9/-]*$/);

export const issueSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    community: z.string().trim().min(1).max(60),
    month: z.string().regex(/^\d{4}-\d{2}$/),
    /** A PDF download is offered only when the owner of the issue allows it. */
    download: z.boolean(),
    /** Accessible article alternative: the page that carries the issue's stories as text. */
    text_alternative: internal,
    approved: z.boolean(),
    pages: z
      .array(
        z
          .object({
            image: imageSchema,
            /** The page's words, for in-issue search. Optional: no search box without it. */
            text: z.string().trim().max(5000).optional(),
            /** Percent boxes (0-100) over the page; links go to internal pages only. */
            hotspots: z
              .array(
                z
                  .object({
                    x: z.number().min(0).max(100),
                    y: z.number().min(0).max(100),
                    w: z.number().min(1).max(100),
                    h: z.number().min(1).max(100),
                    label: z.string().trim().min(3).max(80),
                    href: internal,
                  })
                  .strict(),
              )
              .default([]),
          })
          .strict(),
      )
      .min(1)
      .max(200),
  })
  .strict();

export type Issue = z.infer<typeof issueSchema>;
export const issue: Issue = issueSchema.parse(devIssue);
if (!issue.approved) assertNotPlaceholderInProduction(`The reader issue "${issue.title}"`);

/** The owner's own Maple Meadows December 2026 page exports (32 pages), for the local-preview reader at /read/.
 *  Not approved: web clearance (people, partners, ads) is pending, so a production build fails while the pages sit
 *  under magazine-preview/. Once approved, move the derivatives out of that folder and set approved: true. */
export const mapleMeadowsDec2026: Issue = issueSchema.parse(mapleMeadowsDec2026Json);
if (!mapleMeadowsDec2026.approved)
  assertNotPlaceholderInProduction(`The reader issue "${mapleMeadowsDec2026.title}"`);
