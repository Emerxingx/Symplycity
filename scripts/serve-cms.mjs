// Local-repository mode (ADR-0004 §13.2): serves dist-cms/ on 127.0.0.1 only, for one editor on their own
// computer. Sveltia then offers "Work with Local Repository" (Chrome or Edge). Stop it with Ctrl+C.
// Usage: npm run cms:local (builds first). Never used by CI or a deploy.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { CMS_CSP } from './build-cms.mjs';

const ROOT = 'dist-cms';
const PORT = Number(process.env.CMS_PORT ?? 4329);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  const file = normalize(join(ROOT, path.endsWith('/') ? `${path}index.html` : path));
  if (!file.startsWith(ROOT + sep) || file.split(sep).some((p) => p.startsWith('.'))) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Content-Security-Policy': CMS_CSP,
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(PORT, '127.0.0.1', () =>
  console.log(`CMS (local repository mode): http://127.0.0.1:${PORT}/  Ctrl+C to stop.`),
);
