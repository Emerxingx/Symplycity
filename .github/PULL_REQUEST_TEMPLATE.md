## What and why
Closes #<issue>. <2-4 sentences>

## Lane
- [ ] A Code   - [ ] B Sensitive data (rates, seats, advertisers, offers, profiles, links)   - [ ] C Editorial content

## How to check it
Preview: https://deploy-preview-<n>--symplycity.netlify.app/<path>
Steps for the reviewer: …

## Gates
- [ ] 1 Rebased on origin/main today (`git rev-list --count HEAD..origin/main` = 0)
- [ ] 2 Branch name and commits follow the conventions
- [ ] 3 `npm run verify` passed locally: <paste summary line>
- [ ] 4 Deploy Preview is green and /version.json shows this SHA
- [ ] 5 `npm run check:servers` shows no server running; no secrets, tokens or personal data in the diff
- [ ] Accessibility: keyboard path and focus checked on changed pages; axe shows 0 serious/critical; alt text present
- [ ] Content policy: paid items labelled; every featured person has a signed release; no home address;
      minors only with guardian consent
- [ ] ADR or docs updated if a decision changed

## New or upgraded dependencies
| package | version | why | maintained? |
|---|---|---|---|

## Screenshots: 360 px and 1440 px, light and dark

## Agent
Role/agent: …  Worktree: …  Files touched outside my task area: none / list
