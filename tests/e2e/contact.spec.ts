// The general Contact form and the plain Contact entry in the top menu (owner, Dec 22, 2026).
import { expect, test } from '@playwright/test';

test('Contact in the top menu is one link with nothing under it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const contact = page.locator('header').getByRole('link', { name: 'Contact', exact: true });
  await contact.hover();
  await expect(page.locator('header a[href="/book/"]')).toHaveCount(0);
  await contact.click();
  await expect(page).toHaveURL(/\/contact\/$/);
});

test('the Contact form asks for its fields and posts them to the handler', async ({ page }) => {
  let body = '';
  await page.route('**/api/lead.php', async (route) => {
    body = route.request().postData() ?? '';
    await route.fulfill({ status: 303, headers: { location: '/contact/thanks/' } });
  });
  await page.goto('/contact/');
  const form = page.locator('#lead-form');
  await form.getByRole('button', { name: 'Submit' }).click();
  expect(body, 'an empty form is not sent').toBe('');
  await form.getByLabel('Your full name').fill('QA Test');
  await form.getByLabel('What is it about?').selectOption('story');
  await form.getByLabel('Email').fill('qa@example.com');
  await form.getByLabel('Phone').fill('6045550100');
  await form.getByLabel('City').selectOption('maple-meadows');
  await form.getByLabel('Postal code').fill('V2X 1A1');
  await form.getByLabel('Your message').fill('Hello');
  const sent = page.waitForRequest('**/api/lead.php');
  await form.getByRole('button', { name: 'Submit' }).click();
  await sent;
  const p = new URLSearchParams(body);
  expect(p.get('form')).toBe('contact');
  expect(p.get('topic')).toBe('story');
  expect(p.get('message')).toBe('Hello');
  expect(p.has('business')).toBe(false);
});

test('errors from the handler are named on the Contact page', async ({ page }) => {
  await page.goto('/contact/?errors=message,topic#lead-form');
  const summary = page.locator('#lead-errors');
  await expect(summary).toBeVisible();
  await expect(summary.locator('a[href="#topic"]')).toBeVisible();
  await expect(summary.locator('a[href="#message"]')).toBeVisible();
});
