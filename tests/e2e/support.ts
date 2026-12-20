// Shared helpers for the E2E layer (HANDOFF §8.8 L3/L4).
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { SECURITY_HEADERS } from '../../src/lib/htaccess';
import { isOwnUrl } from './origin';

export interface PageRow {
  path: string;
  /** A seo.ts PAGES key, for pages built from src/pages. */
  seo?: string;
  /** A content entry id under src/content/pages/, for CMS block pages (they have no PAGES entry). */
  cms?: string;
  template: 'home' | 'story' | 'advertise' | 'book';
  indexable: boolean;
}

export const urls = JSON.parse(readFileSync('tests/fixtures/urls.json', 'utf8')) as {
  pages: PageRow[];
  machine: { path: string; status: number }[];
  notFound: string[];
};

/** Origins a page may contact (S4 allowlist, security/third-party-origins.txt). */
export const allowedOrigins = readFileSync('security/third-party-origins.txt', 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'));

/**
 * astro preview sends no security headers (GoDaddy's .htaccess does). Put the production CSP and
 * friends on every HTML response so a violation shows up here the same way it would live.
 * upgrade-insecure-requests is dropped: the preview is plain http on 127.0.0.1.
 */
const csp = SECURITY_HEADERS['Content-Security-Policy']!.split('; ')
  .filter((d) => d !== 'upgrade-insecure-requests')
  .join('; ');

export interface Visit {
  consoleErrors: string[];
  cspViolations: string[];
  thirdParty: string[];
}

export async function visit(page: Page, path: string): Promise<Visit & { status: number }> {
  const v: Visit = { consoleErrors: [], cspViolations: [], thirdParty: [] };
  page.on('console', (m) => {
    if (m.type() === 'error') v.consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => v.consoleErrors.push(e.message));
  // Third parties our own documents contact: their requests, plus the document of a frame they embed.
  // What a framed third party loads itself (Calendly's scripts) is its business, under its own CSP.
  page.on('request', (r) => {
    if (isOwnUrl(r.url()) || r.url().startsWith('data:')) return;
    let ours = true; // a request with no frame (a worker's) counts as ours
    try {
      const f = r.frame();
      const parent = f.parentFrame();
      ours = isOwnUrl(f.url()) || (r.isNavigationRequest() && !!parent && isOwnUrl(parent.url()));
    } catch {
      /* no frame */
    }
    if (ours) v.thirdParty.push(r.url());
  });
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as unknown as { __csp: string[] }).__csp.push(
        `${e.violatedDirective} ${e.blockedURI}`,
      ),
    );
  });
  await page.route('**/*', async (route) => {
    // Only the site's own pages get its headers. A framed third party (the Calendly booking page)
    // keeps its own: our frame-ancestors 'none' on its document would block the frame in the test
    // only, never on the live site, where our CSP governs our pages alone.
    if (!isOwnUrl(route.request().url())) return route.fallback();
    const res = await route.fetch();
    const type = res.headers()['content-type'] ?? '';
    if (!type.includes('text/html')) return route.fulfill({ response: res });
    const headers = { ...res.headers() };
    for (const [k, val] of Object.entries(SECURITY_HEADERS)) {
      if (k !== 'Strict-Transport-Security') headers[k.toLowerCase()] = val;
    }
    headers['content-security-policy'] = csp;
    return route.fulfill({ response: res, headers });
  });
  const res = await page.goto(path, { waitUntil: 'load' });
  v.cspViolations = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
  return { ...v, status: res?.status() ?? 0 };
}

export const VIEWPORTS = [320, 360, 768, 1024, 1440] as const;

/** The header's Pause motion / Resume motion utility (SC-HOME-10): opens the panel that holds it, presses it, returns its new label. */
export async function pressMotion(page: Page): Promise<string> {
  const toggle = page.locator('[data-menu-toggle]');
  if (await toggle.isVisible()) await toggle.click();
  const btn = page.locator('[data-motion-toggle]');
  // The masthead hides while reading down and returns on an upward scroll (SC-NAV-28): ask for it with an upward wheel, as a visitor would, before using its utility.
  await page.mouse.wheel(0, -400);
  await page.waitForTimeout(400);
  if (!(await btn.isVisible())) await page.locator('.pn-more').first().click();
  await btn.click();
  const label = (await btn.innerText()).trim();
  await page.keyboard.press('Escape');
  if (await toggle.isVisible()) {
    if ((await toggle.getAttribute('aria-expanded')) === 'true') await toggle.click();
  }
  return label;
}
