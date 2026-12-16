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
 ("home", "/", "/", "home", "reader", ["default", "menu-open", "banner-paused"], True, "web-dev", "Find your magazine primary; header city line (P13)", "src/pages/index.astro"),
 ("city", "/{city}/", "/maple-meadows/", "city-home", "reader", ["default", "menu-open", "#nominate anchor"], True, "web-dev", "Book a call primary; city line; nominate section reachable", "src/pages/maple-meadows/index.astro"),
 ("adv", "/advertise/", "/advertise/", "advertise-national", "advertiser", ["default", "validation-errors (?errors=)", "noscript"], True, "web-dev", "locator + lead form; Ask us (no prices); refill from sessionStorage", "src/pages/advertise/index.astro"),
 ("cadv", "/{city}/advertise/", "/maple-meadows/advertise/", "advertise-city", "advertiser", ["default", "validation-errors (?errors=)", "book-by-closed (deadline passed)", "noscript"], True, "web-dev", "form in hero as white card; Book by gated by bookingOpen()", "src/pages/maple-meadows/advertise/index.astro"),
 ("thx", "/advertise/thanks/", "/advertise/thanks/", "lead-thanks", "advertiser", ["default"], True, "web-dev", "noindex; clears stored form values", "src/pages/advertise/thanks/index.astro"),
 ("cthx", "/{city}/advertise/thanks/", "/maple-meadows/advertise/thanks/", "lead-thanks", "advertiser", ["default"], True, "web-dev", "noindex; city context header", "src/pages/[city]/advertise/thanks/index.astro"),
 ("book", "/book/", "/book/", "book", "advertiser; publisher-prospect", ["facade (before click)", "calendar loaded (after click)", "noscript"], True, "web-dev", "no third-party request before click (D24); fallback link above", "src/pages/book/index.astro"),
 ("albion", "/albion-life/", "/albion-life/", "publication", "reader", ["default"], False, "web-dev", "cover tiles; PDFs open", "src/pages/albion-life/index.astro"),
 ("about", "/about/", "/about/", "about", "reader", ["default"], False, "web-dev", "", "src/pages/about/index.astro"),
 ("contact", "/contact/", "/contact/", "contact", "reader; advertiser", ["default"], False, "web-dev", "phone, email, book, nominate", "src/pages/contact/index.astro"),
 ("404a", "/404", "/this-page-does-not-exist/", "404", "reader", ["not found"], False, "web-dev", "real 404 status; help links", "src/pages/404.astro"),
 ("404b", "/404", "/maple-meadows/no-such-story/", "404", "reader", ["not found (city path)"], False, "web-dev", "real 404 status", "src/pages/404.astro"),
]

rows = []
def add(**r):
    base = dict(id="", route_pattern="", test_url="", template="", role="", state="", viewport="", engine="",
                owner="", baseline="", expected="", actual="", evidence="", status="untested", notes="")
    base.update(r); rows.append(base)

for key, pat, url, tpl, role, states, crit, owner, extra, src in S:
    engines = ENGINES_ALL if crit else ["chromium"]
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
    for vp in VIEWPORTS:
        add(id=f"{key}-{vp}-ch", route_pattern=url, test_url=url, template=tpl, role="reader; publisher-prospect" if key == "publisher" else "reader",
            state=st, viewport=vp, engine="chromium", owner=owner, baseline="none (new page)", expected=EXP_VIS, status=status, notes=note)

# CMS template content cases (template coverage)
for case in ["sparse (required fields only)", "long (max-length title, many blocks)", "missing (optional image/blocks absent)"]:
    cid = case.split(" ")[0]
    for vp in ["320", "1440"]:
        add(id=f"cms-{cid}-{vp}-ch", route_pattern="/{slug}/ and /{city}/{slug}/", test_url="fixture page (to add under a test-only content folder)",
            template="cms-page", role="reader", state=case, viewport=vp, engine="chromium", owner="QA + web-dev", baseline="none",
            expected=EXP_VIS + "; no empty headings or wrappers; long words wrap", status="blocked",
            notes="No fixture content exists; needs a non-production fixture set (A3 deterministic fixtures)")

# City booking page and second-city behaviour
for vp in ["320", "1440"]:
    add(id=f"citybook-{vp}-ch", route_pattern="/{city}/book/", test_url="(none: no city has booking_url)", template="book-city", role="advertiser",
        state="facade (before click)", viewport=vp, engine="chromium", owner="web-dev", baseline="none", expected=EXP_VIS + "; D22/D24",
        status="blocked", notes="URL coverage 0: template only renders for a publisher with https://calendly.com booking_url. Needs a fixture city")
add(id="twocity-1440-ch", route_pattern="/{city}/ (second city)", test_url="fixture city-b", template="city-home", role="reader", state="two cities launched",
    viewport="1440", engine="chromium", owner="web-dev", baseline="none", expected="header city line and Book a call follow the path; Home loses city line (P13)",
    status="blocked", notes="Unit-tested (#82); rendered check needs a two-city fixture build")

# Redirects, machine routes, handler
for rid, pat, url, exp, status, note, owner in [
 ("canon-http", "http://*", "http://www.symplycity.com/", "301 to https://www.symplycity.com/ in one hop", "untested", "src/lib/htaccess.ts; staging/production only", "release-eng"),
 ("canon-apex", "https://symplycity.com/*", "https://symplycity.com/about/", "301 to https://www.symplycity.com/about/ in one hop", "untested", "src/lib/htaccess.ts", "release-eng"),
 ("dotfile", "/.*", "/.git/config", "404 (not 403)", "untested", "src/lib/htaccess.ts", "release-eng"),
 ("dirnoindex", "dir without index", "/_astro/", "404", "untested", "src/lib/htaccess.ts", "release-eng"),
 ("nominate", "/nominate/", "/nominate/", "302 to /maple-meadows/#nominate, same host", "untested", "PR #86 (4be8910+); proof is S6.11 after staging deploy", "release-eng"),
 ("nominate-q", "/nominate/?query", "/nominate/?utm_source=instagram&utm_medium=social", "302 to /maple-meadows/?utm_source=instagram&utm_medium=social#nominate", "untested", "PR #86; UTMs before the fragment", "release-eng"),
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
add(id="sitemap-pr87", route_pattern="/sitemap.xml", test_url="/sitemap.xml (production build of PR #87 86514a5)", template="machine", role="any",
    state="CMS pages published", viewport="n/a", engine="build", owner="web-dev", baseline="n/a",
    expected="/about/standards/ and /accessibility/ listed (indexable in urls.json)",
    actual="sitemap built only from PAGES + bookingCities(); published CMS pages are never listed",
    evidence="src/pages/[sitemap].xml.ts:14-20 on 86514a5", status="failed",
    notes="DEF-ARCH-1: add published CMS pages (non-noindex) to the sitemap input; add a dist-audit check that every indexable urls.json page is in sitemap.xml")
add(id="footer-legal-links", route_pattern="every page (footer)", test_url="/", template="shell (footer)", role="reader",
    state="default", viewport="all", engine="chromium", owner="web-dev", baseline="n/a",
    expected="footer links to /about/standards/ (ux-spec 01 internal links: every page) and /accessibility/ once published; /legal/privacy/ when approved",
    actual="footer groups in src/lib/nav.ts have no standards, accessibility or privacy link",
    evidence="src/lib/nav.ts:26-49 on 3230ee4 and 86514a5", status="failed",
    notes="DEF-ARCH-2: land with PR #87 (web-dev owns footer links)")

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
 ("/legal/terms/, /security/", "R2 per ux-spec 01 row 19; not for launch"),
]:
    add(id="excl-" + name.split(" ")[0].strip(",/").lower(), route_pattern=name, test_url="-", template="-", role="-", state="-",
        viewport="-", engine="-", owner="-", baseline="-", expected="-", status="excluded", notes=why)

if len(sys.argv) > 2:
    res = json.load(open(sys.argv[2], encoding="utf-8"))
    for r in rows:
        if r["id"] in res:
            r.update(res[r["id"]])

ids = [r["id"] for r in rows]
assert len(ids) == len(set(ids)), "duplicate ids"
with open(sys.argv[1], "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    w.writeheader(); w.writerows(rows)

inscope = [r for r in rows if r["status"] != "excluded"]
c = {s: sum(r["status"] == s for r in inscope) for s in ("passed", "failed", "blocked", "untested")}
print(f"rows {len(rows)}; in scope {len(inscope)}; excluded {len(rows)-len(inscope)}; " +
      f"tested {c['passed']+c['failed']} (passed {c['passed']}, failed {c['failed']}); blocked {c['blocked']}; untested {c['untested']}")
