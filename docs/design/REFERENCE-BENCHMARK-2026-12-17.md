# Reference benchmark (owner directive, Dec 17, 2026)

**Update (rendered check, desktop only).** The four sites were opened in Chrome at desktop width (viewport reported as 1280 px wide). Window resizes to 820 and 400 px did NOT change the reported viewport, so the tablet and phone renders are NOT obtained and remain open. Desktop observations: broadsheet.com.au opens on a large photo with a right column (wordmark, one-line description, a "select a location" city list) and no top navigation bar; bestversionmedia.com shows visible header tabs (Find Your Publication, View Our Services, Become A Publisher, Submit Content) and a dark Advertise button, over a hero with one button; n2co.com has a photographic hero slider (arrows, dots) with a text top bar (About, Brands, Advertise, Philanthropy, Articles), a grid icon for the overlay menu and a Become an Owner button; citylifestyle.com has a white bar with tagline, wordmark, Search, Explore Ownership and Advertise With Us, then a dark hero "Your community, beautifully told." Takeaway: all four show their business calls to action (Advertise, publisher/owner) in the first screen or header, and two offer city or publication selection early. SymplyCity keeps its approved hamburger masthead; the homepage hero already carries Book a call and the Menu carries the grouped paths. No change made from this check.

**Method and limits (text pass).** Page content of the four reference sites and the three guidance pages was read as text (a flattened rendering). It is NOT a rendered desktop, tablet and mobile comparison: menus, carousels and visual design are largely invisible in that form. Treat every "not visible" as unknown. A rendered side-by-side is still open.

## What the sites show
- **broadsheet.com.au:** a city selector near the top (Melbourne, Sydney, Brisbane, Perth, Adelaide, London); an article feed with city and category tags; footer groups: cities, About and Editorial standards, Advertise / Contact / Contribute, social. No magazine covers.
- **bestversionmedia.com:** header links Find Your Publication, View Our Services, Become A Publisher, Submit Content, plus an Advertise button; homepage runs hero, services, stats, a static grid of about 20 covers, FAQ, then paired CTAs (Start Advertising, Start A Publication). No carousel.
- **n2co.com:** top bar About, Brands, Advertise, Philanthropy, Articles, a Become an Owner button, a search overlay; long homepage with stats, a cover gallery, brands, success stories, FAQ, closing CTAs.
- **citylifestyle.com:** header Change Publication (city selector), Search, explore ownership, Advertise With Us; homepage has a "find your magazine" finder (search, state dropdown, rotating covers), advertiser and future-publisher teasers, podcast, FAQ; footer "All Magazines".

## Guidance (NN/g menu design, NN/g carousels, W3C APG carousel)
- NN/g: a hamburger on desktop hides navigation ("out of sight, out of mind"); label it "Menu" in text, high contrast; show the current location; open as a panel, not full screen; group with plain labels; large targets.
- Carousels: no auto-advance on mobile; keep it small; text-labelled large controls; key content must not depend on later frames.
- APG: a visible stop/start control first in tab order whose label matches the action; stop on hover and on focus; restart only when the user asks; name each slide ("3 of 10") and use a polite live region when stopped.

## How SymplyCity compares (owner-approved choices stand)
| Practice | SymplyCity now |
|---|---|
| Visible "Menu" text, high contrast, current page shown, panel not full screen, grouped plain labels | Yes (grouped Menu, `aria-current`, panel) |
| Hamburger hides navigation on desktop (NN/g critique) | Owner-approved; compensated by hero calls to action, the "View all magazines" link, the footer, and search in the Menu |
| Play/pause first in tab order, label matches action, stops on hover and on focus, restarts only on Resume | Yes |
| No auto-movement on mobile; reduced motion honoured | Yes |
| Looping clones hidden from assistive technology | Yes (aria-hidden, untabbable) |
| "n of N" slide names and polite live region | Not done (the cards are a list, not slides) |
| City finder / publication directory with search | Search page exists; a city filter waits for a second published city |
| Distinct advertiser and publisher journeys in header or CTAs | In the Menu and footer; homepage panels exist; no header buttons (owner masthead decision) |
| Static cover grid as a fallback | Yes (MODE A) |

## Rendered tablet and phone pass (Dec 18, 2026)

Closes the open item above. The four sites were loaded read-only in Microsoft Edge (Playwright, no clicks, no forms, no
sign-in, cookie banners left alone) at three widths with real viewport emulation: 1440 x 900 desktop, 820 x 1100 tablet,
390 x 844 phone (touch, mobile). All four answered 200 at every width. Screenshots are third-party pages and are kept
**outside the repository**. Observations only; nothing was copied.

| Site | Phone (390) | Tablet (820) / desktop (1440) |
| --- | --- | --- |
| Broadsheet | Full-bleed photograph, wordmark, one large serif statement, then "select a location" with a plain two-column city list. No navigation bar or menu button in the first screen. | Same structure at both widths. No horizontal overflow at any width (page width equal to or below the viewport). |
| Best Version Media | Wordmark left, two-line menu icon right, big plain headline, one dark button ("View Our Services"). A cookie panel covers the lower half of the first screen. | A full header with Find Your Publication, View Our Services, Become A Publisher, Submit Content and a separate Advertise button remains in the page at every width (a menu control is present). No overflow. |
| N2 Company | Rounded photo hero with slider arrows and dots, one pill button ("Join Us"), a round search button and a round dark **grid-dots menu button** top right with no text label. | Text bar (About, Brands, Advertise, Philanthropy, Articles) plus Become an Owner. **Horizontal overflow at 1440 (page 1520 px) and 820 (935 px)**; at 390 the page is 410 px wide. |
| City Lifestyle | Italic tagline, centred wordmark, three text links under it (Search, Explore Ownership, Advertise With Us) with no menu button, then a dark hero with a city search box. | Same links remain visible at every width. No overflow. |

What this supports, for SymplyCity (no change made; the owner-approved hamburger and rail stay as they are):

1. **Business actions on the first screen.** Three of four keep Advertise or an owner/publisher action visible on the
   phone's first screen without opening a menu (BVM's button and header tabs, N2's "Join Us", City Lifestyle's links).
   Broadsheet is the exception and gets there through location choice. SymplyCity's hero already carries Book a call.
2. **Menu labelling.** N2's unlabeled icon menu and BVM's unlabeled two-line icon are the weaker pattern; SymplyCity's
   labelled "Menu" button matches the guidance recorded above (NN/g) and stays.
3. **Choosing a city or publication early** is common (Broadsheet, City Lifestyle, BVM's Find Your Publication). The
   rail and the Menu's magazine list serve this for SymplyCity.
4. **Overflow.** One reference (N2) scrolls sideways at common widths and widens the phone layout to 410 px; SymplyCity's own pages are held to no
   horizontal overflow at 390, 820 and 1440 by its tests.
5. A reference's cookie panel covering half the phone screen is a reason to keep SymplyCity's own consent surface small
   (none is shipped today because no tracking is used).

Limits: one load per page and width on one day; homepage only; no scrolling below the first screen was assessed
visually here, and no interactions (menus opened, sliders moved) were tried. Observations describe what was on screen
and are not claims about those companies' results.
