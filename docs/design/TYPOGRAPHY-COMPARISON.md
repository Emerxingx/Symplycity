# Typography comparison (supplementary §07)

Live page: `/design-concepts/typography/` (non-production builds). Measured in a real browser (Edge) on
2026-12-16 with Broadsheet Melbourne's desktop scale (31.25/40, 39/46, 20/24, 20/28, 16/24, nav 13/500/uppercase/0.78 px).

Broadsheet's fonts (Savoy, P22 Underground, Brown, More Gothic) are licensed and were not extracted or bought.
All candidates are SIL OFL, self-hosted (`src/assets/fonts/`): Source Serif 4, DM Sans, Newsreader, EB Garamond, Jost.

| # | Pairing | Result |
|---|---|---|
| 1 | Source Serif 4 + DM Sans (current, D21) | Sturdy, even colour at 20/28 body; headlines hold up at 31 and 39 px. Already preloaded and CLS-tested. |
| 2 | Newsreader + DM Sans | Lighter, finer contrast; looks closest to Savoy's refined headline feel. Body at 20 px is a little pale. |
| 3 | EB Garamond + Jost | Elegant but small x-height: body at 20/28 reads small; Jost nav is geometric, further from Underground than DM Sans. |
| 4 | Newsreader + Jost | Same as 2, with Jost's more geometric nav. |

Verification: `document.fonts` reports Source Serif 4, DM Sans, Newsreader, EB Garamond and Jost as loaded; the
computed sizes are 31.248px/40px at weight 400 and the nav 13px, weight 500, letter-spacing 0.78px, for all four pairings.

Recommendation: keep pairing 1 for the site (readability, performance budget, no new files). If Avi wants a
finer headline look, Newsreader for headlines only is the closest free match, at the cost of one extra font file
(58 KB) and a CLS re-test. Reject EB Garamond for body text.
