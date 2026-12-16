# E2 manual checks and journey walks (launch, Dec 16, 2026)

**Owner:** UI/UX agent. **Reviewer:** QA. **Scope:** the launch plan §6 (LAUNCH-PLAN-DEC16): the reader, advertiser and
nominate journeys, and the E2 manual checks on those pages only. These are manual results. They are recorded
apart from the automated runs (axe, Playwright, dist audit) and never merged into their counts.

**Target:** the frozen release candidate. **Where:** staging if Avi has signed into the browser pane, otherwise a
local preview of the same SHA (each row then says "local RC"). **Engine:** the Claude desktop built-in browser
(Chromium). Firefox and WebKit are QA's.

**Status rules:** passed, failed, blocked and untested are exclusive. Tested = passed + failed; total = tested +
blocked + untested. A check that was not done stays untested.

## Run header (filled at run time)

| Field | Value |
| --- | --- |
| RC SHA | |
| Where | |
| Started / ended | |
| CPU and free memory at start | |
| Server stopped and `check:servers` clean | |

## 1. Journeys (6)

No form is submitted. The advertiser journey stops at client-side validation.

| ID | Journey | Width | Steps and pass condition | Status | Evidence / notes |
| --- | --- | --- | --- | --- | --- |
| J-R-1440 | Reader | 1440 | Home → header Stories → `/maple-meadows/` → header Magazines → `/albion-life/` → an edition PDF link resolves. The header city line stays "Maple Meadows"; every step is a link reachable by Tab | untested | |
| J-R-390 | Reader | 390 | Same, through Menu | untested | |
| J-A-1440 | Advertiser | 1440 | Story page or Home → header Advertise (to `/maple-meadows/advertise/` if D7-03 is in the RC, else `/advertise/` → locator → city) → Tab to the form → submit empty → the browser's validation keeps the page and focuses `#name`; fill name to phone with test words and postal `12` → focus on `#postal`. Then load `?errors=name,business,email,phone,postal,city#lead-form` → focus on the error summary, 6 links, the postal link focuses `#postal` (D7-06). Nothing is sent | untested | |
| J-A-390 | Advertiser | 390 | Same, through Menu | untested | |
| J-N-1440 | Nominate | 1440 | Header Nominate → `/maple-meadows/#nominate` → the section is in view and its heading is announced; the email link has a subject and no body; the 404's Nominate link (D7-09) goes to the same place | untested | |
| J-N-390 | Nominate | 390 | Same, through Menu | untested | |

## 2. E2 manual checks (25)

Pages: Home `/`, city home `/maple-meadows/`, `/albion-life/`, `/advertise/`, `/maple-meadows/advertise/`.

| Check | Pass condition |
| --- | --- |
| K: keyboard only | Every link, button, summary and field is reachable and operable with Tab, Shift+Tab, Enter and Space. No trap, the skip link works and Menu opens and closes |
| O: focus order | The order follows reading order (D7-05). Header: skip → home → 5 items → Book a call or Menu; form fields in DOM order |
| V: focus visible | Every focused element shows a 2 px #BC0000 ring (white on #111), never hidden behind another element (2.4.7, 2.4.11) |
| Z: 200% zoom | At 1280 × 800 and 200% zoom: no lost content or function, no horizontal scroll for text, the header collapses to Menu (1.4.4, 1.4.10) |
| M: reduced motion | With `prefers-reduced-motion: reduce`, the EditionTicker does not move and nothing animates (2.3.3); the Pause control still works when motion is on (2.2.2) |

| Page | K | O | V | Z | M |
| --- | --- | --- | --- | --- | --- |
| `/` | untested | untested | untested | untested | untested |
| `/maple-meadows/` | untested | untested | untested | untested | untested |
| `/albion-life/` | untested | untested | untested | untested | untested |
| `/advertise/` | untested | untested | untested | untested | untested |
| `/maple-meadows/advertise/` | untested | untested | untested | untested | untested |

## 3. Totals

| Set | Total | Tested | Passed | Failed | Blocked | Untested |
| --- | --- | --- | --- | --- | --- | --- |
| Journeys | 6 | 0 | 0 | 0 | 0 | 6 |
| E2 checks | 25 | 0 | 0 | 0 | 0 | 25 |
| **All** | **31** | 0 | 0 | 0 | 0 | 31 |

Not in this set, and not counted: 400% zoom, reflow at 320 and accessible-name checks with a screen reader. The
coverage matrix keeps them as untested rows for after launch.
