"""Generate docs/qa/symplycity/coverage-matrix.csv (A2). Architect owns rows; QA owns results.
Usage: python -I gen_matrix.py <out.csv> [results.json]
results.json maps case id -> {actual, evidence, status} from a rendered pass."""
import csv, json, sys

VIEWPORTS = ["320", "390", "768", "1024", "1440", "1920"]
ENGINES_ALL = ["chromium", "firefox", "webkit"]
BASE = "docs/design/screenshots/before/ (D21 set: 360/768/1280 only; A3 adds the rest)"
EXP_VIS = "d21-expected-values.json roles; no overflow; no clipped heading; tap targets >= 44px; text contrast >= 4.5:1 (3:1 large); one h1"

# (key, route_pattern, test_url, template, role, states, critical, owner, expected_extra, source)
S = [
 ("home", "/", "/", "home", "reader", ["default", "menu-open", "banner-paused", "reduced-motion"], True, "web-dev", "Read the stories link + Book a call button (ux-spec 01 row 1); header city line while one city launched (P13)", "src/pages/index.astro"),
 ("city", "/{city}/", "/maple-meadows/", "city-home", "reader", ["default", "menu-open", "#nominate anchor", "reduced-motion"], True, "web-dev", "Nominate a story is the main action (ux-spec 01 row 2); Book a call is the header button; city line", "src/pages/maple-meadows/index.astro"),
 ("adv", "/advertise/", "/advertise/", "advertise-national", "advertiser; reader", ["default", "validation-errors (?errors=: handler return; #lead-errors summary shown and focused after load in all 3 engines; DEF-ARCH-4 until #95 merges)", "client-validation (native validation, D7-06 r5: submit stops, focus on the first invalid field (#name when empty; #postal for 12), no POST; no #lead-errors summary)", "send-error (#send-error)", "no-match (Tell us -> #lead-form, city Other)", "noscript"], True, "web-dev", "locator + lead form; Ask us (no prices); refill from sessionStorage", "src/pages/advertise/index.astro"),
 ("cadv", "/{city}/advertise/", "/maple-meadows/advertise/", "advertise-city", "advertiser; reader", ["default", "validation-errors (?errors=: handler return; #lead-errors summary shown and focused after load in all 3 engines; DEF-ARCH-4 until #95 merges)", "client-validation (native validation, D7-06 r5: submit stops, focus on the first invalid field (#name when empty; #postal for 12), no POST; no #lead-errors summary)", "send-error (#send-error)", "book-by-closed (deadline passed)", "noscript"], True, "web-dev", "form in hero as white card; Book by gated by bookingOpen()", "src/pages/maple-meadows/advertise/index.astro"),
 ("thx", "/advertise/thanks/", "/advertise/thanks/", "lead-thanks", "advertiser; reader", ["default"], True, "web-dev", "noindex; clears stored form values; this is the HQ / Other / no-matching-city thanks (D21 advertise-thanks-other); the routed-city thanks is /{city}/advertise/thanks/", "src/pages/advertise/thanks/index.astro"),
 ("cthx", "/{city}/advertise/thanks/", "/maple-meadows/advertise/thanks/", "lead-thanks", "advertiser; reader", ["default"], True, "web-dev", "noindex; city context header", "src/pages/[city]/advertise/thanks/index.astro"),
 ("book", "/book/", "/book/", "book", "advertiser; publisher-prospect", ["facade (before click)", "calendar loaded (after click)", "script-not-ready (button disabled, PR #85)", "noscript"], True, "web-dev", "no third-party request before click (D24); fallback link above", "src/pages/book/index.astro"),
 ("albion", "/albion-life/", "/albion-life/", "publication", "reader", ["default"], False, "web-dev", "each Albion Life edition (Oct and Nov 2026) as its own section: h2 name, Published month, summary, Inside this edition list; How advertising works link to /maple-meadows/advertise/ (PAGES.advertise; D7-03: /albion-life/ is launch-city context); Book a Founding Partner call button whose href returns 200. No cover images (only if Avi confirms cover consent, launch plan Q4) and no PDFs (R2 edition pages, ux-spec 01 row 8). Ruling Dec 15: the header Stories link meets the city-hub link of ux-spec 01 internal links for R1", "src/pages/albion-life/index.astro"),
 ("about", "/about/", "/about/", "about", "reader; publisher-prospect", ["default"], False, "web-dev", "", "src/pages/about/index.astro"),
 ("contact", "/contact/", "/contact/", "contact", "reader; advertiser; publisher-prospect", ["default"], False, "web-dev", "phone, email, book, nominate", "src/pages/contact/index.astro"),
 ("404a", "/404", "/this-page-does-not-exist/", "404", "reader", ["not found"], False, "web-dev", "real 404 status; help links", "src/pages/404.astro"),
 ("404b", "/404", "/maple-meadows/no-such-story/", "404", "reader", ["not found (city path)"], False, "web-dev", "real 404 status", "src/pages/404.astro"),
]

rows = []
def add(**r):
    base = dict(id="", route_pattern="", test_url="", template="", role="", state="", viewport="", engine="",
                owner="", baseline="", expected="", actual="", evidence="", status="untested", notes="")
    base.update(r); rows.append(base)

for key, pat, url, tpl, role, states, crit, owner, extra, src in S:
    engines = ENGINES_ALL  # launch gate (LAUNCH-PLAN-DEC16 section 0): every launch page in all three engines
    for st in states:
        sid = st.split(" ")[0].replace("#", "").replace("(", "")
        for eng in engines:
            for vp in VIEWPORTS:
                add(id=f"{key}-{sid}-{vp}-{eng[:2]}", route_pattern=pat, test_url=url, template=tpl, role=role,
                    state=st, viewport=vp, engine=eng, owner=owner, baseline=BASE,
                    expected=EXP_VIS + ("; " + extra if extra else ""), notes=f"source {src}")

# R1 pages on open PRs and pending items
for key, url, tpl, st, status, note, owner in [
 ("standards", "/about/standards/", "cms-page", "normal content", "untested", "PR #87 86514a5 (CMS site page, published)", "writer + web-dev"),
 ("a11y", "/accessibility/", "cms-page", "normal content", "untested", "PR #87 86514a5 (CMS site page, published). Copy must not claim dark mode (D21a)", "writer + web-dev"),
 ("publisher", "/become-a-publisher/", "cms-page", "normal content", "blocked", "PR #87: status draft; blocked on Avi's 4 publisher facts (D4)", "writer + web-dev"),
 ("privacy", "/legal/privacy/", "cms-page or legal", "normal content", "blocked", "Not built; blocked on Avi's privacy approval (D6)", "writer + web-dev"),
]:
    for eng in ENGINES_ALL:
      for vp in VIEWPORTS:
        add(id=f"{key}-{vp}-{eng[:2]}", route_pattern=url, test_url=url, template=tpl, role="reader; publisher-prospect" if key == "publisher" else "reader",
            state=st, viewport=vp, engine=eng, owner=owner, baseline="none (new page)", expected=EXP_VIS, status=status, notes=note)

# CMS template content cases (template coverage)
for case in ["sparse (required fields only)", "long (max-length title, many blocks)", "missing (optional image/blocks absent)"]:
    cid = case.split(" ")[0]
    for vp in ["320", "1440"]:
        add(id=f"cms-{cid}-{vp}-ch", route_pattern="/{slug}/ and /{city}/{slug}/", test_url="fixture page (tests/fixtures/content, launch-fixtures.spec.ts)",
            template="cms-page", role="reader", state=case, viewport=vp, engine="chromium", owner="QA + web-dev", baseline="none",
            expected=EXP_VIS + "; no empty headings or wrappers; long words wrap", status="untested",
            notes="Fixture set exists (QA e8dbf4b, tests/fixtures/content; check-no-fixtures guards dist); cms-long carries DEF-ARCH-3 until #94 merges; needs RC CI evidence")

# City booking page and second-city behaviour
for vp in ["320", "1440"]:
    add(id=f"citybook-{vp}-ch", route_pattern="/{city}/book/", test_url="(none: no city has booking_url)", template="book-city", role="advertiser",
        state="facade (before click)", viewport=vp, engine="chromium", owner="web-dev", baseline="none", expected=EXP_VIS + "; D22/D24",
        status="blocked", notes="URL coverage 0: template only renders for a publisher with https://calendly.com booking_url. Needs a fixture city")
add(id="twocity-1440-ch", route_pattern="/{city}/ (second city)", test_url="fixture city-b", template="city-home", role="reader", state="two cities launched",
    viewport="1440", engine="chromium", owner="web-dev", baseline="none", expected="header city line and Book a call follow the path; Home loses city line (P13)",
    status="untested", notes="Unit-tested (#82); two-city fixture build exists (launch-fixtures.spec.ts, QA e8dbf4b); P13 fixed in #90; needs RC CI evidence")

# Redirects, machine routes, handler
for rid, pat, url, exp, status, note, owner in [
 ("canon-http", "http://*", "http://www.symplycity.com/", "301 to https://www.symplycity.com/ in one hop", "untested", "src/lib/htaccess.ts; staging/production only", "release-eng"),
 ("canon-apex", "https://symplycity.com/*", "https://symplycity.com/about/", "301 to https://www.symplycity.com/about/ in one hop", "untested", "src/lib/htaccess.ts", "release-eng"),
 ("dotfile", "/.*", "/.git/config", "404 (not 403)", "untested", "src/lib/htaccess.ts", "release-eng"),
 ("dirnoindex", "dir without index", "/_astro/", "404", "untested", "src/lib/htaccess.ts", "release-eng"),
 ("nominate", "/nominate/", "/nominate/", "302 to /maple-meadows/#nominate, same host", "untested", "merged in #86 (main 40e5edb); off-site short address only; proof is S6.11 after staging deploy", "release-eng"),
 ("nominate-q", "/nominate/?query", "/nominate/?utm_source=instagram&utm_medium=social", "302 to /maple-meadows/?utm_source=instagram&utm_medium=social#nominate", "untested", "merged in #86 (main 40e5edb); UTMs before the fragment", "release-eng"),
 ("bridge", "maplemeadows.emerxingmedia.com/*", "https://maplemeadows.emerxingmedia.com/", "302 to calendly.com/emerxing with print UTMs", "untested", "bridge/maplemeadows (separate Netlify host); schedule changes Dec 23/Jan 4/Feb 13", "release-eng"),
 ("version", "/version.json", "/version.json", "200 JSON with SHA", "untested", "machine", "release-eng"),
 ("robots", "/robots.txt", "/robots.txt", "200; production allows, staging disallows", "untested", "machine", "release-eng"),
 ("sitemap", "/sitemap.xml", "/sitemap.xml", "production only; every indexable page in urls.json, no noindex page", "untested", "src/pages/[sitemap].xml.ts", "web-dev"),
 ("lead-post", "POST /api/lead.php", "staging /api/lead.php", "valid test lead stored outside public_html 0600 and mailed; ?errors= codes only on failure; return path same-origin", "blocked", "Needs Avi's staging test lead (D2); never a live enquiry", "release-eng"),
 ("designsys", "/design-system/", "/design-system/", "dev/staging only; absent from production dist", "untested", "src/pages/design-system/[...preview].astro", "web-dev"),
 ("cms-login", "/admin/", "staging /admin/", "login page uses D21 colours; vendor editor chrome untouched", "untested", "dist-cms separate upload (build:cms); role CMS editor; sign-in needs authorized account", "cms-engineer"),
 ("og", "/og/*.png", "/og/home.png", "1200x630; white ground; black type; red accent", "untested", "build-time images", "web-dev"),
 ("favicon", "/favicon.svg", "/favicon.svg", "mark-16 legible at 16/32 on light and dark tabs", "passed", "Architect checked Dec 15 (favicon review); rendered 16/32", "media-producer"),
]:
    add(id=rid, route_pattern=pat, test_url=url, template="redirect" if rid in ("canon-http","canon-apex","nominate","nominate-q","bridge") else "machine",
        role="any", state="request", viewport="n/a", engine="curl" if rid not in ("og","favicon","designsys","cms-login") else "chromium",
        owner=owner, baseline="n/a", expected=exp, status=status, notes=note,
        evidence="architect review message, Dec 15" if status == "passed" else "")

# Defects found by code reading (architect, Dec 15)
add(id="sitemap-pr87", route_pattern="/sitemap.xml", test_url="/sitemap.xml (production-target build of the RC)", template="machine", role="any",
    state="CMS pages published", viewport="n/a", engine="build", owner="web-dev", baseline="n/a",
    expected="production-target build of the RC: sitemap.xml lists /about/standards/ and /accessibility/; not /become-a-publisher/ (draft) and not /links/ (noindex); non-production builds have no sitemap.xml (G9)",
    status="untested",
    notes="DEF-ARCH-1 fixed in code by #90 (cmsPageInSitemap, cms-pages.ts:13) and #87 (pages published), main aeb17e2; needs proof on the RC production-target build (CI builds are non-production, so no sitemap there)")
add(id="footer-legal-links", route_pattern="every page (footer)", test_url="/", template="shell (footer)", role="reader",
    state="default", viewport="all", engine="chromium", owner="web-dev", baseline="n/a",
    expected="footer About column: About us, Contact, Editorial standards -> /about/standards/, Accessibility -> /accessibility/ on every launch page; no /legal/privacy/ link until Avi approves; /advertise/ 'Clear, honest labels.' card and /maple-meadows/advertise/ 'Our editorial standards' link go to /about/standards/",
    status="untested",
    notes="DEF-ARCH-2: PR #98 da7cbb6 (architect PASS on code); untested until RC CI evidence; R1-pair with #87 (merged aeb17e2)")
add(id="lead-routes-hqcities", route_pattern="dist/api/_routes.php", test_url="dist/api/_routes.php (RC build, per target)", template="machine", role="any",
    state="build", viewport="n/a", engine="build", owner="release-eng", baseline="n/a",
    expected="generated by node scripts/write-lead-routes.mjs --target <preview|production> after the Astro build (never edited by hand): hqCities contains maple-meadows while it has no publisher; cities has no maple-meadows entry; staging is true for preview and false for production",
    status="untested", notes="External 360 audit p5 item 01; lead fix is #103 (fix/0-hq-city-leads 1edecf8); proof is release-eng's RC build log per target")
add(id="lead-storage-private", route_pattern="lead record store on the host", test_url="staging host (curl)", template="machine", role="any",
    state="hosted", viewport="n/a", engine="curl", owner="release-eng", baseline="n/a",
    expected="private lead storage is writable by the handler and not web-readable: a GET of the store path (and any lead file) returns 403 or 404; the previous release and its lead records are kept for rollback",
    status="untested", notes="External 360 audit p5 items 01 and 05; staging-curl evidence after #103 deploys; never a live enquiry")
add(id="footer-address", route_pattern="every page (footer)", test_url="dist/**", template="shell (footer)", role="any",
    state="build", viewport="n/a", engine="build", owner="release-eng", baseline="n/a",
    expected="C1 (Avi: footer only): footer .legal shows <address class=mailing-address> after the copyright line, exactly the site.json contact.mailing_address lines ('EmerXing Media. Vancouver, BC, Canada' per #99), on every page; when unset, no <address> on any page; no other page shows a mailing address",
    status="untested",
    notes="PR #100 7de49e9 (architect PASS on code) plus #99; proof is the dist-audit 'address' check passing on the RC build (CI run URL @ SHA)")

# Round 2 (UI/UX review of f11994e): roles, journeys, a11y states, missing surfaces, D7 guards
SHELLS = [("home","/"),("city","/maple-meadows/"),("adv","/advertise/"),("cadv","/maple-meadows/advertise/"),("book","/book/"),
          ("thx","/advertise/thanks/"),("cthx","/maple-meadows/advertise/thanks/"),("albion","/albion-life/"),("about","/about/"),("contact","/contact/"),
          ("404a","/this-page-does-not-exist/"),("standards","/about/standards/"),("a11y","/accessibility/"),("links","/links/")]
for key, url in SHELLS:
    for st, vp, note in [("forced-colors", "1440", "automated where possible; manual check under E2"),
                         ("zoom 200%", "1440", "manual, E2"), ("zoom 400% (reflow at 320 CSS px)", "1280", "manual, E2"),
                         ("keyboard: tab order + focus-visible", "1440", "D7-05/D7-07; automated part QA, manual part E2"),
                         ("keyboard: tab order + focus-visible", "390", "D7-05/D7-07/D7-08 (menu opens with Enter)")]:
        sid = st.split(" ")[0].strip(":").replace("%","")
        add(id=f"{key}-a11y-{sid}-{vp}-{st.split()[-1][:4].strip('%()')}", route_pattern=url, test_url=url, template="shell", role="reader",
            state=st, viewport=vp, engine="chromium", owner="UI/UX + QA", baseline="none", expected="WCAG 2.2 AA: no loss of content or function; focus ring 2px #BC0000 (#FFF on #111) not obscured (2.4.11)",
            notes=note)

# CMS editor role
for vp in ["320", "1440"]:
    add(id=f"cms-login-{vp}-ch", route_pattern="/admin/ (login)", test_url="staging /admin/", template="cms-admin", role="cms-editor", state="signed out (login page)",
        viewport=vp, engine="chromium", owner="cms-engineer", baseline="none", expected="login page in D21 colours and type; focus visible; vendor chrome untouched", notes="dist-cms separate upload; no sign-in needed for this state")
add(id="cms-preview-1440-ch", route_pattern="/admin/ (editor preview pane)", test_url="staging /admin/ (signed in)", template="cms-admin", role="cms-editor", state="signed in: page preview",
    viewport="1440", engine="chromium", owner="cms-engineer", baseline="none", expected="preview styles match the built page (tokens, fonts)", status="blocked",
    notes="Needs an authorized non-production editor account; Claude never enters passwords: Avi or the CMS engineer signs in")

# Multi-page journeys
J = [
 ("j-reader", "reader", "home -> Stories (/maple-meadows/) -> Magazines (/albion-life/) -> back to the city hub by the header", "untested", "Stories and Magazines reachable from every page; city persists in header. Incomplete by design: the story -> related leg is added when excl-story lifts (R2)"),
 ("j-advertiser", "advertiser", "any page -> Advertise -> locator -> city advertise -> client validation", "untested", "D7-03 Advertise href per context; D7-06 focus to #lead-errors; no live lead"),
 ("j-advertiser-submit", "advertiser", "city advertise -> valid submit -> thanks", "blocked", "Blocked on Avi's staging test lead (D2); never a live enquiry"),
 ("j-publisher", "publisher-prospect", "footer -> /become-a-publisher/ -> /book/ (neutral H1) and email", "blocked", "Blocked on D4 (Avi's publisher facts); /book/ neutral H1 on web-dev's queued branch"),
 ("j-nominate", "reader", "in-site: header Nominate -> /maple-meadows/#nominate (mailto); off-site entry: /nominate/ (302, print/social/QR only)", "untested", "In-site legs only (ruling Dec 15, night): header and city Nominate -> /maple-meadows/#nominate by keyboard; in-site links never use /nominate/. The off-site /nominate/ 302 leg is rows nominate and nominate-q (staging curl), not this row"),
]
for jid, role, path, status, note in J:
    for eng in ENGINES_ALL:
        for vp in ["390", "1440"]:
            add(id=f"{jid}-{vp}-{eng[:2]}", route_pattern="journey", test_url=path, template="journey", role=role, state="journey",
                viewport=vp, engine=eng, owner="QA + UI/UX", baseline="none", expected="each step reachable by link and keyboard; correct destination and city context", status=status, notes=note)

# D7 guards (automated, all built pages)
for did, exp in [
 ("d7-03", "Advertise href: /maple-meadows/advertise/ on city-context pages (/maple-meadows/*; /albion-life/ always, as the launch city; Home while exactly one city is launched); /advertise/ on /about/, /contact/, /book/ (P13, d7-ia-spec r4); one launched city (the real build); the two-city leg is row d7-03-twocity"),
 ("d7-01", "exactly one footer link to /become-a-publisher/ once built; none while draft; header never links it"),
 ("d7-08", "menu panel hrefs include every desktop header href (Book a call + 5 items)"),
 ("d7-09", "every link named Nominate / Nominate a story has href /maple-meadows/#nominate (NOMINATE_HREF); none links /nominate/ (off-site only)"),
 ("d7-10", "no dialog, role=dialog or aria-haspopup=dialog; no a.cta with href # or javascript:"),
 ("d7-13", "no position sticky/fixed element inside main on advertise pages"),
 ("d7-04", "LeadForm has exactly one select (#city: launched cities + Other, not listed); no field name contains service, interest or heard"),
 ("d7-11", "on advertise, thanks and become-a-publisher pages: header Stories link (>=1024 in header; at 390 in the menu) and a footer section headed Know a story?"),
]:
    add(id=did, route_pattern="all built pages", test_url="dist/**", template="guard", role="any", state="build", viewport="390 and 1440", engine="chromium",
        owner="QA", baseline="n/a", expected=exp, status="failed" if did == "d7-09" else "untested",
        actual="src/pages/404.astro links Nominate a story to /contact/" if did == "d7-09" else "",
        evidence="404.astro on 3230ee4 (UI/UX D7-09)" if did == "d7-09" else "", notes="docs/qa/symplycity/d7-ia-spec.md " + did.upper() + ("; defect DEF-WEB-2 (QA defects.csv)" if did == "d7-09" else ""))

# Surfaces raised by review
add(id="d7-03-twocity", route_pattern="all pages of the two-city fixture build", test_url="fixture build (tests/fixtures/content, launch-fixtures.spec.ts)", template="guard", role="any",
    state="two cities launched (fixture)", viewport="390 and 1440", engine="chromium", owner="QA", baseline="n/a",
    expected="every Advertise link (header, menu panel, footer column, footer cta): / -> /advertise/ (Home is national with two cities, P13); /albion-life/ and /maple-meadows/ -> /maple-meadows/advertise/; /about/ -> /advertise/; /fixture-city/book/ -> /advertise/ (a city with no Advertise page of its own falls back to /advertise/, never a dead /{city}/advertise/: D7-03 addition, e0550a9)",
    status="untested", notes="D7-03 two-city leg (orchestrator, Dec 16); QA test in #91 1594205; fix is #97 (DEF-ARCH-6); needs RC CI evidence")
add(id="d7-02", route_pattern="/book/", test_url="/book/", template="guard", role="any", state="build", viewport="390 and 1440", engine="chromium",
    owner="QA", baseline="n/a", expected="neutral /book/: h1 is 'Book a call with SymplyCity' (the brand noun, site.name = settings.brand_noun; book/index.astro:16; orchestrator ruling Dec 16, QA d8f03e9), no city name in the h1 or the header city line; Book a call in every header goes to /book/ unless the context city has its own booking_url (D22)",
    notes="D7-02 /book/ half (orchestrator ruling Dec 15 night); needs RC CI evidence")
add(id="d7-02-publisher", route_pattern="/become-a-publisher/ -> /book/", test_url="-", template="guard", role="publisher-prospect", state="build", viewport="390 and 1440", engine="chromium",
    owner="QA", baseline="n/a", expected="from /become-a-publisher/ the CTA reaches /book/, never /{city}/book/", status="excluded",
    notes="Out at launch: publisher page not in R1. Avi's 4 publisher facts aren't in (D4); LAUNCH-PLAN-DEC16 section 1 lists the Publisher page as out at launch; #87 ships become-a-publisher.json as a draft, and drafts aren't built")
add(id="links", route_pattern="/links/", test_url="/links/", template="links (noindex)", role="reader", state="default", viewport="390", engine="chromium",
    owner="writer + web-dev", baseline="none", expected="noindex (meta robots; its absence from sitemap.xml is row sitemap-pr87, production build); 4 links to existing pages only: /maple-meadows/, /maple-meadows/#nominate, /albion-life/, /maple-meadows/advertise/; site header and footer; no nav item links to it",
    notes="R1 item 6 (R1-BUILD-ORDER.md), scheduled by orchestrator Dec 15; CMS block page site/links")
for eng in ENGINES_ALL:
    for vp in VIEWPORTS:
        add(id=f"links-{vp}-{eng[:2]}", route_pattern="/links/", test_url="/links/", template="links (noindex)", role="reader", state="default",
            viewport=vp, engine=eng, owner="writer + web-dev", baseline="none (new page)", expected=EXP_VIS, notes="PR #88")

add(id="brand-tagline", route_pattern="/ and /about/ (lede)", test_url="/", template="brand", role="reader", state="default", viewport="all", engine="chromium",
    owner="designer (treatment) + web-dev", baseline="n/a",
    expected="Lede carrying the tagline on / and /about/ is rgb(0, 0, 0) (whole display line, designer ruling Dec 15 night), the 3 .tagline-y are rgb(188, 0, 0), accessible text unchanged; dark grounds all white. BRAND-GUIDELINES section 4 / directive section 1: on light-ground display lines, Your City. Your Community. Your Story. in black with each initial Y of Your in #BC0000 (and SymplyCity.com with red y's); text and accessible name unchanged",
    actual="p.lede on / and /about/ renders the tagline plain rgb(51,51,51), no red Y; 'SymplyCity: Maple Meadows' in running text has no red y's",
    evidence="architect rendered pass, main 3230ee4, Dec 15", status="failed",
    notes="Defect DEF-WEB-1. Ruling: BRAND-GUIDELINES section 4 (docs/0-brand-letters-running-text ecb3885): red Ys on display lines only (home hero tagline, About lede); .tagline-y class guarded by a dist-audit rule; red Ys fixed in PR #90; the line colour (#333 -> #000) is DEF-ARCH-5 for web-dev (.lede:has(.tagline) { color: var(--color-heading) } or a modifier); row fails until both land")

# Exclusions
for name, why in [
 ("advertiser portal", "Does not exist; not to be built (directive 3D; D21 5)"),
 ("publisher portal", "Phase 4 in ADR-0004; not built"),
 ("search", "Does not exist; recorded missing, not built"),
 ("events", "Does not exist; recorded missing"),
 ("business directory / Trusted Advisors", "Does not exist; recorded missing"),
 ("newsletter signup", "Does not exist; recorded missing"),
 ("reader accounts, sign-in, password reset, account settings", "No public accounts exist; recorded missing"),
 ("comments", "Does not exist"),
 ("lead email (plain text)", "Not a web page: plain-text mail, no colours; checked by handler tests"),
 ("story, guide and partner pages (+ related content)", "R2 templates, not built; recorded missing (reader journey stops at Magazines)"),
 ("digital editions /{city}/editions/ and /{city}/editions/{yyyy-mm}/", "R2, not built; Albion Life PDFs are the R1 editions"),
 ("/legal/terms/, /security/", "R2 per ux-spec 01 row 19; not for launch"),
]:
    add(id="excl-" + name.split(" ")[0].strip(",/").lower(), route_pattern=name, test_url="-", template="-", role="-", state="-",
        viewport="-", engine="-", owner="-", baseline="-", expected="-", status="excluded", notes=why)

if len(sys.argv) > 2:
    res = json.load(open(sys.argv[2], encoding="utf-8"))
    for r in rows:
        if r["id"] in res:
            r.update(res[r["id"]])

add(id="book-calendly-live", route_pattern="/book/", test_url="staging /book/ (Avi signed in: staging basic auth is his)", template="book", role="advertiser",
    state="calendar loaded on the real host", viewport="1440", engine="chromium", owner="QA + architect (manual, staging)", baseline="n/a",
    expected="after Show the calendar, the real Calendly frame renders the booking page (no CSP frame-src block, no embed_domain error); fallback link above it; nothing third-party before the click",
    notes="Staging-manual; never passed from the local preview (CSP and embed_domain only show on the real host). If Avi has not signed in to staging by 08:30 Dec 16 it moves to blocked and goes to him for a named waiver at go/no-go (orchestrator, Dec 15)")

# Out of the Dec 16 launch (LAUNCH-PLAN-DEC16 section 1), excluded by name with the reason
LAUNCH_OUT = [
 (lambda i: i.startswith("publisher-"), "Out at launch: /become-a-publisher/ stays draft until Avi's 4 publisher facts (D4); LAUNCH-PLAN-DEC16 section 1"),
 (lambda i: i.startswith("j-publisher-"), "Out at launch: the publisher journey ends on /become-a-publisher/, which stays draft (D4); LAUNCH-PLAN-DEC16 section 1"),
 (lambda i: i.startswith("citybook-"), "Out at launch: /{city}/book/ renders for no city (no publisher has a calendly booking_url), so no URL ships"),
 (lambda i: i == "cms-login" or i.startswith(("cms-login-", "cms-preview-")), "Out at launch: the CMS admin (dist-cms, cms.symplycity.com) is post-launch, LAUNCH-PLAN-DEC16 section 7; the CMS engineer checks the editorial workflow separately"),
 (lambda i: any(i.startswith(f"{k}-menu-open-{w}-") for k in ("home", "city") for w in ("1024", "1440", "1920")), "Not applicable: no menu control at 64em (1024 px) and wider (SiteHeader.astro); the desktop nav is checked in the default rows"),
 (lambda i: any(i.startswith(f"home-banner-paused-{w}-") for w in ("1024", "1440", "1920")), "Not applicable: the edition banner does not move at 64em (1024 px) and wider (EditionTicker.astro), so there is no pause control"),
 (lambda i: i == "bridge", "Out at launch: the maplemeadows.emerxingmedia.com bridge is a separate Netlify host on its own schedule (Dec 23/Jan 4/Feb 13), not in this release"),
]
for r in rows:
    for test, why in LAUNCH_OUT:
        if test(r["id"]):
            r["status"] = "excluded"; r["notes"] = why + ". Was: " + r["notes"]

ids = [r["id"] for r in rows]
assert len(ids) == len(set(ids)), "duplicate ids"
with open(sys.argv[1], "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator='\n')
    w.writeheader(); w.writerows(rows)

inscope = [r for r in rows if r["status"] != "excluded"]
c = {s: sum(r["status"] == s for r in inscope) for s in ("passed", "failed", "blocked", "untested")}
print(f"rows {len(rows)}; in scope {len(inscope)}; excluded {len(rows)-len(inscope)}; " +
      f"tested {c['passed']+c['failed']} (passed {c['passed']}, failed {c['failed']}); blocked {c['blocked']}; untested {c['untested']}")
