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

## Defects recorded (code reading, Dec 15)
- **DEF-ARCH-1 (web-dev, PR #87):** published CMS pages never reach `sitemap.xml`. Its input is only PAGES plus booking cities.
- **DEF-ARCH-2 (web-dev, PR #87):** the footer has no link to /about/standards/ or /accessibility/ (ux-spec 01 internal links).

## Exclusions
These rows are excluded, each with its reason in the matrix:
- the advertiser portal and the publisher portal;
- search, events, directories and Trusted Advisors, newsletter, reader accounts and sign-in, comments;
- the lead email (plain text);
- /legal/terms/ and /security/ (R2).
