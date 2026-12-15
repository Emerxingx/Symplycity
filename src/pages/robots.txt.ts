import type { APIRoute } from 'astro';
import { deployTarget } from '../lib/deploy-target';
import { robotsTxt } from '../lib/seo';

// Per-context robots.txt (handoff Appendix I): production allows search and answer bots and lists
// the sitemap; staging and previews disallow everything.
export const prerender = true;

export const GET: APIRoute = () =>
  new Response(robotsTxt(deployTarget()), { headers: { 'Content-Type': 'text/plain' } });
