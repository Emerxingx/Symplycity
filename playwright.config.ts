// L3 page audit and L4 accessibility (HANDOFF §8.8, Q-01). Runs against `astro preview` of the
// existing dist/ (run `npm run build` first); Playwright starts that server and stops it when the
// run ends, then `npm run check:servers` proves nothing is left listening.
//
// Browser: CI installs Playwright's Chromium (`npx playwright install --with-deps chromium`).
// Locally the default is the Microsoft Edge already on Windows (no browser download); set
// PW_CHANNEL=chromium after installing Playwright's Chromium, or another channel, to change it.
import { defineConfig, devices } from '@playwright/test';
import { OWN_ORIGIN, PORT } from './tests/e2e/origin';

// PW_BROWSER=firefox|webkit runs the same suite in that engine (needs `npx playwright install <name>`).
const engine = { firefox: devices['Desktop Firefox'], webkit: devices['Desktop Safari'] }[
  process.env.PW_BROWSER ?? ''
];

const channel = process.env.PW_CHANNEL ?? (process.env.CI ? undefined : 'msedge');

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // Edge on a busy dev machine timed out at 4 workers; 2 keeps local runs steady.
  workers: 2,
  timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: OWN_ORIGIN,
    trace: 'retain-on-failure',
  },
  projects: [
    engine
      ? { name: process.env.PW_BROWSER!, use: { ...engine } }
      : {
          name: 'chromium',
          use: {
            ...devices['Desktop Chrome'],
            ...(channel && channel !== 'chromium' ? { channel } : {}),
          },
        },
  ],
  webServer: {
    command: `node node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port ${PORT}`,
    url: `${OWN_ORIGIN}/`,
    // Never reuse: a stray server on the port would answer instead of this build.
    reuseExistingServer: false,
    timeout: Number(process.env.PW_SERVER_TIMEOUT_MS ?? 60_000), // raise on a loaded machine (the preview can take 90 s to come up)
  },
});
