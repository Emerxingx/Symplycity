# Owner-approved design baseline (Dec 17, 2026)

Authority: project owner. Status: permanent. It outranks an agent's or an audit's design preference.

## Protected

1. **Corporate masthead** (`SiteHeader.astro`, `BrandLockup.astro`): white, the approved seal, SymplyCity in the red-Y treatment and the tagline on the left; on the right the hamburger icon and the visible **Menu** label in the existing bordered button. Same at desktop, tablet and phone. **No horizontal navigation tabs.** Nothing above the masthead (the black edition strip is gone for good).
2. **Menu panel**: Home first, then Our Communities, Our Magazines, Stories & Lifestyle (not in production yet), Advertise With Us, Become a Publisher, About Us, Contact Us; a "Choose your community" list (from `cities`), Book a call and the contact email. Active page underlined; native `<details>`, Escape closes it and returns focus to the button (`public/js/menu.js`), clicking away closes it.
3. **Discover our magazines** (`MagazineRail.astro`, `MagazineCard.astro`, `home.css`): light neutral band, left serif heading, four equal columns on wide desktop, white bordered cover panels with uncropped covers, red uppercase geography, centred serif titles, secondary edition dates, Coming soon or edition actions, "Archive: Albion Life". Not an automatic carousel in production: the marquee (MODE B) is an experiment under owner evaluation (GLOBAL-DESIGN-SYSTEM, "Magazine showcase modes"); MODE A stays the approved fallback and the guarded baseline (`?rail=static`). Original covers are never edited, overlaid or replaced.
4. **No edition announcement** (owner correction, Dec 17): no Latest edition strip above the masthead and none inside the showcase. Not relocated, not to be restored. Cards link to their own edition pages; the archive link stays under the cards.
5. **Hero video and poster**: unchanged.

## Not allowed without the owner's approval

Restore any edition announcement; replace the Menu with tabs; redesign the masthead or the showcase; restore a strip above the masthead; change the showcase background, panels, title type or red identifiers; swap real covers for placeholders; add oversized decoration or animation.

## Allowed

Functional, accessibility, responsive, security and performance fixes that keep the look. Content updates through the CMS (a new edition or cover) with a reviewed baseline refresh.

## The guard

`tests/e2e/visual-baseline.spec.ts` compares the masthead, the open menu, the showcase heading and the card rail at 1440, 820 and 390 px with committed screenshots (`tests/e2e/visual-baseline.spec.ts-snapshots/`), and checks four equal cards and uncropped covers on a wide desktop. 
- A failure is a design change until proven otherwise. Look at the diff.
- An authorised content change: refresh with `npx playwright test visual-baseline --update-snapshots`, review the new images, and say so in the commit.
- A design change: stop and get the owner's approval first; then update this file and the snapshots together.
Snapshots were captured on Windows with Edge; another OS or browser needs its own set.

Reference renders from the day of approval: `C:\dev\symplycity-planning\media-qa\owner-baseline-0\` (and the pre-change set in `announce-before\`).
