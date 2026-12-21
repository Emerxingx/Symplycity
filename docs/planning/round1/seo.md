# SEO Specialist, Round 1: symplycity.com (technical, local and AI-answer visibility)

Role: SEO Specialist · Prepared Sun Dec 13, 2026 · Inputs: `context.md`, `brief.md`, live search checks on Dec 13, 2026.

**How this was checked, and its limits.** I ran WebSearch on the six local queries in the task, on the reference sites and on current Google guidance. WebFetch was blocked in this session because the permission prompt went unanswered. So I saw result titles and URLs only, not page contents. The blocked URLs were developers.google.com/search/docs/appearance/structured-data/search-gallery and developers.google.com/search/docs/appearance/ai-features. Where a decision depends on the exact wording of a Google page, it is marked **[verify]**, and QA should open that page before build. WebSearch is not a geo-located Google SERP: it shows no map pack and no AI Overview. Ranking observations are directional only.

---

## 0. Decisions at a glance

| # | Decision | One-line reason |
|---|---|---|
| D1 | **One domain, subfolders**: `https://www.symplycity.com/{title}/…`. No subdomains and no per-city domains. | A new domain has no authority, and splitting it across hosts would multiply the link building needed. BVM and Stroll both keep every title in subfolders of one domain. |
| D2 | **Canonical host `www.symplycity.com`**, HTTPS, lowercase, trailing slash on HTML pages, and a self-referencing absolute canonical. | `www` is the form printed on all materials, and it is the simplest DNS setup on Netlify or Vercel. |
| D3 | **Place model: title, then municipality, then community**: `/maple-meadows/maple-ridge/albion/`. | People search by municipality. Some community names exist in both municipalities (e.g. "Town Centre"). Municipality boundaries never change, while delivery zones will. |
| D4 | **The title slug stays `/maple-meadows/`**, but every title tag, H1 and meta description says "Maple Ridge & Pitt Meadows". | The URL matches the printed brand, and the on-page text matches how people search. |
| D5 | **HTML first. Every story is its own HTML page. The PDF is a download/flipbook supplement served with `X-Robots-Tag: noindex`.** | A PDF of the whole edition would compete with the story pages and is weak for snippets, CWV, accessibility and AI citation. |
| D6 | **Advertiser-written content lives in `/{title}/partner/`.** It is labelled, carries `rel="sponsored"` links, and is typed `Article` + `AdvertiserContentArticle` with a `sponsor`. | This meets Ad Standards and Google link policy. It also keeps paid content in one folder that can be isolated if Google's site-reputation rules tighten. |
| D7 | **Structured data**: NewsMediaOrganization + WebSite (site name), Article, Event (in-person only), VideoObject, BreadcrumbList, ImageObject credits. Directory listings use `about: LocalBusiness`, nested, with no ratings. **No FAQPage. No HowTo.** | Use only what Google still renders, or what clearly helps entity understanding. FAQ rich results were ended in 2026. |
| D8 | **No municipality × category pages** (e.g. no `/maple-ridge/dentists/`). Directory categories sit at title level, and buying guides carry the "hire" intent. | One advertiser per category would make such pages thin doorway pages. |
| D9 | **Publish gate for place pages**: a community page is indexable only when it has an original profile plus at least 3 linked items (stories, events, venues, businesses). | This keeps place pages from becoming doorway pages. |
| D10 | **One Google Business Profile** (service-area business, address hidden) for the publication, created after the business name is registered and a real verification address is chosen. | It is eligible, but only with a real address and a registered name. Mailbox addresses get profiles suspended. |
| D11 | **No hreflang now.** Set `lang="en-CA"`. Add hreflang only if a national page gets a genuinely different US version. | City pages are not language or region variants of each other. |
| D12 | **SSG (static) with on-demand rebuilds** for events and directory. All indexable content is in the initial HTML. | This gives the best Core Web Vitals and the simplest hosting, and it suits the monthly cadence. |
| D13 | **Non-production hosts** (deploy previews, e2e "utwebqdev") get auth plus `X-Robots-Tag: noindex, nofollow`. A CI test fails the build if production ever emits noindex. | Staging leaks and noindex leaking into production are the two most common launch-killers. |
| D14 | **AI crawlers**: allow search and answer bots (Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot/Claude-User, Applebot). Block training-only bots (GPTBot, Google-Extended, CCBot, ClaudeBot, Applebot-Extended, Meta-ExternalAgent) until the story/photo release covers AI training. | Citation needs retrieval access. Training use of families' stories and photos isn't covered by the release. |
| D15 | **llms.txt: yes, minimal, auto-generated, lowest priority.** No expected effect on Google. | It costs about an hour and does no harm. Google says it doesn't use it. Both BVM and Stroll publish one. |
| D16 | **IndexNow: yes.** Bing Webmaster Tools: yes. GSC Domain property via DNS: yes. | Bing's index feeds Copilot and, in part, other assistants. IndexNow is cheap. |

---

## 1. URL architecture

### 1.1 Subfolders vs subdomains vs separate domains: **subfolders**

- **Decision:** All titles live on `www.symplycity.com` in subfolders: `/maple-meadows/`, later `/langley/` and `/coquitlam/`.
- **Why:**
  - symplycity.com has no indexed footprint today. A Dec 13 search for the brand returned nothing about it, so every link earned should strengthen one host.
  - One domain means one GSC property, one sitemap index, one codebase and one Organization entity.
  - Both reference networks do the same thing. BVM's title pages are at `bestversionmedia.com/magazines/{CODE}` (e.g. `/magazines/BLUE`). Stroll's are at `strollmag.com/locations/{community}-{state}/`, plus `/states/{State}/` hubs.
- **Rejected:**
  - *Subdomains* (`maplemeadows.symplycity.com`). Google crawls each host separately, so each needs its own Search Console, sitemap and robots setup. Authority sharing is less direct. Nothing is gained.
  - *Separate domains per city.* This means N× link building, N× entities and N× GBPs. It would only make sense if titles were franchised and owned by licensees.
- **What would change my mind:** licensees who must own their city site outright under the licence model (an open decision in the brief). Even then, I'd start them on a subfolder and give them a domain only by contract.
- **Consequence to accept:** Google site names work at domain and subdomain level, not per subfolder ([Google site names doc](https://developers.google.com/search/docs/appearance/site-names), [subdomain support](https://www.searchenginejournal.com/google-expands-site-names-support-for-subdomains/492782)). Every result will show the site name "SymplyCity" (final form pending, see §9). The city therefore has to appear in the title tag.

### 1.2 The "Maple Meadows" problem

- "Maple Meadows" is not a place name people search for. It is a West Coast Express station in Maple Ridge ([Wikipedia](https://en.wikipedia.org/wiki/Maple_Meadows_station)) and a road and business name (e.g. "Maple Meadows Dental" ranks in the dentist SERP). Locals call the two-city area **"Ridge Meadows"**, as in the Ridge Meadows Chamber of Commerce ([mapleridge.ca](https://www.mapleridge.ca/node/4547)), Ridge Meadows Hospital and Ridge Meadows RCMP.
- **Decision:** The URL keeps the brand slug `/maple-meadows/`. URL words are a very light ranking signal, and the slug must match print and QR codes. All ranking text uses the municipalities instead:
  - Title tag and H1 of the hub: "Maple Ridge & Pitt Meadows…".
  - The municipality hubs `/maple-meadows/maple-ridge/` and `/maple-meadows/pitt-meadows/` are real pages, each targeting "{municipality} events / things to do / local stories".
  - Breadcrumbs: Home › Maple Meadows › Maple Ridge › Albion.
  - Structured data: `areaServed` / `spatialCoverage` lists both municipalities, with `sameAs` to their Wikipedia/Wikidata entries.
  - "Ridge Meadows" is used naturally in body copy and in the GBP description.
- **Rejected:**
  - A top-level `/maple-ridge/` plus `/pitt-meadows/`. This splits the title's editions, rates and directory across two roots.
  - `/maple-ridge-pitt-meadows/`. It is long and breaks when title names differ from geography.
- **What would change my mind:** if the title is renamed, or if GSC shows the hubs failing to rank for municipality queries after 6 months while competitors with municipality-root URLs win. Then test `/maple-ridge/` hubs with 301s.

### 1.3 Full URL pattern list

All paths are lowercase, `{title}` = `maple-meadows`, `{muni}` = `maple-ridge` or `pitt-meadows`, and every HTML page ends with a trailing slash.

| Page type | Pattern | Example | Index? |
|---|---|---|---|
| Home (series) | `/` | `/` | Yes |
| Cities list | `/cities/` | `/cities/` | Yes. Future cities appear as rows here only, with no "coming soon" pages. |
| City (title) hub | `/{title}/` | `/maple-meadows/` | Yes |
| Municipality hub | `/{title}/{muni}/` | `/maple-meadows/pitt-meadows/` | Yes |
| Community page | `/{title}/{muni}/{community}/` | `/maple-meadows/maple-ridge/albion/` | Yes, once it passes the publish gate (§4.5) |
| Editions archive | `/{title}/editions/` | `/maple-meadows/editions/` | Yes |
| Monthly edition | `/{title}/editions/{yyyy-mm}/` | `/maple-meadows/editions/2027-03/` | Yes |
| Annual City Edition | `/{title}/editions/{yyyy}-annual/` | `/maple-meadows/editions/2027-annual/` | Yes |
| Edition PDF | `/{title}/editions/{yyyy-mm}/symplycity-{title}-{month}-{yyyy}.pdf` | `…/2027-03/symplycity-maple-meadows-march-2027.pdf` | **No** (`X-Robots-Tag: noindex`) |
| Delivery calendar | `/{title}/delivery-calendar/` | `/maple-meadows/delivery-calendar/` | Yes |
| Stories index | `/{title}/stories/` | `/maple-meadows/stories/` | Yes |
| Cover / centre / feature story | `/{title}/stories/{slug}/` | `/maple-meadows/stories/a-century-on-the-family-farm/` | Yes. Story type is a field, not a path, so reclassifying never changes the URL. |
| Buying guides index | `/{title}/guides/` | `/maple-meadows/guides/` | Yes |
| Buying guide (editorial) | `/{title}/guides/{slug}/` | `/maple-meadows/guides/how-to-choose-a-dentist/` | Yes |
| Partner content (advertiser-written) | `/{title}/partner/{slug}/` | `/maple-meadows/partner/five-questions-before-you-renovate/` | Yes, labelled (D6) |
| Topic hub (domain series) | `/{title}/topics/{topic}/` | `/maple-meadows/topics/home-and-property/` | Yes. It merges stories, guides, videos and directory categories for one domain. |
| Things to do (evergreen, refreshed monthly) | `/{title}/things-to-do/` | `/maple-meadows/things-to-do/` | Yes |
| Events index | `/{title}/events/` | `/maple-meadows/events/` | Yes |
| Event (series or one-off) | `/{title}/events/{slug}/` | `/maple-meadows/events/pitt-meadows-day/` | Yes. Annual events reuse one URL each year. |
| Directory home | `/{title}/directory/` | `/maple-meadows/directory/` | Yes |
| Directory category | `/{title}/directory/{category}/` | `/maple-meadows/directory/dentists/` | Yes if ≥3 listings or an attached guide, otherwise noindex,follow |
| Directory listing | `/{title}/business/{business-slug}/` | `/maple-meadows/business/maple-meadows-dental/` | Yes if it meets the content minimum (§3.3), otherwise noindex,follow |
| Reader offers | `/{title}/offers/` | `/maple-meadows/offers/` | Yes. Each offer lives on its listing page with no separate offer URLs. |
| Video hub (all cities) | `/video/` | `/video/` | Yes |
| Video series (per city) | `/{title}/video/{series}/` | `/maple-meadows/video/home-and-property/` | Yes |
| Video episode | `/{title}/video/{series}/{episode-slug}/` | `/maple-meadows/video/home-and-property/roof-replacement-costs/` | Yes, as a watch page (video is the main content) |
| Find a copy (Annual Edition venues) | `/{title}/find-a-copy/` | `/maple-meadows/find-a-copy/` | Yes. One page listing all venues, with no thin per-venue pages. |
| Advertise (series) | `/advertise/` | `/advertise/` | Yes |
| Advertise (per city) | `/{title}/advertise/` | `/maple-meadows/advertise/` | Yes. Rates come from editable data. |
| Media kit PDF | `/{title}/advertise/media-kit.pdf` | | **No** (noindex: rates change) |
| Nominate (series) | `/nominate/` | `/nominate/` | Yes (chooses the city) |
| Nominate (per city) | `/{title}/nominate/` | `/maple-meadows/nominate/` | Yes |
| Submit an event | `/{title}/events/submit/` | | noindex (form) |
| About | `/about/` | | Yes |
| Editorial standards | `/about/standards/` | | Yes (cover policy, labels, corrections, consent, funding) |
| Team / masthead | `/about/team/` | | Yes |
| Author page | `/authors/{person-slug}/` | `/authors/moaziz-william/` | Yes, if at least 1 byline |
| Contact | `/contact/` | | Yes |
| Legal | `/legal/privacy/`, `/legal/terms/`, `/legal/consent/` (release and withdrawal) | | Yes (low priority) |
| Accessibility statement | `/accessibility/` | | Yes |
| Internal search | `/search/?q=` | | Disallowed in robots.txt and never linked |
| Print QR short links | `/q/{code}` | `/q/mm2703-cover` | 302 to the canonical URL + UTM. Not in sitemaps. |
| Print vanity paths | `/{word}` | `/albion` → 301 | 301 only, never linked internally |

### 1.4 Slug rules

1. Characters: `a–z`, `0–9`, `-`. ASCII transliteration (é→e, ñ→n, apostrophes dropped: "Lou's Café" → `lous-cafe`).
2. Length: aim for 3–6 words and ≤ 60 characters. No stop-word stripping that changes meaning.
3. No dates in story, guide or event slugs. Editions are the exception, because they are date-identified (`yyyy-mm`).
4. No database IDs, no file extensions on HTML, no spaces. Stroll's `/states/New Jersey/` shows the problem with spaces.
5. **Slugs are immutable after publish.** If one must change, the CMS writes a 301 automatically from old to new, and the redirect is never deleted.
6. **Reserved words** that can't be used as municipality or community slugs: `editions, stories, guides, partner, topics, things-to-do, events, directory, business, offers, video, find-a-copy, delivery-calendar, advertise, nominate, about, authors, search, q, legal, cities`.
7. **Title slugs are globally unique.** Collisions get a province or state suffix, for the later title only. Example: a future Langley, WA becomes `/langley-wa/`, while BC's `/langley/` stays.
8. Municipality slugs use the official name (`maple-ridge`, `pitt-meadows`). Community slugs follow the city's own neighbourhood names where they exist ([Maple Ridge neighbourhoods](https://www.mapleridge.ca/node/2372)), not delivery-zone names. Zones are an operational overlay and never appear in URLs.
9. Business slugs use the trading name, plus the municipality only on collision (`smith-plumbing-pitt-meadows`).

### 1.5 Host, slash, case, canonical and parameters

- **Host:** `https://www.symplycity.com` is canonical. The apex `symplycity.com` and all `http://` requests 301 to it in one hop.
- **Trailing slash:** HTML pages always end with `/`. The non-slash form 301s to it. Files (`.pdf`, `.xml`, `.txt`, images) never get one.
- **Case:** any uppercase path 301s to lowercase. Printed URLs are always lowercase.
- **Canonical:**
  - Every indexable page has a self-referencing absolute canonical.
  - Paginated pages (`?page=2`) are self-canonical, never pointed at page 1.
  - Filtered or sorted views (`?muni=`, `?month=`, `?sort=`) canonicalize to the unfiltered page.
  - Tracking parameters (`utm_*`, `fbclid`, `gclid`) are ignored by the canonical.
  - A canonical never points to a redirected, noindexed or 404 URL.
  - Syndicated copies elsewhere (e.g. on emerxingmedia.com or a partner site) must point their canonical to symplycity.com.
  - Partner content must be original to SymplyCity. If an advertiser insists on republishing its own blog post, our page canonicalizes to their URL. That costs us the ranking, which is why originals are required.
- **QR codes:**
  - Print QR codes point to `/q/{code}`, never to final URLs. This lets us retarget after printing and count scans, a success metric in the brief.
  - `/q/` returns **302** to the canonical URL with `utm_source=print&utm_medium=qr&utm_campaign={title}-{yyyy-mm}&utm_content={slot}`.
  - Codes are never reused.

### 1.6 Future cities and countries

- **No country folders** (`/ca/`, `/us/`). City titles are unique places, not regional variants. Each page sets `lang="en-CA"` or `lang="en-US"` and shows currency in its own data.
- **hreflang is not needed now.** Add it only if a series-level page (e.g. `/advertise/`) needs a genuinely different US version, with different prices, currency or FTC wording. Then use `/advertise/` (en-CA) and `/us/advertise/` (en-US) with reciprocal hreflang and an `x-default`.
- French (fr-CA) would need hreflang if titles are ever published in French.

---

## 2. Indexability of the magazine: HTML first, PDF as supplement

- **Decision:**
  - Every cover story, centre story, guide and community section is published as its own HTML page, the day the edition lands, from the same CMS record used for print.
  - The edition page (`/editions/2027-03/`) is a real table of contents: cover image, deck, list of stories with links, the community it went to, the delivery dates, advertisers in the edition, and a "Read the print edition" flipbook. The flipbook is a self-hosted viewer loaded only on click, so it doesn't hurt LCP or INP.
  - The PDF is served with `X-Robots-Tag: noindex`. It stays crawlable (not blocked in robots.txt) so Google can see the header.
- **Why:**
  - Search and AI engines cite passages. A 40-page PDF ranks for nothing in particular, has no internal links or breadcrumbs, can't carry Article or Event markup, loads badly on phones, and is usually poorly tagged for screen readers.
  - HTML story pages can be updated, interlinked with businesses, events and videos, and given proper bylines and dates.
  - The PDF and the HTML story are near-duplicates. Indexing both splits signals.
- **Rejected alternatives:**
  - *PDF indexed with a `Link: rel=canonical` HTTP header to the edition page.* The canonical is only a hint, and the PDF (all stories) is not equivalent to the edition page (a contents list), so Google may ignore it.
  - *Issuu or another hosted flipbook as the primary reader.* Issuu ranks strongly. Old Black Press Maple Ridge PDFs on issuu.com still rank for "Maple Ridge magazine" today, so our content would compete with a copy on someone else's domain.
  - *Both indexed.* Cannibalization.
- **If the team still wants Issuu/Heyzine for reach:** upload only after the HTML pages are indexed (check in GSC), and put a link to the HTML edition on page 1 of the uploaded PDF.
- **What would change my mind:** none for stories. For the Annual City Edition's directory and calendar sections, the HTML pages already cover it, so this rule holds there too.
- **Web vs print timing:** the cover story goes live on delivery day. The centre story follows one week later, and guides go out weekly through the month. This gives steady freshness and one social post a week (see §5.3).

---

## 3. Structured data plan

### 3.1 What Google currently supports (as relevant to us)

- **Still rendered or used:** Article (Article, NewsArticle, BlogPosting), Breadcrumb, Event, Video, Organization (logo, contact, `sameAs`), site name (WebSite), and image metadata (credit and licence).
- **Gone or not worth doing:**
  - FAQ rich results were ended for all sites in 2026, completing a 3-year phase-out ([SER](https://www.seroundtable.com/google-drops-faq-rich-results-41298.html), [Search Engine Land](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957)).
  - HowTo has been gone since 2023 ([Google blog](https://developers.google.com/search/blog/2023/08/howto-faq-changes)).
  - Several rarely used types were retired in June and November 2025 ([Google blog Jun 2025](https://developers.google.com/search/blog/2025/06/simplifying-search-results), [Nov 2025 update](https://developers.google.com/search/blog/2025/11/update-on-our-efforts)).
  - Event structured data was updated, and online-event support dropped ([SER](https://www.seroundtable.com/google-event-recipe-structured-data-update-39544.html)). We only mark up in-person events.
  - **[verify]** QA must confirm Article, Event, Video, Breadcrumb, Organization and image metadata are all still in the Search Gallery before build.
- **Principle:** markup must match visible content. Generate it from the CMS, never hand-write it, and validate it in CI (Rich Results Test or schema validator). Use one `@graph` per page with stable `@id`s.

### 3.2 Entity graph (site-wide)

- `https://www.symplycity.com/#org`: **NewsMediaOrganization** "SYMPLY CITY" (final text form pending, §9). It carries:
  - `alternateName` (the other spellings: SymplyCity, SYMPLYCITY, SYMPLY.CITY), logo (the seal, ≥112×112, on a plain background), `url`, `email`, `telephone` 778-887-8465.
  - `sameAs`: YouTube, Instagram, Facebook, LinkedIn, GBP Maps URL, and Wikidata once it exists.
  - `parentOrganization`: Organization **EmerXing Media** (`https://www.emerxingmedia.com/#org`). Its `legalName` is still to be confirmed.
  - `publishingPrinciples` and `ethicsPolicy` → `/about/standards/`, `correctionsPolicy` → `/about/standards/#corrections`, `ownershipFundingInfo` → `/about/standards/#funding`, `masthead` → `/about/team/`, `actionableFeedbackPolicy` → `/contact/`, and `areaServed`.
  - Why NewsMediaOrganization rather than plain Organization: it is a valid Organization subtype, and its trust properties map one-to-one onto our editorial standards page. That is exactly the signal AI systems and reviewers look for.
- `https://www.symplycity.com/#website`: **WebSite** with `name` and `alternateName` (for the site-name system) and `publisher` → `#org`. It goes on the home page only.
- emerxingmedia.com must use the same `@id` for EmerXing Media and list SYMPLY CITY as `subOrganization`, so the cross-domain graph agrees.
- Each title is a **Periodical** `…/maple-meadows/#periodical`. It has name "SYMPLY CITY : Maple Meadows", `publisher` → `#org`, `spatialCoverage` → Place Maple Ridge and Place Pitt Meadows (each with `sameAs` to Wikipedia/Wikidata), `inLanguage` en-CA and `isAccessibleForFree` true. It produces no rich result. It is kept because it is generated, costs nothing, and makes the title/municipality relationship explicit for AI answers.

### 3.3 Per page type

| Page type | Types | Key properties and notes |
|---|---|---|
| Home | WebSite, NewsMediaOrganization, BreadcrumbList (none on home) | Organization markup goes on home and About only, not on every page. |
| City hub, municipality hub, community page | CollectionPage + BreadcrumbList; `about` → Place (with `sameAs` to Wikipedia/Wikidata where it exists, e.g. [Albion, BC](https://en.wikipedia.org/wiki/Albion,_British_Columbia)); `isPartOf` → Periodical | No LocalBusiness or "Place" spam. One Place per page. |
| Edition (monthly or annual) | PublicationIssue (`issueNumber`, `datePublished`, `isPartOf` → Periodical, `hasPart` → Articles, `image` = cover) + BreadcrumbList | No rich result. It is kept for entity and edition clarity. |
| Cover, centre or feature story | **Article** + BreadcrumbList | `headline`, `image` (3 crops 16:9, 4:3, 1:1, ≥1200 px wide), `datePublished`/`dateModified` with time zone, `author` → Person (`url` to the author page; name only in `name`), `publisher` → `#org`, `isPartOf` → PublicationIssue, `about`/`mentions` → Person/Organization/Place featured (Persons only with consent), `video` → VideoObject if embedded. Not NewsArticle: these are features, not news. Use NewsArticle only if hard community news is ever published. |
| Paid feature written by our editors (e.g. Hometown Headliner cover) | Article + `sponsor` → the business | Visible label "Sponsored feature" above the headline. All links to the sponsor are `rel="sponsored"`. |
| Partner content (advertiser-written) | `["Article","AdvertiserContentArticle"]` + `sponsor` + BreadcrumbList | AdvertiserContentArticle is a schema.org type for paid advertorials ([schema.org news vocabulary](https://auto.schema.org/docs/news.html)). Visible "Partner content · Paid for by {Business}" label in the card, above the headline and in social shares. Author = the advertiser's named expert. **[verify]** in the Rich Results Test that the multi-type still validates as Article; if not, fall back to `Article` + `sponsor`. |
| Buying guide (editorial) | Article + BreadcrumbList | No HowTo or FAQ markup. Checklists are visible HTML lists. |
| Directory category | CollectionPage + BreadcrumbList | No ItemList carousel: Google only renders those for a few verticals. |
| Directory listing | WebPage + BreadcrumbList, `about` → **LocalBusiness** (most specific subtype, e.g. Dentist), with name, url (their site), telephone, address *only if they have a storefront*, `sameAs` (their GBP and social) | **We are not the business, so the LocalBusiness is nested under `about`, never top-level as if we owned it.** Never add `aggregateRating`/`review`, because we don't collect reviews. NAP must match the business's own GBP exactly, which makes the listing a clean citation for the advertiser (a selling point). **Content minimum to index:** ≥150 words of our own description, plus at least one of an offer, a story, a video or a guide link. Otherwise the listing is noindex,follow. |
| Event | **Event** + BreadcrumbList on the event detail page only | `name`, `startDate`/`endDate` with offset (−08:00/−07:00), `eventStatus`, `eventAttendanceMode` = Offline, `location` → Place with full address, `organizer`, `offers` (if ticketed), `image`, `description`. Not for business hours, sales or "every day" promotions. Recurring events get one page with an `eventSchedule` or one Event node per upcoming date. |
| Things-to-do and events index | CollectionPage + BreadcrumbList | Event markup stays on detail pages only. |
| Video series | CreativeWorkSeries (PodcastSeries for audio-first) + BreadcrumbList | |
| Video episode | **VideoObject** + BreadcrumbList | `name`, `description`, `thumbnailUrl`, `uploadDate` (with time zone), `duration`, `embedUrl` (YouTube), `transcript`. Optional `Clip` key moments; YouTube chapters also work. The video must be the main, above-the-fold content, or Google won't treat it as a watch page. |
| Find a copy (venues) | WebPage, `mainEntity` → ItemList of Place/Library/etc. with addresses | Answers "where can I pick up…" for AI and Maps queries. |
| Advertise | WebPage + BreadcrumbList | No Product/Offer markup (no rich result for services). Visible Q&A section in plain HTML (no FAQPage). |
| About / standards / team | AboutPage + `#org`; Person for team members (`jobTitle`, `worksFor`, `sameAs` LinkedIn) | |
| Author page | ProfilePage, `mainEntity` → Person | |
| Contact | ContactPage | |
| Legal | WebPage | |
| All images (stories) | ImageObject with `creditText`, `creator`, `copyrightNotice`, `license` (→ `/legal/terms/#images`) | Supports Google Images credit display and deters scraping. |

**Not used, with reasons:** FAQPage (rich result ended), HowTo (ended), Speakable (beta, news-only), Review/AggregateRating (we don't review), ClaimReview (retired), and sitelinks SearchAction (retired 2024).

---

## 4. Local SEO strategy

### 4.1 Google Business Profile

- **Eligibility:**
  - Google requires in-person contact with customers during stated hours. A service-area business (SAB) that visits customers qualifies ([GBP guidelines](https://support.google.com/business/answer/3038177), [service areas](https://support.google.com/business/answer/9157481)).
  - SymplyCity's sales team meets advertisers at their premises, so it fits as an SAB.
  - A magazine that "only distributes" would not. The profile must describe the real service: advertising consultations at client locations.
- **Decision:** one profile, created after two prerequisites are met:
  1. **Registered business name.** The profile name must be the real-world name used on the site, cover and stationery. Register "SYMPLY CITY" (final form) as a BC business name for the operating entity, or use "EmerXing Media" if that's the only registered name. No city or keyword stuffing: "SYMPLY CITY : Maple Meadows" is allowed only if that exact name is used everywhere as the business name, and it isn't (it's the title).
  2. **A real verification address** inside or near the service area, hidden on the profile. **[verify]** If "5307 Victoria Drive #1359" is a mailbox-rental unit, it can't be used, because virtual offices and mailboxes are a common suspension trigger.
- **Settings:**
  - Primary category "Publisher" (or "Magazine publisher" if offered at setup: **[verify]**). Secondary category is none, or "Advertising agency" only if we really sell campaigns.
  - Service areas: Maple Ridge, Pitt Meadows. Add more areas only when those titles launch and are served by the same team (Google caps service areas, and they must stay within about 2 hours' drive).
  - Website: `https://www.symplycity.com/maple-meadows/?utm_source=gbp&utm_medium=organic`.
  - Hours: real appointment hours. Description: mentions "Maple Ridge and Pitt Meadows" and "Ridge Meadows".
- **Content:**
  - Weekly GBP posts (each new story or guide).
  - Photos of real editions in real venues.
  - Products: "Monthly magazine ad", "Annual City Edition placement", "Video feature" (with "Learn more" linking to the advertise page).
  - Q&A seeded honestly.
  - Ask advertisers, not readers, for reviews. Never incentivize reviews.
- **Future cities:** a new profile only where a team actually operates from a separate base. Otherwise extend the service area.
- **What would change my mind:** a suspension on verification. Then fall back to Bing Places and Apple Business Connect plus the entity work in §7, and appeal with business licence evidence.

### 4.2 Citations and NAP

- **Canonical NAP** (to be fixed before any listing goes live):
  - Name: the final brand form.
  - Phone: 778-887-8465.
  - Address: hidden, with service areas only.
  - URL: one consistent URL, the same one as GBP.
  - Email: preferably an `@symplycity.com` address (see §9).
- **Tier 1** (week 1 after GBP): Bing Places (import from GBP), Apple Business Connect, Facebook Page, Instagram, YouTube channel, LinkedIn company page.
- **Tier 2:** Yellow Pages Canada / Canada411, Canpages, Yelp.ca, BBB (free listing, not accreditation), Foursquare, Nextdoor business page, and Alignable (an active Pitt Meadows business network: [Alignable newsletter](https://www.alignable.com/pitt-meadows-bc/newsletters/nov-8-2026)).
- **Tier 3** (these also bring links, see §4.3): the Ridge Meadows Chamber member directory and the Pitt Meadows online business directory.
- Track all of them in one sheet (platform, URL, login owner, NAP as listed, date checked). Audit quarterly.

### 4.3 Local link targets (priority order)

| Target | How | Why it's realistic |
|---|---|---|
| **Advertisers** ("Featured in SymplyCity" badge) | Offer an embeddable badge + link to *their* listing or story. **Optional, never a contract term.** Requiring a link in a paid agreement is a link scheme under Google's spam policies ([spam policies](https://developers.google.com/search/docs/essentials/spam-policies)). Brand anchor only ("Featured in SymplyCity"), no keyword anchors. | 30+ advertisers in year one, each with a local site. |
| **Featured families, people and organizations** (unpaid covers and centre stories) | Send them a "your story is live" kit: link, share images, badge. | Natural, editorial, highly local links (food bank, sports clubs, charities). |
| **Ridge Meadows Chamber of Commerce** | Membership → directory listing, member news, event listings. Also a sales channel. | Chamber partnership with the City of Maple Ridge ([mapleridge.ca](https://www.mapleridge.ca/node/4547)). |
| **Pitt Meadows online business directory** | Get listed (the City and the Ridge Meadows Chamber launched it together: [pittmeadows.ca](https://www.pittmeadows.ca/node/5452)). | Government-adjacent local link. |
| **City of Maple Ridge**: "Choose Maple Ridge – Support Local", business resources, events calendar | Submit SymplyCity events (Annual Edition launch). Ask to be listed as a local media resource. Pitch Support Local features. | [Support Local](https://www.mapleridge.ca/buylocal), [Business resources](https://www.mapleridge.ca/build-do-business/business-resources) |
| **City of Pitt Meadows**: events, economic development | Same approach. | [Events](https://www.pittmeadows.ca/our-community/events), [Economic development](https://www.pittmeadows.ca/node/4283) |
| **Libraries** (FVRL Maple Ridge and Pitt Meadows branches), **rec centres** (city-run) | They are Annual Edition venues. Ask for a "local magazine available here" mention on branch or facility pages, and list venue programs in our calendar. | The venue relationship already has to be negotiated (brief: "ask the cities early"). |
| **Maple Ridge Museum & Community Archives** | Heritage cover stories with archive photos, credited and linked both ways. | [mapleridgemuseum.org](https://mapleridgemuseum.org/) |
| **Maple Ridge-Pitt Meadows News** (Black Press) and local radio | Launch press release: "Albion Life grows into SymplyCity". Annual Edition launch story. | One news link plus an entity corroboration source. |
| **Eventbrite** | List our own events (Annual Edition launch, cover-family meet-ups) with a link back. | Eventbrite dominates "Maple Ridge events" SERPs (see §5.1). Being on it is easier than outranking it. |
| School District 42, sports clubs, arts centres | Event listings, program features in the Annual Edition. | Annual Edition content creates the reason to link. |

### 4.4 Advertiser links from our pages

Every link from a paid placement goes out as `rel="sponsored"`: listings, partner content, sponsored features, display ads and offer links. Editorial links in unpaid stories are normal links. This protects the domain under Google's link policy ([Google, qualifying links](https://developers.google.com/search/blog/2021/07/link-tagging-and-link-spam-update)). **Sales must never sell "backlinks" or "SEO value"** (§9). The selling point is a clean, consistent citation, plus visibility and referral traffic.

### 4.5 Community pages as hubs, not doorways

- Doorway pages are near-identical pages per place that funnel users elsewhere. To stay clear of that, each community page must carry **original, place-specific substance**:
  - A 300+ word profile written by us (history, parks, schools, rec facilities, landmarks, who lives there).
  - The month(s) the edition arrives there (from the delivery calendar).
  - Stories set there, upcoming events there, Annual Edition venues there, and businesses located there.
  - A "nominate someone from {community}" call to action.
- **Publish gate:** the page is indexable only when the profile and ≥3 linked items exist. Before that it is noindex,follow, or simply not created.
- No templated "Best {category} in {community}" blocks.
- Municipality hubs follow the same rule, at a higher bar: ≥600 words of guide content.

---

## 5. Keyword and content plan

### 5.1 What ranks today (Dec 13, 2026; WebSearch, not geo-located)

| Query | Who ranks | Implication |
|---|---|---|
| "Maple Ridge magazine" | City news releases (mapleridge.ca), Wikipedia (Maple Ridge-Pitt Meadows News), **old Black Press Issuu PDFs**, Groupon, Destination Vancouver, BC Business | **No incumbent local lifestyle magazine. Winnable within months.** |
| "Pitt Meadows community magazine" | City of Pitt Meadows news, events and media releases, Business View Magazine (2020), Alignable newsletter | **No incumbent. Winnable.** |
| "Maple Ridge events" | **Eventbrite** (many locale copies), AllEvents, mapleridge.ca | Aggregators own breadth. Compete with curated editorial and Event markup, and be *on* Eventbrite. |
| "things to do Maple Ridge" | Expedia/Travelocity, City "Explore Maple Ridge", todocanada (25 things), **Wanderlog month pages**, trip101 | Travel aggregators. A locals' guide refreshed monthly can reach page 1. Month-specific intent exists. |
| "best dentist Maple Ridge" | threebestrated.ca, RateMDs, BBB, Yellow Pages, medimap, 123dentist, Groupon (plus the map pack in real Google) | **Head term not winnable** and not our job. Target "how to choose…" long-tail, and give advertisers citations. |
| "Maple Ridge local business directory" | City business resources, BBB, YP, D&B, Canpages, Scott's | Generic directories. Our directory won't win the head term. Its value is in category long-tail and citations. |
| Brand ("SymplyCity", "Symply City magazine") | Nothing about us. Unrelated "City Life" titles on Issuu. | Clean brand namespace. Brand SERP control is a launch KPI. |

### 5.2 Top 30 target queries

- Search volumes were not available in this session. The list is ranked by intent fit and SERP weakness.
- **Validate in Google Keyword Planner and GSC by week 8.**
- Difficulty is H (high), M (medium) or L (low).
- Close variants in brackets are targeted by the same page.

| # | Query (variants) | Intent | Target page | Diff. | Phase |
|---|---|---|---|---|---|
| **Brand and category** | | | | | |
| 1 | symplycity / symply city (maple meadows) | Navigational | `/` and `/maple-meadows/` | L | Launch |
| 2 | maple ridge magazine (local magazine maple ridge) | Category | `/maple-meadows/` | L | Launch |
| 3 | pitt meadows magazine (community magazine pitt meadows) | Category | `/maple-meadows/pitt-meadows/` | L | Launch |
| 4 | albion life magazine | Navigational (legacy) | `/maple-meadows/maple-ridge/albion/` (with "formerly Albion Life" text) | L | Launch |
| **Advertiser intent (B2B)** | | | | | |
| 5 | advertise in maple ridge (advertising maple ridge bc) | Commercial | `/maple-meadows/advertise/` | M | **Before Jan 4** |
| 6 | local magazine advertising maple ridge / pitt meadows | Commercial | `/maple-meadows/advertise/` | L | Before Jan 4 |
| 7 | community magazine advertising bc (local print advertising lower mainland) | Commercial | `/advertise/` | M | Q1 |
| 8 | how to market a small business in maple ridge | Informational → commercial | `/maple-meadows/guides/marketing-a-local-business/` | M | Q1 |
| **Resident: events and things to do** | | | | | |
| 9 | maple ridge events (this weekend, this month) | Local info | `/maple-meadows/events/` | H | Annual Edition (Jan) |
| 10 | pitt meadows events | Local info | `/maple-meadows/pitt-meadows/` + `/maple-meadows/events/` | M | Jan |
| 11 | things to do in maple ridge | Local info | `/maple-meadows/things-to-do/` | H | Jan |
| 12 | things to do in pitt meadows | Local info | `/maple-meadows/things-to-do/` (Pitt Meadows section) | M | Jan |
| 13 | things to do in maple ridge in {month} | Local info, seasonal | `/maple-meadows/things-to-do/` (refreshed monthly) | M | Monthly |
| 14 | christmas lights / christmas events maple ridge | Seasonal | `/maple-meadows/guides/christmas-in-maple-ridge-pitt-meadows/` (same URL every year) | M | Nov 2027 |
| 15 | pitt meadows berry picking / u-pick farms | Seasonal | `/maple-meadows/guides/u-pick-farms-pitt-meadows-maple-ridge/` | M | Jun 2027 |
| 16 | pumpkin patch maple ridge / pitt meadows | Seasonal | `/maple-meadows/guides/pumpkin-patches/` | M | Sep 2027 |
| 17 | haney farmers market / farmers market maple ridge | Local info | Event page + guide | L | Spring |
| 18 | kids activities maple ridge (family things to do) | Local info | `/maple-meadows/topics/family-and-education/` | M | Q1 |
| 19 | pitt meadows day / {named annual events} | Navigational, local | `/maple-meadows/events/{event}/` (evergreen) | L | Per event |
| **Resident: places and community** | | | | | |
| 20 | albion maple ridge (living in albion) | Local info | `/maple-meadows/maple-ridge/albion/` | L | Launch |
| 21 | silver valley maple ridge / kanaka creek / {community} | Local info | Community pages (as they pass the gate) | L | Per edition |
| 22 | moving to maple ridge (living in maple ridge) | Informational | `/maple-meadows/maple-ridge/` + "New to Maple Ridge" guide | H | Q2 |
| 23 | living in pitt meadows | Informational | `/maple-meadows/pitt-meadows/` | M | Q2 |
| 24 | maple ridge local news stories / people of maple ridge | Informational | `/maple-meadows/stories/` | M | Mar |
| **Buying guides (advertiser categories; sequence follows sold categories)** | | | | | |
| 25 | how to choose a dentist (maple ridge) | Informational → hire | `/maple-meadows/guides/how-to-choose-a-dentist/` | M | When sold |
| 26 | how to choose a realtor in maple ridge (sell my house maple ridge) | Informational → hire | `/maple-meadows/guides/choosing-a-realtor/` | H | When sold |
| 27 | accountant / tax help maple ridge (small business accountant) | Informational → hire | `/maple-meadows/guides/choosing-an-accountant/` | M | Before tax season (Feb) |
| 28 | home renovation contractor maple ridge (roofing, landscaping) | Informational → hire | `/maple-meadows/guides/hiring-a-contractor/` (+ topic hub) | M | Spring |
| 29 | buying a used car maple ridge | Informational → buy | `/maple-meadows/guides/buying-a-used-car/` | M | When sold |
| 30 | best brunch / restaurants maple ridge (food and dining) | Local, commercial | `/maple-meadows/topics/food-and-dining/` + guides | H | Q2 |

**Rules for guides:**
- Each guide answers the question in its first paragraph.
- It gives a numbered checklist, local specifics (licensing bodies, local costs, seasonal timing) and a dated "Reviewed {month year}" line.
- It links to the category's Trusted Advisor listing, labelled as an advertiser.
- Editorial guides must stay useful with the advertiser block removed. That is what keeps them out of thin or affiliate territory.

### 5.3 Monthly cadence: what each edition becomes on the web

| Output per monthly edition | Pages | Notes |
|---|---|---|
| Edition page | 1 | Goes live on delivery day. Cover image, contents, PDF (noindex), delivery dates. |
| Cover story | 1 | Delivery day. Consent fields must be complete before publish. |
| Centre story | 1 | Delivery day + 7. |
| Buying guides | 2–4 | Weekly through the month. Partner-written ones go to `/partner/`. |
| Community section → community page refresh + "Inside {Community}" story | 1 new + 1 refreshed | Pushes the community past the publish gate. |
| Community calendar → event pages | 10–20 | Plus a refresh of `/things-to-do/`. |
| Video episodes / shorts | 1–3 | Watch pages with transcripts. |
| Directory listings for new advertisers in that edition | 0–5 | With their offer. |
| **Total** | **≈ 8–12 indexable editorial pages + 10–20 event pages per month** | |

- **Annual City Edition (January):** ≈ 40–80 pages. That covers the year's events (one page per annual event), clubs and organizations, schools and programs, the full directory, the venues on `/find-a-copy/`, and year-long offers. This is the single biggest SEO asset. It is also the best AI-answer source ("when is…", "where is…", "who runs…").
- **Launch-phase priority** (tied to dates in `context.md`):
  1. By **Jan 4, 2027** (public booking opens): `/`, `/maple-meadows/`, `/maple-meadows/advertise/`, About/standards/team, GBP-ready contact.
  2. **January**: the Annual City Edition pages, events, find-a-copy and directory.
  3. **Week of Mar 8**: the first monthly edition flow.

### 5.4 Title and meta templates

`{brand}` stays a variable until the name style is final. Titles aim for ≤ 60 characters before the brand.

| Page | Title template |
|---|---|
| City hub | `Maple Ridge & Pitt Meadows Magazine: Stories, Events | {brand}` |
| Municipality hub | `Pitt Meadows: Local Stories, Events & Guide | {brand}` |
| Community | `Albion, Maple Ridge: Neighbourhood Stories & Events | {brand}` |
| Story | `{Headline} | {brand}` (the dek names the municipality) |
| Guide | `How to Choose a Dentist in Maple Ridge & Pitt Meadows | {brand}` |
| Event | `{Event} {Mon d}, {yyyy} in {Municipality} | {brand}` |
| Advertise | `Advertise in Maple Ridge & Pitt Meadows | {brand}` |
| Edition | `{Month yyyy} Edition: {Community}, {Municipality} | {brand}` |

---

## 6. Technical SEO checklist

Phase key: **P0** = before Jan 4 launch; **P1** = before the Annual Edition pages; **P2** = before the Mar 8 edition; **P3** = later.

| # | Item | Decision / requirement | Owner | Phase |
|---|---|---|---|---|
| T1 | Rendering | SSG, with on-demand rebuild (or ISR) for events, directory and offers. Every indexable word is in the initial HTML. Links are real `<a href>`. No client-only routes for content. | Architect / Dev | P0 |
| T2 | Host and redirects | `www` canonical. One-hop 301s: apex→www, http→https, uppercase→lowercase, no-slash→slash. | Dev | P0 |
| T3 | XML sitemaps | Index at `/sitemap.xml`, with child sitemaps by type (pages, stories+guides+partner, events, directory, editions, video). **Image entries** inside the story sitemaps. **Video sitemap** for watch pages (`player_loc` = YouTube embed). Only canonical, indexable, 200-status URLs. **Accurate `lastmod`** (Google uses it when it's reliable; `priority` and `changefreq` are ignored; the ping endpoint is gone: [Google 2023](https://developers.google.com/search/blog/2023/06/sitemaps-lastmod-ping)). ≤50k URLs per file. No Google News sitemap (we are not a news publisher). | Dev | P0 |
| T4 | robots.txt (production) | `Allow: /`. `Disallow: /search`, `/q/`, `/api/`, `/*?*sort=`. Sitemap line. AI-bot rules per D14. Never use robots.txt to hide pages that carry noindex. | SEO / Dev | P0 |
| T5 | Non-production hosts (deploy previews, branch deploys, e2e "utwebqdev", the `*.netlify.app`/`*.vercel.app` aliases) | **Auth first** (password or deployment protection), plus `X-Robots-Tag: noindex, nofollow` on every response, plus a `Disallow: /` robots.txt. The production `*.netlify.app` alias must 301 to `www` **[verify on host]**. Netlify/Vercel defaults are not relied on. **CI guard:** the build fails if production HTML or headers contain `noindex` on indexable templates, or if a non-prod response lacks it. | Dev / Security / QA | P0 |
| T6 | Canonicals | Per §1.5. Rendered server-side, absolute URL. | Dev | P0 |
| T7 | hreflang | Not used (D11). `<html lang="en-CA">`. `og:locale` `en_CA`. | Dev | P0 |
| T8 | Pagination | Crawlable `?page=n` links, each self-canonical. No infinite-scroll-only lists. `rel=next/prev` is optional (Google ignores it). | Dev | P1 |
| T9 | Faceted filters | Query parameters canonicalize to the unfiltered page. Only designated facets (municipality, topic) get clean URLs, and those are hubs with their own content. | Dev | P1 |
| T10 | OG / Twitter cards | `og:title`, `og:description`, `og:image` 1200×630 (per story; cover image for editions), `og:type` = article (+ `article:published_time`, `article:section`), `og:site_name` = brand, `twitter:card` = summary_large_image. Partner content shows the label in the OG title prefix ("Partner content:"). | Dev / Social | P0 |
| T11 | Core Web Vitals | Google's "good" thresholds are LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75. **Our targets on mobile p75: LCP ≤ 2.0 s, INP ≤ 150 ms, CLS ≤ 0.05.** Lighthouse mobile ≥ 90 on every template. Budgets: ≤ 100 KB JS on article templates, hero ≤ 150 KB AVIF/WebP, fonts self-hosted (Montserrat woff2, subset, preloaded; replace the prototype's Google-hosted Poppins/Lora), YouTube via a click-to-load facade, flipbook loaded on click, explicit image width/height. A new site has no CrUX data for months, so collect field data with RUM (web-vitals.js → analytics). | Dev | P0 |
| T12 | Image alt text and image hygiene | **Alt is a required CMS field.** It describes what's in the image in ≤ 125 characters, with no keyword stuffing. Decorative images get `alt=""`. People are named in alt or captions only if their release covers it, and children are never named without guardian consent. Captions carry photo credit. Filenames are descriptive lowercase-hyphen. **Strip EXIF/GPS on upload**: home locations must never leak (brief: "home addresses never printed"). | Dev / Editorial / Security | P0 |
| T13 | 404 / 410 | Unknown URLs return a real **404** with a helpful page (search, popular links). No soft 404s and no redirect-to-home. **410** for deliberately removed content: consent withdrawn, an advertiser's listing ended with no relevant replacement, or a one-off event older than 18 months that was not kept as an archive. A consent withdrawal also triggers removal from sitemaps, a CDN purge of images and a GSC Removals request (target: within 24 h). An ended listing 301s to its category if the category is still live. | Dev / PM | P1 |
| T14 | Redirect map | See the table below. Kept in a versioned redirects file, tested in CI. | Dev | P0 |
| T15 | Search Console | **Domain property** for symplycity.com (DNS TXT; covers www, apex and all subdomains incl. e2e). A second domain property for emerxingmedia.com. Owner: Avi. Full users: the team. Submit the sitemap index. Enable email alerts. Review the new **generative-AI performance report** (launched June 2026: [Google](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports)). **Do not** switch on the new search generative AI opt-out control ([Google blog](https://blog.google/products-and-platforms/products/search/new-controls-website-owners/)). | SEO | P0 |
| T16 | Bing Webmaster Tools | Import from GSC. Submit sitemaps. Watch its AI/Copilot reporting if offered. | SEO | P0 |
| T17 | IndexNow | Key file at the root. Ping on publish, update and delete (a build hook or function). Google doesn't use it, but Bing and others do ([Bing on sitemaps + IndexNow for AI search](https://blogs.bing.com/webmaster/July-2025/Keeping-Content-Discoverable-with-Sitemaps-in-AI-Powered-Search)). | Dev | P1 |
| T18 | Structured data CI | Schema generated from the CMS. Every template is validated in CI. GSC enhancement reports are watched weekly. | Dev / QA | P0 |
| T19 | Internal linking | Breadcrumbs on all pages. Each story links to its edition, community, municipality, topic, related guide, the businesses mentioned and the video. Hubs list children. No orphan pages (a crawl check in QA). | Dev / Editorial | P0 |
| T20 | Crawl QA in the delivery workflow | At the "build locally" step and the "security checks" step of the required workflow, run a link and crawl check, the redirect tests, the schema validator, the noindex guard (T5) and Lighthouse CI budgets. **Shut down any local server afterwards** (the workflow already requires this). | QA | P0 |
| T21 | Analytics | SEO needs landing page, referrer (including AI assistants), and conversion events: Calendly booking, advertise form, nomination, event submission, QR scan. The tool choice belongs to the Architect and Security. GA4 is the default because it integrates with GSC. Privacy review under PIPEDA/BC PIPA. | Architect / Security | P0 |

**Redirect map (initial)**

| From | To | Code |
|---|---|---|
| `http://symplycity.com/*`, `http://www.symplycity.com/*`, `https://symplycity.com/*` | `https://www.symplycity.com/:splat` | 301 |
| `https://maplemeadows.emerxingmedia.com/` and `/*` (printed on launch material, not live) | `https://www.symplycity.com/maple-meadows/` (path-mapped if any deep paths were printed) | 301 |
| Any printed Albion Life URLs or QR targets (**inventory needed from Avi**; no Albion Life web pages found in search) | `/maple-meadows/maple-ridge/albion/` or the matching story | 301 |
| `/albion`, `/pitt-meadows`, `/maple-ridge`, `/mm` (print vanity) | Matching hub | 301 |
| `/maple-meadows/editions/spring-2027/` (if "Spring edition" gets printed anywhere) | `/maple-meadows/editions/2027-03/` | 301 |
| Production `*.netlify.app` or `*.vercel.app` alias | `https://www.symplycity.com/` | 301 |
| Defensive domains (recommended purchase): `symplycity.ca`, `symply.city` (the "SYMPLY.CITY" style can be typed as a URL) | `https://www.symplycity.com/` | 301 |
| Client pitch sites (Netlify `empirecpa-albionlife`, `kinproperties-albionlife`) | **Not redirected.** Must be `noindex` and ideally password-protected, because they carry client pricing. **[verify]** | n/a |

---

## 7. AI-answer visibility (AI Overviews, AI Mode, ChatGPT, Gemini, Perplexity, Copilot)

- **What Google says:**
  - AI Overviews and AI Mode draw on the normal search index. There is no special markup or file to add.
  - A page must be indexed and eligible for a snippet. Google's 2026 AI optimization guide frames "AEO/GEO" as ordinary SEO ([Google guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [SEJ summary](https://www.searchenginejournal.com/googles-new-ai-search-guide-calls-aeo-and-geo-still-seo/575026/)).
  - **[verify]** QA should read the guide in full.
  - Therefore: **no `nosnippet`/`max-snippet` restrictions** on editorial pages, and **no use of the GSC AI opt-out**.
- **What makes a local publisher citable:**
  1. **One unambiguous entity.** The same name, logo, phone and description everywhere (site, GBP, socials, citations, Chamber). `sameAs` links in the Organization markup. A Wikidata item once there is independent coverage, such as the launch press story. No self-written Wikipedia article (notability and conflict-of-interest problems).
  2. **About page** that states plainly who publishes SymplyCity, where, since when (Albion Life, Oct 2026), how it is funded (local advertisers; free to residents), and which communities and municipalities it covers.
  3. **Editorial standards page.** Cover policy (unpaid covers share), Partner content and Sponsored feature labels, consent and children, corrections policy with a dated corrections log, and a contact for feedback. Linked from the footer and from the Organization markup.
  4. **Bylines on everything.** Each byline has an author page (bio, role, LinkedIn). Partner content is bylined to the advertiser's named expert and clearly labelled.
  5. **Answer-first writing.** The first paragraph answers the question. Facts are concrete: dates, addresses, prices, opening hours, distances. Comparisons go in HTML tables. "Updated" dates are honest.
  6. **Unique local facts no one else has.** The Annual City Edition data (the year's events, programs and venues), the delivery calendar, interviews and original photos. AI engines cite what they can't find elsewhere.
  7. **Transcripts** on every video and podcast page.
  8. **Consistent numbers.** Reach, copies and edition counts come from one data source. The quarterly-vs-monthly conflict must not show up as contradictory figures on different pages, because AI engines will quote whichever one they find.
- **Crawler policy (D14):**

| Bot family | Purpose | Rule |
|---|---|---|
| Googlebot, Bingbot, Applebot | Search (incl. AI Overviews and AI Mode, Copilot, Siri/Spotlight) | Allow |
| OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-SearchBot, Claude-User | AI search and user-requested retrieval (these cite and link) | Allow |
| GPTBot, Google-Extended, CCBot, ClaudeBot, Applebot-Extended, Meta-ExternalAgent, Bytespider | Model training | **Disallow for now.** The story and photo release covers print, web and social, not AI training of residents' and children's stories. Revisit once the release form covers it (§9). Blocking Google-Extended does not affect Search or AI Overviews. |

- **llms.txt decision: publish a minimal, auto-generated one (P3).**
  - **Why yes:** it costs about an hour as a build step (title, one-line description, links to About, Standards, each city hub, Advertise and the sitemap). BVM and Stroll both publish one ([bestversionmedia.com/llms.txt](https://bestversionmedia.com/llms.txt), [strollmag.com/llms.txt](https://www.strollmag.com/llms.txt)). Some agent tools read it.
  - **Why it is the lowest priority:** Google has said its Search and AI features don't use it ([Search Engine Land](https://searchengineland.com/google-says-normal-seo-works-for-ranking-in-ai-overviews-and-llms-txt-wont-be-used-459422), [SER](https://www.seroundtable.com/google-llms-txt-39607.html)). Google's own messaging has been mixed ([SEJ](https://www.searchenginejournal.com/googles-llms-txt-guidance-depends-on-which-product-you-ask/575431/)).
  - **Rules:** no parallel `.md` copies of pages (duplicate content, and a maintenance burden). Never hand-maintained.
  - **What would change my mind:** if it ever needs manual upkeep, drop it.
- **Measuring AI visibility:** see §8 (the GSC generative-AI report, AI-assistant referrals and a monthly prompt panel).
- **Preferred sources:** Google's "preferred sources" feature now runs globally ([SER](https://www.seroundtable.com/google-preferred-sources-all-languages-globally-41253.html)). Add a "Add SymplyCity as a preferred source on Google" link on About and in the newsletter once the site appears in Top Stories or Discover. Low priority for a monthly local title.

---

## 8. Measurement: KPIs and cadence

These targets are proposals. Re-baseline them 90 days after launch, because a new domain gives no history to forecast from.

| KPI | Source | Target (proposal) | Cadence |
|---|---|---|---|
| Indexation: % of submitted indexable URLs indexed | GSC Pages report | ≥ 90% within 8 weeks of each batch | Weekly (automated alert on drops) |
| Brand SERP: #1 for "symplycity", "symply city", "symplycity maple meadows" with sitelinks; GBP showing for brand | GSC, manual check | By Mar 31, 2027 | Monthly |
| Category rankings: queries 2, 3, 5, 6 (magazine and advertising) | Rank tracker set to Maple Ridge, BC | Top 10 by Mar 31, 2027; top 3 by Jun 30, 2027 | Weekly tracking, monthly report |
| Target-set coverage: of the 30 target queries, how many rank top 10 | Rank tracker | ≥ 10 of 30 by Dec 2027 | Monthly |
| Organic clicks and impressions (brand vs non-brand, by page type and municipality) | GSC | Baseline at 90 days, then +15% a quarter | Monthly |
| **AI visibility**: AI Overview and AI Mode impressions and clicks | GSC generative-AI performance report | Baseline at 90 days | Monthly |
| AI-assistant referrals (chatgpt.com, perplexity.ai, gemini.google.com, copilot.microsoft.com) | Analytics | Tracked from day 1 | Monthly |
| AI prompt panel: 20 fixed prompts (e.g. "local magazine in Maple Ridge", "things to do in Pitt Meadows this weekend", "how to advertise to Maple Ridge homeowners") run in ChatGPT, Gemini, Perplexity, Copilot and Google AI Mode; SymplyCity mentioned or cited Y/N | Manual log | ≥ 5 of 20 cited by Dec 2027 | Monthly |
| B2B conversions from organic: advertise-page Calendly bookings and form leads | Analytics + Calendly UTM | Baseline from Jan 4; report alongside the 30-of-43 sales target | Weekly during the booking window (Jan 4–Feb 12), then monthly |
| Resident conversions: nominations, event submissions, newsletter signups from organic | Analytics | Baseline | Monthly |
| QR scans per edition and slot (`/q/` logs) | Redirect logs / analytics | Per edition | Monthly, in the edition report |
| GBP: views, website clicks, calls, direction requests (n/a for an SAB) | GBP Performance | Baseline | Monthly |
| Referring domains (local/BC) and badge adoption (% of advertisers linking) | GSC Links + backlink tool | ≥ 30 local referring domains; ≥ 50% of advertisers linking by Dec 2027 | Quarterly |
| Core Web Vitals pass rate (RUM now, CrUX later) | RUM + GSC CWV report | 100% of templates "good" | Weekly alert, monthly report |
| Technical health: 4xx/5xx, redirect chains, schema errors, orphan pages, noindex leaks | Crawler + GSC | Zero P0 issues | Weekly automated, every release (T20) |

**Reporting rhythm:**
- **Weekly:** automated alerts.
- **Monthly:** the SEO report, published the week after each edition lands, so web results sit next to print metrics.
- **Quarterly:** keyword-map refresh and content-gap review.
- **Annually:** a full audit after the Annual City Edition goes live.

---

## 9. Challenges for other roles

1. **CMO / Brand: the name.** "SYMPLY CITY", "SymplyCity" and "SYMPLYCITY" are all in use, and the choice is open. The name is the entity name in schema, GBP and every citation, so changing it after listings go live splits the entity. **Decide before Jan 4.** Write it in mixed case in HTML and apply caps with CSS (`text-transform`). All-caps source text is read letter by letter by some screen readers and looks shouty in title tags.
2. **CMO / Brand: "Maple Meadows" collides** with Maple Meadows station, Maple Meadows Way and businesses already ranking. Locals say "Ridge Meadows". Keep the title name, but every headline, deck and social bio should pair it with "Maple Ridge & Pitt Meadows".
3. **CMO / Sales:**
   - The "Featured in SymplyCity" badge must be optional, never a contract clause.
   - Paid links are `rel="sponsored"`.
   - Never pitch "backlinks/SEO value". Pitch "a consistent local citation, visibility and referral traffic".
   - Confirm label wording: "Partner content" for advertiser-written pieces and "Sponsored feature" for paid packages we write, against Ad Standards Canada.
4. **PM / Legal: the story and photo release** must cover web, social, YouTube and search indexing. It must state the AI-training position (D14 depends on it). It needs a consent-withdrawal process with a 24-hour web takedown SLA (T13).
5. **PM: directory scope.** Advertisers-only directory pages (one business per category) will be thin and mostly noindexed. Decide whether the Annual Edition directory includes free basic listings, which helps SEO and residents, or stays advertiser-only, which favours exclusivity. My position: free basic listings for the directory, exclusivity kept for the Trusted Advisor badge and guide placement.
6. **Architect / Developer:**
   - SSG, and the `www` host.
   - Self-host Montserrat (the prototype loads Poppins/Lora from Google Fonts: wrong font, slower, and a privacy issue).
   - YouTube facade.
   - EXIF/GPS stripping.
   - The CMS content model needs SEO fields: SEO title, meta description, slug lock, alt text, municipality, community, topic, story type, paid status, sponsor, consent flags, related businesses, video, QR code id.
7. **Security:**
   - The e2e "utwebqdev" host and all previews need **auth**, not just noindex.
   - Confirm the production `*.netlify.app` alias redirects.
   - Check that the Albion Life client pitch sites on Netlify aren't indexable (they carry client pricing).
   - The AI-bot rules in robots.txt are advisory; consider WAF rules if scraping appears.
8. **Architect / PM: contact domains.** Email is on emerxing.com, the publisher site on emerxingmedia.com and the magazine on symplycity.com. For the entity, use `@symplycity.com` addresses for the publication. Also pick one Calendly URL; two are in use.
9. **PM / Researcher: model conflict.** The quarterly 6,000-copy plan and "Spring edition" language versus the monthly rotation. Edition URLs use `yyyy-mm`, so the URLs survive either way. But reach figures must come from one editable data source so pages don't contradict each other, since AI answers quote inconsistencies.
10. **Researcher:** I couldn't validate search volumes (no Keyword Planner access). Please pull volumes for the 30 queries, and do a geo-located SERP check from Maple Ridge, including the map pack and AI Overviews, before the plan is locked.
11. **QA:**
    - Re-verify every **[verify]** item (Search Gallery types, the AI features guide, AdvertiserContentArticle validation, GBP category names, hosting defaults). WebFetch was blocked in this session.
    - Add the T5 noindex guard and T20 checks to the release gate.
12. **Social media manager:**
    - Every post links to the canonical URL with UTMs (`utm_source={platform}&utm_medium=social`).
    - Partner content is labelled in social posts too.
    - Never upload a story to social or YouTube before the web page is live, so the web page is the first-published original.
13. **PM: Google Business Profile prerequisites.** Register the business name and choose a real verification address (not a mailbox) before creating the profile. The [verify] item on whether "#1359" is a mailbox unit sits with Avi.
14. **Social / video strategist: YouTube structure** (one channel with city playlists vs a channel per city). For search and entity strength I recommend **one channel**, with city-named playlists, linked from `sameAs`. Per-city channels start from zero subscribers and fragment the entity.

---

## Sources (checked Dec 13, 2026; titles and URLs via WebSearch; page bodies not opened)

- Google: [AI optimization guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [AI features and your website](https://developers.google.com/search/docs/appearance/ai-features) (WebFetch blocked) · [Search gallery](https://developers.google.com/search/docs/appearance/structured-data/search-gallery) (WebFetch blocked) · [Simplifying search results, Jun 2025](https://developers.google.com/search/blog/2025/06/simplifying-search-results) · [Update, Nov 2025](https://developers.google.com/search/blog/2025/11/update-on-our-efforts) · [HowTo/FAQ changes 2023](https://developers.google.com/search/blog/2023/08/howto-faq-changes) · [Gen-AI performance reports in Search Console, Jun 2026](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports) · [New controls for website owners](https://blog.google/products-and-platforms/products/search/new-controls-website-owners/) · [Site names](https://developers.google.com/search/docs/appearance/site-names) · [Article structured data](https://developers.google.com/search/docs/data-types/article) · [Event structured data](https://developers.google.com/search/docs/appearance/structured-data/event) · [Sitemaps ping/lastmod](https://developers.google.com/search/blog/2023/06/sitemaps-lastmod-ping) · [Spam policies](https://developers.google.com/search/docs/essentials/spam-policies) · [Qualifying links](https://developers.google.com/search/blog/2021/07/link-tagging-and-link-spam-update) · [Site reputation abuse](https://developers.google.com/search/blog/2024/11/site-reputation-abuse) · [GBP guidelines](https://support.google.com/business/answer/3038177) · [GBP service areas](https://support.google.com/business/answer/9157481)
- Industry coverage: [SER: FAQ rich results dropped](https://www.seroundtable.com/google-drops-faq-rich-results-41298.html) · [SEL: FAQ rich results ending](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957) · [SER: event structured data update](https://www.seroundtable.com/google-event-recipe-structured-data-update-39544.html) · [SEJ: "still SEO"](https://www.searchenginejournal.com/googles-new-ai-search-guide-calls-aeo-and-geo-still-seo/575026/) · [SEL: llms.txt won't be used](https://searchengineland.com/google-says-normal-seo-works-for-ranking-in-ai-overviews-and-llms-txt-wont-be-used-459422) · [SER: no AI system uses llms.txt](https://www.seroundtable.com/google-llms-txt-39607.html) · [SER: preferred sources global](https://www.seroundtable.com/google-preferred-sources-all-languages-globally-41253.html) · [Bing: sitemaps and IndexNow for AI search](https://blogs.bing.com/webmaster/July-2025/Keeping-Content-Discoverable-with-Sitemaps-in-AI-Powered-Search) · [schema.org news types](https://auto.schema.org/docs/news.html)
- Reference sites: [BVM magazine URL pattern](https://www.bestversionmedia.com/magazines/BLUE) · [BVM llms.txt](https://bestversionmedia.com/llms.txt) · [Stroll location pattern](https://www.strollmag.com/locations/cobble-hill-ny/) · [Stroll state hub](https://www.strollmag.com/states/Connecticut/) · [Stroll llms.txt](https://www.strollmag.com/llms.txt) · n2co.com URL patterns not retrieved (search returned nothing relevant; WebFetch blocked)
- Local: [mapleridge.ca neighbourhoods](https://www.mapleridge.ca/node/2372) · [Ridge Meadows Chamber partnership](https://www.mapleridge.ca/node/4547) · [Pitt Meadows online business directory](https://www.pittmeadows.ca/node/5452) · [Pitt Meadows events](https://www.pittmeadows.ca/our-community/events) · [Choose Maple Ridge](https://www.mapleridge.ca/buylocal) · [Maple Meadows station](https://en.wikipedia.org/wiki/Maple_Meadows_station) · SERP samples: [Eventbrite Maple Ridge](https://www.eventbrite.ca/d/canada--maple-ridge/all-events/), [threebestrated dentists](https://threebestrated.ca/dentists-in-maple-ridge-bc), [Black Press Issuu PDF](https://issuu.com/blackpress/docs/i20171113105711777), [Wanderlog Maple Ridge](https://wanderlog.com/list/geoCategory/1593659/top-things-to-do-and-attractions-in-maple-ridge)
