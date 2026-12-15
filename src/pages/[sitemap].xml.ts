import type { APIRoute, GetStaticPaths } from 'astro';
import { deployTarget } from '../lib/deploy-target';
import { bookingCities } from '../lib/cities';
import { cityBookPage, PAGES, sitemapXml } from '../lib/seo';

// /sitemap.xml exists only in production builds (G9: no sitemap outside production).
export const prerender = true;

export const getStaticPaths = (() =>
  deployTarget() === 'production'
    ? [{ params: { sitemap: 'sitemap' } }]
    : []) satisfies GetStaticPaths;

export const GET: APIRoute = () =>
  new Response(
    sitemapXml([
      ...Object.values(PAGES).map((p) => p.path),
      ...bookingCities().map((c) => cityBookPage(c).path),
    ]),
    { headers: { 'Content-Type': 'application/xml' } },
  );
