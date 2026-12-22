import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { cmsPageInSitemap, cmsPagePath } from '../lib/cms-pages';
import { deployTarget } from '../lib/deploy-target';
import { bookingCities } from '../lib/cities';
import { advertisedPaths } from '../lib/release-scope';
import { cityBookPage, PAGES, sitemapXml } from '../lib/seo';

// /sitemap.xml exists only in production builds (G9: no sitemap outside production).
export const prerender = true;

export const getStaticPaths = (() =>
  deployTarget() === 'production'
    ? [{ params: { sitemap: 'sitemap' } }]
    : []) satisfies GetStaticPaths;

// Coded pages, city booking pages and published CMS pages that search engines may index. Pages a
// limited release defers (security/release-scope.json) are left out: they answer 404 (SC-LIVE-92).
export const GET: APIRoute = async () => {
  const cmsPages = await getCollection('pages', (p) => cmsPageInSitemap(p.data));
  return new Response(
    sitemapXml(
      advertisedPaths([
        ...Object.values(PAGES).map((p) => p.path),
        ...bookingCities().map((c) => cityBookPage(c).path),
        ...cmsPages.map((p) => cmsPagePath(p.id)),
      ]),
    ),
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
