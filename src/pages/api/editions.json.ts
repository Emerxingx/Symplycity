import type { APIRoute } from 'astro';
import { editionsFeed } from '../../lib/public-feeds';

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(JSON.stringify(editionsFeed()), { headers: { 'Content-Type': 'application/json' } });
