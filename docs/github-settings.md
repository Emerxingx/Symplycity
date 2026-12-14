# GitHub settings (P-04, done by Avi in the GitHub UI)

Files in the repo can't set these. Most need **GitHub Pro** on `Emerxingx` (D-02): on GitHub Free,
private repos have no rulesets, branch protection or enforced CODEOWNERS.

## 1. Actions (Settings → Actions → General) — works on Free
- **Actions permissions:** "Allow Emerxingx, and select non-Emerxingx, actions and reusable workflows",
  with "Allow actions created by GitHub" ticked and nothing else. Our workflows use only
  `actions/checkout`, `actions/setup-node` and `actions/github-script`, each pinned to a commit SHA.
- **Require actions to be pinned to a full-length commit SHA:** on.
- **Workflow permissions:** "Read repository contents and packages permissions" (the read-only default).
  Leave "Allow GitHub Actions to create and approve pull requests" **off**.
- **Fork pull request workflows:** require approval for all outside collaborators.

## 2. General (Settings → General) — works on Free
- Pull requests: allow **squash merging** only; untick merge commits and rebase merging.
  Default squash message: "Pull request title" (the description holds the checklist, which doesn't belong in history).
- **Automatically delete head branches:** on.
- Always suggest updating pull request branches: on.

## 3. Rulesets (Settings → Rules → Rulesets) — needs Pro
**`main`** (target: default branch), bypass: repository admin, *for pull requests only*:
- Restrict deletions; block force pushes; require linear history.
- Require a pull request: 1 approval, dismiss stale approvals, require review from Code Owners,
  require conversation resolution, allowed merge method: squash.
- Require status checks, branch up to date before merging:
  `verify` (ci), `deps`, `secrets`, `workflow-lint` (security), `commitlint` (commitlint).
  Add the Netlify deploy-preview check after P-06.

**`utwebqdev`** and **`production`**: restrict creations, updates and deletions; block force pushes.
Bypass list: the `PROMOTE_DEPLOY_KEY` deploy key only, which the promote workflow (P-07) uses.

**Tags `v*`**: restrict creations, updates and deletions; bypass list: the `PROMOTE_DEPLOY_KEY` deploy key only.

## 4. Deploy key (Settings → Deploy keys) — after P-07
The promote workflow needs write access to fast-forward `utwebqdev` and `production`. Generate the
key pair in your own terminal, add the public half here with "Allow write access", and store the
private half as the Actions secret `PROMOTE_DEPLOY_KEY`. The private key never goes in the repo,
OneDrive or chat. Added to the ruleset bypass list for those two branches only.

## 5. Bot account (D-02)
A separate GitHub user for AI agents, invited with **Write**, using a fine-grained PAT scoped to this
repo with a 90-day expiry. Agent PRs then come from the bot, so Avi can approve them (GitHub won't let
you approve your own PR).

## Note for the CMS (P-09)
`commitlint` is a required check, so CMS PRs on `cms/...` branches must use Conventional Commits too.
Set `commit_messages` in the CMS config, e.g. `create: 'content: create {{collection}} "{{slug}}"'`,
and give CMS PRs a conventional title. Otherwise every CMS PR fails `commitlint`.

## Check it worked (P-04 acceptance)
- A bot PR shows `verify`, `deps`, `secrets`, `workflow-lint` and `commitlint` as required, and can't merge
  until they pass and Avi approves.
- `git push origin HEAD:main` from any clone is rejected by GitHub (as well as by the local pre-push hook).
