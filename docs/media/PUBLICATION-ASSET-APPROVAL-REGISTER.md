# Publication asset approval register (owner directive, Dec 18 2026)

Status as of this commit. "Preview" = shown only on the local preview, blocked from a production build (`src/lib/placeholder.ts`, `magazine-preview/`).

| Publication | Source found | Used now | Clearance | Needs owner |
| --- | --- | --- | --- | --- |
| Albion Life, October 2026 | `Albion-Life-Final-CPR.pdf` (owner archive, Desktop) | Cover only: homepage rail, /magazines/, /albion-life/, edition page, mockup | Preview | Web release of cover (people, partners); no interior pages used |
| Albion Life, November 2026 | `Print Ready Albion Life Final with bleed NOV PDFX1A` | Cover only, same places | Preview | Same |
| Maple Meadows, December 2026 | 32 page exports (`publication-assets/MapleMeadows-Dec-2026`; the `MapleRidge-Dec-2026` folder holds byte-identical copies of page 1 and carries the same file names) | Cover everywhere the covers appear; **all 32 pages in the local-preview reader at /read/** (new) | Preview (cover authorised by owner; pages used under the Dec 18 directive for local preview only) | Web clearance for staff, advertisers and partner wording; December-versus-January edition question |
| Maple Meadows, January 2027 | Not finalised; no files | Planned Annual City Edition promo cover (owner photograph with the approved seal) and "Coming soon" cards | Active promo | Final Annual City Edition artwork when it exists |
| Langley, Coquitlam | None | "Coming Q1 2027" cards, no cover | n/a | n/a |
| InDesign sources, print-ready PDFs beyond the above | Not located by search of `Desktop`, `publication-assets`, `media-masters` | None | n/a | Tell us where the InDesign packages are if they exist |

Placeholders: no page on the preview serves a `dev-placeholder` image any more except the design-concept reader (`/design-concepts/reader/`), which keeps the development issue on purpose because its tests exercise search and hotspots, which a text-less real issue cannot.

Reader: `/read/` shows the Maple Meadows December 2026 pages. No text layer (so no in-issue search), no clickable regions and no download: none are approved or extracted. Alt text names the page number only; page content is not described because nobody has reviewed it for that purpose.

Not done in this pass (not feasible or not authorised): PDF upload pipeline (uploads are off by owner decision; approved list is empty), AVIF, social share graphics from interior pages, open-spread mockups (spreads would need page pairs cleared for web), text extraction for search.
