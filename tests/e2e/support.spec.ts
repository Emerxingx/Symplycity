// The e2e helper itself (support.ts visit): it puts the site's security headers on the site's own
// pages only. A third-party document keeps its own headers, as a browser would receive them live:
// stamping our frame-ancestors 'none' onto the framed Calendly page blocked it in tests only.
// Offline: the "third party" is a fake host answered by a route in this test, never the network.
import { expect, test } from '@playwright/test';
import { visit } from './support';

const THIRD_PARTY = 'https://third-party.test';

test("visit() puts the site's headers on its own pages and leaves a third party's alone", async ({
  page,
}) => {
  await page.route(`${THIRD_PARTY}/**`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      headers: { 'content-security-policy': 'frame-ancestors *', 'x-frame-options': 'ALLOWALL' },
      body: '<!doctype html><title>third party</title><p>framed page</p>',
    }),
  );
  await visit(page, '/');

  const own = await page.goto('/');
  expect(own?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");

  const other = await page.goto(`${THIRD_PARTY}/booking`);
  const headers = other?.headers() ?? {};
  expect(headers['content-security-policy']).toBe('frame-ancestors *');
  expect(headers['x-frame-options']).toBe('ALLOWALL');
});
