# Typography guidelines (D21)

**Status:** proposed by the visual designer (D21 lead) for the architect's approval. The sizes are Avi's (D21 §3), implemented exactly. The tokens live in `src/styles/tokens.css` and the element defaults in `src/styles/base.css`.

## 1. Families

| Role | Family | Token | Used for |
|---|---|---|---|
| Editorial | **Source Serif 4** (variable, 200–900, normal and italic) | `--font-heading`, `--font-body`, `--font-serif` | headlines, story body, intros, subheads, pull quotes, general page copy |
| Interface | **DM Sans** (variable, 100–1000) | `--font-ui` (new) | nav, buttons, labels and kickers, filters, forms, meta, captions, breadcrumbs, footer, admin |
| Display (optional) | none | none | **Decided (D21a): no display font.** Kickers in DM Sans 700 uppercase at 0.06em do the job of a compact section label, which is the pattern measured on Broadsheet. That saves a third font file (about 30–40 KB) and a third voice. If the architect wants one, Barlow Condensed 600 is the closer fit. |

**Fonts**
- **Licence:** both are SIL OFL 1.1. The licences ship as `src/assets/fonts/OFL-source-serif-4.txt` and `OFL-dm-sans.txt`.
- **Source:** pinned npm packages, `@fontsource-variable/source-serif-4@5.3.2` and `@fontsource-variable/dm-sans@5.3.1`.
- **Subset:** the files are their Latin subsets.

| File | Bytes | SHA-256 |
|---|---|---|
| `source-serif-4-latin-wght-normal.woff2` | 50,936 | `382475f3…88779a` |
| `source-serif-4-latin-wght-italic.woff2` | 51,576 | `b4f56ddc…40fb19` |
| `dm-sans-latin-wght-normal.woff2` | 36,932 | `9fea608a…ed7543` |

**Loading**
- Self-hosted through Vite (fingerprinted `/_astro/`), with `font-display: swap`.
- No CDN, and no Google Fonts at runtime.
- **Font budget:** launch pages download ≤ 90 kB of fonts (serif roman 50.9 + DM Sans 36.9 = 87.9 kB). The italic is only for pull quotes and `<em>` in story bodies. It stays a lazy `@font-face` that is never preloaded, so it downloads only where italic text appears. Headlines never use italic: `h1 em` and `h2 em` are set upright. QA measures this per page.

## 2. Scale (px: mobile 360 / tablet 768 / desktop 1280+)

Each size is a `clamp()` in rem. Below 48em it runs from the mobile value at 360 px to the tablet value at 768 px; from 48em up, a second clamp runs to the desktop value at 1280 px. The values are exact at 360, 768 and 1280, checked by script, and capped above 1280. Text scales to 200% because the clamp bounds are in rem.

| Element | Token | 360 | 768 | 1280 | Font, weight | Line-height | Tracking |
|---|---|---|---|---|---|---|---|
| Hero | `--text-display` | 38 | 52 | 64 | Serif 700 | 1.10 | −0.02em |
| Cover | `--text-cover` (new) | 34 | 46 | 56 | Serif 700 | 1.10 | −0.02em |
| Article H1 | `--text-h1` | 32 | 38 | 42 | Serif 700 | 1.15 | −0.01em |
| H2 | `--text-h2` | 28 | 32 | 36 | Serif 700 | 1.20 | −0.01em |
| H3 | `--text-h3` | 23 | 26 | 28 | Serif 600 | 1.20 | −0.01em |
| H4 | `--text-h4` (new) | 20 | 21 | 22 | Serif 600 | 1.20 | −0.01em |
| Featured card | `--text-card-featured` (new) | 22 | 25 | 28 | Serif 700 | 1.20 | −0.01em |
| Standard card | `--text-card` (new) | 20 | 21 | 22 | Serif 600 | 1.20 | −0.01em |
| Compact card | `--text-card-compact` (new) | 18 | 19 | 20 | Serif 600 | 1.20 | −0.01em |
| Intro / dek | `--text-dek` (= `--text-lead`) | 20 | 22 | 23 | Serif 400 | 1.45 | 0 |
| Article body | `--text-story` | 18 | 19 | 20 | Serif 400 | 1.60 | 0 |
| General body | `--text-body` | 16 | 17 | 18 | Serif 400 | 1.60 | 0 |
| Listing title | `--text-listing-title` (new) | 20 | 22 | 24 | Serif 600 | 1.20 | −0.01em |
| Listing info | `--text-listing-info` (new) | 16 | 16 | 17 | DM Sans 400 | 1.35 | 0 |
| Nav | `--text-nav` (new) | 16 | 16 | 16 | DM Sans 500 | 1.35 | 0 |
| Sub-nav | `--text-subnav` (new) | 15 | 15 | 15 | DM Sans 600 | 1.35 | 0 |
| Labels / kickers | `--text-kicker` | 13 | 14 | 14 | DM Sans 700, uppercase | 1.35 | 0.06em |
| Buttons | `--text-button` | 16 | 16 | 16 | DM Sans 600 | 1 | 0 |
| Author | `--text-author` (new; `--text-small` aliases it) | 14 | 15 | 15 | DM Sans 600 | 1.35 | 0 |
| Date and caption | `--text-meta` (new) | 14 | 14 | 14 | DM Sans 400, `--color-meta` | 1.35 | 0 |
| Inputs | `--text-input` (new) | 16 | 16 | 16 | DM Sans 400 | 1.35 | 0 |
| Footer heading | `--text-footer-head` (new) | 16 | 17 | 18 | DM Sans 700 | 1.35 | 0 |
| Footer links | `--text-footer-link` (new) | 14 | 15 | 15 | DM Sans 400 | 1.35 | 0 |

## 3. Formatting rules

- **Headlines:**
  - weight 600–700, line-height 1.10–1.20, tracking −0.02 to −0.01em;
  - colour `--color-heading` (#000), left-aligned, `text-wrap: balance`;
  - an `<em>` in a headline is set in italic, not coloured.
- **Body:**
  - Source Serif 4 at 400, line-height 1.60;
  - paragraph spacing `--paragraph-space` (1.2em);
  - colour `--color-text` (#333), left-aligned, never justified;
  - `text-wrap: pretty`.
- **Measure:**
  - general text max `--measure` (35.97em = 68ch of Source Serif 4, within 60–75);
  - article column `--measure-article` (46.25rem = 740 px).
- **Nav:** DM Sans 500 at 16 px, `--color-nav`. The active item is `--color-nav-active` with a 2 px underline.
- **Labels:** DM Sans 700, uppercase, 0.06em. There is no decorative bar before the kicker.
- **Interface text:** base.css applies `--font-ui` to `button, input, select, textarea, label, legend, nav, small, figcaption, time, .cta, .skip-link, .kicker, .ui`. Components with UI-only text add themselves to that list or use `.ui`.
- **Numbers:** use the fonts' default figures. Tables of figures, if any ship, use `font-variant-numeric: tabular-nums`.

## 4. Mapping from the M2 type tokens

**Same token name, new value:** `--text-display`, `--text-h1`, `--text-h2`, `--text-h3`, `--text-dek`, `--text-lead`, `--text-body`, `--text-story`, `--text-small`, `--text-kicker`, `--text-button`, and every `--leading-*` and `--tracking-*`.

**Font tokens**
- `--font-heading` and `--font-body` both change from Montserrat/Inter to Source Serif 4.
- Components that used `--font-heading` for **interface** text (buttons, kickers, nav, labels, the ticker, the menu, step numbers in labels) switch to `--font-ui`. visual/assets/mockup.css lists every one, under "D21 component deltas" and in the 16 lines changed to `var(--font-ui)`.

## 5. What not to do

- Don't set reading text in DM Sans, or interface text in Source Serif 4.
- Don't use weights outside 400–700 for text. The variable range exists for optical tuning, not for new styles.
- Don't use letter-spacing on body text.
- Don't use all-caps beyond labels and kickers.
- Don't put text below 13 px: the smallest is the mobile label size.
- Don't use px font sizes in components. Use the tokens, so 200% zoom works.

## 6. Fallback metrics (no layout shift on swap)

Computed with fontTools from the font files against local Georgia and Arial: average advance width over a pangram plus digits, and hhea metrics.

| Fallback face | `src` | size-adjust | ascent-override | descent-override | line-gap-override |
|---|---|---|---|---|---|
| `Source Serif Fallback` | `local('Georgia')` | 106.9% | 96.9% | 31.3% | 0% |
| `DM Sans Fallback` | `local('Arial')` | 104.5% | 95% | 29.7% | 0% |
