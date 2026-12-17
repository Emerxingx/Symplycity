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
