// SC-LIVE-92: security/release-scope.json says which PAGES the live site does not serve yet. The
// sitemap leaves them out (src/lib/release-scope.ts) and the production smoke check
// (scripts/smoke-live.mjs) expects each to answer 404, and fails if the sitemap lists one. This
// keeps the list exact: a deferred path has no page in the source, and every PAGES entry without
// one is deferred. When a page ships, it must leave the list in the same change, and goes back into
// the sitemap and smoke-live's 200 checks.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadReleaseScope } from '../../scripts/smoke-live.mjs';
import { cmsPagePath } from '../../src/lib/cms-pages';
import { advertisedPaths, deferredPaths } from '../../src/lib/release-scope';
import { PAGES, sitemapXml } from '../../src/lib/seo';
import urls from '../fixtures/urls.json';

const release = loadReleaseScope(readFileSync('security/release-scope.json', 'utf8'));
const deferred = new Set(release.deferred);

/** A coded page for this path exists in src/pages (index.astro in its folder, or path.astro). */
const hasCodedPage = (path: string) =>
  existsSync(join('src/pages', path, 'index.astro')) ||
  (path !== '/' && existsSync(join('src/pages', `${path.slice(0, -1)}.astro`)));

/** Paths of the published CMS pages ([...cmsPage].astro builds only these). */
function publishedCmsPaths(dir = 'src/content/pages', prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const id = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) return publishedCmsPaths(join(dir, e.name), id);
    if (!e.name.endsWith('.json')) return [];
    const data = JSON.parse(readFileSync(join(dir, e.name), 'utf8')) as { status?: string };
    return data.status === 'published' ? [cmsPagePath(id.replace(/\.json$/, ''))] : [];
  });
}

describe('release scope (security/release-scope.json)', () => {
  const pagePaths = Object.values(PAGES).map((p) => p.path);

  it('defers only pages from the PAGES registry (the sitemap source)', () => {
    for (const path of deferred) expect(pagePaths, path).toContain(path);
  });

  it('defers no page the build makes', () => {
    const cms = new Set(publishedCmsPaths());
    for (const path of deferred) {
      expect(hasCodedPage(path), `${path} has a coded page`).toBe(false);
      expect(cms.has(path), `${path} is a published CMS page`).toBe(false);
    }
  });

  // So the live check never expects a 200 the build cannot give.
  it('defers every PAGES entry that has no page', () => {
    const missing = pagePaths.filter((p) => !hasCodedPage(p) && !deferred.has(p));
    expect(missing, 'PAGES entries without a page and not deferred').toEqual([]);
  });

  it('never defers a route that tests/fixtures/urls.json lists as served', () => {
    for (const row of urls.pages) expect(deferred.has(row.path), row.path).toBe(false);
  });

  it('the sitemap filter reads the same manifest', () => {
    expect([...deferredPaths].sort()).toEqual([...deferred].sort());
  });

  it('keeps every deferred page out of the sitemap and every other page in', () => {
    const listed = advertisedPaths(pagePaths);
    for (const path of deferred) expect(listed, path).not.toContain(path);
    expect(listed).toEqual(pagePaths.filter((p) => !deferred.has(p)));
    const xml = sitemapXml(listed);
    for (const path of deferred)
      expect(xml, path).not.toContain(`<loc>https://www.symplycity.com${path}</loc>`);
  });

  it('a full release keeps every path', () => {
    const shipped = pagePaths.filter((p) => !deferred.has(p));
    expect(advertisedPaths(shipped)).toEqual(shipped);
  });

  it('is a full release exactly when nothing is deferred', () => {
    expect(release.scope).toBe(deferred.size ? 'limited' : 'full');
  });
});
