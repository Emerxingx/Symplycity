# Media production standards (directive Sections 27-42)

Authority: `docs/design/MEDIA-PRODUCTION-DIRECTIVE-27-42.md` is the owner's complete directive (Part A full text,
Part B supplement), saved verbatim on Dec 16, 2026. This file is the working summary; where it and the directive
differ, the directive wins. It replaces the earlier partial version of this file (written while the directive file
was missing). Layout and ratios: `GLOBAL-DESIGN-SYSTEM.md`. Short rules for contributors: `docs/media/README.md`.
Cycle: SOURCE, VERIFY RIGHTS, SELECT, ART DIRECT, EDIT, OPTIMIZE, IMPLEMENT, RENDER, INSPECT, AUDIT, CORRECT,
RETEST, VERIFY. Automated passes are never art-direction approval; owner and independent approval stay separate.

## Where each required document lives (avoids duplicating files)

| Directive document | Here |
|---|---|
| DIGITAL-MEDIA-PRODUCTION-STANDARDS, EDITORIAL-ART-DIRECTION-GUIDE, GRAPHIC-DESIGN-STANDARDS | this file §1, §2, §6 |
| PROFESSIONAL-PHOTO-EDITING-STANDARDS | §3 and `scripts/media/enhance.mjs` |
| VIDEO-PRODUCTION-STANDARDS | §5 and `docs/media/HERO-VIDEO-BRIEF.md` |
| MEDIA-ASSET-SPECIFICATIONS, MEDIA-PERFORMANCE-BUDGETS | §4 |
| MEDIA-ASSET-REGISTER, MEDIA-LICENSING-REGISTER | `docs/media/register.csv`, `src/content/media-credits.json`, `docs/media/processing-log.json` |
| CMS-MEDIA-WORKFLOW | §7 |
| MEDIA-VISUAL-QA-REGISTER | `C:\dev\symplycity-planning\coordination\MEDIA-VISUAL-QA-REGISTER.md` |
| IMAGE-AND-MEDIA-STANDARDS, VISUAL-COMPLIANCE-REGISTER, PAGE-COVERAGE-MATRIX | `GLOBAL-DESIGN-SYSTEM.md` §5 and the planning folder |

## 1. Authority and references
Broadsheet is the primary visual reference; BVM, N2 and CityLifestyle commercial and community references;
National Geographic, Conde Nast Traveler and Monocle for photographic art direction only; AP and Reuters for editorial
integrity; IPTC, web.dev, WCAG and the Astro image guide for engineering. Take principles, never assets, code or fonts.
No specialist agent definitions exist in this project: the orchestrator assumes the creative-director, photo-editor,
video, graphic, asset-manager, performance, accessibility and QA roles and records that limitation.

## 2. Selection and art direction
A photograph is accepted for subject, composition, light, colour, resolution, local relevance, brand fit, authenticity,
rights and placement, not because it is available. Reject: weak, repeated, soft, badly exposed or cropped, misleading,
third-party branded, or irrelevant images, and heavy HDR renderings. Panoramas (wider than about 2.5:1) do not go in
tall or phone-width frames. Prefer authentic Maple Ridge, Pitt Meadows, Albion, Kanaka Creek and Fraser Valley media;
illustrative stock is labelled and never passed off as a named local person, business or event.
Editorial integrity: no added or removed subjects, no fabricated events, covers or people, no removed credits.
Classes: documentary, illustrative stock, commercial creative, synthetic. Retired media are listed in
`docs/media/REPLACEMENT-REGISTER.md`.

## 3. Photo editing
Masters (the full-size originals) live outside the repo (`C:\dev\symplycity-planning\media-masters`) and are never
edited or committed. `node scripts/media/commons-masters.mjs <dir>` fetches Commons originals; `node
scripts/media/enhance.mjs <dir>` writes the web derivative once, from the master. Only measured faults are corrected
(black point, white point, shadow lift, saturation ceiling, mild sharpening), limited per photo class in
`scripts/media/photo-treatments.json`. Colour cast is logged but not corrected, because sky, water and snow are blue.
No HDR, heavy saturation or vignettes. Every edit is logged with before and after statistics in
`docs/media/processing-log.json`. A photo with nothing to fix is not touched. An asset with no master on hand keeps its
existing file rather than being recompressed. Review before-and-after sheets by eye (`scripts/media/contact-sheet.mjs`).
Licences that forbid derivatives (ND) are not used; CC BY-SA derivatives stay under the same licence with credit.

## 4. Specifications and budgets
Sources up to 2400 px long edge, sRGB, no EXIF, GPS or IPTC (`prepare.mjs` verifies). Astro generates AVIF and WebP at
480, 800, 1200, 1600 and 2000 px plus a JPEG fallback, with width and height set (no layout shift). The hero still is
eager with high fetch priority; everything else is lazy. `sizes` must state how large the image is really displayed,
including the enlargement a cover crop causes (the audit measures this). Where a frame and a photo differ much in shape,
cut a purpose-made crop (`photo-treatments.json` `crops`, used for the 4:5 phone hero) instead of cropping with CSS.
Budgets, starting targets (KB of the WebP at the width the kind really loads): hero 500 at 1600 px, large 350 at 1200,
feature 250 and card 150 at 800, cover 200 at 800, thumbnail 60. Hero video about 2-6 MB. Core Web Vitals: LCP 2.5 s,
INP 200 ms, CLS 0.1; Lighthouse is development evidence only. Document exceptions.

## 5. Video
Brief, shots, rights, grade, restrained cuts, no autoplay sound, captions where there is speech, poster, responsive
encodes. The hero loop is muted, paused by a real button, off under reduced motion and Save-Data, and never blocks first
paint. The current loop is a preview montage of public-domain clips (not local footage) and is labelled as such; it is
not professionally graded or approved. Real local footage and a grade need the owner's footage.

## 6. Graphics
Brand colours, DM Sans and Source Serif 4, the red-Y, vector logos and icons, one visual language for every city
(extend `DESIGN-SYSTEM.md`, never a second system). Covers are never fabricated, cropped to fit cards or edited;
development covers are labelled placeholders until the owner supplies approved masters.

## 7. Asset register and CMS workflow
Every image has a row in `docs/media/register.csv` (source, creator, licence, people, releases, minors, AI flag,
status) and, for stock, an entry in `media-credits.json`. States: source identified, rights pending, rights verified,
selected, processed, optimized, preview approved, editorially reviewed, production approved, published, archived.
`src/lib/placeholder.ts` stops a production build while any preview or unapproved asset is used. The CMS cannot yet
process uploads, hold focal points per asset or search the register: these are NOT built. Until they are, new media
enters through `prepare.mjs`, the register and a reviewed commit.

## 8. Accessibility
Informative alt text (never a file name), empty alt only for decoration, credits, keyboard pause control, reduced
motion, readable overlays (scrim), no layout shift. `a11y.spec.ts` covers axe at five widths for every route.

## 9. Automated checks
- `npm run media:qa` (after a build): alt, width and height, files present, same photo twice on a page, per-kind
  budgets, video still or poster.
- `scripts/design/layout-audit.mjs`: in a browser at seven widths, decodes the file actually loaded and flags any image
  shown above 1.5x its source pixels or stretched, as well as layout faults.
- `tests/unit/media.test.ts`, `placeholder.test.ts`: register and production gate.

## 10. Status (Dec 16, 2026)
See `C:\dev\symplycity-planning\coordination\MEDIA-VISUAL-QA-REGISTER.md` for counts, defects and open approvals.

## Budget exceptions (directive Section 40: justified exceptions are documented)

| File | Where | Size vs budget | Reason |
|---|---|---|---|
| `original-photos/pitt-meadows-autumn-trees.jpg` | Maple Meadows page figure, stories pages | 412 KB at about 1200 px, against 350 KB (large editorial) | The whole frame is leaves, which compress badly. Compressing harder would smear the detail that makes the photo; a calmer photo would lose the autumn subject. Review once the AVIF derivative is added. |
