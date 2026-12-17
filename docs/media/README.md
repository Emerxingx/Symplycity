# Media: images and video

How images get into the site, and the checks they pass on the way. The full plan (inventory, specs, video) is the
media producer's `media-plan.md`; this file is the short version that lives with the code.

## Rules

- **Only cleared assets.** Avi/EmerXing originals, commissioned shoots or business-supplied photos, each with a
  written licence for print, web and social. **No stock (D9):** heroes stay typographic until real photos arrive.
  Nothing is extracted from the Albion Life PDFs without consent (D16).
  **Owner directive, Dec 16, 2026:** free, licensed stock may be used for **previews**. It goes in
  `src/assets/stock-preview/` with source page, creator and licence in the register and
  `src/content/media-credits.json`. A production build fails while any of it is used, until Avi approves it
  (and, for CC BY and CC BY-SA, the credit is published).
- **People need a signed release** covering `web` (and `social` if the image is used in an OG card or on social media,
  and `video` for video), checked by G1. Minors need guardian consent and appear by first name only. Bystanders are
  cropped out or blurred.
- **AI images** are allowed only as labelled illustration: never people, real businesses, real events, or real places
  that could be taken for a photo. Filenames start with `ai-`, and the caption reads "Illustration (AI-generated)".
- **Nothing hotlinked.** The only remote image origin is `https://i.ytimg.com` (video thumbnails, CSP `img-src`).
  No CDNs.
- **Never** copy images, video or layouts from the reference sites.

## Pipeline

1. **Intake.** Files arrive in a new, empty folder outside the repo and outside OneDrive. Ask Avi (through the
   orchestrator) before downloading anything.
2. **Check.** Confirm the licence and any release references. Run through the privacy checklist below. Check the
   minimum size: hero 1920×1080 plus a 4:5 crop of at least 1080×1350; story lead 1600×1067; card 1200×800;
   team 800×800; cover 1200×1600.
3. **Prepare.** Run `node scripts/media/prepare.mjs <intake file> src/assets/<path>.jpg`. It applies the photo's
   orientation, fits it inside 2400 px, converts to sRGB and writes no EXIF, XMP or IPTC. It then re-reads the
   output and fails if any GPS or metadata is left.
4. **Register.** Add one row to `docs/media/register.csv`. `npm test` fails if any image in `src/assets/` or
   `public/` (except the edition PDFs in `public/editions/`) has no row.
5. **Data.** Give the image `alt` (G4: at least 5 characters and not a filename) or `decorative: true` for pure
   ornament only, plus a `credit`.
6. **Gates.** Run `npm run verify`, `npm run security:local` and `npm run preview:smoke`. S4 also fails on GPS EXIF in
   `src/assets/`, `public/` and `dist/`.

`astro:assets` `<Picture>` makes the AVIF and WebP versions at build time. Widths per use, byte targets and the
16:9 + 4:5 hero pairs are in `media-plan.md` §3.

## Naming and folders

```
src/assets/cities/<city>/scenery/    mm-scenery-<place>-<nn>.jpg
src/assets/cities/<city>/heroes/     mm-hero-<page>-16x9.jpg + mm-hero-<page>-4x5.jpg
src/assets/stories/<yyyy-mm>-<slug>/ <nn>-<descriptor>.jpg   (01 = lead)
src/assets/editions/<title>/         <title>-<yyyy-mm>-cover.jpg
src/assets/team/                     <team-slug>.jpg
src/assets/businesses/<slug>/        <nn>-<descriptor>.jpg
src/assets/video/                    <video-slug>-thumb.jpg
src/assets/illustrations/            <descriptor>.png|svg ; AI: ai-<descriptor>.png
src/assets/media/<city>/             CMS uploads (Sveltia media folder; stored as "media/<city>/<file>")
public/og/                           <seo.ts page key>.jpg|png (1200×630)
public/                              favicon.svg, favicon.ico, apple-touch-icon.png
```

Names are lowercase kebab-case ASCII. Don't use camera names (`IMG_`, `DSC`, `PXL`). Never put a private person's
surname or a minor's name in a filename. Keep one file per picture: cards and thumbnails are crops made by the
pipeline, not copies.

## Register columns

| Column | Values |
|---|---|
| `file` | Repo path, e.g. `src/assets/team/avinash-atri.jpg` |
| `kind` | `photo` `illustration` `graphic` `og` `icon` |
| `source` | `owned` `commissioned` `archive` `business` `ai` `made` (no `stock`, D9) |
| `creator` | Photographer or maker, as credited |
| `licence`, `licence_ref` | Short licence name, plus the agreement or asset ID (the document stays outside the repo) |
| `people` | `y`/`n`: are any people identifiable? |
| `release_refs`, `release_scope` | Release `record_ref`s and their scope (`web social video search print`); required when `people` = y |
| `minors` | `y`/`n` (y needs guardian consent behind the release refs) |
| `ai_generated` | `y`/`n`; y only with `source` = ai, an `ai-` filename and no people |
| `status` | `active`, `preview` (the owner's own artwork shown in local preview only, no web releases yet: must sit in `magazine-preview/` or `stock-preview/` so a production build refuses it, notes say "clearance pending") or `withdrawn` (the file must then be gone) |
| `added` | `YYYY-MM-DD` |
| `notes` | Free text. **Never** names of private people, emails, phone numbers or addresses |

## Privacy checklist (every image)

- [ ] Each identifiable person has a release with the right scope, recorded in `release_refs`.
- [ ] For minors: guardian consent; first name only; the release's faces yes/no choice honoured; no school name or
      uniform shown together with an age.
- [ ] Bystanders are cropped or blurred, including faces in reflections.
- [ ] Nothing in frame could locate a home: no house numbers, number plates, street signs, mailboxes or distinctive
      exteriors.
- [ ] No screens, documents, badges or calendars showing personal information.
- [ ] Nothing that reveals a routine: no school pickup spot, regular route or workplace schedule.
- [ ] Captions name a neighbourhood at most, never an address.
- [ ] All metadata is stripped by `prepare.mjs`, including IPTC location fields, which the S4 GPS check alone would
      miss.
- [ ] Paid content: the label is shown on the card, the page and the OG image (G2).

**Takedown.** When a release is withdrawn, remove the file and its data within 1 business day, and mark the register
row `withdrawn`.

## Video

- One YouTube channel, "SymplyCity".
- Phase 1 shows a self-hosted 16:9 thumbnail inside a plain link to the video. Later, a click-to-load
  `youtube-nocookie.com` embed, with no autoplay.
- Captions are reviewed by a person. Any video over 60 seconds has a transcript on the page.
- Every guest has a release with `video` scope.
- Paid episodes show "Paid partner episode" in the title and on the thumbnail.
