// L3 page audit and L4 accessibility (HANDOFF §8.8, Q-01). Runs against `astro preview` of the
// existing dist/ (run `npm run build` first); Playwright starts that server and stops it when the
// run ends, then `npm run check:servers` proves nothing is left listening.
//
// Engines: Chromium, Firefox and WebKit (launch gate: every launch-page row in all three). CI runs
// Chromium in the verify job and Firefox and WebKit in the e2e-engines job, each with Playwright's
// own browser (`npx playwright install --with-deps <engine>`). Locally the default is Chromium only,
// on the Microsoft Edge already on Windows (no browser download); set PW_CHANNEL=chromium after
// installing Playwright's Chromium, or another channel, to change it. PW_ALL_ENGINES=1 adds Firefox
// and WebKit locally, which needs those browsers installed first.
import { defineConfig, devices } from '@playwright/test';
import { OWN_ORIGIN, PORT } from './tests/e2e/origin';

const channel = process.env.PW_CHANNEL ?? (process.env.CI ? undefined : 'msedge');
const allEngines = !!process.env.CI || !!process.env.PW_ALL_ENGINES;

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // Edge on a busy dev machine timed out at 4 workers; 2 keeps local runs steady.
  workers: 2,
  timeout: 60_000,
  // The matrix reporter writes matrix-results/<project>.json for the launch matrix (launch-matrix.spec).
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }], ['./tests/e2e/launch/matrix-reporter.ts']]
    : [['list'], ['./tests/e2e/launch/matrix-reporter.ts']],
  use: {
    baseURL: OWN_ORIGIN,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(channel && channel !== 'chromium' ? { channel } : {}),
      },
    },
    ...(allEngines
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
        ]
      : []),
  ],
  webServer: [
    {
      command: `node node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port ${PORT}`,
      url: `${OWN_ORIGIN}/`,
      // Never reuse: a stray server on the port would answer instead of this build.
      reuseExistingServer: false,
      timeout: 60_000,
    },
    // FIXTURES=1: the test-only fixture builds (scripts/build-fixtures.mjs), for launch-fixtures.spec.
    ...(process.env.FIXTURES
      ? [
          ['.fixture-build', PORT + 1],
          ['.fixture-closed', PORT + 2],
        ].map(([root, port]) => ({
          command: `node node_modules/astro/bin/astro.mjs preview --root ${root} --host 127.0.0.1 --port ${port}`,
          url: `http://127.0.0.1:${port}/`,
          reuseExistingServer: false,
          timeout: 60_000,
        }))
      : []),
  ],
});
