# Social accounts: inventory and access (handle audit)

Owner: social media manager (SMM). Date: Tue Dec 15, 2026 (HANDOFF Appendix B item 7, "Social handle audit", due Dec 15).
Status: **findings only.** No account was created, claimed, signed into or changed. New accounts and admin access need Avi.

## 1. What the repo says today

| Where | What it holds | Finding |
|---|---|---|
| `src/content/settings/site.json` → `social` | Profile URLs for the footer and `sameAs` | **Empty (`{}`).** The site lists no social profiles. |
| `src/lib/schemas.ts` (`social: z.record(..., https)`) | Schema for the above | Ready: any HTTPS URL per platform key. |
| `src/layouts/Base.astro` | `twitter:card` meta | Present; no `twitter:site` handle (none exists to name). |
| `ux-spec/07-open-questions.md` #11 | "Social profile URLs, for `sameAs` and the footer icons" | Open; placeholder is "left out". |
| `src/policy/gates.ts` G7 | Allowed `utm_source` values | `instagram facebook youtube linkedin google-business newsletter sales-email postcard print-monthly print-annual venue-poster chamber partner-share`. **No `nextdoor`, `threads`, `tiktok` or `x`.** |
| `docs/HANDOFF.md` §6.2, §8.6, App. J, K, L | Social rules: one YouTube channel "SymplyCity"; no Meta pixel or embeds; paid-partner label; UTM convention; Google Business Profile prerequisites | Rules exist; no account details. |
| Planning notes (`docs/planning/round1/growth.md`, read-only) | SMM/SMS plan: bio link, share-card sizes, UGC consent, Meta news-block handling | No handles recorded. |

**Conclusion: SymplyCity has no social account on record anywhere in the repo or the planning notes.** If Avi or Moaziz already
run pages (for example for Albion Life or EmerXing), they are not documented.

## 2. Public handle check (logged out, Dec 15)

Only YouTube answers a logged-out request reliably; Instagram, Facebook, TikTok and Threads return a login wall for every
name, so those results are **inconclusive** and need a check from a signed-in account.

| Handle | YouTube | Instagram / Facebook / TikTok / Threads |
|---|---|---|
| `@symplycity` | **Taken** by an unrelated personal channel | Inconclusive |
| `@symply.city` | Free (404) | Inconclusive |
| `@symplycitymedia` | Free (404) | Inconclusive |
| `@emerxing` | **Exists**, titled "EMERXING". Avi to confirm it is EmerXing's. | Inconclusive |
| `@emerxingmedia` | Free (404) | Inconclusive |
| `@albionlife` | Taken by an unrelated channel | Inconclusive |
| `@albionlifemagazine` | Free (404) | Inconclusive |

Recommendation (Avi decides, B5 name style): one handle family everywhere, e.g. **`symplycity`** where free, otherwise
**`symplycitymedia`**; city accounts are **not** created (one brand page per platform; cities are content series and
playlists, as HANDOFF §6.2 decides for YouTube). The page name is "SymplyCity.com" or "SymplyCity" per B5/C14.

## 3. Platforms: should be on, status, priority

| Platform | Why for us | Status | Priority | Notes |
|---|---|---|---|---|
| Facebook Page | Residents 30+, local business owners, community groups | **Exists (Dec 15):** `https://www.facebook.com/profile.php?id=61597431488907`, Page "Symply City", category Magazine, 0 followers. Fixes needed, see below. | **P0** |
| Instagram (business) | Residents, local makers, story visuals, Story link stickers | Not found | **P0** | Linked to the Facebook Page in Meta Business Suite. Collaborator posts for partner spotlights. |
| LinkedIn company page | Advertisers (owners, managers) and prospective city publishers | Not found | **P0** | Avi's and Moaziz's personal profiles share the page posts (their choice). |
| Google Business Profile | Local search, map pack | Not found | **P1** | Prerequisites (App. L): registered name and a **non-mailbox address**. Service areas Maple Ridge, Pitt Meadows. Avi only. |
| YouTube channel "SymplyCity" | Podcasts and shorts per city and series (HANDOFF) | `@symplycity` taken; channel not found | **P1** (trailer due Jan 15) | Choose another handle; or use the existing "EMERXING" channel if it is Avi's and rename it (Avi decides). |
| Nextdoor business page | Hyper-local residents; recommendations | Not found | P2 | Business pages may post to their neighbourhoods; paid reach is separate. Needs a `nextdoor` UTM source added to G7. |
| Threads | Comes with Instagram at no extra work | Not found | P2 | Cross-post text posts only. Needs a `threads` UTM source. |
| TikTok | Reuses YouTube shorts | Not found | P3 | Only once shorts exist (after Jan 15). Needs a `tiktok` UTM source. |
| X | Low local reach for this audience | Not found | P3 (reserve handle only) | Reserve the handle to prevent squatting; do not run it. |

### SymplyCity Facebook Page (checked logged out, Dec 15)

`https://www.facebook.com/profile.php?id=61597431488907` is a real Page: "Symply City", category **Page · Magazine**
(good for the Meta news block), intro "Your City. Your Community. Your Story." and a description of "free local
magazines". Before any post, Avi (as admin) should fix:

1. **Website reads `smplycity.com`: a typo** (missing "y"). It sends visitors to a domain we don't own. Remove it until
   the site is public, then set `https://symplycity.com/`.
2. **Phone `(778) 582-2896`** differs from the site's contact number (`site.json`: 778-887-8465). Use one number, or
   confirm this one is the publisher's line.
3. **Page name "Symply City"** (two words) and the intro heading "SYMPLY CITY": D21 makes the brand "SymplyCity.com"
   (or "SymplyCity"). Rename to "SymplyCity.com" (Meta may review a rename).
4. **No username yet:** claim `@symplycity` (or `@symplycitymedia`) so the link is `facebook.com/symplycity`.
5. Once it's public-ready, its URL goes into `site.json` `social.facebook` via that file's owner, after launch.

### Facebook link from Avi (Dec 15)

`https://www.facebook.com/profile.php?id=61594799106757` resolves to the personal profile "Avi Atri (Emerxing)". It is
**not** used in posts, `sameAs` or the site footer: a personal profile can't take Page roles, insights, scheduling,
paid-partnership labels or Meta Business Suite. Recommended: Avi creates the **"SymplyCity.com" Facebook Page from this
profile** (he stays its admin) and sends the Page link; that Page URL then goes into `site.json` `social.facebook` via
its owner.

## 4. Access: what exists and what Avi must provide

| Need | Today | What Avi provides |
|---|---|---|
| Accounts | None found | Create (or confirm existing) accounts; Avi is the owner of every account and of the Meta Business portfolio. |
| Admin for the SMM | None. No social-platform connector in this toolset. | Nothing yet: the SMM prepares, Avi or a person he names presses "Schedule". If Avi wants agent scheduling later, see the next row. |
| Scheduler | None | Choose one (Avi decides; paid tiers need Avi): **Meta Business Suite** (free; Facebook + Instagram only), **LinkedIn native scheduling** (free), or **Buffer**/similar for all platforms in one queue. |
| Zapier / Slack | Connectors exist in this workspace | **Not wired.** No posting integration without Avi's approval of the exact setup. A possible later use: a Slack approval post per scheduled item (read-only). |
| Analytics | Fathom planned for the site (HANDOFF C15) | Platform insights from each account owner, exported monthly; Fathom UTM report once the site is live. |
| Brand assets | D21 wordmark, seal SVGs in the shared notes (`brand/`) | Avi confirms the D21 marks are final for social avatars and covers. |
| Releases | Profiles carry `release.scope` incl. `social` | B6 (Moaziz, Dec 18): do Albion Life releases cover social? Until then no person appears in a post. |

## 5. Things that look like they could go wrong

- **Meta news block (Canada):** page category and wording must avoid "news"; keep civic and political items off Meta.
- **Calendly links in posts** are bridge-only (HANDOFF §6.2): after the site launches, every booking link is `/book/`.
- **Albion Life pages**, if they exist, have an audience. Renaming one to SymplyCity is faster than starting cold, but is
  Avi's call and must follow each platform's rename rules.
