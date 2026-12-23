# ADR-0005: Headless CMS platform (would amend ADR-0004 §3, §4)

- Status: **proposed, waiting for Avi**. Nothing here is bought, created or switched on. Until Avi accepts it,
  ADR-0004 stands and Sveltia stays the editor.
- Author: CMS session, Dec 22, 2026.
- Would amend: ADR-0004 §4 (Sveltia for public content plus a separate Laravel portal). Keeps ADR-0003 (the public
  site on GoDaddy, deployed only from Actions) and every gate.
- Sources: §8, all official pages, read Dec 2026.

## 1. Why look again
ADR-0004 chose the best free tool for editing public content through pull requests. On Dec 21 the scope grew:
visual page building, roles per city enforced on the server, revision history and restore, scheduling, a client and
publisher system, and reporting. Sveltia does not cover roles, live preview or visual editing, and lists enterprise
features and non-Git backends as things it will not do.

ADR-0004 rejected Node CMSs because GoDaddy Deluxe has 1 GB of RAM. That still holds. It does not apply if the CMS
runs somewhere else and the public site stays where it is.

## 2. What the platform must do
1. Restrict each publisher to their own city **on the server**, not only in the screen or in a CI check.
2. Drafts, versions, restore, scheduling and preview.
3. Hold private data (clients, leads, agreements) apart from anything public.
4. Keep the public site static, with G1–G9 and human approval before production.
5. Content that can be moved to another platform later.
6. A cost that does not grow with each new publisher.

## 3. Options (USD per month)

| Option | City roles enforced on the server | Versions, schedule, preview | Private business data | Cost with many publishers | Verdict |
|---|---|---|---|---|---|
| **Payload 3, hosted off GoDaddy** | Yes: access rules in code, official multi-tenant plugin | Yes; scheduling needs a jobs runner | Yes, same admin and database | About $45, no charge per editor | **Recommended** |
| Sveltia (today) + Laravel portal | Portal only; Sveltia has no roles | Git history; no schedule or live preview | Portal | $0 | Free, but two systems and no visual editing |
| Sanity | Custom roles and access control on Enterprise only | Yes | Not suited | $15 per seat on Growth | Roles are too coarse below Enterprise |
| Directus 12 | Yes | Yes | Yes | Free to self-host under $5M revenue and 50 staff; otherwise 3 seats on Core, then about $588+ | Good second choice; licence depends on company size |
| CloudCannon | Team plan only | Yes, best visual editing | No | $300+ (15 users) | Too costly for the roles we need |
| Storyblok | Custom-priced tier | Yes | No | $99+, roles extra | Same problem |

## 4. Proposal
**Payload CMS 3 on Vercel, with Supabase Postgres, both in Canada.**

- Vercel runs functions in Montréal (`yul1`). Supabase offers `ca-central-1`. A Supabase region cannot be changed
  after the project is created, so it must be chosen correctly the first time.
- **The public site does not move.** It stays static Astro on GoDaddy. If the CMS is down, the site is not.
- **Publishing still goes through GitHub.** "Publish" in Payload opens a pull request with the page JSON. The gates run,
  a person approves, and production stays a manual run Avi approves.
- **One admin, not two.** Payload would hold public drafts and the private business records in separate collections,
  with separate access rules. That replaces the Laravel portal planned in ADR-0004, which is not built.
- Private collections are never exported. The exporter works from an allow-list of public fields.

Cost: Vercel Pro $20 per developer seat plus Supabase Pro from $25, so **about $45 a month before tax and usage**.
Vercel's free Hobby plan is for personal, non-commercial use, so it does not fit. Supabase's free plan pauses after a
week without use. Supabase Pro includes daily backups kept for 7 days.

## 5. What it does not solve
- **MFA.** Payload's authentication docs do not describe a built-in second factor. It must be added and tested before any
  client or lead data goes in.
- **On-canvas drag and drop.** Payload's visual editor is an Enterprise feature marked "Coming Soon". What we would have
  is drag-to-reorder blocks in a form beside a live preview.
- **Preview** needs a rendered copy of the site that the admin can load in a frame. That copy is separate from
  production and must not be indexed.
- **Maintenance.** This is an application with a database: updates, backups and restore tests become our work.

## 6. What is safe to do now
Pages are stored as typed blocks (`src/lib/blocks.ts`), checked by Zod and rendered by `BlockRenderer.astro`. Payload,
Sveltia or any other tool can write that JSON. Moving hard-coded pages into blocks is useful whichever option Avi picks,
so that work goes ahead: FAQs, Mission and Vision, Communities and Become a Publisher are the first four.

## 7. Order of work if accepted
1. Avi creates the Vercel and Supabase accounts and holds the billing. No keys go in the repo or chat.
2. Payload project in its own private repository: users, roles, cities, pages. Synthetic data only.
3. Tests that a publisher is refused another city's records through the screen, the API, search, files and exports.
4. The block model from §6, with a drift test against `src/lib/blocks.ts`.
5. Export to a pull request, then live preview.
6. MFA, audit log, and a backup that has been restored once.
7. Import the existing pages, run beside Sveltia, then retire Sveltia.
8. Client and publisher records, only after step 6 passes.

Going back is cheap up to step 7: the page JSON stays in Git throughout and Sveltia keeps working.

## 8. Sources
- Payload: <https://payloadcms.com/docs/plugins/multi-tenant>, <https://payloadcms.com/docs/versions/drafts>,
  <https://payloadcms.com/docs/live-preview/client>, <https://payloadcms.com/docs/authentication/overview>,
  <https://payloadcms.com/enterprise>
- Vercel: <https://vercel.com/pricing>, <https://vercel.com/docs/regions>, <https://vercel.com/legal/terms>
- Supabase: <https://supabase.com/pricing>, <https://supabase.com/docs/guides/platform/regions>
- Sanity: <https://www.sanity.io/pricing>. Directus: <https://directus.com/pricing>.
  CloudCannon: <https://cloudcannon.com/pricing>.
- Sveltia: <https://github.com/sveltia/sveltia-cms>, <https://sveltiacms.app/docs/roadmap>
- Storyblok: ADR-0004 §3 and §14 (read Dec 14; not read again)
