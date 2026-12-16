# Brand guidelines (D21)

**Status:** drafted by the visual designer with the architect. Naming in running copy is the content writer's call, per §1.

## 1. Name

- **Official name: SymplyCity.com.** Use it exactly so in visible branding (wordmark, header, footer), page titles, OG data and the Organization schema `name`.
- **Plain "SymplyCity":** only where grammar needs a plain noun ("a SymplyCity magazine"). The writer decides each case and records it in the copy deck.
- **City magazine titles: "SymplyCity: {City}"**, for example "SymplyCity: Maple Meadows": a colon with no space before it, and no ".com". Each city magazine is one title under the SymplyCity family (Avi, 15 Dec 2026). The site and brand-level name stays "SymplyCity.com". Retired as a magazine title: "SymplyCity : Maple Meadows" (space before the colon) and "SymplyCity.com Maple Meadows". The second stays correct as the city header link name (§2).
- **Technical identifiers don't change:** repo name, keys, paths, CMS ids, CSS class names.
- **Centralised:** brand name, tagline and site URL come from one place (`src/config/site.ts`, as T2), never a string in a component.

## 2. Wordmark

**Lettering:**
- "SymplyCity.com" in Source Serif 4 Bold (700);
- tracking −0.01em, kerned by the font's own kerning (HarfBuzz);
- outlined to paths, so the SVG needs no font at runtime.

**Colour:**
- lettering `#000`;
- **all three lowercase "y"s in `#BC0000`** (S**y**mpl**y**Cit**y**);
- ".com" in `#000`.

| File | Use |
|---|---|
| `public/brand/symplycity-wordmark.svg` | default, on white or #F5F5F5 |
| `public/brand/symplycity-wordmark-inverse.svg` | on #111 and any dark ground: **all white**. The red "y"s would be 2.82:1 on #111, under the 3:1 D21 requires, so they turn white. |
| `public/brand/symplycity-wordmark-black.svg` | one-colour black: print, fax, emboss, anywhere red can't reproduce |

**Proportions and size:**
- aspect 6.60 : 1;
- minimum height 16 px on screen (about 106 px wide);
- header 24 px tall (mobile) and 32 px (≥ 1024 px);
- footer 32 px.

**Clear space:** the height of the "S" on every side.

**Accessible name:**
- as a link, the `<a>` carries `aria-label="SymplyCity.com, home"`, or `"SymplyCity.com Maple Meadows, home"` on city pages, and the `<img>` is `alt=""`. The name follows what the header visibly shows, the wordmark plus the city line (WCAG 2.5.3; D23). The magazine title "SymplyCity: {City}" (§1) is for copy, titles and schema, not this link;
- standing alone, the `<img>` has `alt="SymplyCity.com"`.

**Never:**
- recolour the "y"s on a dark ground;
- add effects or outline it;
- set it in live text instead of the SVG;
- put it on a photo without a solid #FFF or #111 plate.

## 3. Header lockup

- **City pages:** wordmark plus the city name ("Maple Meadows") in DM Sans 600 at `--text-subnav`, after a 1 px `--color-rule` divider. The P13 rule stands: city context comes from page data.
- **National pages:** the wordmark alone.
- **The seal is not in the header** (§5).

## 4. Tagline

**Text:** "Your City. Your Community. Your Story."

**Treatment:**
- Source Serif 4 SemiBold (600);
- **the initial "Y" of each "Your" in `#BC0000`**, everything else `#000`;
- on #111, all white (`symplycity-tagline-inverse.svg`).

| File | Use |
|---|---|
| `public/brand/symplycity-tagline.svg` | light grounds (aspect 15.84 : 1) |
| `public/brand/symplycity-tagline-inverse.svg` | #111 grounds |

**As live text** (in a hero, for example): `<span class="tagline">` with each "Y" wrapped in `<span class="tagline-y">`, which sets `color: var(--color-brand)` on light grounds only. The class is kebab-case to pass the repo's stylelint selector rule. Colour only that class, never every span inside `.tagline`. Screen readers read it as plain text.

### Brand letters in running text (designer ruling, 15 Dec 2026)

Avi's directive §1 reads: "On light backgrounds use black lettering with the three lowercase y characters and each initial Y in Your highlighted in #BC0000." Ruling on where that applies:

- **Red letters: only where a mark stands as a mark.** That covers the wordmark and lockup artwork (§2, §5), and the tagline when it is its own display line. That includes the tagline artwork, or live text set as above: a hero line, a lede that is only the tagline, an OG card title, or a video end card.
- **One colour everywhere else.** "SymplyCity.com", "SymplyCity: {City}" and the tagline stay one colour inside a sentence, page `<title>`, meta description, alt text, `aria-label`, link text, button, caption or body copy. Colouring letters inside prose breaks reading rhythm, and the name is exact either way. "Lettering" in the directive describes the mark.
- **A display line that contains the tagline:** only the tagline's three "Y"s are red. Example: the home hero `{site.title}. {site.tagline}`. The name before it is not the wordmark, so its "y"s stay `#000`.
- **Not the tagline:** `partner_promise` ("Your City. Your Business. Your Story.") and other "Your …" lines stay one colour.
- **Dark grounds:** all white, as in §2 and §4.

If Avi wants the red letters wider than this, change this rule, not the components.

### Warm Ivory and Champagne Gold (designer ruling, 15 Dec 2026)

The reels directive §9 suggests Warm Ivory `#FAF8F4` and Champagne Gold `#C6A66B`, "only where compatible with approved brand assets".

- **Champagne Gold `#C6A66B`: not compatible.** Avi retired gold on 15 Dec 2026 (§5: the seal's gold became `#BC0000`). No approved asset uses gold, and gold beside the red "y"s would make two accent colours where D21 has one. Don't use it for type, rules, end cards, thumbnails or overlays.
- **Warm Ivory `#FAF8F4`: not a brand colour.** The wordmark and tagline files are approved on white and `#F5F5F5` (§2), and D21's surfaces are `#FFFFFF`, `#FAFAFA` and `#F5F5F5`. End cards, thumbnails and overlay plates use those. A warm colour grade on footage is a grading choice for the media producer, not a brand surface, and the marks never sit on an ivory plate.

## 5. The seal and medallion (Avi's round logo)

- **Avi decided (15 Dec 2026): the seal's gold becomes the brand red #BC0000.** The ink, lens and white colours are unchanged. Gold is retired, and D18's "gold only inside the logo" rule is superseded by D21. The gold file is kept as `brand/symplycity-seal-gold-original.svg`, for history only.
- **Files:** derived by `brand/build-marks.py` from the red seal, with geometry copied, not redrawn:
  - `symplycity-seal.svg` (full seal);
  - `symplycity-mark.svg` (medallion, 48 px and up);
  - `-mark-32.svg` (24–40 px);
  - `-mark-16.svg` (16 px);
  - `-seal-ink.svg` and `-seal-white.svg` (one colour);
  - `-mark-ink.svg` and `-mark-white.svg`.
- **Lockup with medallion:** `symplycity-lockup.svg` and `-lockup-inverse.svg` (aspect 6.24 : 1). They are built by `D21/brand/build-lockup.py` from the medallion and the wordmark. The medallion is 1.35 × the wordmark's height, with a gap of 0.35 × the medallion's height. It sits on its own white disc, so it works on #111 too.
- **Lockup without medallion:** the wordmark alone (§2).
- **Where each goes:**
  - header: the wordmark alone, plus the P13 city line;
  - footer: the inverse lockup with medallion;
  - About, print and magazine: the lockup with medallion.
- **The full seal (`symplycity-seal.svg`, `-seal-ink.svg`, `-seal-white.svg`) is legacy, not for D21 use:** its lens emblems keep the old seal's navy and blue. If Avi wants the seal back, it is redrawn in D21 colours first (orchestrator, 15 Dec 2026).
- **16 px check:** the red medallion (`mark-16`) reads clearly at 16 px on white and on #202124 browser chrome (`D21/brand/brand-sheet.png`).

## 6. Favicon

**Decision proposed: the red medallion is the favicon.** It replaces both the earlier gold seal-mark set and the "Sy" master drafted before Avi's decision. The "Sy" master stays in the files as an alternate only.

| Size | Source |
|---|---|
| `favicon.svg` and the ICO's 16 px frame | `symplycity-mark-16.svg` (the architect's Dec 14 ruling: browsers draw the SVG at 16 px in the tab) |
| ICO 32 px frame | `symplycity-mark-32.svg` |
| ICO 48 px frame, 180 px apple-touch (opaque white) | `symplycity-mark.svg` |
| 512 px manifest icon | deferred until web-dev adds a web manifest |

The media producer derives the PNG and ICO set.

## 7. OG cards

**Template, D21:**
- 1200 × 630, white ground (or #111 for the "action" variant);
- the default wordmark at top left;
- kicker in DM Sans 700 uppercase red (white on #111);
- title in Source Serif 4 700 at 64 px, black (white on #111), up to 3 lines;
- subline in DM Sans 500, `#595959` (#A7A8AB on #111);
- a 1 px `#E2E2E2` rule above the subline;
- no stripes, gradients or seal.

The copy is unchanged from copy-deck v3.3. The media producer re-renders the 12 launch cards from `visual/src/og.py`.

## 8. Lead email

Re-theme only:
- `#FFF` ground and `#000` headings;
- `#333` body, links `#BC0000`;
- the wordmark as a hosted PNG (2× of the default SVG, 422 × 64) with `alt="SymplyCity.com"`;
- system font stacks: Georgia for the serif, Arial for the sans. Email clients can't load our fonts.
