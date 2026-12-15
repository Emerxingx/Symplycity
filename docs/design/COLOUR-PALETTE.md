# Colour palette (D21)

**Status:** proposed by the visual designer (D21 lead) for the architect's approval. The values are Avi's (D21 §1) and are authoritative; this file maps them onto our tokens and proves every pair.

**Source of truth:** `src/styles/tokens.css`. A colour that is not in that file does not ship. `tests/unit/tokens.test.ts` should assert every row of §3.

## 1. Palette

**Primary**

| Name | Hex | Primitive token |
|---|---|---|
| Black | #000000 | `--black` |
| Editorial charcoal | #333333 | `--charcoal-800` |
| Brand red | #BC0000 | `--red-700` |
| Dark red (hover) | #900000 | `--red-900` |
| White | #FFFFFF | `--white` |

**Secondary**

| Name | Hex | Primitive token |
|---|---|---|
| Secondary text | #595959 | `--grey-650` |
| Muted text | #6F6F6F | `--grey-550` |
| Neutral silver | #A7A8AB | `--silver-400` (**never text**) |
| Light grey | #F5F5F5 | `--grey-100` |
| Off-white | #FAFAFA | `--grey-50` |
| Border grey | #E2E2E2 | `--grey-200` |
| Footer black | #111111 | `--black-900` |

**Functional (not brand, kept for forms only)**

| Name | Hex | Primitive token |
|---|---|---|
| Success green | #1E6B4A | `--success-700` (6.45:1; form success messages only) |

**Removed by D21:**
- red-600 #CF1F2E, red-800;
- navy-900, gold-400;
- mm-red-700;
- ink-900, ink-600;
- line-400, line-200;
- paper-50, paid-50, inverse-muted;
- every `--night-*` primitive (see D21a in DESIGN-SYSTEM.md §7).

## 2. Semantic tokens (what components use)

| Token | Value | Role |
|---|---|---|
| `--color-bg` | #FFFFFF | page and article background |
| `--color-bg-alt` | #F5F5F5 | alternate band, hero band |
| `--color-surface-raised` | #FFFFFF | cards and forms (ruled, no shadow) |
| `--color-bg-inverse` | #111111 | footer, running banner, inverse bands |
| `--color-heading` (new) | #000000 | h1–h4, card titles |
| `--color-text` | #333333 | body text |
| `--color-text-muted` | #595959 | secondary text, ledes on alt bands |
| `--color-meta` (new) | #6F6F6F | dates, captions, bylines, counts |
| `--color-text-inverse` | #FFFFFF | text on #111 |
| `--color-text-inverse-muted` | #A7A8AB | secondary text on #111 only (7.94:1) |
| `--color-brand` | #BC0000 | kickers, small accents |
| `--color-link` / `--color-link-hover` (new) | #BC0000 / #900000 | links |
| `--color-nav` / `--color-nav-active` (new) | #000000 / #BC0000 | navigation |
| `--color-action` / `--color-action-hover` | #BC0000 / #900000 | primary button |
| `--color-on-action` | #FFFFFF | primary button label |
| `--color-action-inverse` / `-hover` / `--color-on-action-inverse` (new) | #FFFFFF / #E2E2E2 / #111111 | primary button on #111 |
| `--color-secondary-bg` / `--color-secondary-border` (new) | #FFFFFF / #000000 | secondary button |
| `--color-border` | #6F6F6F | form control edges (must reach 3:1) |
| `--color-rule` | #E2E2E2 | dividers only, never a control edge |
| `--color-decor` (new) | #A7A8AB | decoration only |
| `--color-focus` / `--color-focus-inverse` | #BC0000 / #FFFFFF | focus ring on light / on #111 |
| `--color-paid-bg` / `--color-paid-text` | #F5F5F5 / #000000 | paid-content label |
| `--color-success` / `--color-error` | #1E6B4A / #900000 | form states (always with text and an icon) |
| `--city-accent` | = `--color-brand` | every city uses the brand red; `City.colourway` no longer changes the UI |

## 3. Contrast (WCAG 2.2 AA), computed with the WCAG relative-luminance formula

| Use | Foreground | Background | Ratio | Needs | Result |
|---|---|---|---|---|---|
| Headline | `--color-heading` #000000 | `--color-bg` #FFFFFF | 21.00:1 | 4.5:1 (text) | PASS |
| Body text | `--color-text` #333333 | `--color-bg` #FFFFFF | 12.63:1 | 4.5:1 (text) | PASS |
| Body text on alt band | `--color-text` #333333 | `--color-bg-alt` #F5F5F5 | 11.59:1 | 4.5:1 (text) | PASS |
| Secondary text | `--color-text-muted` #595959 | `--color-bg` #FFFFFF | 7.00:1 | 4.5:1 (text) | PASS |
| Secondary text on alt band | `--color-text-muted` #595959 | `--color-bg-alt` #F5F5F5 | 6.42:1 | 4.5:1 (text) | PASS |
| Metadata (date, caption, byline) | `--color-meta` #6F6F6F | `--color-bg` #FFFFFF | 5.02:1 | 4.5:1 (text) | PASS |
| Metadata on alt band | `--color-meta` #6F6F6F | `--color-bg-alt` #F5F5F5 | 4.61:1 | 4.5:1 (text) | PASS |
| Metadata on off-white | `--color-meta` #6F6F6F | `#FAFAFA` #FAFAFA | 4.81:1 | 4.5:1 (text) | PASS |
| Link, kicker, nav active | `--color-link` #BC0000 | `--color-bg` #FFFFFF | 6.69:1 | 4.5:1 (text) | PASS |
| Link on alt band | `--color-link` #BC0000 | `--color-bg-alt` #F5F5F5 | 6.14:1 | 4.5:1 (text) | PASS |
| Link hover | `--color-link-hover` #900000 | `--color-bg` #FFFFFF | 9.61:1 | 4.5:1 (text) | PASS |
| Navigation | `--color-nav` #000000 | `--color-bg` #FFFFFF | 21.00:1 | 4.5:1 (text) | PASS |
| Primary button text | `--color-on-action` #FFFFFF | `--color-action` #BC0000 | 6.69:1 | 4.5:1 (text) | PASS |
| Primary button hover | `--color-on-action` #FFFFFF | `--color-action-hover` #900000 | 9.61:1 | 4.5:1 (text) | PASS |
| Secondary button text | `--color-heading` #000000 | `--color-secondary-bg` #FFFFFF | 21.00:1 | 4.5:1 (text) | PASS |
| Secondary button border | `--color-secondary-border` #000000 | `--color-bg` #FFFFFF | 21.00:1 | 3:1 (non-text) | PASS |
| Form control border | `--color-border` #6F6F6F | `--color-bg` #FFFFFF | 5.02:1 | 3:1 (non-text) | PASS |
| Focus ring | `--color-focus` #BC0000 | `--color-bg` #FFFFFF | 6.69:1 | 3:1 (non-text) | PASS |
| Focus ring on alt band | `--color-focus` #BC0000 | `--color-bg-alt` #F5F5F5 | 6.14:1 | 3:1 (non-text) | PASS |
| Footer and inverse text | `--color-text-inverse` #FFFFFF | `--color-bg-inverse` #111111 | 18.88:1 | 4.5:1 (text) | PASS |
| Inverse secondary text | `--color-text-inverse-muted` #A7A8AB | `--color-bg-inverse` #111111 | 7.94:1 | 4.5:1 (text) | PASS |
| Focus ring on #111 | `--color-focus-inverse` #FFFFFF | `--color-bg-inverse` #111111 | 18.88:1 | 3:1 (non-text) | PASS |
| Primary button on #111 (label) | `--color-on-action-inverse` #111111 | `--color-action-inverse` #FFFFFF | 18.88:1 | 4.5:1 (text) | PASS |
| Primary button on #111, hover | `--color-on-action-inverse` #111111 | `--color-action-inverse-hover` #E2E2E2 | 14.58:1 | 4.5:1 (text) | PASS |
| Primary button fill vs #111 ground | `--color-action-inverse` #FFFFFF | `--color-bg-inverse` #111111 | 18.88:1 | 3:1 (non-text) | PASS |
| Inverse secondary hover fill text | `--color-text-inverse` #FFFFFF | `--charcoal-800` #333333 | 12.63:1 | 4.5:1 (text) | PASS |
| Paid label | `--color-paid-text` #000000 | `--color-paid-bg` #F5F5F5 | 19.26:1 | 4.5:1 (text) | PASS |
| Error text | `--color-error` #900000 | `--color-bg` #FFFFFF | 9.61:1 | 4.5:1 (text) | PASS |
| Success text | `--color-success` #1E6B4A | `--color-bg` #FFFFFF | 6.45:1 | 4.5:1 (text) | PASS |
| Divider (decorative) | `--color-rule` #E2E2E2 | `--color-bg` #FFFFFF | 1.30:1 | none | decorative, no requirement |
| Neutral silver (decorative only) | `--color-decor` #A7A8AB | `--color-bg` #FFFFFF | 2.38:1 | none | never used as text |
| Wordmark "y" red | `#BC0000` #BC0000 | `white` #FFFFFF | 6.69:1 | 3:1 (logo) | PASS |
| Wordmark "y" red on #111 | `#BC0000` #BC0000 | `#111` #111111 | 2.82:1 | 3:1 (logo) | FAIL, so not used |

**Rules that follow from the table**

1. **#A7A8AB is never text on white or light grounds** (2.38:1). On #111 it is the muted text colour (7.94:1). #6F6F6F is never used on #111 (3.76:1).
2. **Red text is never on #111.** It reaches only 2.82:1. On inverse grounds, accents use `--color-text-inverse-muted`, and the wordmark's inverse version is all white.
3. **#E2E2E2 is never a control edge.** It reaches 1.30:1. Inputs use `--color-border` (#6F6F6F, 5.02:1).
4. **#6F6F6F on #F5F5F5 passes, but narrowly** (4.61:1). Don't put meta text on any tint darker than #F5F5F5.
5. **Primary button on #111:** never red. It is a white fill (`--color-action-inverse`) with a #111 label (`--color-on-action-inverse`, 18.88:1), and it hovers to #E2E2E2 (14.58:1). The secondary stays a white outline. Red on #111 appears only on the NEW EDITION pill (white on #BC0000, 6.69:1). Raised cards on an inverse band (the lead form, for example) are light surfaces and keep the red primary.
6. **Link hover keeps the underline.** #BC0000 against #900000 is only 1.44:1, so the hover state is never colour alone.
7. **Focus ring:** 2 px #BC0000 with a 2 px white offset on light grounds; white on #111.
8. **Colour is never the only signal.** Errors carry text and an icon, links carry an underline, and the active nav item carries a 2 px underline as well as red.

## 4. Balance

About 75% white and neutral, 20% black and charcoal type, and 5% red (D21 §1).

Red appears in:
- kickers;
- links;
- the primary button;
- the active nav item;
- the wordmark's "y"s and the tagline's "Y"s.

Nowhere else: no red bands, tints or gradients.
