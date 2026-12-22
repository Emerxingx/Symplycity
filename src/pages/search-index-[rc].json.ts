import type { APIRoute } from 'astro';
import { devOnly } from '../lib/dev-only';
import { searchIndex } from '../lib/search-index';

// DEV-ONLY (SC-CLOSE-04): the release view of the search index at /search-index-release.json, so the candidate search page can be reviewed on the owner's
// preview. No static paths in production (nothing is emitted); a production build's /search-index.json is already the release view.
export const prerender = true;

export function getStaticPaths() {
  return devOnly() ? [{ params: { rc: 'release' } }] : [];
}

export const GET: APIRoute = async () =>
  new Response(JSON.stringify(await searchIndex('release')), {
    headers: { 'Content-Type': 'application/json' },
  });
