// L3 pageAudit (HANDOFF §8.8) on every URL in tests/fixtures/urls.json.
//
// `test.fail()` marks a known gap that is already assigned to an owner: the test is expected to
// fail today, and it turns red the day the gap is fixed, so whoever fixes it removes the marker.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import releaseScope from '../../security/release-scope.json' with { type: 'json' };
import { expected } from './expected';
import { allowedOrigins, urls, visit, type PageRow } from './support';

const pagesBySeo = expected.pages;
const ORIGIN = expected.origin;
const canonical = (path: string) => expected.canonical[path]!;

/** The title and description a page must carry: its seo.ts PAGES entry, or a CMS page's own seo block. */
function seoFor(row: PageRow): { title: string; description: string } {
  if (row.seo) {
    const seo = pagesBySeo[row.seo];
    expect(seo, `PAGES.${row.seo} exists`).toBeTruthy();
    expect(seo!.path).toBe(row.path);
    return seo!;
  }
  if (row.cms && /^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(row.cms)) {
    const file = `src/content/pages/${row.cms}.json`;
    const entry = JSON.parse(readFileSync(file, 'utf8')) as {
      status?: string;
      seo?: { title?: string; description?: string };
    };
    expect(entry.status, `${file} is published`).toBe('published');
    expect(entry.seo?.title, `${file} seo.title`).toBeTruthy();
    expect(entry.seo?.description, `${file} seo.description`).toBeTruthy();
    return { title: entry.seo!.title!, description: entry.seo!.description! };
  }
  throw new Error(
    `${row.path}: a urls.json row needs "seo" (a seo.ts PAGES key) or "cms" (a content entry id)`,
  );
}

let isProduction = false;
// Same rule as scripts/dist-audit.mjs: only a production build lists its sitemap in robots.txt.
// (version.json's context comes from CONTEXT, which a local DEPLOY_TARGET build doesn't set.)
test.beforeAll(async ({ request }) => {
  isProduction = /^Sitemap: /m.test(await (await request.get('/robots.txt')).text());
});

for (const row of urls.pages) {
  test.describe(row.path, () => {
    test('status, lang, one h1, landmarks', async ({ page }) => {
      const r = await visit(page, row.path);
      expect(r.status).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('body > header, body header').first()).toBeVisible();
      await expect(page.locator('main')).toHaveCount(1);
      await expect(page.locator('footer')).toHaveCount(1);
      for (const nav of await page.locator('nav').all()) {
        expect(await nav.getAttribute('aria-label'), 'every nav has a label').toBeTruthy();
      }
    });

    test(`title, description, canonical, og from ${row.cms ? 'the CMS entry' : 'seo.ts'}`, async ({
      page,
    }) => {
      const seo = seoFor(row);
      await visit(page, row.path);
      await expect(page).toHaveTitle(seo.title);
      const meta = (sel: string) => page.locator(sel).first().getAttribute('content');
      expect(await meta('meta[name="description"]')).toBe(seo.description);
      expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe(
        canonical(row.path),
      );
      expect(await meta('meta[property="og:url"]')).toBe(canonical(row.path));
      expect(await meta('meta[property="og:title"]')).toBeTruthy();
      expect(await meta('meta[property="og:description"]')).toBeTruthy();
      expect(await meta('meta[property="og:type"]')).toBeTruthy();
      expect(await meta('meta[property="og:locale"]')).toBe('en_CA');
      expect(await meta('meta[name="twitter:card"]')).toBeTruthy();
    });

    test('robots by deploy target', async ({ page }) => {
      await visit(page, row.path);
      const robots = page.locator('meta[name="robots"]');
      if (isProduction && row.indexable) await expect(robots).toHaveCount(0);
      else await expect(robots).toHaveAttribute('content', /noindex/);
    });

    test('json-ld: one @graph, stable @ids, no FAQPage/HowTo/NewsArticle', async ({ page }) => {
      await visit(page, row.path);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(blocks).toHaveLength(1);
      const doc = JSON.parse(blocks[0]!) as { '@context': string; '@graph': object[] };
      expect(doc['@context']).toBe('https://schema.org');
      expect(Array.isArray(doc['@graph'])).toBe(true);
      const text = blocks[0]!;
      expect(text).not.toMatch(/"(FAQPage|HowTo|NewsArticle)"/);
      expect(text).not.toMatch(/"(price|priceSpecification|aggregateRating)"/);
      const ids = [...text.matchAll(/"@id":"([^"]+)"/g)].map((m) => m[1]!);
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) expect(id.startsWith(`${ORIGIN}/`), id).toBe(true);
      expect(ids).toContain(`${canonical(row.path)}#webpage`);
    });

    test('no console errors, csp violations or third-party requests', async ({ page }) => {
      const r = await visit(page, row.path);
      expect(r.consoleErrors, 'console errors').toEqual([]);
      expect(r.cspViolations, 'CSP violations').toEqual([]);
      const offList = r.thirdParty.filter((u) => !allowedOrigins.includes(new URL(u).origin));
      expect(offList, 'requests outside the allowlist').toEqual([]);
      // Nothing third-party loads before interaction: YouTube and the Calendly calendar load on click (D24).
      expect(r.thirdParty, 'third-party before interaction').toEqual([]);
    });

    test('markup hygiene: no inline js, handlers or javascript: links', async ({ page }) => {
      await visit(page, row.path);
      const bad = await page.evaluate(() => {
        const out: string[] = [];
        for (const s of document.querySelectorAll('script')) {
          if (s.type !== 'application/ld+json' && !s.src) out.push('inline <script>');
        }
        for (const el of document.querySelectorAll('*')) {
          for (const a of el.getAttributeNames())
            if (/^on/i.test(a)) out.push(`${el.tagName} ${a}`);
        }
        for (const a of document.querySelectorAll('a[href]')) {
          const h = a.getAttribute('href')!;
          if (/^javascript:/i.test(h)) out.push(`javascript: ${h}`);
          if (h === '#' || h === '') out.push(`empty link "${a.textContent?.trim()}"`);
        }
        return out;
      });
      expect(bad).toEqual([]);
    });

    test('contact links come from settings', async ({ page }) => {
      await visit(page, row.path);
      for (const h of await page
        .locator('a[href^="tel:"]')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href')))) {
        expect(h).toBe(expected.contact.phoneHref);
      }
      for (const h of await page
        .locator('a[href^="mailto:"]')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
        expect(h.replace(/^mailto:/, '').split('?')[0]).toBe(expected.contact.email);
        expect(h, 'mailto carries a subject at most, never a body').not.toMatch(/[?&]body=/i);
      }
    });

    test('policy wording: Stories not News, no prices, no placeholders', async ({ page }) => {
      await visit(page, row.path);
      const text = await page.locator('body').innerText();
      expect(text).not.toMatch(/\bNews\b/);
      expect(text).not.toMatch(/\$\s?\d/);
      expect(text).not.toMatch(/\[TO CONFIRM\]|\bTBD\b|\bTODO\b|lorem ipsum|\bXXX\b/i);
      expect(text).not.toMatch(/valued at|regular price|impressions|guarantee/i);
    });

    test('internal links resolve', async ({ page, request }) => {
      await visit(page, row.path);
      const hrefs = await page
        .locator('a[href^="/"]')
        .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!))]);
      for (const h of hrefs) {
        const res = await request.get(h.split('#')[0]!, { maxRedirects: 0 });
        expect(res.status(), h).toBe(200);
        if (!h.includes('.'))
          expect(h.split('#')[0]!.endsWith('/'), `${h} trailing slash`).toBe(true);
      }
    });

    test('skip link to main#main', async ({ page }) => {
      await visit(page, row.path);
      await page.keyboard.press('Tab');
      const focused = page.locator(':focus');
      await expect(focused).toHaveAttribute('href', '#main');
      await expect(focused).toBeVisible();
      await expect(page.locator('main#main')).toHaveCount(1);
    });

    test('no calendly.com link outside /book/ (Appendix H)', async ({ page }) => {
      await visit(page, row.path);
      if (row.path === '/book/') return;
      await expect(page.locator('a[href*="calendly.com"]')).toHaveCount(0);
    });
  });
}

test('Book a Meeting is one click away on every page', async ({ page }) => {
  for (const row of urls.pages) {
    await visit(page, row.path);
    const booking = page.locator('a[href="/book/"]:visible').filter({ hasText: /Book a Meeting/ });
    await expect(booking.first(), row.path).toBeVisible();
  }
});

for (const m of urls.machine) {
  test(`machine route ${m.path}`, async ({ request }) => {
    const res = await request.get(m.path);
    expect(res.status()).toBe(m.status);
  });
}

test('robots.txt and sitemap match the deploy target', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  const sitemap = await request.get('/sitemap.xml');
  if (isProduction) {
    expect(robots).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
    expect(robots).toMatch(/User-agent: GPTBot\s+Disallow: \//);
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    for (const row of urls.pages.filter((p) => p.indexable)) {
      expect(xml).toContain(`<loc>${canonical(row.path)}</loc>`);
    }
    // SC-LIVE-92: a limited release never advertises its deferred pages.
    for (const path of releaseScope.deferred) {
      expect(xml, path).not.toContain(`<loc>${canonical(path)}</loc>`);
    }
  } else {
    expect(robots).toBe('User-agent: *\nDisallow: /\n');
    expect(sitemap.status()).toBe(404);
  }
});

for (const path of urls.notFound) {
  test(`unknown path ${path} returns 404`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(404);
  });

  test(`unknown path ${path} shows the site's 404 page`, async ({ page }) => {
    await visit(page, path);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator(`a[href="${pagesBySeo.home!.path}"]`).first()).toBeVisible();
  });
}
