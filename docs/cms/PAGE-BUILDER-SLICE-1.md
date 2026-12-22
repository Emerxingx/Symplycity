# Page builder, slice 1 (local prototype)

Decision: SC-CMS-BUILDER-DECISION-01. Keep Sveltia and Git; add a versioned shared page model and a separate, isolated,
local visual builder that edits the same JSON. Nothing here is deployed, published or connected to the site build.

## What exists
| Piece | File |
|---|---|
| Portable model (schema_version 1): stable ids, nesting rules, add/remove/duplicate/hide/move/update, `validate()` | `src/lib/page-model.ts` |
| Zod view that reuses the 13 CMS block schemas from `src/lib/blocks.ts` | `src/lib/page-schema.ts` |
| Undo/redo (limit 100) and revisions; restore creates a NEW revision | `src/lib/page-history.ts` |
| Second renderer, model to HTML string, `publishedOnly()` gate (approved only), hidden nodes omitted | `src/lib/page-render-plain.ts` |
| Local server, 127.0.0.1:4327 only, drafts folder guard | `scripts/page-builder-serve.mjs` |
| Builder UI (outline tree, inspector, device preview, revisions) | `tools/page-builder/` |
| Sample page both renderers can read | `tests/fixtures/page-model/sample.json` |
| Tests | `tests/unit/page-model`, `page-history`, `page-render-plain`, `page-builder-server` |

Node tree: page > section > columns (2 to 4) > column > block. A section may also hold blocks directly; the page top level
holds sections and blocks. Every node has an id `n_` + 8 random characters that never changes when it moves.

## Run it
```
node scripts/page-builder-serve.mjs        # then open http://127.0.0.1:4327/
```
Stop it with Ctrl+C (or by the PID it prints). Drafts live in `private-drafts/<slug>.json` and `<slug>.revisions.json`
(gitignored, never under `src/content` or `public`). The server refuses any other path, any Host other than
`127.0.0.1:4327`, and any foreign Origin.

Keys in the outline: Up/Down move focus, Alt+Up/Down reorder, Delete removes, Ctrl+D duplicates, H hides or shows,
Ctrl+Z / Ctrl+Shift+Z undo and redo (announced in an aria-live region). Drag a row to move it (top edge before, bottom edge
after, middle of a container inside); rule violations are refused and announced.

## Why no build step
Node 22+/24 strips TypeScript types (`node:module` `stripTypeScriptTypes`). The model, history and renderer are
erasable TypeScript with no runtime imports (only `import type`), so the server serves `src/lib/*.ts` as JavaScript
on the fly, and the browser, vitest and the site share the exact same files. Zod stays in `page-schema.ts` (not loaded by the browser);
`validate()` in the model covers structure, `page-schema.ts` adds the block field rules. A test enforces the "no runtime imports" rule.

## Proven
Model rules, ids, duplicate/move/validate, history and restore, the plain renderer (drafts and review pages yield no
output, hidden nodes omitted, text escaped), the path/host guard, gitignore, and that the model files import nothing from Astro or pages.
The server serves all modules and CSS with HTTP 200 and refuses traversal and foreign hosts (curl check).

## Not proven
- The browser UI itself was not exercised in a browser in this run (low free memory): drag and drop, keyboard flow and the
  1440/820/390 preview are unverified visually. Judge them by opening the URL before relying on them.
- The preview renderer is the plain one with the site's real `tokens`/`base`/`blocks` CSS and `block block-<type>` classes; it
  is not pixel-identical to the Astro components. The Astro pages do not yet read this model: wiring `src/pages` to it is a later, owner-approved slice.
- Only 7 block types have starter content; images, targets and Markdown rules are edited as raw fields (validated by `page-schema.ts`, not live in the UI).
- Single user, no locking, no auth (loopback only), no Git commit or review workflow, no media picker.

## Next slices
1. Run the UI through a real browser pass at 1440/820/390 and fix what it shows.
2. Live Zod validation of block fields in the inspector; image/media picker over `src/assets`.
3. Astro adapter: render the model through `BlockRenderer.astro` from the same JSON (approved only, build-time gate).
4. Review/approve flow and a Git-backed publish step; import from existing Sveltia page files.
