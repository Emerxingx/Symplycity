import type { APIRoute } from 'astro';
import { execSync } from 'node:child_process';

// Build identity for Gate 4 (/version.json shows HEAD). The deploy workflow (or Netlify) sets COMMIT_REF and CONTEXT;
// local builds fall back to git. No timestamps: dates come only from now() (handoff v2 RC10, P-05).
function commitSha(): string {
  const fromEnv = process.env['COMMIT_REF'];
  if (fromEnv) return fromEnv;
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(JSON.stringify({ sha: commitSha(), context: process.env['CONTEXT'] ?? 'local' }), {
    headers: { 'Content-Type': 'application/json' },
  });
