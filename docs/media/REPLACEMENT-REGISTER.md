# Placeholder replacement register

Every dev-only placeholder, and what replaces it. A production build fails while any is in use
(`src/lib/placeholder.ts`). Replace the file, keep the CMS field, update `docs/media/register.csv`
(source, licence, people, release refs) and set `video.approved` once footage is signed off.

| Placeholder (src/assets/dev-placeholder/ unless noted) | Where it shows | Replacement needed | Spec | Candidate |
|---|---|---|---|---|
| dev-ph-hero-16x9.jpg, dev-ph-hero-4x5.jpg | homepage hero and video poster | local scene, people-free or with releases | 1920x1080 + 1080x1350 crop | IMG_9020, IMG_9393 |
| public/media/video/dev-hero-loop.webm | hero video | approved 15-30 s footage, MP4 + WebM | 1080p, muted, under 6 MB each | none yet (see HERO-VIDEO-BRIEF.md) |
| dev-ph-cover-maple-meadows-2701.jpg | rail: first Maple Meadows edition | the printed January 2027 cover | 1200x1600 | not yet printed |
| dev-ph-annual-langley-2027.svg, dev-ph-annual-coquitlam-2027.svg | rail: Langley and Coquitlam Annual City Edition 2027 preview tiles (marked Preview) | approved, location-verified owner photography or final artwork; set it as the card's cover in the CMS (Homepage > Magazine rail), no template edit | 1200x1550 (17:22) | none yet |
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
