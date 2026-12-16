import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { cmsPageInSitemap } from '../lib/cms-pages';
import { deployTarget } from '../lib/deploy-target';
import { bookingCities } from '../lib/cities';
import { cityBookPage, PAGES, sitemapXml } from '../lib/seo';

// /sitemap.xml exists only in production builds (G9: no sitemap outside production).
export const prerender = true;

export const getStaticPaths = (() =>
  deployTarget() === 'production'
    ? [{ params: { sitemap: 'sitemap' } }]
    : []) satisfies GetStaticPaths;

// Coded pages, city booking pages and the published CMS pages search engines may index.
export const GET: APIRoute = async () => {
  const cmsPages = await getCollection('pages', (p) => cmsPageInSitemap(p.data));
  return new Response(
    sitemapXml([
      ...Object.values(PAGES).map((p) => p.path),
      ...bookingCities().map((c) => cityBookPage(c).path),
      ...cmsPages.map((p) => {
        const [folder, ...rest] = p.id.split('/');
        return folder === 'site' ? `/${rest.join('/')}/` : `/${folder}/${rest.join('/')}/`;
      }),
    ]),
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
