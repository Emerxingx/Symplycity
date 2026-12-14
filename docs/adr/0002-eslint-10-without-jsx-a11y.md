# ADR-0002: ESLint 10, with jsx-a11y deferred

Status: accepted (P-03, Dec 13 2026)

## Context
The Architect's plan (task 3) lists ESLint with the Astro and accessibility (jsx-a11y) rules.
`eslint-plugin-astro` 3.2.3 requires ESLint >= 10. `eslint-plugin-jsx-a11y` 6.10.2 (last release
Nov 16 2026) supports ESLint 9 at most. The only Astro plugin line that still accepts ESLint 9 is 1.x.
Forcing the install (`--force` / `--legacy-peer-deps`) is not allowed.

## Decision
Use ESLint 10 with `eslint-plugin-astro` 3 and `typescript-eslint` 8, and leave `eslint-plugin-jsx-a11y`
out for now.

## Consequences
- Accessibility lint inside `.astro` templates is missing until jsx-a11y supports ESLint 10.
  axe in the Playwright suite (Q-01) checks every rendered page, which covers the same ground at run time.
- Revisit when jsx-a11y publishes ESLint 10 support: add it and enable `astro.configs['jsx-a11y-recommended']`.
- Hooks are not installed by `npm ci` (the root `prepare` script is skipped under `ignore-scripts`);
  each clone runs `npm run hooks:install` once. CI enforces the same checks regardless (P-05/CI task).
