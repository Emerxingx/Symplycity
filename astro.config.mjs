// @ts-check
import { defineConfig } from 'astro/config';

// ADR-0001: Astro 7, static output. Hot file (handoff v2 §7.4).
export default defineConfig({
  site: 'https://www.symplycity.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  vite: { build: { sourcemap: false } },
});
