# CMS lifecycle status (Dec 16, 2026)

Sveltia CMS v5, GitHub backend, `publish_mode: editorial_workflow` (`cms/config.mjs`): one branch and PR per entry
(Draft, In review, Ready), no direct publish.

| Step | Status | Evidence |
|---|---|---|
| Collections cover homepage (hero, video, rail, panels, stories, bands, figures), pages, banners, editions, cities | Verified locally | `tests/unit/cms-config.test.ts` compares CMS fields with the zod schemas |
| Create and edit produce schema-valid JSON | Verified locally | build parses every file with zod; gates G1-G9 |
| Media needs alt text and a register row | Verified locally | build and `docs/media/register.csv` gate |
| Drafts and private data stay out of public feeds | Verified locally | `src/lib/public-feeds.ts` allow-list; `tests/unit/public-feeds.test.ts` |
| Preview | Not run | Sveltia local mode needs the dev server plus the browser file API |
| Approve, publish, rollback | **Not run: blocked** | Needs GitHub sign-in to the real repository (credentials) and CI. Rollback is a Git revert of the merged PR |
| Role and per-community permissions | Not available in the CMS | ADR-0004: repository-wide write; per-city scope is a required CI check plus code-owner review, to be built |
