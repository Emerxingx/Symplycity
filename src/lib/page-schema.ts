// Zod view of the portable page model (page-model.ts). Block fields reuse the CMS block schemas from blocks.ts,
// so the visual builder and Sveltia edit the same contract. Structure rules (nesting, ids) live in validate().
import { z } from 'astro/zod';
import { blockSchema } from './blocks';
import { PAGE_STATUSES, SCHEMA_VERSION, validate, type PageModel } from './page-model';

const id = z.string().regex(/^n_[a-z0-9]{8}$/, 'n_ plus 8 characters');

export const pageModelSchema = z
  .object({
    schema_version: z.literal(SCHEMA_VERSION),
    id,
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: z.string().trim().min(1).max(90),
    status: z.enum(PAGE_STATUSES),
    revision: z.number().int().min(1),
    blocks: z.array(z.any()),
  })
  .strict()
  .superRefine((page, ctx) => {
    for (const problem of validate(page)) ctx.addIssue({ code: 'custom', message: problem });
    const walk = (nodes: PageModel['blocks']) => {
      for (const n of nodes) {
        if (n.kind === 'block') {
          const r = blockSchema.safeParse(n.data);
          if (!r.success)
            ctx.addIssue({
              code: 'custom',
              message: `${n.id}: ${r.error.issues[0]?.message ?? 'invalid block'}`,
            });
        }
        if (n.children) walk(n.children);
      }
    };
    walk(page.blocks as PageModel['blocks']);
  });

/** Parse unknown JSON into a checked page (throws with every problem). */
export function parsePageModel(json: unknown): PageModel {
  return pageModelSchema.parse(json) as unknown as PageModel;
}
