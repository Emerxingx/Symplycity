# Placeholder replacement register

Every dev-only placeholder, and what replaces it. A production build fails while any is in use
(`src/lib/placeholder.ts`). Replace the file, keep the CMS field, update `docs/media/register.csv`
(source, licence, people, release refs) and set `video.approved` once footage is signed off.

| Placeholder (src/assets/dev-placeholder/ unless noted) | Where it shows | Replacement needed | Spec | Candidate |
|---|---|---|---|---|
| dev-ph-hero-16x9.jpg, dev-ph-hero-4x5.jpg | homepage hero and video poster | local scene, people-free or with releases | 1920x1080 + 1080x1350 crop | IMG_9020, IMG_9393 |
| public/media/video/dev-hero-loop.webm | hero video | approved 15-30 s footage, MP4 + WebM | 1080p, muted, under 6 MB each | none yet (see HERO-VIDEO-BRIEF.md) |
| dev-ph-cover-maple-meadows-2701.jpg | rail: first Maple Meadows edition | the printed January 2027 cover | 1200x1600 | not yet printed |
| dev-ph-annual-coquitlam-2027.svg | rail: Coquitlam Annual City Edition 2027 preview tile (marked Preview). Langley was replaced on Dec 18 by promo/langley-2027-annual-promo-cover.jpg (IMG_1400, SC-LANGLEY-16) | approved, location-verified owner photography or final artwork; set it as the card's cover in the CMS (Homepage > Magazine rail), no template edit | 1200x1550 (17:22) | none yet |
| dev-ph-cover-albion-life-2611.jpg, ...-2610.jpg | rail: Albion Life archive | printed covers, with release for people on them | 1200x1600 | blocked: releases |
| dev-ph-panel-readers/business/publishers-4x5.jpg | three audience panels | one cleared photo each | 1200x1500 | IMG_9023, IMG_9443, IMG_9440 |
| dev-ph-feature-split-4x5.jpg | Introducing Maple Meadows | Maple Ridge or Pitt Meadows scene | 1200x1500 | IMG_9394 |
| dev-ph-story-lead-3x2.jpg, dev-ph-story-a..d-3x2.jpg | Stories worth sharing | story photos, released | 1600x1067 / 1200x800 | creek set |
| dev-ph-band-21x9.jpg | wide band for inner pages | scene | 2400x1030 | IMG_9022 |

## Dec 16, 2026: preview media in place

Photos, hero footage and inner-page imagery now use licensed preview media (`PREVIEW-MEDIA.md`). Still placeholders:
the three magazine covers and the eight development reader pages.

## Dec 16, 2026: hero photo replaced (media directive §29, §30)
`stock-alouette-lake-peaks` (hero still, poster and mobile image) was retired: the Commons original is a heavy HDR rendering (haloed clouds, glassy water), which the photo standards exclude, and editing cannot undo it. The hero now uses `stock-golden-ears-fields` (natural colour, recognisable local landmark). The file, its register row and its credit were removed.

## Dec 16, 2026: panorama retired (media directive §32)
`stock-fraser-from-kanaka-park` (4:1) was retired. A 4:1 photograph cannot be cropped well for the phone hero (it was shown 7x enlarged). The Albion Life band now uses `stock-kanaka-creek-oxbow`, which also fits the page's subject.

## Dec 18, 2026: home editorial photographs, review and blocked replacements (SC-Q-HOME-FINISH, second row)
Findings, no image swapped (nothing cleared exists to swap in):
- Creek lead (`original-photos/kanaka-creek-wetland.jpg`, owned): cloud-dominated sky over a quiet wetland; the subject (water, grassy bank) sits low in frame. It is a cleared original and fits the Kanaka Creek story; keep. A tighter crop that gives more of the bank and less of the sky is an editing decision for the master (crops are made once from the master kept outside the repo), not a CSS one. OPEN for the owner or editor.
- Pumpkins (`stock-pumpkin-field`, `stock-pumpkin-rows`): two near-duplicate subjects, and both are Commons stock of farms in Michigan and Wisconsin, not local, so they do not accurately illustrate a local story and are preview-only. BLOCKED for production. Needed: one cleared original of a local pumpkin or harvest scene per story (two different subjects, for example a field and a market stall), photographer's licence to EmerXing Media, no identifiable people without a release.
- Ferry (`stock-albion-ferry`, Commons, CC BY 3.0): dark, low-key exposure and a stock image; preview-only. BLOCKED for production. Needed: a cleared, well-exposed original of the Albion Ferry or the Fraser crossing, or the owner's decision to drop this story image.
No unrelated substitute was used. Register rows are unchanged; replacements will be added when originals are supplied.

Creek lead, location check (Poll 51): the register records the place as the wetland island at Kanaka Creek, confirmed by park signs in neighbouring frames of the same capture session (2026-09-28). So the image does show the creek named in the headline, but NOT the Bell-Irving Hatchery or the fish fence, and it is mostly sky and water. It is accurate but weak for this story. Missing shot (documented, not substituted): a cleared original of the hatchery grounds or the Kanaka Creek fish fence, with a release for any identifiable volunteer. Until then the wetland stays as the only cleared, accurate image.

Creek crop proof (SC-EXEC-12 row 02, Dec 18): a non-destructive proof was cut from the processed 2400x1800 image (`kanaka-creek-wetland.jpg`, itself edited once from IMG_9333.HEIC) and not written into the repo: a 3:2 crop that drops the upper 30% (empty cloud) keeps the whole wetland island, both treelines and the reflection, and reads as the named place on phone and desktop. Proof images are in the session scratchpad (`creek/full.jpg`, `tight43.jpg`, `phone45.jpg`). Not applied to production: the crop must be made once from the HEIC master kept outside the repo (media directive §27 to §42), and the only copy found in this environment is a 480x360 preview (`media-triage/t-history/IMG_9333.jpg`), so the master's location and the photographer attribution ("photographer to confirm" in the register) are still UNVERIFIED here. Next step for an editor: re-export from the master at 3:2 with the sky trimmed as in `tight43.jpg`, log it in `processing-log.json`, update the register row. The image still does not show the hatchery or fish fence; that shot stays missing.

CORRECTION (SC-EXEC-12 row 02, Dec 18): the earlier statement that the HEIC master is not available was WRONG. The master is at `media-library/Original-Photography/General-Original-Photos-SymplyCity/IMG_9333.HEIC` (2,301,368 bytes, 5712x4284, SHA256 e685842936fa9200eb77d6374a3250721f8e07bd8919ba9877f881f419276206, hash re-computed here and equal to Codex's). `media-library/working/full/img_9333.jpg` (5712x4284) is the converted working copy. The processed site image `kanaka-creek-wetland.jpg` (2400x1800) matches that working copy (mean absolute difference 0.99 on a 0 to 255 scale at 64x48), so it is the same frame. Master preserved, nothing overwritten. Shared before/after proof from the registered source: 3:2 crop with the upper 28% of cloud trimmed, 1600 px wide, `creek/master-3x2.jpg` against `creek/master-full.jpg` in the session scratchpad; not applied to the site. Still separate and open: photographer attribution and permission to publish (register says "photographer to confirm"; no assumption made). The wetland is contextual only; the hatchery or fish-fence, local harvest, a well-exposed ferry and publisher work imagery needs stay open.

## SC-AGENT-RAIL-01 (Dec 21): legacy SymplyCity marks on website covers

| Asset | Change |
|---|---|
| src/assets/promo/maple-meadows-2027-annual-promo-cover.jpg | Regenerated by scripts/media/annual-promo.mjs from the same outside-repo master. The white pill badge is gone; the approved Under One Roof lockup (reverse artwork, teal first y, transparent ground) is centred at the top (ink centre within 2 px of 1000 on 2000 px). |
| src/assets/promo/langley-2027-annual-promo-cover.jpg | Same, scripts/media/annual-promo-langley.mjs (ink centre within 2 px). |
| src/assets/dev-placeholder/dev-ph-annual-coquitlam-2027.svg | The white pill and left-aligned old lockup replaced with the transparent reverse lockup, centred on x=510 of 1020 (drawn in-repo). "Community magazine" line moved below it, centred. |
| src/assets/magazine-preview/maple-meadows-2026-12-cover.jpg and mockup-three-covers.jpg | RESOLVED (SC-RAIL-DEC-LAYERS). Source: layered print PDF page 1 (copy, original untouched): /Im0 photo kept; /Im1 (42 pt red circular seal at x208 y739), shadow form /Fm0 and six Tj ops (S, Y, MPL, Y, CIT, Y) removed; /Fm4 title shadow, title, DECEMBER EDITION and credits kept. Regenerate: scripts/media/maple-dec-strip-legacy.py then scripts/media/maple-dec-cover.mjs (lockup transparent, scaled .78 to clear DECEMBER EDITION, ink centre 1001.5 of 2000 px), then scripts/media/mockup.mjs. Output stays 2000x2588. SC-RAIL-DEC-FINISH: DECEMBER EDITION moved right 26 pt via its own Tm (x 459.7673 to 486, 12 pt text, width about 126 pt, right edge about x613.5 of the 648 trim edge, 34.5 pt inside it and inside the 3/8 in safe zone; the bottom-right credits end at x589), and a full-width top shade (linear-gradient rgba(0,0,0,.35) to 0 over the top 15%, no box or badge) lifts the lockup over the pale sky. Measured on the 2000 px file: tagline ink ends x1331, DECEMBER EDITION starts x1486, clearance 155 px = 18.6 css px at 240 px display (minimum 8); lockup ink centre 1001.5. Annual promo covers checked: top band luminance 45 (Langley) and 67 (Maple Meadows), no change needed. Supersedes the covers.mjs page-JPG route for this file. |
