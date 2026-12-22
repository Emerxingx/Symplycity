// Local-only page builder server (SC-CMS-BUILDER-DECISION-01, slice 1). 127.0.0.1:4327 ONLY.
// Serves tools/page-builder/, the real site CSS (tokens, base, blocks) and the shared model modules from
// src/lib (types stripped on the fly with node:module; nothing is compiled or installed).
// Reads and writes ONLY inside <repo>/private-drafts/. Never under src/content or public. No network calls out.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

export const HOST = '127.0.0.1';
export const PORT = 4327;
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DRAFTS_DIR = path.join(REPO, 'private-drafts');
const APP_DIR = path.join(REPO, 'tools', 'page-builder');
const LIB_MODULES = new Set(['page-model', 'page-history', 'page-render-plain']);
const CSS_FILES = new Set(['tokens', 'base', 'blocks']);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The absolute path of a draft file, or throws. `slug` must be a plain slug (no dots, slashes, drive letters),
 * `kind` picks <slug>.json or <slug>.revisions.json, and the result must sit directly inside `root`.
 */
export function resolveDraftPath(slug, kind = 'page', root = DRAFTS_DIR) {
  if (typeof slug !== 'string' || !SLUG.test(slug)) throw new Error('bad draft name');
  const file = path.resolve(root, kind === 'revisions' ? `${slug}.revisions.json` : `${slug}.json`);
  const rel = path.relative(path.resolve(root), file);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel) || rel.includes(path.sep))
    throw new Error('path outside private-drafts');
  return file;
}

/** Static files for /app/<name>: a flat name inside tools/page-builder only. */
export function resolveAppPath(name, root = APP_DIR) {
  if (typeof name !== 'string' || !/^[a-z0-9-]+\.(?:html|js|css)$/.test(name))
    throw new Error('bad file name');
  const file = path.resolve(root, name);
  if (path.relative(path.resolve(root), file).startsWith('..'))
    throw new Error('path outside tools/page-builder');
  return file;
}

/** Request host must be exactly the loopback address and port (blocks DNS-rebinding and other-origin writes). */
export function hostAllowed(headers, port = PORT) {
  const origin = headers.origin;
  if (origin && origin !== `http://${HOST}:${port}`) return false;
  return headers.host === `${HOST}:${port}`;
}

function send(res, status, type, body) {
  res.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}
const json = (res, status, obj) =>
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(obj));

function readBody(req, limit = 2_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function stripTs(name) {
  const code = fs.readFileSync(path.join(REPO, 'src', 'lib', `${name}.ts`), 'utf8');
  // Only type-only imports exist in these modules; strip leaves none behind. Erasable TypeScript is a rule of these files.
  return stripTypeScriptTypes(code, { mode: 'strip' });
}

export async function handle(req, res) {
  try {
    if (!hostAllowed(req.headers)) return send(res, 403, 'text/plain', 'forbidden host');
    const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
    const p = url.pathname;
    if (p === '/')
      return send(
        res,
        200,
        'text/html; charset=utf-8',
        fs.readFileSync(resolveAppPath('index.html')),
      );
    let m = p.match(/^\/app\/([a-z0-9-]+\.(?:js|css))$/);
    if (m)
      return send(
        res,
        200,
        m[1].endsWith('.js') ? 'text/javascript' : 'text/css',
        fs.readFileSync(resolveAppPath(m[1])),
      );
    m = p.match(/^\/lib\/([a-z-]+)\.js$/);
    if (m && LIB_MODULES.has(m[1])) return send(res, 200, 'text/javascript', stripTs(m[1]));
    m = p.match(/^\/css\/([a-z]+)\.css$/);
    if (m && CSS_FILES.has(m[1]))
      return send(
        res,
        200,
        'text/css',
        fs.readFileSync(path.join(REPO, 'src', 'styles', `${m[1]}.css`)),
      );
    if (p === '/api/drafts' && req.method === 'GET') {
      fs.mkdirSync(DRAFTS_DIR, { recursive: true });
      const slugs = fs
        .readdirSync(DRAFTS_DIR)
        .filter((f) => f.endsWith('.json') && !f.endsWith('.revisions.json'))
        .map((f) => f.slice(0, -5));
      return json(res, 200, { slugs });
    }
    m = p.match(/^\/api\/drafts\/([^/]+)$/);
    if (m) {
      let pageFile, revFile;
      try {
        const slug = decodeURIComponent(m[1]);
        pageFile = resolveDraftPath(slug, 'page');
        revFile = resolveDraftPath(slug, 'revisions');
      } catch {
        return json(res, 400, { error: 'bad draft name' });
      }
      if (req.method === 'GET') {
        if (!fs.existsSync(pageFile)) return json(res, 404, { error: 'no such draft' });
        const revisions = fs.existsSync(revFile)
          ? JSON.parse(fs.readFileSync(revFile, 'utf8'))
          : [];
        return json(res, 200, { page: JSON.parse(fs.readFileSync(pageFile, 'utf8')), revisions });
      }
      if (req.method === 'PUT') {
        const body = JSON.parse(await readBody(req));
        if (!body || typeof body.page !== 'object' || !Array.isArray(body.revisions))
          return json(res, 400, { error: 'need page and revisions' });
        fs.mkdirSync(DRAFTS_DIR, { recursive: true });
        fs.writeFileSync(pageFile, JSON.stringify(body.page, null, 2));
        fs.writeFileSync(revFile, JSON.stringify(body.revisions, null, 2));
        return json(res, 200, { ok: true });
      }
    }
    return send(res, 404, 'text/plain', 'not found');
  } catch (e) {
    return json(res, 500, { error: String(e?.message ?? e) });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = http.createServer(handle);
  server.listen(PORT, HOST, () =>
    console.log(`Page builder (local, drafts only): http://${HOST}:${PORT}/  pid ${process.pid}`),
  );
}
