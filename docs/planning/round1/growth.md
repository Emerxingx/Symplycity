# Growth Council, Round 1: symplycity.com

Prepared Sun Dec 13, 2026 (America/Vancouver) by the Growth Council:
- **CMO**: positioning, funnel and revenue.
- **Social Marketing Strategist (SMS)**: paid and organic social, campaigns and attribution.
- **Social Media Manager (SMM)**: day-to-day content, community, UGC and platform specs.

Each section shows where we disagreed, then the decision we all signed. A decision gives the reason, the alternatives we rejected, and what would change our minds.

**Inputs read:** `context.md`, `brief.md`, the live prototype (claude.ai artifact GccS6ireEMGXDjjnYpJvwt), and the Nov 23, 2026 Drive doc "Maple Meadows GTM Strategy, Option A: The Founders' Edition". I could not read the project's Dec 13 launch kit (`symplycity-launch-kit-dec13.md`, which holds the Dec 14 to Feb 12 social calendar) from this session. The site phases below follow the dates in the brief and in Option A; check them against that calendar.

**Facts checked today with read-only tools:**
- **The Calendly account Avi connected is not either published link.** Its scheduling page is `calendly.com/tyagi-avinash`. It has one active event: "Advertiser conversation", 30 minutes, an outbound phone call, at `calendly.com/tyagi-avinash/advertiser-conversation`. The description still says "Hometown Expert page". The three other event types are inactive. Neither `calendly.com/emerxing` (used in the prototype) nor `calendly.com/emerxingmedia/30min` (in the brief) is an event of this account. I could not open either public URL: calendly.com is blocked from this session and the WebFetch permission request timed out. **Blocked URLs: https://calendly.com/emerxing and https://calendly.com/emerxingmedia/30min.**
- **The connected PandaDoc workspace has no templates** (`templates_list_v2` returns an empty list). The e-sign step of the "sales engine live Dec 14" therefore does not exist yet.
- **The Nov 23 Option A doc contains claims the site must not repeat:**
  - "regular price struck through" prices that were worked back from the launch prices;
  - "20,000–30,000 impressions a month incl. 21,000+ Meta ad impressions";
  - three different phone numbers in print;
  - a back-cover QR that opens the sales page;
  - ad QR codes that go straight to advertiser sites, so nothing is counted.

---

## 0. Decisions at a glance

1. **Ranking.** During the founders' window (to Feb 12) the site's first job is to book founders' calls. From March its first job is residents. The front door still leads with stories ("stories before sales"), and the money page is one click away.
2. **One booking address everywhere: `symplycity.com/book`.** It is an inline Calendly embed that carries the visitor's UTMs. Print, social and email never show a calendly.com link again.
3. **Category board: show it.** It shows real status per category (Open, On hold until a date, Taken) and a seats counter ("N of 43 open"). A partner's name appears only after the partner opts in.
4. **Rates come from data, not page copy.** Each rate set has an effective date. There are no struck-through "regular" prices, no "$299 value" and no impression numbers until they can be substantiated.
5. **The media kit is ungated.** The web page and PDF need no form. An optional email field, with an unticked CASL box, sends the deadline reminder.
6. **No self-serve e-sign on the site by Jan 4.** The PandaDoc agreement goes out within one business day of the call, and a signature flips the category board.
7. **Analytics: Fathom** (cookieless, a Canadian company). **No GA4, no Meta Pixel and no cookie banner at launch.** Paid social uses Meta's on-platform engagement audiences, which need no pixel.
8. **One QR rule.** Every printed code points to `symplycity.com/q/{code}` on our own domain. The redirect counts the scan, adds UTMs and can be re-pointed without reprinting. No code ever encodes a third-party URL.
9. **No Instagram or Facebook embeds or feed widgets.** We use static "From our pages" cards that link out. YouTube plays behind a click-to-load poster.
10. **The site is not on the critical path for Dec 14.** From Dec 14 to Jan 3, social goes to the bio link, which points temporarily to the Calendly event with UTMs. Nominations go to email. The minimum set below must be live on **Mon Jan 4**.

### Blockers only Avi can clear (the site cannot hide them)

| # | Decision | Needed by | Why the site depends on it |
|---|---|---|---|
| B1 | **Edition model for Spring 2027 and the 2027 rate card.** The choice is quarterly 6,000+ copies or monthly rotating. The prototype home page says "Quarterly, 6,000+ copies an edition" while the vision brief says 12 monthly editions. | **Mon Dec 21** | A 12/24/36-month price is meaningless until we say what the partner receives each month. Public booking (Jan 4) must not open with both models on the page. |
| B2 | **One Calendly event behind `/book`.** Three links are in circulation (see 6.3). | **Tue Dec 15** | Booking attribution and every printed QR code depend on it. |
| B3 | **The PandaDoc Founders' agreement template, reviewed by a BC lawyer.** It does not exist yet. | **Fri Dec 18** | The Albion Life amendments are due Dec 18, and the board flips to "Taken" only on a signed agreement. |
| B4 | **Category list with definitions** (what "one realtor" or "one dental clinic" means). Owner: Moaziz. | **Fri Dec 18** | The board, the Calendly category question and the agreement all use the same list. |
| B5 | **Name style: SymplyCity or SYMPLY CITY** (see 6.3). | **Mon Dec 21** | Social handles, OG templates, page titles and the logo all depend on it. |
| B6 | **Do the existing story and photo releases cover web, social and video reuse?** | **Fri Dec 18** | Albion Life covers and stories are our best proof. If the releases cover print only, we cannot reuse them online. |

---

## 1. The website's jobs, ranked

**Debate.**
- **CMO:** For 60 days the website exists to sell 30 seats. Everything else is secondary.
- **SMM:** If the home page reads as a sales page, residents and community groups bounce. Then advertisers ask "who reads this?" and we have no answer. The brief's first principle is "stories before sales".
- **SMS:** Meta still blocks news in Canada (still in place as of Nov 18, 2026, with talks continuing: [CP24](https://www.cp24.com/news/canada/2026/11/18/minister-says-discussions-with-meta-confidential-following-reports-of-possible-deal/), [Daily Hive](https://dailyhive.com/canada/meta-news-coming-back-canada)). An owned audience (newsletter, QR, YouTube) is our insurance, so residents cannot wait until March.

**Decision.** Two rankings, one site:
- **Launch window (Dec 14 to Feb 12):** advertisers first.
- **Steady state (from Mar 8, 2027):** residents first.

The navigation and home page are identical in both phases: stories lead, and a "For businesses" band plus a persistent "Book a call" button lead to the money page. Only the hero promotion block, the social link-in-bio order and the weekly targets change between phases.

**Rejected:**
- A separate sales microsite (it splits domain authority and attribution).
- A home page that is the founders' page (it breaks "stories before sales" and makes the site look like an ad).

**What would change our minds:** if fewer than 12 seats are signed by Fri Jan 22, the home hero switches to the founders' offer until Feb 12, and stories stay directly below it.

| Rank (launch / steady) | Audience | Primary conversion (event) | Secondary conversions | KPIs on the weekly dashboard | Brief success metric it feeds |
|---|---|---|---|---|---|
| 1 / 2 | **Advertisers** | `calendly_booked` (a booked 30-minute call) | `media_kit_download`, `phone_click`, `calculator_used` | Calls booked, calls held, show rate, agreements sent and signed, **seats signed against plan (30 of 43 by Feb 12)**, cost per signed seat, bookings by source | **Ad positions sold (70%)**, later **renewals** |
| 2 / 1 | **Residents** | Launch: `nomination_submitted`. Steady state: `newsletter_signup` (confirmed) | `delivery_lookup`, `edition_open`, `offer_click`, `video_play`, `venue_directions_click` | Nominations a month, confirmed subscribers, QR scans per edition, offer clicks and redemptions, video plays from the site | **Story nominations**, **QR scans**, **offer redemptions**, **video reach** |
| 3 / 4 | **Venue partners** (libraries, cafés, rec centres, clinics) | `venue_signup_submitted` (become a pickup location) | `venue_directions_click` on the venue list | Venues signed, copies taken per venue per month (restock counts), QR scans from venue posters | **Public-place pickup** |
| 4 / 3 | **Community organisations** | `event_submitted` or `nomination_submitted` (org story) | Volunteer-call submissions | Events listed a month, org nominations, org stories published | **Community voice**, **social reach** (orgs share their own stories) |
| 5 / 5 | **Future city partners and publishers** | `city_interest_submitted` | None | Qualified enquiries by city | Feeds the growth-path gates. No brief metric yet. |

**Weekly plan line for seats.** Signed seats needed per week from Jan 4 = (30 − Albion Life partners signed by Dec 18) ÷ 6 selling weeks. For example, with 6 converted by Dec 18 the line is 4 a week: 10 by Fri Jan 8, 14 by Jan 15, 18 by Jan 22, 22 by Jan 29, 26 by Feb 5 and **30 by Feb 12**. Option A's planning ratios are 5 signed from 7 calls held. Assuming about 85% of booked calls are held, that means **about 7 bookings a week**. Replace these ratios with actuals after week 2.

---

## 2. Advertiser funnel on the site

### 2.1 Pages

| URL | What it is | Live |
|---|---|---|
| `/founders` | The Maple Meadows Founders' Program, one long page. The nav label is "Advertise". `/advertise` redirects here until the regular rate card exists. | Jan 4 |
| `/book` | A short page: three sentences on what the call covers, then the inline Calendly embed. Every "Book a call" button on the site and in print and social goes here. | Jan 4 |
| `/founders/media-kit` | The media kit as a web page, with a PDF download. | Jan 4 (v1), Feb 1 (v2) |
| `/founders/partners` | "Meet the Founders": partner cards, opt-in only. Becomes the business directory from March. | Jan 18 |
| `/maple-meadows/how-delivery-works` | The rotation explainer and zone map. Shared with the reader funnel. | Jan 4 (explainer), Feb 12 (zone map) |

We considered separate pages for rates, FAQ and the calculator and rejected them: one scrolling page keeps the whole argument in one place and one URL for attribution.

### 2.2 Blocks on `/founders`, in this order, with decisions

1. **Hero.** Partner promise, offer, deadline and "Book a 30-minute call".
   - Copy: "Become a Founding Partner of Maple Meadows. One business per category. Founders' rates from $220 a month*, held for your term. Book by Friday, February 12, 2027."
   - The asterisk footnote must sit on the same screen: "*Quarter page on a 36-month term; monthly, CAD, plus applicable taxes."
   - **No countdown timer.** The deadline is a date, and on Feb 13 the page changes (see 2.3). A fake ticking timer is an urgency cue we do not need, and it reads "loud".

2. **Proof strip, "Reach, counted honestly".**
   - Keep the prototype's rule that every number says what it counts.
   - Jan 4: "10,000+ copies delivered, Albion Life Oct and Nov 2026 editions combined", plus the Spring 2027 launch edition date.
   - Show the copies-per-edition figure **only after B1 is decided**.
   - **Remove the two "[TO CONFIRM]" tiles from the public page.** A visible placeholder costs trust. Add a tile back when its number is real.

3. **Category board.**
   - **Debate.**
     - SMS: hide it until it fills, because a sparse board signals low demand and shows competitors who is in.
     - CMO: scarcity by category is our strongest close (Option A says so too), and an honest board is what makes the scarcity credible.
     - SMM: partner names on the board double as "Meet the Founders" social proof.
   - **Decision: show it from Jan 4.**
     - Group categories by owner group (Home services, Health and family, Food and retail, Professional services).
     - Status is one of **Open**, **On hold until {date}** or **Taken**. Show a counter, "**N of 43 seats open**".
     - Show a partner's name and logo only if the partner ticks "announce me". Otherwise show "Taken".
     - Albion Life partners who convert by Dec 18 mean the board opens with real "Taken" rows.
   - **Rules.**
     - "Taken" requires a signed agreement.
     - "On hold" starts only at the end of a call, at the prospect's request, and lasts 72 hours. A booking alone never holds a category, so a competitor cannot book to block one.
     - The board updates within one hour of a status change without a developer. This is a requirement for the architect.
     - Never invent status.
   - **Rejected:** no board, which loses the strongest close; and seats only with no categories, because the category is what owners care about.
   - **What would change our minds:** a partner objecting to category visibility. They can choose "Taken" without a name.

4. **Rates.**
   - **Debate.**
     - CMO: rates are being re-priced, so show "from $220" and sell the rest on the call.
     - SMM: owners in our comments ask "how much?" first, and Best Version Media publishes no prices, so publishing ours is a differentiator. Option A agrees.
   - **Decision: publish the full table**, rendered from a single rates data source (sheet or JSON, architect's call). Each rate set has `edition_model`, `effective_from`, `status` (draft or live) and a `founders_rate_held_for_term` flag.
     - The page heading shows "Founders' rates, effective Jan 4, 2027". Sizes × terms (12 Partner, 24 Leader, 36 Icon); monthly, CAD, plus applicable taxes.
     - Mobile shows one term at a time behind a term switch, defaulting to 12 months so no single "cheapest" number is shown out of context.
     - A collapsible row per size shows the **total commitment for the term**. For example, a quarter page on 36 months is $220 × 36 = $7,920 plus tax. Honest labels apply to price as well as to content.
   - **Never on the page:**
     - struck-through "regular" prices that were never charged (see 6.3, item 3);
     - "Cover" sold as an ad size. The cover is a story. The Hometown Headliner appears below the table as a feature package ("Ask us"), with the editorial standard in one sentence.
   - **If re-priced after Jan 4:** the new set goes live with a new `effective_from`, and signed founders keep their rate.
   - **What would change our minds:** if B1 is not decided by Dec 28, the table stays off the public page. The hero then says "Founders' rates from $220 a month; your exact rate on the call" until it is decided.

5. **Break-even calculator.**
   - Keep the prototype's calculator: size, term and "your profit per new customer" give "N new customers a month cover $X a month". Add one output line: total over the term.
   - It reads the same rate data as the table.
   - Fire `calculator_used` once per page view.
   - Footnote: "An estimate, not a forecast of results."
   - **Rejected for Jan 4:** the Option A "cost of doing it yourself" comparison ($5,196 against $13,781 and $20,653). It is built on quarterly prices and must be recomputed after re-pricing. It can go into media kit v2 with sources.

6. **What every founders' rate includes.**
   - Concrete deliverables only: your ad in every edition of your term, category held, promotion on SymplyCity's Facebook and Instagram labelled as a paid partnership, rate held.
   - State the social promotion as a count once the social team commits to it, for example "at least one post a month about your business". Until then use no number.
   - No "$299 value" and no impression numbers (see 6.3).

7. **How delivery works** (the rotation).
   - Jan 4: a generic explainer with the 4-zone example from the brief, plus "Maple Meadows zone map and 2027 delivery calendar published by Fri Feb 12".
   - Feb 12: the real zone map with community names (Albion, Kanaka, Silver Valley and so on) and the months each zone receives an edition, from the same data as the reader-side "When does my edition arrive?".
   - Show this block only if B1 chooses the monthly model. Under the quarterly model, replace it with "Where Spring 2027 goes".

8. **Proof from people.**
   - **Testimonials:** 3 Albion Life partner quotes, each with a signed permission, a name, business and photo or logo, and the label "Albion Life partner since {month 2026}". They must be the person's genuine, current opinion and actual experience, never scripted ([Ad Standards testimonial and disclosure guidance, Oct 2025, via Bennett Jones](https://www.bennettjones.com/Insights/Blogs/2025/12/Canadian-Code-of-Advertising-Standards-for-Influencer-Marketing)).
   - **Case stories** (by Feb 12): 2 short videos of 30 to 60 seconds plus a written version. Structure: why they joined, what they noticed, what neighbours said.
   - **No result numbers** unless the partner supplies them in writing. Albion Life did not track QR scans or clicks (Option A), so we have none of our own.

9. **Three steps.** Book a call, choose size and term, sign and send artwork. Key dates as in the prototype (Jan 4, Feb 12, Feb 19, week of Mar 8).

10. **FAQ.** Jan 4 v1, then v2 on Feb 1 rewritten from real call objections. v1 must answer:
    - What exactly do I get each month? (needs B1)
    - Who sees it, and how are copies counted?
    - What does "one business per category" cover?
    - What if my category is taken?
    - Can I cancel, and what is the exit notice?
    - How do renewals work? (currently [TO CONFIRM])
    - Is the price held if you change frequency?
    - Do you design my ad?
    - When is artwork due?
    - How do I pay? (pre-authorised debit is the default)
    - Are taxes extra?
    - Is my promotion labelled as paid? (yes)
    - Can I be on the cover? (only as a story, through a feature package or by nomination)
    - What results can I expect? (an honest answer: no guarantee, here is how we report)

11. **Book a call** (repeat CTA), plus phone 778-887-8465 and info@emerxing.com. A sticky "Book a call" bar on mobile.

### 2.3 Booking, e-sign and the Feb 13 switch

- **Calendly event (B2).**
  - Name: "Founding Partner call, 30 minutes". Location: video or phone, invitee's choice.
  - Questions:
    1. Business name (required).
    2. Category (single select from the B4 list, plus "Other").
    3. Phone (required for phone calls).
    4. "How did you hear about us?" (required, single select; see 5.7).
    5. An optional, unticked box: "Email me SymplyCity Maple Meadows updates" (CASL express consent).
  - The event description must drop "Hometown Expert page".
  - **Rejected:** the Option A pre-call application form. The booking itself is the application, so there is one step fewer.
- **E-sign.** PandaDoc is sent by Avi or Moaziz within one business day of the call, with details prefilled. "Agreement signed" updates the pipeline sheet, which updates the board and the counter.
  - **Rejected for Jan 4:** "sign online now" on the site. Category checks and position choice need a human, and no template exists (B3).
  - **What would change our minds:** if more than 30% of calls end with "send me the paperwork" and no questions, add a "Reserve my category" form after Feb 12 for the regular-rate period.
- **Media kit: ungated.**
  - **Debate.** SMS wanted a gate to collect leads for nurture and retargeting. CMO and SMM objected: there are only 43 seats in one city, the conversion that matters is a call, a gate adds CASL record-keeping and attracts students and competitors, and owners forward PDFs to spouses and co-owners.
  - **Decision:** no gate. Track `media_kit_download`. Offer an optional "email me the kit and the Feb 12 reminder" field with an unticked consent box.
  - **What would change our minds:** downloads more than 5× bookings for two consecutive weeks. Then we add the optional field more prominently, still not a gate.
- **Feb 13 switch (plan now).** At 00:00 PT on Sat Feb 13 the hero and table switch to "Founders' rates closed on Feb 12". The page then shows either regular rates (when set) or "Join the list for the next booking window" (`waitlist_submitted`). The board stays live.

### 2.4 What must be live, and when

| By Mon Jan 4, 2027 (public booking) | By Fri Feb 12, 2027 (deadline) |
|---|---|
| `/founders`: hero, proof strip (real figures only), category board and counter, rates table from data (if B1 is decided), calculator, includes, 3 steps and key dates, FAQ v1, 3 testimonials, CTAs | Meet the Founders page (from Jan 18, grows weekly) |
| `/book` with the Calendly embed, UTM pass-through and booking event | 2 video case stories (target Jan 22, mid-campaign) |
| Media kit v1 (web and PDF, ungated) | Zone map and 2027 delivery calendar |
| Fathom events from 5.4; the QR/short-link redirect for the Founders' Letter postcard; `/links` | FAQ v2 from real objections; media kit v2 (ROI comparison recomputed and sourced) |
| Privacy notice and consent language (CASL, BC PIPA) | Feb 13 switch built and tested |
| Same day: Calendly and PandaDoc steps tested end to end (book, then agreement, then signature, then board flips) | "Last call" copy for the final week: names the categories still open, no new claims |

**Dec 14 to Jan 3 bridge.** No new symplycity.com pages are required. The Instagram and Facebook bio link points to the B2 Calendly event with `?utm_source=instagram&utm_medium=social&utm_campaign=mm-founders-2027&utm_content=bio` (or `facebook`). Story posts say "nominate by email at info@emerxing.com". On Jan 4 the bio switches to `symplycity.com/links`.

---

## 3. Reader and community funnel

| Feature | Decision | Conversion event | Consent and privacy | Live |
|---|---|---|---|---|
| **Nominate a story** (`/nominate`) | A form: who (family, person, business, org), why in 2 to 4 sentences, the nominator's name, email and phone, the community, and "Is anyone in this story under 19?". Never asks for a home address. We contact the nominee only through the nominator or a public business contact. | `nomination_submitted` | Purpose notice above the form (BC PIPA). An under-19 "yes" routes to guardian consent before any interview. Optional unticked newsletter box. | **Jan 4** (email fallback until then) |
| **Newsletter** | "Your edition is coming" plus a monthly digest. Collect email and **community** (dropdown) only, so we can say "Albion, your edition lands the week of Mar 8". Double opt-in. The tool must handle unsubscribes and keep consent records. | `newsletter_signup` (confirmed count comes from the email tool) | CASL express consent: unticked box, sender identity and mailing address in every email, unsubscribe honoured within 10 business days, consent records kept ([CRTC](https://crtc.gc.ca/eng/com500/guide.htm)) | **Jan 4** (first send by Feb) |
| **When does my edition arrive?** | A community dropdown, which returns months and the next delivery week from the zone data. No postal-code or address entry, so no personal data. A "Not on a route? Find a pickup place" link goes to the venue list. | `delivery_lookup` | None collected | Feb 12 (needs the zone map) |
| **Digital edition** (`/maple-meadows/editions/{yyyy-mm}`) | An HTML edition page (cover, contents, links to story pages) plus an accessible PDF download. Each ad links through `/go/{advertiser}` so clicks are counted for partner reports. **No third-party flipbook**: they add trackers and weight, and keep the stories out of our domain. | `edition_open`, `partner_click` | None | Albion Life archive by Jan 4; each new edition on its in-home week |
| **Stories** (`/stories/...`) | Every cover and centre story becomes a web story with an OG card and a link to its video when one exists. Partner-written guides carry "Partner content" at the top and on the share card. | `share_click`, `video_play` | Releases must cover web and social reuse (B6) | 3 or more stories by Jan 4 |
| **Events** (`/maple-meadows/events`) | A moderated list seeded from the Annual City Edition's programs and dates. A submission form for community orgs. **No city calendar sync** at launch. | `event_submitted` | Org contact only | When the Annual City Edition publishes (Jan) |
| **Reader offers** (`/maple-meadows/offers`) | One card per offer: advertiser, offer, **code**, valid dates, terms and a "Partner offer" label. Codes are shown openly, not behind a click. The button goes via `/go/{advertiser}`. Every offer is confirmed in writing by the advertiser, as the brief requires. | `offer_click` | None | With the Annual City Edition |
| **Where to pick up the Annual City Edition** (`/maple-meadows/annual`) | A **list first**: venues grouped by community, address, type, an "open in maps" link, and "last restocked {month}". A lightweight static map. **No embedded Google Map** (third-party cookies and weight). Venues get a window decal with QR `mm-venue-{slug}`. A "Become a pickup location" form serves cafés, clinics and gyms. City-run libraries and rec centres go through Avi's permission letters, not the form. | `venue_directions_click`, `venue_signup_submitted` | Venue's business contact only | Venue list when the edition is distributed. Venue signup by Jan 4. |
| **YouTube episodes** | See 4.6. | `video_play` | Click-to-load notice | Channel trailer by Jan 15; series pages by Feb 12 |
| **For community groups** (`/community-groups`) | One page: nominate your org, list your event, post a volunteer call. | `event_submitted` | Same as events | Feb 12 |
| **Other cities** | A footer link, "Want SymplyCity in your city?", leading to a 3-field form (city, role, email with consent). There is no publisher-recruitment page until the new-city operating model is decided. | `city_interest_submitted` | CASL box | Feb 12 |

**Why nominations lead before the newsletter.**
- **Debate.** SMS pushed for the newsletter first (it is Meta-proof). SMM pushed for nominations (they feed covers, are a brief metric and make the best social content).
- **Decision:** nominations are the primary resident conversion until Mar 8, and every nomination form offers the newsletter. From Mar 8 the newsletter is primary. That is when "your edition arrives this week" becomes a real message, and the reason to subscribe is concrete.

---

## 4. Social and video integration

### 4.1 The loop

1. Print carries a QR to the site (story, video, offer).
2. The site's story pages carry the video, share cards and the newsletter offer.
3. Social posts each story with a share card or a native asset and links back through `/links` or a campaign URL.
4. YouTube episodes link back to the story and partner pages.
5. Every partner gets a "Meet the Founders" card on the site and a spotlight post on social, and both point at each other.

Measured end to end with one UTM and QR convention (5.5 and 5.6).

### 4.2 Share cards (OG images)

**Decision: an auto-generated card from a template for every story, edition, offer, event and partner page.** Avi does not design them one by one.
- **Size:** 1200×630 (about 1.91:1, the Facebook recommendation). Under 1 MB in practice (Facebook allows up to 8 MB). Declare `og:image:width` and `og:image:height` so the first share renders the image at once ([Meta for Developers](https://developers.facebook.com/docs/sharing/webmasters/images/)). The same image serves LinkedIn and X.
- **Template:** photo (subject-approved), headline (2 lines maximum), the city colourway band, the SymplyCity seal and the city title. **For "Partner content" pages the label is printed on the image itself.** A share card travels without its page, so the label must travel with it.
- **Edition cards** use the cover.
- Instagram does not render link cards in feed, so the SMM exports **native** assets from the same template:
  - 1080×1350 (4:5) for feed;
  - a 3:4 safe zone, because the profile grid crops to 3:4;
  - 1080×1920 for Reels and Stories ([Oktopost size guide](https://www.oktopost.com/blog/instagram-grid-size-guide/)).

**Rejected:** one site-wide OG image (kills click-through on every share) and hand-made cards (the SMM's time is the bottleneck: Option A projects about 89 posts a month at sell-out).

### 4.3 Link-in-bio

**Decision: `symplycity.com/links`, our own page, not Linktree.**
- Up to 6 buttons, reordered by campaign phase. Launch order: Book a founders' call, Nominate a story, Latest edition and stories, Get the newsletter, Watch on YouTube. Add "Find the Annual City Edition" in January.
- Bio URLs carry the platform: `?utm_source=instagram&utm_medium=social&utm_campaign=mm-always-on&utm_content=bio`. Links on the page itself carry no UTMs: internal links never do.
- Instagram allows up to 5 bio links ([TechCrunch, 2023](https://techcrunch.com/2023/04/18/instagram-takes-on-linktree-and-others-with-support-for-up-to-5-links-in-bio/amp)). Use slot 1 for `/links` and slot 2 for `/book` during the founders' window.
- Clickable caption links are only a test for some Meta Verified accounts ([PetaPixel, Mar 2026](https://petapixel.com/2026/03/16/instagram-begins-testing-clickable-links-in-post-captions/)), so do not plan on them. Use **Story link stickers** (available to everyone) for campaign links.

**Rejected:** Linktree and similar tools. They add a third-party domain and tracker, our attribution stops at their page, and a lapsed account breaks every bio.

### 4.4 Campaign landing pages

**Decision: few permanent pages, many UTMs.** The campaign pages are `/founders`, `/book`, `/nominate`, `/newsletter`, `/maple-meadows/annual`, `/maple-meadows/offers` and `/links`.
- A campaign gets a new page **only** when its offer differs. Example: a Chamber member bonus page, `/founders/chamber`, which must say the bonus is a free upgrade, not a lower price.
- Everything else is a UTM variant of an existing page.

**Rejected:** a page per post or per ad set. That means thin pages, broken links when campaigns end, and split SEO.

### 4.5 One rule for all QR codes

> **Every printed QR code and every printed short link resolves to `symplycity.com/q/{code}` (or a registered vanity path such as `symplycity.com/letter`). The redirect counts the scan without storing IP addresses, appends our UTMs, and sends the reader to the registered destination. No code ever encodes a third-party URL, a calendly.com URL or a raw YouTube URL. Every code is registered before it goes to print, and a destination can be changed but a code is never reused.**

- **Why:**
  - Option A found codes that went straight to advertiser sites (nothing counted) and a back-cover code that sent readers to the sales page.
  - Our own domain is "built to last": an Annual City Edition sits on shelves for 12 months, longer than any campaign or vendor account.
  - Partners get a scan count per ad.
  - Advertiser destinations receive our UTMs, so the partner's own analytics shows SymplyCity traffic.
- **Default destinations:**
  - Story and video QR codes go to the **story page with the episode at the top**. YouTube counts embedded plays, and the page adds the newsletter and subscribe prompts.
  - Ad QR codes go to the advertiser's page via a `/go/` redirect.
  - Offer QR codes go to the offer card.
  - The back cover goes to `/nominate` (residents), never to the sales page.
- **Debate.**
  - SMS: send video QR codes straight to YouTube, because that is better for subscriber growth.
  - CMO: then we cannot count or re-point the code.
  - **Agreed:** the code always goes through `/q/`. The redirect target can be the YouTube URL when no story page exists yet.
- **Rejected:** Bitly or Dub-style shorteners on a vendor domain (cost, lock-in, printed codes die with the account).
- **What would change our minds:** nothing for print. For social bios we already use our own domain.

### 4.6 YouTube series pages

- **Recommendation for the open YouTube decision:** **one channel, "SymplyCity"**, with a playlist per city and per domain series. A single channel compounds subscribers and watch time, and city discoverability comes from titles and playlists.
  - Rejected: a channel per city, which starts every city at zero.
  - What would change our minds: a city that grows past roughly 5,000 local subscribers can get its own channel.
- **Pages:**
  - `/watch` (all series);
  - `/watch/{series}` (series promise, episodes, host);
  - each episode on its **story page** (summary, chapters, the featured expert's partner card).
- **Disclosure:** a sponsored or featured-expert episode carries "Partner episode" on the page and on the card, and the creator ticks YouTube's paid-promotion box.
- **Player:** a click-to-load poster image that **we host**, so nothing loads from Google until the visitor clicks. It loads `youtube-nocookie.com` on click.
  - The site's `Referrer-Policy` must be `strict-origin-when-cross-origin`. Stricter policies break YouTube embeds with Error 153 ([Simon Willison, updated Nov 30, 2025](https://til.simonwillison.net/youtube/fixing-153-embed)). This is a challenge for Security, below.

### 4.7 Instagram and Facebook embeds or feed widgets: no

**Decision: no Meta embeds and no live feed widgets.**
- Since Nov 3, 2025, Meta oEmbed needs an app with the `meta_oembed_read` feature and a token. Thumbnails and author fields were removed from the response ([Meta for Developers](https://developers.facebook.com/blog/post/2025/04/08/oembed-updates/)), so embeds are now more work and look worse.
- Meta's embed script loads Meta tracking on our page before the visitor has chosen anything, which contradicts our no-pixel decision.
- They are heavy on mobile, and they make the site depend on Meta while Meta's news block is unresolved.

**Instead:** a "From our pages" strip of static images we own (exported from the post), with alt text, each linking out to the post.

**What would change our minds:** Meta ships a script-free embed.

### 4.8 The advertiser social showcase on the site: yes

- **Decision:** "Meet the Founders" at `/founders/partners`, plus a 3-card strip on `/founders`.
  - Each card: logo, category, one line in the owner's words, a link to their spotlight post and website (via `/go/`), and the label **"Founding Partner · paid"**.
  - Opt-in only. Added within a week of signing, in step with the weekly "Meet the Founders" posts.
- **Why:** it is proof for prospects ("every advertiser promoted" shown, not claimed), a deliverable partners can see and share, and from March it becomes the business directory by category.
- **Never shown publicly:** per-partner impressions or reach. Those go in the partner's monthly report.
- **Rejected:** hiding the showcase because it looks like ads. It is labelled, and showing it is the honest version of the promise.

### 4.9 UGC and consent

- **Decision: we do not accept uploads on the site at launch.**
- UGC arrives by DM, email or tag. The SMM sends a release link (`/share/release`), which records:
  - item URL, creator handle and name;
  - permitted uses (social reshare / website / print / video);
  - credit line, date, and "people shown are 19+ or I am their guardian".
- **Reshares:**
  - An Instagram Story reshare with credit needs no release.
  - Any use on the **website, in print, or in a paid ad** needs the release.
  - **Children:** only with guardian consent.
  - No home addresses, house numbers or home geotags. We strip location data from any file we publish.
- **Partner posts:**
  - Use Instagram collaborator posts and Meta's paid-partnership label where available.
  - The caption's first line says it is a paid partner spotlight (for example "#ad · Partner Spotlight"). A buried hashtag does not meet Ad Standards' "clear and prominent" bar (Oct 2025 guidelines, via [Bennett Jones](https://www.bennettjones.com/Insights/Blogs/2025/12/Canadian-Code-of-Advertising-Standards-for-Influencer-Marketing)).
  - AI-generated or AI-altered images are labelled (same source).
- **What would change our minds:** volume above 50 UGC items a month justifies an upload form. That needs Security review first.

### 4.10 Meta's news block: risk handling

- Name and categorise the Facebook and Instagram pages as a **community lifestyle magazine**.
- The site uses "Stories", never "News", in navigation and page titles.
- Keep civic and political news off our Meta pages.
- If our domain's links are ever suppressed on Meta, the channels that still work are the newsletter, QR codes, YouTube, Google Business Profile and partners' own pages. That is one more reason the newsletter and `/q/` exist from Jan 4.
- Talks to restore news were reported in November 2026 but are unconfirmed ([CP24](https://www.cp24.com/news/canada/2026/11/18/minister-says-discussions-with-meta-confidential-following-reports-of-possible-deal/)). Re-check in round 2.

---

## 5. Measurement plan

### 5.1 Analytics tool

**Debate.**
- **SMS:** GA4 is free, standard, and needed if we ever run Google Ads.
- **CMO:** GA4's cookies and Google-signals features push us toward a consent banner. We only need about 15 events and UTM reports, and our privacy promise is part of the brand.
- **SMM:** I need a weekly email I can read in two minutes, not GA4 explorations.

**Decision: Fathom Analytics.**
- A Canadian company.
- Cookieless; it says no consent banner is needed for its analytics.
- $15 a month up to 100,000 page views.
- Every plan includes events, UTM campaign tracking, email reports and exports ([usefathom.com](https://usefathom.com/), [pricing](https://usefathom.com/pricing)).
- Its Calendly embed listener is documented ([Fathom docs](https://usefathom.com/docs/integrations/calendly)).

**Rejected:**
- **GA4:** cookies, consent overhead and complexity.
- **Plausible:** funnels, revenue goals and custom properties sit on its Business plan only ([Plausible docs](https://plausible.io/docs/subscription-plans)), and data is EU-hosted.
- **Self-hosted Umami:** a server to secure and patch.
- **Host analytics alone:** no custom events.

**What would change our minds:** spending more than $1,000 a month on Google Ads, which needs conversion import. We would then add a consented Google tag on `/book` only.

**Note for the digital edition:** Option A says "Turn on GA4" because the existing digital edition records nothing. The new HTML edition pages are covered by Fathom. If an old third-party flipbook is kept, it keeps its own analytics, off our domain.

### 5.2 Meta Pixel and Conversions API

**Debate.**
- **SMS:** install the Pixel now so retargeting audiences build up before spring.
- **CMO:** the founders' audience is a few hundred local owners. Retargeting pools would be tiny, and a Pixel is online behavioural advertising, which brings OPC consent conditions. Our edge is trust.
- **SMM:** a cookie banner on a community magazine is the first thing residents would see.

**Decision: no Pixel and no CAPI at launch.**
- Paid social optimises on-platform. Use Meta **engagement custom audiences**, which need no website pixel:
  - Instagram business profile and Facebook Page engagers, retained up to 730 days;
  - lead-form openers, up to 90 days ([Meta Marketing API docs](https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/guides/engagement-custom-audiences)).
- Ads point to UTM-tagged pages, and results are read in Fathom and Calendly.

**Re-open when** either:
- (a) web-destination paid social exceeds $1,000 a month for 4 weeks; or
- (b) the resident newsletter campaign needs conversion optimisation.

**If re-opened, the conditions are:**
- a consent prompt with equal Accept and Decline;
- the Pixel loads only after opt-in;
- only `PageView`, `Lead` and `Schedule` events;
- no Pixel on pages about a health or legal partner;
- CAPI only for consented users.

### 5.3 Consent in Canada

**Debate.** Is a banner legally needed?

**Decision: no banner at launch, because nothing non-essential is set before the visitor acts.**
- **Law today:** PIPEDA and BC PIPA. Bill C-36, which would replace PIPEDA Part 1, was tabled Jun 15, 2026 and was at first reading per DLA Piper's June note ([DLA Piper](https://www.dlapiper.com/en/insights/publications/2026/06/canada-tables-bill-c36-the-protecting-privacy-and-consumer-data-act)). We did not confirm later progress.
- **OPC position on behavioural advertising:** opt-out consent is acceptable only if:
  - the purposes are obvious and not buried in a policy;
  - notice comes at or before collection;
  - opt-out is easy, immediate and persistent;
  - data is non-sensitive and destroyed or de-identified quickly.

  OPC also says not to use fingerprinting and not to knowingly track children ([OPC policy position, modified Aug 11, 2025](https://priv.gc.ca/en/privacy-topics/advertising-and-marketing/behaviouraltargeted-advertising/bg_ba_1206)). With no ad trackers, none of this is triggered.
- **What runs, and how visitors are told:**
  - **Fathom:** cookieless.
  - **YouTube:** loads only on click, with a one-line notice under the poster.
  - **Calendly:** loads on `/book`, which the visitor chose to open, with a one-line notice above it. That is notice plus implied consent for a service the visitor requested.
  - **First-touch UTMs:** kept in `sessionStorage` for the visit only, to pass into Calendly. Functional, no personal data, disclosed in the privacy notice.
- Our cookie-free setup also already meets the stricter Quebec default (tracking off until opted in) for any Quebec visitors.

### 5.4 Event taxonomy

Event names are `snake_case` and `object_action`, with a fixed list. Fathom events carry a name (and an optional value), so context comes from the page path and UTMs. **The list does not grow without a CMO sign-off.**

| Event | Fires when | Audience | Dashboard line |
|---|---|---|---|
| `book_call_click` | Any "Book a call" CTA clicked | Advertisers | Founders-page to booking rate |
| `calendly_time_selected` | Calendly `calendly.date_and_time_selected` | Advertisers | Drop-off between time picked and booked |
| `calendly_booked` | Calendly `calendly.event_scheduled` ([Calendly embed events](https://developer.calendly.com/api-docs/overview/embedding/notifying-the-parent-window)) | Advertisers | **Primary conversion** |
| `media_kit_download` | PDF link clicked | Advertisers | Interest |
| `calculator_used` | First input change, once per page view | Advertisers | Intent |
| `phone_click` / `email_click` | `tel:` / `mailto:` clicked | All | Offline intent |
| `waitlist_submitted` | Post-Feb 12 waitlist form | Advertisers | Next-window pipeline |
| `nomination_submitted` | Nomination form success | Residents, orgs | **Community voice** |
| `newsletter_signup` | Signup form success (confirmations come from the email tool) | Residents | Owned audience |
| `delivery_lookup` | Community chosen in the lookup | Residents | Rotation awareness |
| `edition_open` | Digital edition page or PDF opened | Residents | Readership online |
| `partner_click` | `/go/{advertiser}` used (also counted server-side) | Residents | **Per-partner report** |
| `offer_click` | Offer button clicked | Residents | **Offer interest** (redemptions are offline) |
| `video_play` | Poster clicked to load YouTube | Residents | **Video reach** from the site |
| `share_click` | Share button or Web Share used | All | **Social reach** seed |
| `venue_directions_click` | "Open in maps" on the venue list | Residents | **Public-place** interest |
| `venue_signup_submitted` | Become-a-pickup-location form | Venues | Venues signed |
| `event_submitted` | Event or volunteer-call form | Orgs | Community voice |
| `city_interest_submitted` | Other-cities form | Future partners | Gate evidence |
| `ugc_release_submitted` | Release form | Residents | UGC pipeline |
| `qr_scan` (server-side) | `/q/{code}` hit, counted by the redirect | Print | **QR scans per edition** |

### 5.5 UTM convention

All values are lowercase ASCII with hyphens, and never contain personal data. They work with GA4's default channel rules in case we ever switch (organic social = medium `social`; paid social = a social source plus a medium starting `paid`; email = medium `email`; [Google](https://support.google.com/analytics/answer/9756891)).

| Parameter | Rule | Allowed values (extend only through the register) |
|---|---|---|
| `utm_source` | Where the person was | `instagram`, `facebook`, `youtube`, `linkedin`, `google-business`, `newsletter`, `sales-email`, `postcard`, `print-monthly`, `print-annual`, `venue-poster`, `chamber`, `partner-share` |
| `utm_medium` | What kind of link | `social`, `paid-social`, `email`, `qr`, `vanity-url`, `referral`, `video` |
| `utm_campaign` | `{city}-{program}-{period}` | `mm-founders-2027`, `mm-nominate-2027`, `mm-ace-2027` (Annual City Edition), `mm-edition-2703` (Mar 2027), `mm-newsletter-2702`, `mm-always-on`, `series-{slug}` |
| `utm_content` | Creative or placement: `{format}-{slug}-{nn}`, or the QR code | `reel-why-founders-01`, `carousel-categories-03`, `bio`, `story-sticker`, `mm-2703-p12a` |
| `utm_term` | Paid keyword only | Usually empty |

**Examples:**
- A Meet the Founders Reel: `symplycity.com/founders?utm_source=instagram&utm_medium=social&utm_campaign=mm-founders-2027&utm_content=reel-meet-founders-04`
- A boosted version of the same Reel: `...&utm_medium=paid-social...`
- The Founders' Letter postcard: QR `symplycity.com/q/mm-letter-01` and vanity URL `symplycity.com/letter`. The first carries `utm_medium=qr`, the second `vanity-url`; both carry `utm_source=postcard`.

**The register.** One Google Sheet, "Links and QR register", holds every UTM link and code:

| Column | Example |
|---|---|
| code | `mm-2703-p12a` |
| type | QR / vanity / link |
| piece | Mar 2027 edition |
| page/slot | p12a |
| placement | story / ad / offer / video / nominate |
| advertiser | slug |
| destination | URL |
| UTMs | full set |
| owner | SMM |
| created | date |
| status | active / retired |

The SMM owns it. Nothing ships unregistered.

### 5.6 QR and short-link naming

- Format: `{city}-{piece}-{slot}`, lowercase, no ambiguous characters (no `0` and `o` mixes, no `l` and `1` pairs in slots).
  - Monthly edition: `mm-2703-p12a` (Maple Meadows, 2027-03, page 12, first code on the page).
  - Annual City Edition: `mm-ace27-p40a`.
  - Postcard: `mm-letter-01`.
  - Venue decal: `mm-venue-{slug}`.
  - Event poster: `mm-event-{slug}`.
- **Every advertiser ad gets its own code.** This closes Option A's gap: "you cannot show partners their response".
- Print the short URL under every QR (`symplycity.com/q/mm-2703-p12a` or a vanity path) for people who will not scan.

### 5.7 Calendly booking attribution (three layers, because print-heavy funnels under-report)

1. **Pass-through UTMs.**
   - The site stores the first-touch UTMs of the visit and passes them to the Calendly embed's `utm` object.
   - Calendly records `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` and `utm_term` (each under 255 characters).
   - They show on the meeting and in webhooks and the API ([Calendly help](https://calendly.com/help/how-to-source-track-your-calendly-embed-with-utm-parameters)).
2. **Site event.** `calendly_booked` in Fathom gives the page and campaign of the visit.
3. **Self-reported source.**
   - A required Calendly question: "How did you hear about SymplyCity?"
   - Options: Founders' Letter postcard / Albion Life magazine / Instagram / Facebook / LinkedIn / Chamber or BIA event / A partner told me (name) / Google search / Other.
   - On the dashboard, **self-reported source wins when the two layers disagree**, because postcards and word of mouth arrive as direct traffic.

**Pipeline.** A Calendly "invitee created" trigger, via Zapier, adds a row to the pipeline sheet with the UTMs, the answer, the category and the business name. Confirm that Avi's Calendly plan supports webhooks or Zapier triggers; if not, Avi copies the details after each booking. PandaDoc status (sent, viewed, signed) is added the same way.

### 5.8 Offer-code redemption reporting

- **Code format:** `{CITY}{EDITION}-{ADV}`, uppercase for the till. For example `MM27-BRUCES` (Annual City Edition, valid all year) and `MM2703-BRUCES` (a monthly edition). Short, readable aloud, unique per advertiser per edition.
- **The Offers sheet:** code, advertiser, edition, offer text, valid from/to, written confirmation (date and file), redemptions, reported by, reported on.
- **Collection:**
  - On the 1st of each month the partner gets a prefilled one-question link: "How many customers used `MM27-BRUCES` in {month}?" The same works by reply email or a till report.
  - Reported numbers are labelled **"self-reported by partner"** in every report and never presented as audited.
  - Partners who do not report get "not reported", never zero.
- **Pairing:** `offer_click` (site) and the offer's QR scans sit alongside redemptions in the partner's monthly report.

### 5.9 The weekly dashboard (one Google Sheet tab, every Monday at 10:00 PT, a 30-minute review with Avi and Moaziz)

| Block | Lines | Source | Who enters |
|---|---|---|---|
| **Seats** | Signed this week and cumulative **against the plan line** (green if at or above); seats open N of 43; categories open; revenue booked | Pipeline sheet | Auto via Zapier, else Moaziz |
| **Pipeline** | Calls booked, calls held, show rate, agreements sent, agreements signed, median days from booking to signature, holds expiring this week | Calendly, PandaDoc, pipeline | Auto, else Moaziz |
| **Source** | Bookings by self-reported source and by `utm_source`; signed seats by source | Pipeline | Auto |
| **Site** | Visitors to `/founders`; `book_call_click` and `calendly_booked` rates; media kit downloads; top 5 campaigns | Fathom email report | CMO |
| **Social** | Reach, engagement, link clicks and follower change by platform; Meet the Founders posts delivered against seats signed | Meta Business Suite, LinkedIn | SMM |
| **Community** | Nominations, newsletter subscribers (confirmed), event submissions | Fathom, email tool | SMM |
| **Print and QR** (from March) | Scans by code and edition; top 10 codes; partner clicks | Redirect log | CMO |
| **Video** | Views, watch hours, subscribers by series; site `video_play` | YouTube Studio, Fathom | SMM |
| **Offers and venues** (monthly) | Redemptions by code (self-reported); copies taken per venue | Offers sheet, restock counts | Moaziz |

**Rule:** one action per red line, owner named, decided in the meeting. No A/B tests before `/founders` reaches 1,000 visits a week. Below that, results are noise.

---

## 6. Messaging hierarchy and page copy priorities

### 6.1 Hierarchy (use the brief's ready-to-use texts word for word where marked)

1. **Series promise:** "Your City. Your Community. Your Story." (brief). Used in the header lockup, footer and home hero. Seven-Y rule applies.
2. **One line:** "SymplyCity publishes city magazines that tell local stories and connect residents with local businesses they can trust." (brief, word for word). Used for the home lede, meta description base and social bios.
3. **Per-audience promises:**
   - **Businesses:** partner promise "Your City. Your Business. Your Story." plus the brief's "For local businesses" paragraph, word for word **only once B1 is decided**. It describes the monthly rotation and the Annual City Edition, which are not yet sold facts for Maple Meadows.
   - **Residents:** the brief's "For residents" text. Change "Tell us at info@emerxing.com" to "Tell us" with a link to `/nominate` from Jan 4.
   - **Community groups:** "A free voice: cover and centre stories, event listings and calls for volunteers." (brief, audience table)
   - **Public places:** "A free, useful guide for visitors, with your own programs and events listed." (brief, audience table)
   - **About and other cities:** the brief's "About SymplyCity" paragraph.
4. **Proof:** "Albion Life delivered 10,000+ copies across its October and November 2026 editions, and neighbouring communities asked to be included." Keep the request log on file, because this claim will be challenged (Option A).
5. **Offer** (founders' window only): "One business per category. Founders' rates from $220 a month*, held for your term. Book by Friday, February 12, 2027."
6. **Principles** as trust copy: stories before sales; useful, not loud; honest labels; fresh, not junk mail; built to last.

### 6.2 Copy priorities by page (write in this order)

1. `/founders`: hero, FAQ v1 and includes (these carry legal weight).
2. `/book`: three lines on what we cover. Reuse the Calendly description, fixed.
3. `/nominate`: purpose and consent notice.
4. Home: hero, three principles, "For businesses" band.
5. `/links`.
6. Privacy notice.
7. Media kit v1.
8. Story pages (Albion Life archive).
9. `/maple-meadows` city page.
10. Annual edition and venues.
11. Watch.
12. Community groups.

### 6.3 Inconsistencies: resolved or flagged

| # | Inconsistency | Growth Council position |
|---|---|---|
| 1 | **SYMPLY CITY (two words, vision brief) vs SYMPLYCITY / SymplyCity (Dec 13 launch kit, Nov logo guide, prototype) vs SYMPLY.CITY** | **Recommend:** "SymplyCity" in running text, handles and hashtags (`@symplycity`, `#SymplyCity`) and SYMPLYCITY in the logo, matching the domain. People type what they see in the URL. A single coined word is easier to find, and a two-word "Symply City" invites autocorrect to "Simply City". **Flag for Avi (B5).** The site keeps the name in one config value. The SMM checks handle availability on Instagram, Facebook, YouTube and LinkedIn by Dec 15. |
| 2 | **Quarterly (prototype home "Quarterly, 6,000+ copies an edition"; Nov rate card; Option A) vs monthly rotating (vision brief)** | **Blocker B1.** Until decided, the site shows no frequency or copies-per-edition figure and runs no "how delivery works" claim for Maple Meadows. Public rates go live only with the model stated. The prototype's "Quarterly" line must be removed or confirmed before any public link to it. |
| 3 | **"$299 a month" social value (brief) and struck-through "regular" prices (Option A)** | **Not shown.** The Competition Bureau's ordinary-price tests require that most sales happened at the regular price, or that it was offered in good faith for a substantial period. Businesses "cannot invent a higher regular price" ([Competition Bureau](https://competition-bureau.canada.ca/deceptive-marketing-practices/types-deceptive-marketing-practices/ordinary-selling-price)). Neither the $299 standalone service nor Option A's "regular" prices have been sold. Instead, show what is included as a concrete count. **What would change our minds:** the paid social add-on sells at $299 a month to real clients for a substantial period. Then a comparison can be shown with substantiation on file. The same rule applies to "20,000–30,000 impressions a month": not shown until it is funded, counted per the agreement and reported. |
| 4 | **Booking links: `calendly.com/emerxing` (prototype) vs `calendly.com/emerxingmedia/30min` (brief) vs `calendly.com/tyagi-avinash` (Option A and the connected account, whose only active event is `/advertiser-conversation`)** | **Resolved by design:** `symplycity.com/book` is the only public address. **Avi picks the one Calendly event behind it (B2)** and retires or redirects the others. The connected account's event still says "Hometown Expert page" and is phone-only; fix the description and offer video. The 30-minute length matches the brief; Option A's 20 minutes is retired. |
| 5 | Three phone numbers in print (778-582-2896, 604-720-8951, 778-887-8465) | **778-887-8465 only** (as in the brief). Old numbers forwarded if possible. |
| 6 | Program names: "Founding Partner", "Trusted Advisor", "Hometown Expert" | **"Founding Partner"** for the program, "one business per category" as the plain-language rule. "Trusted Advisor" is retired on the web (it is Albion Life heritage). "Hometown Expert" is retired. "The Hometown Headliner" stays as the feature-package name. |
| 7 | Ad sizes: the prototype sells **Third** pages, but the "43 positions" inventory (Option A: 5 premium, 10 full, 12 half, 16 quarter) has no thirds | **Flag:** recount the 43 with thirds, or drop thirds. The board counter must match the real inventory. |
| 8 | Fonts and colours: Montserrat and red #CF1F2E (vision brief) vs Poppins and red #B3261E (logo guide, prototype) | **Flag** to design and brand. The OG templates wait for the answer, so it is needed by Dec 21. |
| 9 | `maplemeadows.emerxingmedia.com` is printed but not live | It must 301 to `symplycity.com/maple-meadows` (or `/founders` while the window is open) before any printed piece is in hands. |
| 10 | Labels: "Partner content" (brief) vs "paid partnership" (prototype, social) | Use both, per channel. **Web articles:** "Partner content". **Directory and showcase:** "Founding Partner · paid". **Video:** "Partner episode". **Social:** Meta's paid-partnership label plus a first-line "#ad · Partner Spotlight". The Ad Standards check stays open (Reviewer). |

---

## 7. Launch content needs

**Owners:**
- **Avi:** founder; Avinash Atri, Creative Director.
- **Moaziz:** Publisher.
- **CMO**, **SMS**, **SMM** (this council).
- **Design:** whoever owns brand templates.
- **Dev:** per the PM.

| # | Item | Used on | Permission or condition | Owner | Due |
|---|---|---|---|---|---|
| 1 | Edition model and 2027 rate card in the rates data (B1) | `/founders`, calculator, media kit, FAQ | None | Avi | **Mon Dec 21** |
| 2 | The one Calendly event, with questions and a fixed description (B2) | `/book`, bio | None | Avi | **Tue Dec 15** |
| 3 | Category list, definitions, current status (B4) | Board, Calendly, agreement | None | Moaziz | **Fri Dec 18** |
| 4 | PandaDoc Founders' agreement template, lawyer-reviewed (B3) | E-sign step | BC lawyer review | Avi | **Fri Dec 18** |
| 5 | Story and photo release review: does it cover web, social and video? New wording if not (B6) | All stories, covers, OG cards | Every featured person; guardians for minors | Moaziz | **Fri Dec 18** |
| 6 | Links and QR register sheet, and the UTM rules in 5.5 | All links | None | SMM | **Mon Dec 14** |
| 7 | Social handle and name audit (`@symplycity` across platforms; page category "magazine/community") | Bios, OG, footer | None | SMM | **Tue Dec 15** |
| 8 | 3 Albion Life partner quotes: text, headshot or logo, written permission | `/founders` | Signed permission, genuine opinion | Moaziz, SMM | **Wed Dec 23** |
| 9 | Albion Life Oct and Nov covers and 3 stories for web (including the Kanaka Creek history feature) | Stories, proof strip | Release (item 5), plus the writer's permission to republish | Avi | **Mon Dec 28** |
| 10 | OG and social templates (story, edition, partner, offer, event, with a "Partner content" variant) | Share cards, Instagram assets | Brand answer on fonts and colours (6.3, item 8) | Design, SMM | **Mon Dec 28** |
| 11 | FAQ v1 answers (terms, renewal, exit, payments, taxes, design help) | `/founders` | Lawyer read for terms | CMO, Avi | **Mon Dec 28** |
| 12 | Team photos and a 2-line bio each (Avi, Moaziz) and local scenery we own or have licensed | Home, About, `/book` | Photographer licence | Avi | **Mon Dec 28** |
| 13 | Media kit v1 (web and PDF) from the rates data | `/founders/media-kit` | Item 1 done | CMO | **Thu Dec 31** |
| 14 | Privacy notice, CASL consent texts, nomination and guardian flow | Footer, forms | Legal review | Security/Reviewer, CMO | **Thu Dec 31** |
| 15 | Founders' Letter postcard QR and vanity URL registered and tested | Postcard (lands Jan 4) | None | SMM, Dev | **Before print sign-off** |
| 16 | `/links` content and order (launch phase) | Bio | None | SMM | **Mon Jan 4** |
| 17 | YouTube channel decision, a 60–90 second trailer and 3 "Meet the Founders" shorts | `/watch`, `/founders` | Releases from on-camera partners | Avi, SMM | **Fri Jan 15** |
| 18 | Partner cards for Meet the Founders (logo, category, one line, opt-in) | `/founders/partners` | Opt-in on the agreement or welcome form | SMM | **From Mon Jan 18, weekly** |
| 19 | 2 partner case-story videos (30–60 s) plus written versions | `/founders` | Release; any results only in the partner's own words, in writing | SMM, Avi | **Fri Jan 22** |
| 20 | Annual City Edition: reader offers confirmed in writing; codes issued | `/offers` | Written confirmation per advertiser (brief) | Moaziz | **Before the ACE goes to print** |
| 21 | Venue list with written permission from each venue (city-run libraries and rec centres through the cities) | `/annual` venue list | Written venue permission | Avi | **Before ACE distribution (Jan)** |
| 22 | Annual City Edition programs and events in structured form | Events page | Organisers' listings | Moaziz | **On ACE publication** |
| 23 | FAQ v2 and media kit v2 (ROI comparison recomputed, sourced) | `/founders` | None | CMO | **Mon Feb 1** |
| 24 | Zone map and 2027 delivery calendar (community names, months) | Delivery lookup, `/founders` | None | Avi, Moaziz | **Fri Feb 12** |
| 25 | Feb 13 switch copy (closed state, regular rates or waitlist) | `/founders`, `/book` | Regular rates decided | CMO, Avi | **Fri Feb 5** |
| 26 | Request log for "neighbours asked" (who, where, when) | Defends the proof claim | Internal only | Moaziz | **Ongoing; current by Jan 4** |

---

## 8. Challenges for other roles

**Architect and Developer**
1. **Data, not copy.** Rates, edition model, reach figures, categories and board status, zones, venues and offers must live in data that Avi or Moaziz can edit. A change must reach the live site **within one hour without a developer**. Decide sheet-backed rebuild or JSON in the repo and say how the non-technical edit works.
2. **`/q/{code}` and `/go/{advertiser}`.**
   - They must count hits server-side with no IP storage, append UTMs and allow only registered codes (no open redirect).
   - They must survive a host change, because printed codes outlive hosting decisions. Tell us where the register lives.
3. **Domains.** `maplemeadows.emerxingmedia.com` is already printed and must 301. Confirm the canonical host (`symplycity.com` or `www.symplycity.com`) before the first QR is printed.
4. **Calendly embed.** Pass first-touch UTMs via `utm`, and listen for `calendly.event_scheduled` and `calendly.date_and_time_selected`. Without this, item 5.7 fails.
5. **OG images generated per page at build**, including the "Partner content" variant. Under 1 MB, with width and height declared.

**Security engineer**
1. `Referrer-Policy` must be `strict-origin-when-cross-origin`, or YouTube embeds fail with Error 153 (see 4.6). Please do not ship `no-referrer` or `same-origin`.
2. The CSP must allow Calendly, `youtube-nocookie.com` (on click) and Fathom, and **no Meta domains**.
3. Forms (nominate, newsletter, events, venue, release) need spam protection. Pick something that sets no tracking cookies.
4. Strip EXIF and location data from any image we publish.
5. The redirect service is the highest-value target on the site: a hijacked printed QR cannot be recalled.

**SEO specialist**
1. Navigation uses "Stories", not "News". Use Article, not NewsArticle, schema. This keeps us clear of Meta's news block and avoids a news-outlet label we do not want.
2. Partner directory and offer pages may be thin. Decide index or noindex rules.
3. Page-title format with the city title ("SymplyCity : Maple Meadows" does not suit titles). Your call once B5 is decided.

**PM**
1. The site is off the Dec 14 critical path (see the Dec 14 to Jan 3 bridge). **The Jan 4 minimum set is not optional.** If it cannot ship, tell us by **Mon Dec 21** so Jan 4 campaigns route to Calendly directly.
2. Blockers B1 to B6 need owners and dates in the plan.
3. The meaning of "e2e utwebqdev" is still unknown. Do not let it delay Jan 4.

**Researcher**
1. Confirm the Calendly plan supports webhooks or the Zapier "invitee created" trigger.
2. Confirm which account owns `calendly.com/emerxing` and `/emerxingmedia/30min` (blocked from this session).
3. Re-check Meta's Canadian news status in round 2.
4. Check social-handle availability.

**Reviewer and legal**
1. Kill or substantiate: "$299 value", struck-through "regular" prices, "20,000–30,000 impressions", "6,000+ copies" (until B1).
2. Check the "Partner content", "#ad · Partner Spotlight" and "Founding Partner · paid" labels against Ad Standards.
3. The agreement must say how social promotion is counted and that results are not guaranteed.

**QA**
1. Test the end-to-end funnel on Jan 4 with a real booking (book, then UTMs on the meeting, then a pipeline row, then the agreement, then a signature, then the board flips). Repeat after every rates or category change.
2. Test the Feb 13 switch with a date override before Feb 5.

**Design and brand**
- Settle Montserrat vs Poppins and #CF1F2E vs #B3261E by Dec 21. Share cards, decals and QR frames all wait for it.

---

## Sources (accessed Dec 13, 2026; paraphrased)

**Project:**
- `context.md`, `brief.md`
- Prototype: https://claude.ai/artifact/GccS6ireEMGXDjjnYpJvwt
- Drive: "Maple Meadows – GTM Strategy, Option A: The Founders' Edition" (Nov 23, 2026)
- Calendly connected account (read-only)
- PandaDoc template list (read-only)

**Meta and social:**
- Meta news status: https://www.cp24.com/news/canada/2026/11/18/minister-says-discussions-with-meta-confidential-following-reports-of-possible-deal/ · https://dailyhive.com/canada/meta-news-coming-back-canada
- Meta oEmbed changes: https://developers.facebook.com/blog/post/2025/04/08/oembed-updates/
- Facebook OG images: https://developers.facebook.com/docs/sharing/webmasters/images/
- Meta engagement audiences: https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/guides/engagement-custom-audiences
- Instagram bio links: https://techcrunch.com/2023/04/18/instagram-takes-on-linktree-and-others-with-support-for-up-to-5-links-in-bio/amp
- Instagram caption-link test: https://petapixel.com/2026/03/16/instagram-begins-testing-clickable-links-in-post-captions/
- Instagram sizes: https://www.oktopost.com/blog/instagram-grid-size-guide/

**Video:**
- YouTube Error 153: https://til.simonwillison.net/youtube/fixing-153-embed

**Booking and analytics:**
- Calendly UTMs: https://calendly.com/help/how-to-source-track-your-calendly-embed-with-utm-parameters
- Calendly embed events: https://developer.calendly.com/api-docs/overview/embedding/notifying-the-parent-window
- Fathom: https://usefathom.com/ · https://usefathom.com/pricing · https://usefathom.com/docs/integrations/calendly
- Plausible plans: https://plausible.io/docs/subscription-plans
- GA4 channel rules: https://support.google.com/analytics/answer/9756891

**Law and standards:**
- OPC on behavioural advertising: https://priv.gc.ca/en/privacy-topics/advertising-and-marketing/behaviouraltargeted-advertising/bg_ba_1206
- Bill C-36: https://www.dlapiper.com/en/insights/publications/2026/06/canada-tables-bill-c36-the-protecting-privacy-and-consumer-data-act
- CASL: https://crtc.gc.ca/eng/com500/guide.htm
- Ordinary selling price: https://competition-bureau.canada.ca/deceptive-marketing-practices/types-deceptive-marketing-practices/ordinary-selling-price
- Ad Standards (via Bennett Jones): https://www.bennettjones.com/Insights/Blogs/2025/12/Canadian-Code-of-Advertising-Standards-for-Influencer-Marketing

**Blocked from this session (not verified):** https://calendly.com/emerxing, https://calendly.com/emerxingmedia/30min
