// SC-DEDUP-36 (owner override, Dec 19): the commercial magazine galleries are removed from /advertise/ and /become-a-publisher/ (this
// supersedes SC-VR-05 for these two routes only; the homepage rail, /magazines/ and the city routes keep their covers). Both sections
// are absent from the markup, nothing replaces them, and the content around them is intact.
import { expect, test } from '@playwright/test';

const ROUTES = {
  '/advertise/': {
    present: ['#lead-form', '.pg-channels', '#faq-heading', '#rates-heading'],
    heading: 'Every edition is built around the people of its city',
  },
  '/become-a-publisher/': {
    present: ['#enquiry', '#enquiry-form', '#faq-heading', '.pg-cards'],
    heading: 'The magazines so far',
  },
} as const;

for (const [path, r] of Object.entries(ROUTES)) {
  for (const w of [390, 820, 1440]) {
    test(`${path} ${w}px: no magazine gallery in the markup, the rest of the page is intact`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path);
      await expect(page.locator('.pg-covers')).toHaveCount(0);
      await expect(page.locator('#s-mags')).toHaveCount(0);
      await expect(page.getByRole('heading', { name: r.heading })).toHaveCount(0);
      await expect(page.locator('main').getByText('Our magazines', { exact: true })).toHaveCount(0);
      await expect(page.locator('main').getByText('Our publications', { exact: true })).toHaveCount(
        0,
      );
      for (const sel of r.present) await expect(page.locator(sel).first()).toBeAttached();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
}

test('magazine discovery stays reachable from both pages through the header and the intro caption', async ({
  page,
}) => {
  await page.goto('/become-a-publisher/');
  await expect(page.getByRole('link', { name: 'See our magazines' })).toHaveAttribute(
    'href',
    '/magazines/',
  );
  await page.goto('/advertise/');
  await expect(page.getByRole('link', { name: /Find your .* magazine/ })).toBeVisible();
});
