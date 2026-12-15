# symplycity.com

Website for SymplyCity, multi-community city magazines by EmerXing Media. First title:
SymplyCity : Maple Meadows (Maple Ridge & Pitt Meadows, BC).

- Stack: Astro 7, static output, plain CSS, TypeScript strict (see `docs/adr/`).
- Hosting: GoDaddy Deluxe (cPanel), deployed from GitHub Actions over FTPS (`docs/adr/0003-godaddy-hosting.md`). Delivery workflow: `docs/HANDOFF.md` §7.
- Agents and contributors: start with `AGENTS.md`.

```bash
npm ci --ignore-scripts && npm run rebuild:allowed
npm run hooks:install   # once per clone
npm run verify          # lint, styles, format, types, build
npm run preview:smoke   # then proves no server is left running
```

No dependency needs an install script as of Astro 7.5.1; `rebuild:allowed` is the reviewed allowlist if one ever does.

`bridge/maplemeadows/` (P-01) is a separate, redirect-only Netlify project and is not part of this build.
