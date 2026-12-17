# SymplyCity.com design system (D21)

**Status:** proposed by the visual designer (D21 lead) for the architect's approval. The architect keeps ux-spec 04 in step once approved.

**Supersedes:** ux-spec 04 §2–3 (palette, type), D3/D4 (navy, gold accents), D18 (gold inside UI), and the Montserrat/Inter choice of M2 #36.

**Unchanged:**
- functionality, URLs, SEO and structured data (apart from the brand `name`, §5);
- content, CMS behaviour and security.

**Benchmark:** Broadsheet (see BROADSHEET-REFERENCE-ANALYSIS.md). It is a reference only; nothing is copied.

## 1. Files

| File | What |
|---|---|
| `src/styles/tokens.css` | every token (D21 version in the notes folder `D21/src/styles/tokens.css`) |
| `src/styles/base.css` | fonts, reset, element defaults, focus (D21 version beside it) |
| `src/assets/fonts/` | Source Serif 4 normal and italic, DM Sans, and their OFL texts |
| `public/brand/` | wordmark (3 variants), tagline (2), favicon master |
| COLOUR-PALETTE.md, TYPOGRAPHY-GUIDELINES.md, BRAND-GUIDELINES.md | the detail |
| `visual/` (notes folder) | every template re-themed, PNGs at 360, 768 and 1440 |

## 2. Principles

1. **Editorial first.** Serif headlines and reading text, with a quiet sans for the interface.
2. **Restraint:** 75% white and neutral, 20% black and charcoal type, 5% red. No gradients, shadows or decorative tints.
3. **Rules, not boxes.** 1 px `#E2E2E2` hairlines separate things. Cards have a 0–4 px radius and no lift.
4. **Accessible by default.** Every pair meets WCAG 2.2 AA, focus is always visible, every control is at least 44 × 44, and text survives 200% zoom.
5. **Token names are stable.** Components re-theme by inheritance. New needs get a new semantic token, never a raw value.

## 3. Layout

**Width**
- Max width 1400 px: `--container: 87.5rem`.
- Article column 740 px: `--measure-article`.
- General text measure 35.97em (= 68ch of Source Serif 4, 68 × 0.529em; em, not ch, so the column does not change when the web font replaces the fallback).

**Grid and spacing per breakpoint**

| Breakpoint | Grid | `--gutter` | `--page-margin` | `--section-y` |
|---|---|---|---|---|
| < 768 | 4 col | 16 | 16 | 40 → 56 |
| 768 – 1023 | 8 col | 20 | 24 | 56 → 80 |
| 1024 – 1439 | 12 col | 24 | 32 | 80 |
| ≥ 1440 | 12 col | 32 | 32 | 80 |

**Spacing scale:** 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96.
- Existing tokens: `--space-1` to `--space-9` (4, 8, 12, 16, 24, 32, 48, 64, 96).
- New tokens: `--space-4h` (20), `--space-6h` (40) and `--space-8h` (80).
- `--space-10` (128) is off-scale and deprecated: remove its uses, then the token.

**Shape and rules**
- Radii: `--radius-sm` 2 px (inputs, tags), `--radius-md` 4 px (buttons), `--radius-lg` 4 px (cards; was 16).
- Shadow: `--shadow-card: none`.
- Rules: `--rule-width: 1px`, colour `--color-rule`.

## 4. Components (deltas from M2/batch 1–3; full CSS in `visual/assets/mockup.css`, "D21 component deltas")

| Component | D21 |
|---|---|
| Header | white, wordmark lockup (BRAND §3); nav DM Sans 500 16 px black; active item red with a 2 px underline; "Book a call" primary button |
| Edition announcement (EditionAnnouncement) | Light, static, in Discover our magazines under the heading: red uppercase label, black serif title, hairline rules, underlined links; no black or red band, no motion (replaced the black running banner, Dec 17) |
| Hero | `--color-bg-alt` band or white; serif display headline at 700; lede in serif `--text-dek` |
| Kicker | DM Sans 700, uppercase, 0.06em, red; **no decorative bar** |
| Buttons | primary: #BC0000, white label, hover #900000, radius 4. Secondary: white, black 2 px border, black label, hover #F5F5F5. On #111: the primary is a white fill with a #111 label, hovering to #E2E2E2, and the secondary is transparent with a white border and label, hovering to #333. Red on #111 does not appear |
| Advertise CTA order (architect, D21 final) | national /advertise/: "Find your magazine" is the primary, routing to the city publisher (03 P4a), and "Book a call" (HQ) is the secondary fallback. On /{city}/advertise/ the order flips: "Book a call" is the primary |
| Cards | white, 1 px `--color-rule` border, radius 4, no shadow, **no coloured top stripe**; hover turns the border black; titles in serif at `--text-card` |
| Cover tiles | as cards; month label is the kicker style |
| Forms | DM Sans labels at 600, inputs 16 px with a #6F6F6F border, radius 2, focus ring 2 px #BC0000 with a 2 px white offset (white on #111); errors #900000 with text and an icon |
| Inverse bands | #111, white headings and text, #A7A8AB secondary text, links white and underlined, white focus ring |
| Footer | #111, inverse wordmark and tagline, DM Sans headings 700 and links, legal line #A7A8AB |
| OG cards | BRAND §7 |
| City colourway | no longer changes the UI (`--city-accent` = brand red). `City.colourway` stays in the CMS schema, unused by the theme |

## 5. Brand centralisation (PR T2)

- `src/config/site.ts` exports `SITE_NAME = 'SymplyCity.com'`, `SITE_TAGLINE`, `SITE_URL` (from env) and `ORG_NAME`.
- Every title template, OG `og:site_name`, and the Organization and WebSite schema `name` read `SITE_NAME`.
- A `Wordmark.astro` component (`variant: 'default' | 'inverse' | 'black'`, `city?: string`, `href`) renders the SVG `<img>` with the accessible name rules in BRAND §2.
- A `Tagline.astro` component handles the live-text treatment.
- Any `SymplyCity` string literal left in a component fails lint (a new rule, or a `G`-gate).

## 6. Implementation plan

**PR T1: theme tokens, fonts, base** (web-dev). Token names stay stable, so components inherit.
1. Replace `src/styles/tokens.css` and `src/styles/base.css` with the D21 versions. Diff them against main: the names are a superset.
2. Add the 3 woff2 files and 2 OFL texts to `src/assets/fonts/`. Remove the Montserrat and Inter files, and pin the two `@fontsource-variable/*` packages in devDependencies as the provenance record.
3. Update `tests/unit/tokens.test.ts` to the pairs in COLOUR-PALETTE.md §3. Remove the dark-mode pairs (D21a).
4. Update `stylelint.config.js` only if it names the old primitives.
5. **Done when** build, lint and types are green; the token test asserts every §3 row; and nothing references `--night-*`, `--navy-900`, `--gold-400` or `--red-600`.

**PR T2: brand** (web-dev with the writer).
1. `site.ts`, `Wordmark.astro`, `Tagline.astro` (§5).
2. Add `public/brand/*.svg`. The favicon set comes from the media producer.
3. Swap the header lockup and footer brand for the components, keeping P13's city-context logic.
4. **Done when** no hard-coded brand strings remain and the schema `name` is "SymplyCity.com" (QA checks with a dist grep).

**Phase 7 (M3 and pages rebase onto T1 and T2):**
- apply "D21 component deltas" from `visual/assets/mockup.css` component by component;
- switch interface text to `--font-ui`;
- adopt the new type tokens (`--text-card*`, `--text-cover`, `--text-meta` and others).

## 7. D21a: dark mode (**decided by the architect: dropped for v1**)

**Proposal:** remove dark mode.
- Set `color-scheme: light` (done in the D21 tokens and base).
- Remove the `prefers-color-scheme: dark` block, the `--night-*` primitives, and the dark harness and renders.

**Why:**
1. Avi's brief defines one light palette with a 75/20/5 balance and a #111 footer. A derived dark theme would be our invention, and every value would need his sign-off.
2. The benchmark has no dark mode (BROADSHEET §9).
3. The red can't carry text on dark grounds: #BC0000 on #111 is 2.82:1. A dark theme needs a new, lighter red, which is a new brand colour.
4. It halves the visual and contrast test matrix before launch. The system follows the OS setting only, so nothing user-facing is lost beyond the dark preference itself.

**If the architect keeps it instead:**
- derive it from the palette: ground #111, raised #1A1A1A (new), text #FAFAFA, muted #E2E2E2, rules #333;
- links and action need a new red of at least 4.5:1 on #111, roughly #FF5A5A, which requires Avi's approval;
- the focus ring is white.

**Record the decision as D21a either way.**

## 8. Departures and open questions

| # | Item | Status |
|---|---|---|
| D21-1 | No display font (TYPOGRAPHY §1) | **approved (D21a)** |
| D21-2 | Headline weight 600–700 (Broadsheet uses 400) | within Avi's range; proposed |
| D21-3 | `--space-10` (128) off-scale, deprecated | proposed |
| D21-4 | Success green #1E6B4A kept as a functional colour | proposed |
| D21-5 | Error colour is dark red #900000, so it reads differently from links | proposed |
| D21-6 | Seal gold → red? | **Avi** |
| D21-7 | Dark mode (D21a) | **approved: dropped for v1**; P10 superseded |
| D21-8 | Favicon "Sy" replaces the seal-mark favicon | proposed; media producer derives sizes |
