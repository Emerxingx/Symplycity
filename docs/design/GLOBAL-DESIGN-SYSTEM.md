# Global design system: layout, type and media standards

Applies to every page, template and future city. Issued by the owner's global design directive of Dec 16, 2026.
It adds layout rules to the existing system: colour and type detail stay in `DESIGN-SYSTEM.md`,
`COLOUR-PALETTE.md` and `TYPOGRAPHY-GUIDELINES.md`. The single source of values is `src/styles/tokens.css`.
Live showcase (development only): `/design-system/`.

## 1. Spacing scale

| Directive step | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| px | 4 | 8 | 12 | 16 | 24 | 32 | 40 | 48 | 64 | 80 | 96 | 128 |
| token | `--space-1` | `-2` | `-3` | `-4` | `-5` | `-6` | `-6h` | `-7` | `-8` | `-8h` | `-9` | `-10` |

Token names predate this table and are kept. Semantic tokens: `--space-component` (24), `--space-heading` (16),
`--gutter` (16 → 32), `--page-margin` (16 mobile, 24 tablet, 40 desktop). No `px` spacing in components.

## 2. Section rhythm (padding per side)

| Token | Range | Use |
|---|---|---|
| `--space-section-compact` | 20 → 40 | closely related strips |
| `--section-y` | 28 → 64 | every ordinary section (`.hc-section`, `.pg-section`, `.block`, footer pair) |
| `--space-section-feature` | 40 → 96 | a major editorial transition |

A heading block has no bottom padding: it belongs to the block that follows. No spacer elements. One
call-to-action section per intent on a page; the footer pair is left off pages that already carry it.

## 3. Grid and containers

Content width `--container` (1400 px) with `--page-margin` outside it. Header, headings, text columns, cards and
footer start on the same left edge. Text columns keep the reading measure (`--measure`) but are not centred on
their own. Desktop compositions use 12 columns; below 64em sections stack or use 2 to 3 columns.

## 4. Type

The approved pairing only (Source Serif 4, DM Sans), self-hosted. Sizes come from `--text-*`: hero 38 → 64,
page 32 → 42, section 28 → 36, card 20 → 22, body 16 → 18, meta and labels 13 → 14. Headings are weight 400.
Red Y in the wordmark stays; on photographs and black bands it takes the text colour.

## 5. Images and video

| Family | Ratio token |
|---|---|
| Story and article cards | `--ratio-editorial` 3:2 |
| Audience, commercial and feature panels | `--ratio-panel` 4:3 |
| Magazine covers | `--ratio-cover` 8.5:11, never cropped |
| Portraits | `--ratio-portrait` 4:5 |
| Video | `--ratio-video` 16:9 |

The lead story photo is the one exception: it takes the height of the two rows beside it.
Licensing: see `docs/media/README.md`. Unapproved media blocks a production build.

## 6. Components and links

Buttons: `.cta`, `.cta.secondary`, `.cta.cta-inverse`. Links: inline links stay red and underlined; "read on" and
archive links use `.link-editorial` (heading colour, red underline). Targets are at least 44 px.

| Component | File |
|---|---|
| Inner-page hero, backdrop, figure, draft banner, foundations | `src/components/page/` |
| Magazine showcase (grid up to 4 issues, scrolling rail above that or below 48em) | `src/components/home/MagazineRail.astro` |
| Homepage sections | `src/components/home/HomeConcept.astro` |
| CMS blocks | `src/components/blocks/` |
| Header, footer | `src/components/layout/` |

## 7. Enforcement

- `tests/e2e/layout.spec.ts`: overflow, grid edge, equal covers, aligned story rows.
- `node scripts/design/layout-audit.mjs`: the same plus section padding, blank bands and broken media at
  1920, 1440, 1280, 1024, 768, 390 and 320 px.
- Stylelint (tokens only), `page-audit.mjs` (axe, palette, fonts).

These catch objective faults. Visual quality still needs a person, and owner approval is separate.

## 8. Exceptions register

| Exception | Reason |
|---|---|
| No separate 8-column tablet and 4-column mobile grid utility | sections stack or use 2 to 3 columns; a second grid system would add nothing yet |
| Lead story photo ignores 3:2 on desktop | fills two rows beside the supporting cards |
| Concept A split hero photo bleeds to the right edge | intentional full-bleed; its text is on the grid |
| Portal, CMS and authentication interfaces | the real applications do not exist; static prototypes only |

## 9. Where the directive's document names live

GLOBAL-DESIGN-SYSTEM, SPACING-AND-LAYOUT, TYPOGRAPHY, IMAGE-AND-MEDIA, COMPONENT-INVENTORY and
DESIGN-EXCEPTIONS: this file (with the three documents above). PAGE-COVERAGE-MATRIX, VISUAL-COMPLIANCE,
VISUAL-REGRESSION and PRODUCTION-READINESS: the planning folder `C:\dev\symplycity-planning`.

## Corporate brand and magazine presentation (owner directive, Dec 16, 2026)

Permanent rules; city launches inherit them from data, with no per-city code.

- **Brand treatment:** the name is SymplyCity, the tagline "Your City. Your Community. Your Story." Both are live text (`BrandText`, `TaglineText`) in black with only the three Ys of the name and the three initial Ys of the tagline in the brand red (`--color-brand`). The corporate lockup (`BrandLockup.astro`: approved seal, name, tagline) is used by the masthead and the footer and only on light grounds. Never put black or navy brand lettering on a dark band; the footer has a light brand area above its dark link columns.
- **Masthead:** corporate only, no city or magazine name, no phone. Home is the first tab.
- **Publisher attribution** ("A SymplyCity publication by EmerXing Media.") is secondary text: about 13 px, regular weight, muted, in the footer legal block.
- **Magazine cards:** one component, `MagazineCard.astro`, wording from `lib/editions.ts`. Top label (red): the communities covered, or the geography for an Annual City Edition. Then the publication's own title (never "SymplyCity: ..."), the edition line (month and year, or "Annual City Edition: [year]"), and one action. No "First Edition" labels. An upcoming annual edition shows its promotional cover, a "Coming soon" status and no Read action. Data lives in `home.json` `rail.editions` (`edition_type`: monthly, annual, historical).
- **Enforced by:** `tests/unit/brand-compliance.test.ts` and the dist audit's `[brand-y]`, `[tagline]` and phone rules.

## Spacing, density and footer (owner directive, Dec 17, 2026)

- Spacing uses the token scale only (4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96 px): `--space-1..9`, `--section-y` for major sections, `--space-section-compact` for short sections such as the engagement strip. No fixed-height or min-height boxes to create space.
- The engagement section ("Every community has a story.") is a compact two-column strip: heading and one line on the left, four bordered action links with an arrow on the right (`.hc-engage`). Links read as controls, never as large headings.
- **Footer:** one light, unified component. Brand lockup and four link columns (Explore, For businesses, About, Connect) share one grid; a hairline separates the legal row. Headings 13 px, links 14 px, attribution and legal 13 px. It links only to routes that exist in production (dev-only routes such as `/stories/` are filtered by `lib/nav.ts`). No unapproved social accounts, and no phone number.
- Review at 320, 390, 768, 1024, 1280, 1440 and 1920 px with screenshots, not tests alone.

## Spacing ownership and enforcement (owner directive, Dec 17, 2026)

- **One model.** The visible gap between two plain sections is the sum of their paddings plus the hairline, so `--section-y` is HALF the intended gap (16 px phone to 28 px desktop per side = 32 to 56 between sections). `--space-section-compact` (12 to 16) is for short strips. Filled bands (dark or tinted: `.pg-dark`, `.tone-inverse`, `.hc-advertise.tone`) and heroes own their inner padding with `--space-section-feature` (24 to 40). Sections never carry margins, and a section's first heading carries no top margin.
- Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96 px (`--space-*`). No competing system.
- **Measured, not assumed.** `npm run design:spacing` (scripts/design/spacing-audit.mjs) renders each route at 320, 390, 768, 1024, 1280, 1440 and 1920 px, measures the real gap between consecutive sections and the padding of bands, and appends the run (route, component, viewport, expected range, actual, result, git revision) to `docs/design/spacing-register.json`. Measured gaps include the leading of the first and last line. Run it against a static preview of `dist` (port 4323, stop it by pid afterwards): the dev server is too slow for it.
- Before the fix the audit found 56 of 69 measurements outside range (gaps of 128 to 176 px between sections on desktop); after it, 0 of 161.
- Justified exceptions: heroes and the featured-edition composition. Record any other exception in the register notes.

## Promotional covers for upcoming editions (owner directive, Dec 17, 2026)

- A promotional cover is full-bleed original photography at US Letter proportions (8.5 x 11, 2000 x 2588 px), never a white strip or a card-coloured edge. The SymplyCity lockup sits in an intentional white badge with safe margins, the masthead is the publication title in the editorial serif, and COMING SOON is always on the artwork and the card. It is never presented as the finished cover.
- `scripts/media/annual-promo.mjs` renders three compositions (a: centred badge and masthead, b: left-aligned masthead, c: framed) from the owner's photograph and the approved seal; `a` is delivered. Reuse the script for each new city's Annual City Edition.

## Social media and sharing (owner directive, Dec 17, 2026)

- **One source:** `src/data/social.json` (parsed by `src/lib/social.ts`). Each account has platform, https profile URL, display name, owner (corporate or publication), city, status, verified, order and source. Only `active` and `verified` accounts are shown or put in Organization `sameAs`; the schema rejects platform home pages, wrong hosts and unverified entries from display. No URL is typed anywhere else.
- **Follow us** is in the footer's Connect column (`FollowUs.astro`): static SVG marks (Simple Icons, CC0; LinkedIn drawn locally), 22 px glyph in a 44 x 44 target, black, red on hover and focus, `aria-label` "<name> (opens in a new tab)", `rel="noopener noreferrer"`. It renders nothing when no account is verified. A city page also shows "Follow <title>" for that city's own verified accounts, never under the corporate heading. Not in the masthead.
- **Sharing:** `ShareBar.astro` (Facebook, LinkedIn, WhatsApp, Email, plus Copy link and device Share when the browser supports them via `public/js/share.js`, 2 kB cap, announced politely). It shares the canonical URL. Instagram is a Follow link only. Used on edition pages and the Maple Meadows page; add it to story pages when they publish.
- **Adding an account:** append to `social.json` with `verified: true` once the owner has confirmed the profile; the footer, `sameAs` and tests follow automatically. Future cities add `owner: publication` and their `city` id.
- Not done yet: CMS editing of the file, per-city share graphics, and the "SymplyCity.com" share-card images (waiting on re-render).

## Homepage visual hierarchy and edition announcement (owner directive, Dec 17, 2026)

- **Order:** corporate brand, navigation, hero, magazine discovery, editorial content. Nothing sits above the masthead: the black "New edition" running strip (`EditionTicker`) is deleted site-wide, with its CSS and spacing, so the masthead starts at the top of every page. The hero's "Latest edition" side box is removed too (it duplicated the announcement); the hero video, poster, headline, tagline and calls to action are unchanged.
- **Announcement: removed (owner correction, Dec 17).** The Latest edition strip (and its light replacement in Discover our magazines) is deleted with its component, data helper and tests. It is not relocated and must not be restored by an audit or redesign. The showcase is the approved layout; each card links to its own edition (`edition_href`, else `href`), and the "Archive: Albion Life" link below the cards was removed by the owner (Dec 17); the footer's Magazine archive and /magazines/ carry it. A latest-edition marker, if ever needed, goes discreetly inside the relevant card without touching the cover or card size, and only with the owner's approval.
- **Navigation (owner directive SC-NAV-01, Dec 18, supersedes the Dec 17 hamburger rule):** five visible labels About | Home | Advertise | Publish | Services at every width; Home direct, the others native `<details>` dropdowns with the overview first. See "Primary navigation" below.
- **Masthead link name:** the lockup link has no aria-label; its name is the visible words plus a hidden ", home" (this fixed an axe label-content-name-mismatch).

## Owner-approved design baseline (owner directive, Dec 17, 2026)

The decisions, protected components and change procedure are in `docs/design/OWNER-APPROVED-DESIGN-BASELINE.md`. In short: the corporate masthead with the right-aligned hamburger Menu (visible "Menu" label, every width, never horizontal tabs) and the Discover our magazines showcase are approved baselines. They change only with the owner's approval; functional, accessibility, security and performance fixes are allowed if the look is preserved. `tests/e2e/visual-baseline.spec.ts` guards them.

## Magazine showcase modes: the marquee experiment (owner directive, Dec 17, 2026)

**Owner approved MODE B (the marquee) for production on Dec 17, 2026.** It began as an experiment; MODE A stays as the fallback. Three presentations share one card (`MagazineCard`), set in `src/lib/rail-mode.ts` (internal; no public control):
- **MODE A, static:** the approved grid. Never removed: the reversible fallback (set `RAIL_DEFAULT` to `'static'`).
- **MODE B, marquee:** the approved default, in every build. From 64 em, with motion welcome, the cards glide right to left at 15 px/s (configurable 10, 15, 25) through one aria-hidden, untabbable copy of the cards (`public/js/rail.js`), so the loop has no gap and screen readers hear each magazine once. It pauses on hover, keyboard focus, touch, an off-screen gallery and a hidden tab; the one control is a discreet round play/pause icon beside the heading (the visitor's own choice, never overridden); there are no Previous/Next arrows or text buttons (owner correction, Dec 17): arrow keys work on the list, a horizontal wheel or trackpad glides it, touch and pen can drag. The hero video's control is the same icon button, named Pause video / Play video. Below 64 em and with reduced motion it is the plain swipeable row with no movement. First frame equals the approved four-card composition.
- **MODE C, carousel:** the swipeable row, no movement.
Outside production, `/?rail=static|marquee|carousel` and `&speed=10|15|25` switch the preview (a production page ignores them; the marquee itself ships everywhere). Tests: `tests/e2e/marquee.spec.ts`; the visual baseline renders MODE A with `?rail=static`. `rail.js` cap in the dist audit is 12 kB for this experiment.

## Menu groups, View all magazines and keyboard pause (owner directive, Dec 17, 2026)

- **Menu:** the right-aligned hamburger Menu is unchanged; its panel is grouped (`menuGroups()` in `src/lib/nav.ts`): **Discover** (Home first, Our Communities, Our Magazines, Stories & Lifestyle outside production, Magazine Archive), **For businesses** (Advertise With Us, Become a Publisher), **About SymplyCity** (About Us, Editorial Standards, Contact Us, FAQs), then **Choose your community**, Book a call and the email. Three columns from 48 em. **Not built, so not listed:** Search, Advertiser login, Publisher login, Mission and Vision. They are added when the pages exist.
- **Rail:** a compact text link "View all magazines" (to /magazines/) sits beside the play/pause icon in the heading row, so every publication is reachable without waiting for the marquee. Keyboard focus into the rail pauses it until the visitor presses Resume (hover pause is transient). The "Archive: Albion Life" link under the cards was removed (owner, Dec 17).
- **Benchmarking** against broadsheet.com.au, bestversionmedia.com, n2co.com and citylifestyle.com: NOT yet done as rendered comparisons; recorded as open in the coordination status.

## Page families, shared sections and live preview (owner directives, Dec 17 2026)

- Pick the page family for the visitor's goal (see `PAGE-ARCHITECTURE-INVENTORY-2026-12-17.md`). Commercial and corporate pages use a photo `PageHero`, then structured sections in this order of preference: why or what, how it works, the four channels (`.pg-channels`, with live or planned status in `.pg-status`), real covers (`.pg-covers`), numbered steps (`.pg-cards`), FAQ, then one clear action or form.
- Shared classes live in `src/styles/page.css`. Lists in a grid must not inherit the global `li + li` margin: set `margin-top: 0` on grid items (this caused the misaligned channel columns).
- Dark bands (`.pg-dark`) use plain text lists, never the light card style (axe contrast).
- Photography: owned originals or approved covers only. `stock-preview` images are preview-only and must not appear on new compositions.
- Public text names British Columbia and Canada only. Postal fields say "Postal code" with a Canadian example.
- Forms: phone is mandatory and format-checked in the browser and on the server; nothing may say "sent" unless the handler stored or mailed the message. Production shows the email address until `api/enquiry.php` is tested on staging.
- Every finished visible change appears at `http://127.0.0.1:4322/` at the next checkpoint and is rendered at 1440, 820 and 390 (`RENDER_EVIDENCE=<folder> RENDER_PAGES=/a/ npx playwright test render-evidence`). Tests and documents do not close a visual requirement.


## Form design system (owner directive, Dec 18 2026; permanent)

Every public form is a `<form class="sc-form">` styled only by `src/styles/forms.css` and the `--form-*` tokens in `tokens.css`. Never restyle a form per page.

- Single column, at most 35 rem (560 px) wide; the page around it decides the composition (copy and a real magazine image beside it on desktop, stacked on phones). Pair two short fields on one row only inside the form's own container query (`.field-pair`), e.g. city and postal code.
- Controls 48 px high (never below 44), input text 16 px, labels 15 px, help text 14 px, label gap 6 px, field gap 18 px, radius 2 to 4 px, heading 28 to 36 px, padding 20 to 28 px.
- Persistent visible label for every control; "(optional)" marks optional fields; placeholders never replace labels; errors are text beside the field (and a summary after a failed send), never colour alone.
- Ask only what the first enquiry needs. Phone is the one required contact extra on the three public forms (owner decision, Dec 18, SC-PA-01D, which reverses the earlier same-day no-phone call): one visible "Phone" label, `type=tel`, `autocomplete=tel`, no helper paragraph, inline error only when invalid, area code required, pasted formatting accepted, normalised to +1XXXXXXXXXX or E.164 by `src/lib/phone.ts` and both PHP handlers. Email and Phone sit as a pair when the form is wide. Never collect featured residents' private details. Postal code is optional and only a routing aid.
- Primary action: every public message-submission form says exactly "Submit" (owner decision Dec 18, SC-FORM-14B; it replaces the earlier contextual labels). Search, filters, navigation and CMS administrative controls are not message submissions and keep their own labels.
- Never show success unless the server handled it. Preview and staging forms say so; production shows the email address when the handler is unavailable.
- Tests: `tests/e2e/forms.spec.ts` (sizes, labels, required marks, one required tel field, keyboard, 320 to 1920 px). Passing it is not visual approval.

## Visual regression enforcement (owner directive, Dec 18 2026; permanent)

Passing functional tests, a green build or HTTP 200 is never visual acceptance. Mark a page complete only after its actual render is inspected at 1440, 820 and 390 and the defects are fixed.

- **Root cause of the Dec 18 Advertise failure:** the shared page-architecture classes (`pg-section`, `pg-wrap`, `pg-covers`, `pg-channels`...) live in `src/styles/page.css`, which pages used to receive only by accident through `PageHero`, `Figure` or `HeroBackdrop`. Removing `HeroBackdrop` from /advertise/ silently removed the layout CSS (covers 1336 px wide, bullets, headings at the edge). `page.css` is now imported by `Base.astro` for every page. Never rely on a child component to import a stylesheet that the page itself uses.
- **Covers:** in a cover row they are at most 17.5 rem (280 px) wide, two across on phones, with their own proportions. Never full width.
- **Review widths (SC-VR-04):** 320, 390, 768, 1024, 1280, 1440, 1920 plus 1265, 1271 and 1272 (where four fixed 280 px slots first fail). Any omission needs a documented equivalent check.
- **Cover rows (SC-VR-02):** four fluid equal columns capped at 17.5 rem from 56em, a balanced 2x2 below, spread to the heading's edges; asserted by card top position (one row, or two rows of two), never by max width alone. `COVER_GRID_SIZES` and its unit test follow the same CSS.
- **Never put a `<script>` (or any non-content node) after a form inside a grid parent:** `.pg-split > :last-child` would select it and squeeze the form (SC-VR-01-PUB). Scripts live inside the form.
- **Gate:** `tests/e2e/layout-integrity.spec.ts` measures 13 routes (each must answer 200 with a main landmark and its expected components) at the review widths (overflow, form internal overflow, split children, `.pg-wrap` styled, no bullets on component lists, covers <= 280 px, headings off the edge, no image wider than the viewport). It was verified to fail when `page.css` is removed. Run it with `npx playwright test layout-integrity` after any CSS or component change, together with `visual-baseline` and `forms`.
- Baselines are never regenerated just to pass; a changed baseline needs the owner's visual review.

## Primary navigation (owner directive SC-NAV-28, Dec 19, 2026; supersedes SC-NAV-01)

- **What it is:** `<nav aria-label="Primary" id="site-nav">` listing the entries of `src/data/navigation.json` (`primary`; CMS: Menu and footer links): Magazines, Communities, Advertise, Publish, About, then Search and one red Contact action. Home is a phone-menu entry only (`mobile_only`); the logo links Home. Every label is an `<a class="pn-top">`; entries with secondary choices have a sibling `<button class="pn-more" aria-expanded aria-controls>` ("More from X") and a `ul.pn-panel`. No control sits inside another.
- **Behaviour:** buttons toggle on click, touch, Enter and Space; Tab follows source order into the panel; Escape closes and returns focus to the button; focus leaving or a click outside closes; one panel open at a time; hover opens nothing (`public/js/nav.js`). Below 76em a Menu button (`data-menu-toggle`, aria-expanded, aria-controls) opens the vertical panel; Escape and click-away close it and return focus. `public/js/js-flag.js` marks `html.js`; without JS the phone panel is open and secondary links list inline.
- **Layout:** from 76em (was 72em; the full row needs about 1214 px, Codex mast1538, Dec 20) one row, links never wrap; below it brand left, Search and Menu right, bar 72-84 px at 390, panel with 44 px targets. Home: bar fixed over the hero (no layout shift), transparent with a top scrim and a light backing for the lockup, solid and compact after scrolling (`data-compact`) or while the menu is open. Interior pages: solid, sticky from the start. `scroll-padding-top` keeps anchors and focus clear of the bar.
- **Links:** Advertise entries follow the page's city (`navAdvertiseHref`) except Find Your Magazine (national, `#find`); Book a Call follows `headerBookHref`. Draft routes carry `dev_only`. `nav.spec.ts` fetches every link and fragment.
- **Rule for future changes:** add or rename a link in the CMS data, not the template; one red action only.

