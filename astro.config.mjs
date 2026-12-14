// @ts-check
import { defineConfig } from 'astro/config';
import { policyGates } from './src/policy/integration.ts';

// ADR-0001: Astro 7, static output. Hot file (handoff v2 §7.4).
export default defineConfig({
  site: 'https://www.symplycity.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [policyGates()], // G1-G9 (P-05): fails the build with the gate's name
  vite: { build: { sourcemap: false } },
});
