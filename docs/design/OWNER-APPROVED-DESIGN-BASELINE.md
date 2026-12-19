# Owner-approved design baseline (Dec 17, 2026)

Authority: project owner. Status: permanent. It outranks an agent's or an audit's design preference.

> **Dec 19 amendment (owner directive SC-NAV-28) supersedes the Dec 18 note below: the masthead is Magazines, Communities, Advertise, Publish, About, Search and a red Contact action, with a Menu button below 72em; see GLOBAL-DESIGN-SYSTEM.md, Primary navigation.**
>
> **Dec 18 amendment (owner directive SC-NAV-01):** items 1 and 2 below (the hamburger Menu and its panel) are SUPERSEDED. The masthead now shows five visible labels, About | Home | Advertise | Publish | Services, with native-disclosure dropdowns (`SiteHeader.astro`, `src/lib/nav.ts` `primaryNav()`, `src/data/navigation.json`, `public/js/nav.js`). The logo, red Y, tagline, hero video and poster, magazine showcase, footer and brand identity are unchanged. "No horizontal navigation tabs" and "replace the Menu with tabs" no longer apply; there must be NO Menu tab or hamburger at any width. The old masthead and menu-open screenshots are retained unchanged but their tests are skipped until the owner approves new captures; behaviour is guarded by `tests/e2e/nav.spec.ts`.

## Protected

1. **Corporate masthead** (`SiteHeader.astro`, `BrandLockup.astro`): white, the approved seal, SymplyCity in the red-Y treatment and the tagline on the left; on the right the hamburger icon and the visible **Menu** label in the existing bordered button. Same at desktop, tablet and phone. **No horizontal navigation tabs.** Nothing above the masthead (the black edition strip is gone for good).
2. **Menu panel**: Home first, then Our Communities, Our Magazines, Stories & Lifestyle (not in production yet), Advertise With Us, Become a Publisher, About Us, Contact Us; a "Choose your community" list (from `cities`), Book a call and the contact email. Active page underlined; native `<details>`, Escape closes it and returns focus to the button (`public/js/menu.js`), clicking away closes it.
3. **Discover our magazines** (`MagazineRail.astro`, `MagazineCard.astro`, `home.css`): light neutral band, left serif heading, four equal columns on wide desktop, white bordered cover panels with uncropped covers, red uppercase geography, centred serif titles, secondary edition dates, Coming soon or edition actions (no archive link below; owner removal, Dec 17). The slow marquee (MODE B) is owner-approved for production (Dec 17); MODE A stays the reversible fallback and the guarded pixel baseline (`?rail=static`). Original covers are never edited, overlaid or replaced.
4. **No edition announcement** (owner correction, Dec 17): no Latest edition strip above the masthead and none inside the showcase. Not relocated, not to be restored. Cards link to their own edition pages; the "Archive: Albion Life" link under the cards was removed by the owner (Dec 17).
5. **Hero video and poster**: unchanged.

## Not allowed without the owner's approval

Restore any edition announcement; redesign the showcase, or restore the hamburger Menu or remove the five visible labels (SC-NAV-01); restore a strip above the masthead; change the showcase background, panels, title type or red identifiers; swap real covers for placeholders; add oversized decoration or animation.

## Allowed

Functional, accessibility, responsive, security and performance fixes that keep the look. Content updates through the CMS (a new edition or cover) with a reviewed baseline refresh.

## The guard

`tests/e2e/visual-baseline.spec.ts` compares the masthead, the open menu, the showcase heading and the card rail at 1440, 820 and 390 px with committed screenshots (`tests/e2e/visual-baseline.spec.ts-snapshots/`), and checks four equal cards and uncropped covers on a wide desktop. 
- A failure is a design change until proven otherwise. Look at the diff.
- An authorised content change: refresh with `npx playwright test visual-baseline --update-snapshots`, review the new images, and say so in the commit.
- A design change: stop and get the owner's approval first; then update this file and the snapshots together.
Snapshots were captured on Windows with Edge; another OS or browser needs its own set.

Reference renders from the day of approval: `C:\dev\symplycity-planning\media-qa\owner-baseline-0\` (and the pre-change set in `announce-before\`).
