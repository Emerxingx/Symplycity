import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { cmsPageInSitemap, cmsPagePath } from '../lib/cms-pages';
import { deployTarget } from '../lib/deploy-target';
import { bookingCities } from '../lib/cities';
import manifest from '../data/release-manifest.json';
import { cityBookPage, PAGES, sitemapXml } from '../lib/seo';

// Deferred pages are not built in this release, so they must not be in the sitemap either (SC-LIVE-92).
const deferred = new Set(manifest.deferred);

// /sitemap.xml exists only in production builds (G9: no sitemap outside production).
export const prerender = true;

export const getStaticPaths = (() =>
  deployTarget() === 'production'
    ? [{ params: { sitemap: 'sitemap' } }]
    : []) satisfies GetStaticPaths;

// Coded pages, city booking pages and published CMS pages that search engines may index.
export const GET: APIRoute = async () => {
  const cmsPages = await getCollection('pages', (p) => cmsPageInSitemap(p.data));
  return new Response(
    sitemapXml(
      [
        ...Object.values(PAGES).map((p) => p.path),
        ...bookingCities().map((c) => cityBookPage(c).path),
        ...cmsPages.map((p) => cmsPagePath(p.id)),
      ].filter((path) => !deferred.has(path)),
    ),
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
