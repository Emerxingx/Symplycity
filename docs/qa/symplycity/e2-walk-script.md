# E2 walk script (launch morning, Dec 16, 2026)

The steps for [`e2-journeys.md`](e2-journeys.md) (31 cases) and the D7 rechecks, run by the UI/UX agent in **one
tab of the Claude desktop browser pane** (Chromium). Results go in `e2-journeys.md`; the D7 results also go in
the retest table in `d7-ia-spec.md`.

## 0. Before starting

1. **Target.** Use staging only after Avi has signed in himself in the browser pane (the agent never types the
   basic-auth password). Otherwise ask the orchestrator before starting any local preview, and if it says go,
   book the port on TEAM-BOARD §5, then stop the server and run `npm run check:servers` at the end.
2. **Load.** Record CPU and free memory. One tab only; close it at the end.
3. **SHA.** Open `/version.json` and record the SHA. It must equal the RC SHA the orchestrator names. If it
   doesn't, stop and report: no case is run on the wrong build.
4. **D7-03 build.** Record whether #97 (DEF-ARCH-6) is in the RC SHA. If not, the D7-03 recheck stays failed.
5. **Nothing is submitted to `/api/lead.php`.** The native validation stops an empty or invalid submit before
   any request. Never fill the form validly and press Send.

## 1. Snippets (run with the pane's JavaScript tool; they only read the page)

**S1. Who has focus** (after each Tab):
```js
(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { tag: e.tagName, id: e.id, text: (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 40),
    href: e.getAttribute('href'), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, offset: cs.outlineOffset,
    obscured: !!top && top !== e && !e.contains(top) && !top.contains(e) }; })()
```
Pass for V: outline solid, at least 2px, `rgb(188, 0, 0)` on light grounds or `rgb(255, 255, 255)` on #111, and
`obscured: false`. (A label-styled control such as the ticker's Pause shows its ring on the label: check the
label with S2.)

**S2. Ring on a sibling label** (ticker Pause, the consent checkbox):
```js
(() => { const l = document.querySelector(`label[for="${document.activeElement.id}"]`); if (!l) return null;
  const cs = getComputedStyle(l); return `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`; })()
```

**S3. Advertise, Stories and Nominate destinations** (D7-03, D7-09, D7-11):
```js
[...document.querySelectorAll('a')].filter(a => /^(Advertise|Advertise with us|Stories|Nominate|Nominate a story)$/.test(a.textContent.trim()))
  .map(a => ({ text: a.textContent.trim(), href: a.getAttribute('href'), where: a.closest('header') ? 'header' : a.closest('footer') ? 'footer' : 'main' }))
```

**S4. No-JS markup of the locator** (D7-12): reads the HTML as served, before any script runs:
```js
(async () => { const html = await (await fetch(location.pathname, { credentials: 'include' })).text();
  const d = new DOMParser().parseFromString(html, 'text/html');
  return { cityLinks: [...d.querySelectorAll('#find a[href$="/advertise/"]')].map(a => a.getAttribute('href')),
    tellUs: d.querySelector('#find a[href="#lead-form"]')?.textContent.trim(),
    otherOption: !!d.querySelector('#city option[value="other"]') }; })()
```
Pass: one link per city that takes advertising (today `/maple-meadows/advertise/`), "Tell us" to `#lead-form`,
and the "Other" option.

**S5. Motion** (M): the reduced-motion rule and the Pause control:
```js
(() => { const rules = []; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules)
    if (r.media && /prefers-reduced-motion:\s*reduce/.test(r.media.mediaText)) rules.push(r.cssText.slice(0, 300)); } catch {} }
  const t = document.querySelector('.ticker-track'); const cs = t && getComputedStyle(t);
  return { reduceRules: rules, animation: cs && cs.animationName, state: cs && cs.animationPlayState,
    pauseChecked: document.querySelector('#ticker-pause')?.checked }; })()
```
The pane cannot emulate `prefers-reduced-motion`. So M is recorded as "CSS rule present and Pause stops motion
(not emulated)", and QA's Playwright `reducedMotion: 'reduce'` run is the confirming evidence. If that run is
missing, M stays **untested**, not passed.

## 2. Widths and zoom

- 1440 × 900 and 390 × 844: the pane's size emulation (390 uses the mobile preset). Reset to desktop at the end.
- **Z, 200% zoom:** the pane cannot zoom pages. Emulate 1280 × 800 at 200% as a **640 × 400 CSS px** viewport
  (the same layout width the browser would give). Pass: no text clipped or cut off, no horizontal scroll except
  for content that needs it, the header collapses to Menu, and every action is still reachable. Note "640 px
  emulation" on each Z row.

## 3. Order of work (about 90 minutes)

1. **Journeys at 1440** (J-R, J-A, J-N), with S3 on each page. D7-03 and D7-11 results come from S3.
2. **K, O, V per page at 1440**: Tab from the top (skip link first), run S1 after each stop until the footer.
   Check the order against D7-05: skip → home → Stories, Magazines, Nominate, Advertise, About → Book a call →
   main. On the advertise pages, the form order is name → business → email → phone → postal → city → message
   → consent → Send. Shift+Tab back across the form. Press Enter on the skip link: focus moves into `main`.
3. **D7-06 on `/advertise/`**: (a) empty submit → `#name` focused, no request (check the network list: no
   POST); postal `12` → `#postal` focused. (b) Load `?errors=name,business,email,phone,postal,city#lead-form`
   → `#lead-errors` focused, 6 links, the postal link focuses `#postal`; `?errors=send` → `#send-error` focused.
4. **D7-12**: S4 on `/advertise/`.
5. **Journeys at 390** through Menu: Enter on the `<summary>` opens it, Escape is not expected (native
   details), Enter again closes it; the panel's links cover the header's (D7-08 recheck).
6. **Z at 640 × 400** on the 5 pages.
7. **M**: S5 on `/` and `/maple-meadows/` at 390 (the ticker moves below 1024): press Space on Pause and rerun
   S5 (`state` paused or `animation` none). At 1440 the ticker is static.

## 4. Recording rules

- Each case gets passed, failed, blocked or untested; never "pass with notes" for a failure.
- A failure gets a defect line: page, width, element (S1 output), expected, observed, and a screenshot path under
  `docs/qa/symplycity/screenshots/e2/`. The orchestrator assigns the DEF id and owner.
- Counts go to the orchestrator by 09:15 in the directive's table format, with the manual results kept apart
  from CI.
