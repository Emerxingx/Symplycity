# Broadsheet reference analysis (D21, phase 2)

**Owner:** visual designer. **Measured:** 15 Dec 2026, in the Claude desktop built-in browser (Chromium engine), using `getComputedStyle` and the site's own CSS custom properties. The device pixel ratio was 1.5, so a 1 px hairline reports as 0.667 px.

**Purpose:** Broadsheet is a visual benchmark only (D21 §0). Nothing here is copied: no code, text, images or font files. Their typefaces (Savoy, Brown, P22 Underground, Garamond Premier Pro, More Gothic) are proprietary and **not used**. SymplyCity uses Source Serif 4 and DM Sans (OFL, self-hosted).

**Rule:** every value below was read from the live page. Anything not measured is listed in §9 as **not verified**, and no value is inferred.

## 1. Pages sampled

| Page | URL | Viewport | What it covered |
|---|---|---|---|
| Home (city chooser) | `/` | 382 × pane height | fonts loaded, colour tokens, chooser cards, footer |
| City edition | `/melbourne` | 1440 × 900 | header, utility links, category nav, section headers, card meta, footer, grids, rules, radii, shadows |
| City edition, mobile | `/sydney` | 390 × 844 | mobile header, icon buttons, nav row, section headers |
| Article | `/melbourne/food-and-drink/article/dominican-hill-opens-preston-market` | 1440 × 900 | breadcrumb, H1, body text, in-text links, byline, header height |
| Listing | `/melbourne/search/things-to-do` | 390 × 844 | event card: date, description, image |

Brisbane, Perth and Adelaide were not measured separately (§9).

## 2. Colour (from their CSS custom properties, `--v2-*`)

| Role (their token) | Value | Notes |
|---|---|---|
| ink black | `#000` | headlines, nav, primary button surface |
| ink soft black | `#222` | inverse surface, strong keyline |
| ink mid | `#6f6f6f` | secondary text, metadata (5.02:1 on white) |
| ink light | `#c8c8c8` | subtle keylines; **also their focus ring** (1.67:1 on white: fails WCAG 1.4.11) |
| paper white | `#fff` | page |
| paper cream | `#f9f7f6` | raised surface |
| paper hover / pressed | `#f1eeed` / `#e8e4e2` | secondary button states |
| accent red | `#bc0000` | Subscribe button, accent button |
| accent red hover | `#9e0000` | token only; hover not observed (§9) |
| accent red pressed | `maroon` (`#800000`) | token only |
| raised elevation | `0 2px 2px 0 #0000001a` | token; no shadow was in use on the measured pages |

**Computed text colour:** body and headings compute to `lab(2.75 0 0)`, a near-black (about `#090909`).

**Hairline colours in use on `/melbourne`:** `#000`, `#222`, `#c8c8c8`, `#cfcfcf`, `#e6e6e6`, `#c0c0c0` and `#a7a8ab`.

**Breadcrumb on the article:** `#a7a8ab` at 11 px. That is 2.38:1, which fails WCAG 1.4.3. D21 forbids that colour for text.

## 3. Typography

**Families**

| Use | Family | Where measured |
|---|---|---|
| Interface, sans | Brown (`--font-sans: brown, Futura, Helvetica, Arial`) | body default, card meta, byline, breadcrumb, event date |
| Utility labels | P22 Underground | utility links, category nav, footer links, buttons, labels |
| Editorial serif | Savoy (`--font-serif: savoy, Garamond, Georgia, Times`) | article H1 and body, section headers, listing descriptions |
| Chooser serif | Garamond Premier Pro | home chooser headlines, footer statement |
| Display | More Gothic Bold | "The Hot List" and its list labels |

**Font files loaded on the article:**
- Brown 500;
- Savoy 500, 700 and 500 italic;
- P22 Underground 400, 500 and 600;
- Garamond Premier Pro 400.

**Measured styles** (size / line-height, weight, letter-spacing)

| Element | Desktop 1440 | Mobile 382–390 |
|---|---|---|
| Section header H2 ("FOOD & DRINK") | Savoy 48.83 / 58.60 px (1.2), 400, uppercase | 39.06 / 52.07 px, 400, uppercase |
| Display H2 ("The Hot List") | More Gothic 76.29 / 76.29 px (1.0) | same |
| List label H3 | More Gothic 22 / 33 px | same |
| Article H1 | Savoy 39.06 / 46 px, 400 | not measured |
| Article body | Savoy 20 / 28 px (1.4), 400; column 600 px; paragraph gap 16 px | not measured |
| Chooser lead headline | not measured | Garamond 38 / 38 px (1.0), 400, −0.76 px (−0.02em) |
| Chooser card headline H3 | not measured | Garamond 20 / 24 px (1.2), 400, −0.2 px (−0.01em) |
| Chooser excerpt | not measured | Garamond 16 / 24 px, −0.01em |
| Category label | not measured | P22 12 / 18 px, 500, 0.72 px (**0.06em**), uppercase, `#6f6f6f` |
| Utility links (Menu, Newsletters, Log in) | P22 13 / 13 px, 500, 0.78 px (0.06em), uppercase, `#000` | icon buttons 44 × 44 |
| Category nav | P22 12.99 / 15.98 px, 500, 0.78 px, uppercase | 0.66 px tracking, padding 0 14 px, scrolls sideways |
| Card meta ("Restaurant · Italian · $$$") | Brown 12.99 / 18.56 px, 400 | same |
| Byline | Brown 12.99 / 18.56 px, 500, uppercase, `#333`, underline offset 2 px | not measured |
| Breadcrumb | Brown 11.01 / 14.68 px, 400, `#a7a8ab` | not measured |
| Event date (listing) | not measured | Brown 11 / 14.68 px, 400, 1.1 px (0.1em), uppercase |
| Listing description | not measured | Savoy 16 / 24 px |
| Footer statement | Garamond 40 / 40 px, −0.8 px | not measured |
| Footer links | P22 13 / 16 px, 500, 0.78 px, uppercase | same |
| Copyright | P22 10 / 12 px, 500, `#6f6f6f` | not measured |

**Pattern:** headlines run at weight 400 in a high-contrast serif, set tight (1.0–1.2) with negative tracking. Labels and navigation are small uppercase sans with +0.06em tracking. Reading text is serif at 1.4–1.5.

## 4. Layout

**Max-widths in use (1440 viewport):** 1440, 1248 (article column set), 1232, 1200 and 1160 px.

**Article reading column:** 600 px. The H1 spans 1248 px.

**Grids at 1440:**
- 3 columns with 24 px gaps;
- 2 columns with 24 px gaps;
- inner stacks with 16, 8 and 6 px gaps.

**Header:**
- 131 px tall on `/melbourne` (utility row plus category row);
- 48 px tall on the article;
- `position: static` (not sticky) on the article;
- 81 px tall on mobile.

**Logo:** 250 × 26 px on mobile.

**Radii in use:**
- 0 on almost everything;
- 2, 3, 4 and 5 px on small controls;
- 8 and 20 px on chips;
- full pill on one control.

The Subscribe and Menu buttons use 4 px.

**Shadows:** none in use on the measured pages; all `box-shadow` values computed transparent.

## 5. Buttons and links

**Subscribe (accent):**
- white on `#bc0000`, 6.69:1;
- P22 13 px, 500, uppercase, 0.06em;
- padding 4 × 12 px, radius 4 px, height 28 px.

At 28 px this is below our 44 px minimum.

**Utility buttons:** transparent, black text, padding 4 × 8 px, radius 4 px.

**In-text article links:**
- same colour as the body (near-black), with no colour change;
- underlined with a 1 px bottom border in the text colour.

**Primary button token:** black surface, with soft-black hover (token only).

## 6. Footer

- White background, not dark.
- A large serif statement, then uppercase city links and a small grey copyright line.

D21 differs here on purpose: Avi specified a `#111111` footer with white text.

## 7. What SymplyCity takes from it (principles, not values)

1. **Restraint:** about 75% white and neutral, black type, and red used only for the primary action and accents. This matches D21 §1.
2. **Serif headlines, tight leading, slight negative tracking.** D21 sets them at weight 600–700 rather than Broadsheet's 400, because Source Serif 4 at 400 is lighter than Savoy and loses presence at card sizes.
3. **Small uppercase sans labels with 0.06em tracking.** This is measured directly and adopted as `--tracking-kicker: 0.06em`.
4. **Hairline rules instead of shadows or cards with lift.** Hence `--shadow-card: none` and `--color-rule: #e2e2e2`.
5. **A serif reading column near 600–740 px.** D21 sets the article width at 740 px (`--measure-article`).
6. **A red accent button with white text.**

## 8. Where SymplyCity deliberately does better (accessibility)

| Broadsheet | Measured | SymplyCity (D21) |
|---|---|---|
| Focus ring `#c8c8c8` | 1.67:1 on white | `#bc0000`, 2 px with a 2 px white offset, 6.69:1 (`#fff` on `#111`, 18.88:1) |
| Breadcrumb `#a7a8ab` text | 2.38:1 | `#a7a8ab` is never text; muted text is `#595959` (7.00:1) or `#6f6f6f` (5.02:1) |
| Utility buttons 28 px tall | below 44 px | every control is at least 44 × 44 (`--target-min`) |
| 10–11 px text (copyright, breadcrumb, dates) | small | 13 px minimum (labels on mobile); 14 px for dates and captions |
| In-text links in body colour, 1 px border | colour alone doesn't separate them | links in `#bc0000` with an underline (6.69:1) |

## 9. Not verified (do not cite these as Broadsheet values)

- **Brisbane, Perth and Adelaide editions:** not measured separately. Melbourne (1440) and Sydney (390) computed identical styles, but the others were not checked.
- **Hover, active and pressed states:** not observed interactively. Only their token values are known (red hover `#9e0000`, pressed `maroon`).
- **Focus rings:** only the token value (`#c8c8c8`) was read, not a rendered focused element.
- **Tablet widths (768–1024):** not measured.
- **Search field:** no search input was rendered on the listing page sampled.
- **Article extras:** captions, pull quotes, dates and in-article H2s were not present on the sampled article.
- **Dark mode:** none observed. No `prefers-color-scheme` behaviour was tested.
- **Body line length in characters:** not counted. Only the 600 px column width is known.
- **Font file licensing beyond "proprietary":** not relevant, since none are used.
