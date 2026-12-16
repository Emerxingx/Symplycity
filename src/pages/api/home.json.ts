import type { APIRoute } from 'astro';
import { homeFeed } from '../../lib/public-feeds';

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(JSON.stringify(homeFeed()), { headers: { 'Content-Type': 'application/json' } });
