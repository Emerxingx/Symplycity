# Reference-to-component map (B2 business study, B3 map)

**Owner:** UI/UX agent (business patterns, IA, actions). **Co-owner:** visual designer (type and colour roles; B1).
**Reviewers:** architect (routing, roles, component boundaries), web-dev (testability).
**Revision:** r3, Dec 15, 2026, written against main `3230ee4`; r2 architect review, r3 designer review. **Status:** draft for Checkpoint B, not yet agreed.

Best Version Media (BVM, bestversionmedia.com) and N2 Company (N2, n2co.com) are **structural references only**
(directive §1). Nothing here copies their colours, typefaces, copy, logos, imagery, stats or testimonials. Type and
colour roles come from the D21 Broadsheet tokens (`src/styles/tokens.css`, `docs/design/DESIGN-SYSTEM.md`,
`docs/design/d21-expected-values.json`).

## 0. How this was observed, and what was not

| Method | Date | Viewport | Status |
| --- | --- | --- | --- |
| Server-side fetch of the public HTML (converted to text), 7 pages | 2026-12-15, about 18:15 PT | none (markup only) | **observed** |
| Rendered pages in a browser at 1440 and 390, with screenshots | — | 1440, 390 | **unobserved (blocked)** |

**Why rendered checks are blocked:** the team rule allows a browser only when CPU is under 60% and more than 1.5 GB is
free. At 18:00 and 18:30 PT the laptop read 100% CPU with 0.66 and 0.79 GB free. Until it drops, these are
**unobserved**: visual position, sticky behaviour, mobile menu, breakpoints, JS-rendered content (BVM's publication
locator, N2's popup forms), live validation messages and the last safe step of each form. The screenshot column below
says "pending" for each. They go in `docs/qa/symplycity/screenshots/reference/` (reference screenshots stay out of the
public site and are never served).

**Consent:** no page was opened in a browser, so no cookie banner was answered. When the rendered pass runs, it declines
every non-essential category (BVM's markup offers a "reject non-essential" choice; N2's banner was not observed).

**Never done:** no form submitted, no sign-in, no account, nothing accepted.

## 1. B2 observations

Screenshot paths are where the rendered pass will save them. "HTML" means it was read from the markup and its visual
position is not confirmed.

### 1.1 Best Version Media

| ID | URL | Viewport | Screenshot | Observed behaviour | SymplyCity component |
| --- | --- | --- | --- | --- | --- |
| BVM-01 | bestversionmedia.com/ | HTML | pending `bvm-home--1440.png`, `--390.png` | Flat top nav of 4 items: find your publication (a home-page anchor), services (goes to the advertise page; the label does not name advertising), become a publisher, submit content. One extra "advertise" link sits outside the list. No dropdowns in the markup. | `SiteHeader` / `PRIMARY_NAV` |
| BVM-02 | bestversionmedia.com/ | HTML | pending | No advertiser or publisher sign-in in the header. A secondary row has About, Blog, FAQ, Contact and a "Dashboard" link to a separate host. Phones only in the footer. | `SiteHeader` (no sign-in exists here: correct) |
| BVM-03 | bestversionmedia.com/ | HTML | pending | Home sections: hero with one CTA to the advertise page → intro → 3 feature cards → stats band → wall of about 20 covers (not linked) → FAQ that routes each visitor type (business, would-be publisher, community submitter, general) → two-card split "advertise / start a publication" → footer → general contact form. | Home (`index.astro`); footer `cta-band` |
| BVM-04 | bestversionmedia.com/#find-your-publication | HTML | pending | "Find your publication" is a home-page anchor, 1 click from any page. Its widget did not appear in the markup (likely JS): search, list, map or ZIP input is **unobserved**. | `CityLocator` |
| BVM-05 | bestversionmedia.com/advertise-with-us/ | HTML | pending | Advertise page opens with the lead form directly under the hero (no CTA needed to reach it). Then trust strip, split text, 3 service cards, stats, testimonials, a 3-step process ending in a CTA that anchors back to the form, cover wall, 7-item FAQ, the advertise/publication split, footer. | `/advertise/` section order |
| BVM-06 | bestversionmedia.com/advertise-with-us/ | HTML | pending | Advertiser form: name, email, phone, business name, **postal code** (all marked required by asterisk), optional "how did you hear" select, submit "Submit Form". No consent checkbox seen. `required`/`pattern` attributes and live error messages **unobserved**. The postal code is what routes the lead to the local publisher (their FAQ says so). | `LeadForm` |
| BVM-07 | bestversionmedia.com/become-a-publisher/ | HTML | pending | Publisher page also opens with its own form under the hero, with different fields from the advertiser form: name, email, phone, state/province select, position select, optional resume upload. It reads as a job application. Then what the role is, benefits (with an earnings claim), testimonials, traits, a 3-step process, covers, FAQ. | `/become-a-publisher/` (CMS page) |
| BVM-08 | all three pages | HTML | pending | The two paths are separated by nav item, URL and form, and cross-linked at the end of every page by a two-card split. | footer `cta-band`; `/advertise/` end cross-link |
| BVM-09 | all three pages | HTML | pending | A general contact form sits after the footer on every page, with a "I am a…" select (reader, local business, job applicant, other) and a terms checkbox. | `/contact/` (no form; phone, email, book) |
| BVM-10 | all pages | HTML | pending | Cookie banner markup has accept all, reject non-essential, and settings. Sticky CTA: **unobserved**. | n/a (SymplyCity sets no non-essential cookies) |

### 1.2 N2 Company

| ID | URL | Viewport | Screenshot | Observed behaviour | SymplyCity component |
| --- | --- | --- | --- | --- | --- |
| N2-01 | n2co.com/ | HTML | pending `n2-home--1440.png`, `--390.png` | Flat top nav of 5 (about, brands, advertise, philanthropy, articles) plus one header button for the owner (franchise) path. The mobile list adds careers, awards, press and testimonials. No sign-in, no phone. | `SiteHeader` |
| N2-02 | n2co.com/ | HTML | pending | Home sections: hero with an owner CTA → split card (brands / advertise) → philosophy → owner card → brands card → stats → why us → awards → **brand card grid**, each card going to a separate brand site → owner testimonials → model explainer → FAQ → lead form → end band (owner / brands). The owner path dominates. | Home |
| N2-03 | n2co.com/advertise/ | HTML | pending | Advertise page: hero CTA opens a **popup form** → audience cards, one per magazine brand, each linking to that brand's locations list on another site → digital services → print pitch → process → testimonials → inline form → FAQ → final CTA (popup). | `/advertise/` |
| N2-04 | n2co.com/advertise/ | HTML | pending | Choosing a publication: by **audience** first (which magazine brand), then by place on the brand's own locations list. 2 clicks from home, and the second leaves n2co.com. No search, state list or map on n2co.com. | `CityLocator` |
| N2-05 | n2co.com/, /advertise/, /n2-magazine-brands/ | HTML | pending | One shared lead form: name, email, phone (required), company (optional), and a required "services" select whose options are advertise or become a franchise owner. No location field. Consent and submit label **unobserved**. | `LeadForm` (contrast) |
| N2-06 | n2co.com/franchise/ | HTML | pending | Owner page: hero CTA anchors to the form on the same page; the same anchor is repeated 5 times down the page. Form: first and last name, email, phone, **ZIP**, LinkedIn, product interest select, how-heard select. Advertising is not offered on this form. | `/become-a-publisher/` |
| N2-07 | most CTAs | HTML | pending | Many CTAs are popup triggers (`#elementor-action…` links), not links to a page or an anchor. Keyboard and focus handling of the popup: **unobserved**. | none (SymplyCity uses no modals) |
| N2-08 | footer | HTML | pending | Footer: company column (incl. FAQ that points to the franchise page and a media-kit PDF), legal row, social icons. | `SiteFooter` |

### 1.3 Pattern summary and the choice for SymplyCity

| Question | BVM | N2 | SymplyCity choice | Why (fewest ambiguous choices) |
| --- | --- | --- | --- | --- |
| How are the advertise and publisher paths separated? | Separate nav items, pages and forms; cross-linked at the end of every page | Advertise in the nav, owner as a header button; the home/advertise form makes the visitor pick a service | **BVM:** separate pages and separate forms; no "which service?" select | The page already knows the intent. A select asks every advertiser a question that only a would-be publisher needs, and lets a lead land in the wrong queue. |
| Where does the publisher path sit? | Top nav | Header button (dominant) | **Footer + an end cross-link on `/advertise/` and `/about/`**, not the top nav | SymplyCity's audiences, in order, are readers, local businesses, then would-be publishers. A 6th top-nav item would crowd the reader items and sit beside Advertise, inviting the wrong click. BVM's and N2's home pages are sales sites; ours leads with stories (ux-spec 01 §1.1). |
| How does a visitor choose a publication? | Home-page locator (contents unobserved) | Audience brand first, then a locations list on another site | **Place only:** `CityLocator` on `/advertise/` lists launched cities as plain links, plus "Not in your city yet? Tell us" | SymplyCity has one magazine type, so N2's audience step would be an empty choice. A list of links works without JS and is one click. |
| Where is the advertiser enquiry? | Inline form right under the hero | Popup from the hero CTA, plus an inline form lower down | **BVM:** inline form in the hero; later CTAs anchor to `#lead-form` | No modal: no focus trap to get wrong, no JS needed, and the form is in the page order for keyboard and screen-reader users. |
| What does the form ask? | Name, email, phone, business, postal code; optional "how heard" | Name, email, phone, company, service | **BVM-like:** name, business, email, phone, postal/ZIP, city, optional message, consent unticked (CASL) | Postal/ZIP routes to the right publisher (D20). No "how heard" (marketing data we don't need) and no service select (see row 1). |
| Publisher enquiry | Its own application form | Its own form | **No form yet:** "Talk to us about publishing" → book or email (D4, 4 facts from Avi) | No form channel is approved for publishers; a form would also imply a hiring process that isn't decided. Recorded as a gap, not built. |
| Section order (advertise) | form → proof → services → stats → testimonials → steps → covers → FAQ → split | popup → brands → services → process → testimonials → form → FAQ | **form → locator → what you get → how it works → our magazines → rates "Ask us" → FAQ → closing CTA → publisher cross-link** | Their stats, testimonials and award strips are left out: SymplyCity has none that are sourced (rule: never invent). |
| Navigation depth | 1 level, flat | 1 level, flat (mobile adds items) | **1 level, flat**; header 5 items + Book a call; same destinations in the mobile menu | Both references agree; no dropdowns means nothing hides behind hover. |
| Sign-in links | Separate dashboard link | none | **none** | No advertiser or publisher portal exists (D3, D5 excluded). Nothing to distinguish. |
| Reader content on commercial pages | Submit-content path in the nav | none | Stories, Magazines and Nominate stay in the header on every page, and the footer "Know a story?" card stays on Advertise | Directive §1: keep reader access to stories alongside the commercial paths. |

## 2. B3 map, per page family

Type roles use the D21 role names; colour roles use the semantic tokens. "Primary action" is the one red primary
button the page leads with; everything else is secondary or a text link.

### 2.1 Shared shell (every family)

| Part | Layout | Type roles | Colour roles |
| --- | --- | --- | --- |
| Header | Wordmark (+ city line in city context) left; nav right: Stories, Magazines, Nominate, Advertise, About; primary "Book a call". < 1024: wordmark + `<details>` Menu; the panel holds Book a call, the 5 items, then Contact, phone, email | nav and menu-panel links (incl. Contact, phone, email): DM Sans 500 16 (DC-12); button: DM Sans 600 `--text-button` 16, min-height `--target-min` 44 | nav text `--color-nav`; hover keeps `--color-nav` with a 2 px `--color-brand` underline at 0.35em; current: `--color-nav-active` text + the same underline + `aria-current` (DC-13); button `--color-action` with `--color-on-action`, hover `--color-action-hover`; `--color-rule` bottom border; `--color-focus` ring |
| Footer | CTA pair (Know a story? / Local business?) on white, then the #111 band: brand, Read, For businesses, About, Contact columns; legal line | headings DM Sans 700 `--text-footer-head` (16/17/18), tracking 0; links DM Sans | `--color-bg-inverse`, `--color-text-inverse`, `--color-text-inverse-muted` legal, `--color-focus-inverse` |
| Skip link | first focusable element, to `main#main` | DM Sans 600 | `--color-bg` ground, `--color-text` text, `--color-focus` ring |

### 2.2 Families

| Family (routes) | Layout | Navigation path | Primary action | Type roles | Colour roles | Deviation from the references, and why |
| --- | --- | --- | --- | --- | --- | --- |
| **Home** `/` | H1 + lede; stories section first; then Know a story?; Local business?; contact | Entry. To stories: header Stories or the in-text link (1 click) | Read the stories (link) for readers; "Book a Founding Partner call" for businesses | H1 `--text-display` (38/52/64) serif 700; lede `--text-dek`; H2 serif; body `--text-body` serif | `--color-heading`, `--color-text`, `--color-link`; one `--color-action` button | Both references open with a sales hero and stats. We open with stories (ux-spec 01 §1.1) and show no stats (none sourced). |
| **City home** `/maple-meadows/` | H1 city name; stories grid; how we tell stories; `#nominate`; advertise band | Home → Stories (1) | Nominate a story | as Home; card titles `--text-card` serif 700; kicker DM Sans 700 caps red | cards: `--color-rule` border, black on hover; a linked card draws a `--color-focus` outline at `--focus-width` and offset when its title link has `:focus-visible`; kicker `--color-brand` off inverse grounds (main has a defect here: `.kicker` sets no colour, so it renders #333; designer logging it for web-dev) | Neither reference has a reader city home on its corporate site (BVM local sites not studied). Pattern follows Broadsheet city editions (B1). |
| **Story** `/maple-meadows/stories/{slug}/` (R2; CMS pages today) | Breadcrumb; H1; byline/date; column `--measure-article` (46.25rem = 740 px), running text max `--measure` (35.97em = 68ch); related (3); nominate | Home → Stories → story (2) | Read next / Nominate | H1 `--text-h1` (32/38/42) serif; body `--text-body` serif; byline and date DM Sans `--color-meta`; caption DM Sans `--text-meta` 14 `--color-meta` | `--color-meta` for metadata (never `#A7A8AB` on white) | No reference equivalent. Partner stories carry the paid label (`--color-paid-bg`). |
| **National advertise** `/advertise/` | Inverse hero with inline `LeadForm`; `CityLocator`; what you get; how it works; our magazines; rates "Ask us"; FAQ; closing `CtaBand`; publisher cross-link | Any page → header Advertise (1) | **Send** (the hero form); then "Find your magazine" → city page | H1 serif on #111; form labels DM Sans 600; inputs 16 px | hero `--color-bg-inverse`; primary button on #111 `--color-action-inverse` (white) with `--color-on-action-inverse`, hover `--color-action-inverse-hover`; the form card remapped to light tokens; control edges `--color-border` (5.02:1, never `--color-rule`); `--color-error` (#900000) | BVM order kept (form first). Stats, testimonials, award logos left out (none sourced). The CTA order (Find your magazine primary, Book a call secondary) is the architect's D21 ruling. |
| **City advertise** `/{city}/advertise/` | Inverse hero with Book a call + `LeadForm` (city preset); the local magazine; one business per category; rates "Ask us"; where we started; key dates; clearly labelled; FAQ; other cities; `CtaBand` | `/advertise/` → locator → city (2), or city home → advertise band (2) | **Book a call** (with the city's publisher, D22) | as national | as national | N2 sends visitors off-site for locations; we keep the city page on our site with its own publisher. |
| **Book** `/book/`, `/{city}/book/` | H1; 3 lines on the call; "Show the calendar" (D24 click-to-load); new-tab link; phone/email fallback. Footer CTA pair hidden | Header Book a call (1) from any page | Show the calendar | H1 serif; body serif; button DM Sans | `--color-action`; the Calendly frame keeps its own chrome | No reference equivalent (both use forms). |
| **Become a publisher** `/become-a-publisher/` (draft, D4) | Hero; what a publisher does (3 cards); who we're looking for; standards; inverse `CtaBand` "Talk to us about publishing" | Footer (1); `/advertise/` end cross-link (2); `/about/` (2) | Talk to us about publishing | as Home | `CtaBand` tone inverse: primary `--color-action-inverse`, hover `--color-action-inverse-hover` | Both references put the publisher path in the header and use an application form with earnings claims. We use neither: see §1.3. Blocked on Avi's 4 facts. |
| **About** `/about/`, `/about/standards/` | H1; what SymplyCity is; how we tell stories; team; get in touch | Header About (1); standards from About and the footer (2) | Contact (link) | as Home | as Home | No reference About pages studied (out of scope of B2). |
| **Contact** `/contact/` | H1; phone and email; Book a call; share a story | Footer Contact; mobile menu (1) | Book a call | as Home | as Home | BVM's general form with an "I am a…" select is not copied: the page lists the three channels instead (no form channel approved). |
| **Legal** `/accessibility/`, `/legal/privacy/` (privacy blocked on Avi) | Single article column | Footer legal line (1) | none | body serif at article measure | `--color-text`, `--color-link` | none |
| **404** | H1; lede; a plain list of links (home, latest edition, nominate, …) | any bad URL | none (text links only) | as Home | as Home | none. One inconsistency: its "Nominate a story" goes to `/contact/`, the header's to `/maple-meadows/#nominate` (D7-09) |
| **Thanks** `/advertise/thanks/`, `/{city}/advertise/thanks/` (noindex) | H1 confirmation; what happens next; Book a call + Find your magazine | after the lead form | Book a call | as Home | `--color-success` only as an icon/edge, text stays `--color-text`; kicker `--color-brand` (same main defect as City home) | Neither reference's confirmation was observed (no submission). |

### 2.3 Responsive behaviour (all families)

- One flat nav level at every width; the < 1024 menu holds exactly the header destinations plus Contact, phone and
  email (no destination is desktop-only or mobile-only).
- Forms are one column below 768 px; fields keep their DOM order at every width (no CSS reordering).
- No sticky bars (D7-13: the city-advertise bar is dropped from ux-spec 01 §3.2), so nothing covers a focused element.
- Cards: 1 column < 768, 2 at 768–1023, 3 at ≥ 1024.

## 3. Open items for Checkpoint B

| # | Item | Who decides |
| --- | --- | --- |
| 1 | Rendered pass at 1440 and 390 with screenshots and the last safe step of each form (B2 rows marked pending) | UI/UX, when load allows |
| 2 | Agree type and colour roles in §2 against B1 | designer: **AGREE** with 9 corrections, applied in r3. B1 gaps (Brisbane/Perth/Adelaide, hover, tablet) change no role: comparison pending only |
| 3 | Publisher path in the footer and cross-links, not the top nav (§1.3 row 2) | architect: **AGREE** (Dec 15) |
| 4 | In city context, header and footer Advertise go to the city's advertise page (D7-03) | architect: **AGREE** (Dec 15) |
| 5 | Component boundaries and testability of each D7 item | architect: routing and roles fine; web-dev: **AGREE** (all feasible in tests/e2e; 3 tests tightened in d7 r3) |

The concrete changes for web-dev, with acceptance tests, are in [`d7-ia-spec.md`](d7-ia-spec.md).
