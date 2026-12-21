# SymplyCity website (symplycity.com): shared context pack for all agents

Prepared by the orchestrator on Sun Dec 13, 2026 (America/Vancouver). Read this first, then `brief.md` (the full vision brief, same folder).

## The ask (from Avi, founder, EmerXing Media)
- Build the website **symplycity.com** for SYMPLY CITY, a series of city magazines (first title: SYMPLY CITY : Maple Meadows, for Maple Ridge and Pitt Meadows, BC).
- Implement features like those on the reference sites **https://www.bestversionmedia.com/** (BVM) and **https://n2co.com/** (N2, incl. its Stroll titles, e.g. https://www.strollmag.com/locations/historic-brookhaven-ga).
- Specialists (architect, developer, researcher, CMO, social marketing strategist, SEO specialist, social media manager, security engineer, PM, QA, reviewer) must question each other and **decide** how to implement each feature.
- **PLAN FIRST.** Avi will prioritize and order the tasks before any implementation. No code is written in this phase.
- Required delivery workflow for every change (to be built into the plan):
  1. Pull `main` and rebase onto it
  2. Push code to a new feature branch
  3. Build locally
  4. Deploy
  5. Run security checks: make sure no site/dev server is left running and there are no security loopholes
  6. Deploy to the **"e2e utwebqdev" server** (meaning unknown: see open questions)

## Repo and environment facts (verified Dec 13, 2026)
- GitHub: https://github.com/Emerxingx/Symplycity.git, default branch `main`, **one commit ("Initial commit"), only `.gitattributes`.** Greenfield.
- Local clone: `C:\Users\avina\OneDrive\Documents\GitHub\Symplycity`, identical to GitHub (clean, on main). **It sits inside OneDrive**, so node_modules/build output will sync unless excluded.
- Claude's build shell on Avi's machine is a **Linux VM** (Ubuntu 22.04) with the folder mounted: node v22, npm 10.9, npx, git 2.34, python 3.10. **Not installed:** pnpm, yarn, docker, gh, netlify CLI, vercel CLI, trivy, semgrep, gitleaks. File deletion in the mounted folder is blocked until Avi grants delete permission once; until then git checkout/rebase/pull leave `.lock` files. Network from that VM follows an egress allowlist (GitHub over HTTPS works; npm registry likely).
- Claude's cloud container also has a clone at /home/claude/symplycity (read-only use).
- Hosting accounts already connected: **Netlify** (team plan `nf_team_dev`; existing sites: emerxing-dental-demos, marigold-warmth, empirecpa-albionlife, kinproperties-albionlife) and **Vercel** (one project: emerxing-media-portal). No site named utwebqdev on either.
- Domains: symplycity.com and emerxingmedia.com are owned by Avi; symplycity.com is **not live yet**. maplemeadows.emerxingmedia.com is printed on launch material but not live.
- Other connected tools: Calendly, Google Workspace (Drive/Docs/Sheets/Calendar), Hostinger Mail (email on emerxing.com), Slack, Zapier, Figma, Gamma, PandaDoc (agreements/e-sign), Canva-like design via Claude Design.

## Business facts the site must reflect
- Brand: SYMPLY CITY (two words in the vision brief; the Dec 13 launch kit uses SYMPLYCITY in logos and SymplyCity in running text: **naming still open**). Tagline "Your City. Your Community. Your Story." Seven-Y rule: one accent colour only on the 3 Y's of the name, the centre Y of the seal, and the capital Y of each "Your". Partner promise: "Your City. Your Business. Your Story."
- Seal: clock face, four camera-lens hour markers, hands form the centre Y. Master colourway 01 Classic Red & Navy (ring #CF1F2E, inner #9E1622, navy #0E1B2E), Montserrat. City colourways: Maple Meadows 03, Langley 08, Coquitlam 09, etc. Maple Meadows sub-brand green #1E6B4A proposed.
- Model: per city, 12 monthly editions to homes, rotating across 4-6 community zones; plus 1 Annual City Edition (January) restocked monthly in libraries, cafés, rec centres, clinics etc. Cover and centre story always a local family/person/business/org. Buying guides. YouTube podcasts and shorts per city in domain series. Advertisers promoted on SymplyCity social pages; paid social management add-on.
- **Conflict:** the Nov 2026 Maple Meadows launch brief and the existing rate card assume a *quarterly* edition of 6,000+ copies; the Dec 13 vision brief moves to the *monthly rotating* model. Re-pricing is open. The site must therefore keep rates, editions and reach figures in editable data, not hard-coded.
- Current sold offer (website prototype): Maple Meadows Founders' Program, one business per category, monthly rates for 12/24/36-month terms (tiers Partner/Leader/Icon). Full page $1,290/$1,050/$820; Half $645/$573/$410; Third $480/$420/$350; Quarter $351/$285/$220 (CAD/month + tax). Lead offer "from $220 a month". Premium positions, renewal terms and social impressions: [TO CONFIRM].
- Key dates: sales engine live Dec 14, 2026; public booking opens Mon Jan 4, 2027; booking deadline Fri Feb 12, 2027; artwork due Fri Feb 19; Spring edition in homes week of Mar 8, 2027; first Annual City Edition planned Jan 2027. Target: 30 of 43 ad positions signed by Feb 12.
- Contacts: info@emerxing.com, 778-887-8465, booking link (two versions in use: https://calendly.com/emerxing and https://calendly.com/emerxingmedia/30min: **open**). Mailing address 5307 Victoria Drive #1359, Vancouver, BC V5P 3V6. Team: Avinash Atri (Creative Director), Moaziz William (Publisher).
- Editorial rules: paid content always labelled ("Partner content"); every featured person signs a story/photo release; children only with guardian consent; home addresses never printed. Compliance to check: Ad Standards Canada, FTC (before US), CASL for email, PIPEDA/BC PIPA for personal data.
- Success metrics: ad positions sold (70% target), renewals, homes reached, public-place pickup, reader offer redemptions (offer codes), QR scans, video reach, social reach, story nominations.

## Existing website prototype (Dec 13, 2026; single HTML file, not in the repo)
https://claude.ai/artifact/GccS6ireEMGXDjjnYpJvwt. Views: Home (hero, promise, Maple Meadows facts, stories-before-sales, nominate band, for-businesses teaser), Advertise (rates table 12/24/36, break-even calculator, includes, owner groups, social add-on, key dates, 3 steps, Book a call), Sitemap and wireframes.
Proposed sitemap: Home; Stories (cover stories, centre stories, buying guides); Cities > Maple Meadows (editions, delivery calendar, community pages e.g. Albion, Kanaka) and future cities; Advertise; Nominate a story; Events; About (promise, editorial standards, team); Contact; Privacy and consent.
It passed WCAG 2.2 AA (light/dark, 360/1440 px) and Core Web Vitals checks. Uses Poppins/Lora via Google Fonts (brand font is Montserrat: mismatch).

## Output rules for every agent
- Write your deliverable as Markdown to `/home/claude/symplycity-plan/round1/<your-role>.md` (or `round2/`), then reply with a summary of 300 words or fewer plus the path.
- Make **decisions**, not menus: for each choice give the decision, the reason, the rejected alternatives, and what would change your mind.
- Flag anything you **question** in other roles' areas under a heading "Challenges for other roles".
- Do not write application code, do not push to git, do not deploy, do not change any hosting account. Read-only research only.
- Paraphrase web sources; no long quotes. Cite URLs.
