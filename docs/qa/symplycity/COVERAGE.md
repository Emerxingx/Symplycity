# Coverage report (A2)

Architect owns `coverage-matrix.csv` rows. QA writes results. Regenerate with
`python -I docs/qa/symplycity/gen_matrix.py docs/qa/symplycity/coverage-matrix.csv [results.json]`.
Base: main `3230ee4`, open PRs #86 (`feat/0-nominate-redirect`) and #87 (`feat/0-r1-content-pages` `86514a5`).

## Sources reconciled
- `src/pages/` (17 files), `seo.ts` PAGES and NOINDEX_PAGES, `tests/fixtures/urls.json` (main and #87).
- Header and footer links in `src/lib/nav.ts`.
- Sitemap inputs in `src/pages/[sitemap].xml.ts`.
- Redirects in `src/lib/htaccess.ts` (main and #86), and the bridge host in `bridge/maplemeadows/public/_redirects`.
- CMS admin from `build:cms`, and `docs/design/ROUTE-INVENTORY.csv`.
- Every discovered surface has a row: a test, a blocker or an exclusion.

## Matrix shape
- **Every page state:** Chromium at 320, 390, 768, 1024, 1440 and 1920.
- **Critical journeys** (home, city home, both advertise pages, both thanks pages, /book/): also Firefox and WebKit at all six widths.
- **Redirects and machine routes:** a request row (curl), with no viewport.
- Statuses are exclusive (passed, failed, blocked, untested). Excluded rows are counted apart.

## URL coverage (finite URLs)
| Group | URLs | With rows | Tested |
|---|---|---|---|
| Pages on main | 11 (/, /maple-meadows/, /advertise/, /maple-meadows/advertise/, both thanks pages, /book/, /albion-life/, /about/, /contact/, 404) | 11 | see matrix |
| Pages on PR #87 | 3 (/about/standards/, /accessibility/, /become-a-publisher/ draft) | 3 | 0 |
| Pending, not built | 1 (/legal/privacy/) | 1 (blocked) | 0 |
| Redirects | 7 (http→https, apex→www, dotfile 404, folder without index 404, /nominate/, /nominate/?query, bridge host) | 7 | 0 |
| Machine and assets | 6 (version.json, robots.txt, sitemap.xml, /design-system/, /admin/, OG and favicon) | 6 | favicon only |
| Dynamic: /{city}/book/ | 0 known URLs (no publisher has a booking_url) | template row, blocked | 0 |

## Template coverage
| Template | Representative URL | Content cases | Status |
|---|---|---|---|
| home, city-home, advertise-national, advertise-city, lead-thanks, book, publication, about, contact, 404 | in matrix | coded pages: states, not content cases | untested, except where results show |
| cms-page | /about/standards/ (normal) | sparse, long, missing | **blocked:** no fixture content (A3) |
| book-city | none | n/a | **blocked:** needs a fixture city with booking_url |
| city-home with two cities | none | n/a | **blocked:** needs a two-city fixture build (unit-tested in #82) |
| shell (header, footer, menu, banner) | every page | menu-open and banner-paused states on home and city | footer links **failed** (DEF-ARCH-2) |

## Round 2 (UI/UX review of f11994e, Dec 15)
- **Expected values fixed:**
  - Home: "Read the stories" link plus the Book a call button, per ux-spec 01 row 1 ("Find your magazine" was the national multi-city wording).
  - City home: Nominate a story is the main action (01 row 2), and Book a call is the header button.
- **Roles:**
  - reader added on the advertise and thanks pages;
  - publisher-prospect added on /about/ and /contact/;
  - cms-editor rows: the login page at 320 and 1440, and the signed-in preview (blocked on an authorized account).
- **Journeys:** reader, advertiser (to validation, and submit, which is blocked on Avi), publisher (blocked on D4) and nominate. Each runs on 3 engines at 390 and 1440.
- **States added:**
  - /advertise/: the no-match path;
  - (the HQ / Other thanks is /advertise/thanks/ itself; no separate variant row);
  - both advertise pages: client validation and send-error;
  - /book/: script not ready;
  - home and city: reduced motion;
  - the 5 shells: forced colours, 200% and 400% zoom, keyboard at 1440 and 390 (the manual ones go under E2).
- **Surfaces:**
  - /links/ is scheduled as R1 item 6 (orchestrator, Dec 15) and untested until built;
  - story, guide and partner pages, and digital editions, are excluded (R2).
- **D7 guards:** D7-01, 03, 04, 08, 09, 10, 11 and 13. D7-09 **failed**: the 404's "Nominate a story" links /contact/.

## Defects recorded (code reading, Dec 15)
- **DEF-ARCH-1 (web-dev, PR #87):** published CMS pages never reach `sitemap.xml`. Its input is only PAGES plus booking cities.
- **D7-09 (web-dev):** `src/pages/404.astro:17` links "Nominate a story" to /contact/, while every other Nominate link goes to /maple-meadows/#nominate.
- **DEF-ARCH-2 (web-dev, PR #87):** the footer has no link to /about/standards/ or /accessibility/ (ux-spec 01 internal links).

## Exclusions
These rows are excluded, each with its reason in the matrix:
- the advertiser portal and the publisher portal;
- search, events, directories and Trusted Advisors, newsletter, reader accounts and sign-in, comments;
- the lead email (plain text);
- /legal/terms/ and /security/ (R2).

## Rendered pass (architect, main 3230ee4 = 40e5edb pages, Chromium, Dec 15)
- **How:** the production-style build was served on :4331, and each page was loaded in an iframe at each width. Inputs and evidence are in `architect-results.json`, merged with the gen_matrix.py results argument.
- **What was checked, across 11 pages at 320, 390, 768, 1024, 1440 and 1920 (plus 360 and 1280 for the D21 font sizes):**
  - horizontal overflow and clipped headings;
  - one h1;
  - text contrast;
  - control height of 44 px or more;
  - webfont loading;
  - 6,121 D21 role assertions.

  The menu was checked open at 320, 390 and 768.
- **Clean everywhere:** no overflow, no contrast failure, no control under 44 px, no clipped heading, and both webfonts loaded.
- **Failures:**
  - **Thanks-page kicker:** "Advertise" is #333, and the role expects #BC0000. `.kicker` in base.css:255 sets no colour. Both thanks pages fail at all widths; owner web-dev.
  - **brand-tagline:** the lede on / and /about/ shows the tagline with no red Y. DEF-WEB-1; ruled in BRAND-GUIDELINES §4 (display lines only), fixed in PR #90.
- **Spec note, not a product defect:** d21-expected-values `button_primary` (`.btn--primary, .cta`) also matches the approved variants: the white primary on #111, and `.cta.secondary` (transparent and white-outlined on #111, white and black-outlined on light). The selector needs scoping by the designer.
- **Not covered:**
  - /advertise/ refill;
  - the city advertise Book-by gate;
  - /book/ pre-click network, which stays untested here and is QA's e2e;
  - Firefox and WebKit;
  - every state other than default and menu.

## Launch scope (Dec 16 gate, LAUNCH-PLAN-DEC16 section 0)
- **Every launch page is now in all three engines at all six widths.** That covers the original 11 pages plus /about/standards/, /accessibility/, /links/ and /legal/privacy/. Before this, the non-critical pages and CMS pages had Chromium rows only.
- **Accessibility rows now cover every launch page.** Each page gets forced colours, 200% zoom, 400% reflow and keyboard at 390 and 1440. Before this, only the five main page layouts had them.
- **31 rows are excluded by name, with the reason in their notes, applied after the results merge:**
  - publisher-* (6);
  - j-publisher-* (6);
  - citybook-* (2);
  - cms-login, cms-login-*, cms-preview-* (4);
  - bridge (1);
  - the earlier excl-* rows (12).
- **Denominator: 730 in scope** (after the Dec 15 review: 27 not-applicable state rows excluded; book-calendly-live added). By test method: CI 618 (the 18 /book/ calendar rows are CI with a stubbed frame), manual 71 (70 a11y + book-calendly-live on staging), staging curl 9, blocked 32. The table below is the original 756 split:

  | Method | Rows | What |
  |---|---|---|
  | CI e2e (Playwright, chromium/firefox/webkit) | 627 | page states × widths × engines (layout, contrast, tap size, h1, D21 roles, state behaviour), journeys (in-site legs), D7 guards, links noindex, brand-tagline, footer links, sitemap, og, favicon, design-system |
  | Manual / rendered (UI/UX + QA, E2) | 88 | 70 a11y rows (forced colours, zoom 200/400, keyboard) across 14 pages; 18 /book/ "calendar loaded" rows (loads Calendly, so not in CI) |
  | Staging curl (release-eng smoke) | 9 | canonical http and apex, dotfile, dir listing, /nominate/ and its query, robots, sitemap, version |
  | Blocked | 32 | privacy (18, Avi D6); lead submit journeys (6) and lead POST (1), both on Avi's staging lead (D2); CMS fixture states (6); two-city fixture (1) |
