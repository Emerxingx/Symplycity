// SC-LIVE-92: the branded 404 handler (src/lib/htaccess.ts notFoundHandlerPhp), run under PHP's
// built-in server as scripts/write-htaccess.mjs writes it into dist/. .htaccess rewrites missing page
// routes to it; here it is requested directly. Run: npm run test:security.
// Without a `php` binary the PHP cases skip locally; in CI (CI=true) they fail instead.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { NOT_FOUND_HANDLER, notFoundHandlerPhp } from '../../src/lib/htaccess.ts';

const hasPhp = spawnSync('php', ['-v']).status === 0;
const skip = !hasPhp && !process.env.CI ? 'php not installed (CI runs these)' : false;
const PAGE = '<!doctype html><html lang="en"><head><title>Page not found</title></head></html>\n';

test('php is available for the 404 handler tests', { skip }, () => {
  assert.ok(hasPhp, 'php is required in CI to run the 404 handler cases');
});

const freePort = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

/** Serves a temp dist/ holding the handler (and 404.html unless withPage is false). */
async function serve(withPage = true) {
  const root = mkdtempSync(join(tmpdir(), 'notfound-'));
  writeFileSync(join(root, NOT_FOUND_HANDLER), notFoundHandlerPhp());
  if (withPage) writeFileSync(join(root, '404.html'), PAGE);
  const port = await freePort();
  const child = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', root], { stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`${base}/${NOT_FOUND_HANDLER}`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  const stop = () => {
    child.kill();
    rmSync(root, { recursive: true, force: true });
  };
  return { url: `${base}/${NOT_FOUND_HANDLER}`, stop };
}

describe('404 handler', { skip }, () => {
  let h;
  before(async () => (h = await serve()));
  after(() => h?.stop());

  test('GET answers a real 404 with the built page, as HTML, revalidated', async () => {
    const r = await fetch(h.url);
    assert.equal(r.status, 404);
    assert.match(r.headers.get('content-type') ?? '', /^text\/html; charset=utf-8/);
    assert.equal(r.headers.get('cache-control'), 'no-cache');
    assert.equal(r.headers.has('x-powered-by'), false);
    assert.equal(await r.text(), PAGE);
  });

  test('HEAD and a query string get the same 404 (no input is read)', async () => {
    assert.equal((await fetch(h.url, { method: 'HEAD' })).status, 404);
    const r = await fetch(`${h.url}?x=<script>`);
    assert.equal(r.status, 404);
    assert.equal(await r.text(), PAGE);
  });

  test('POST is still a 404, never a 200', async () => {
    assert.equal((await fetch(h.url, { method: 'POST', body: 'a=1' })).status, 404);
  });
});

describe('404 handler without a built page', { skip }, () => {
  let h;
  before(async () => (h = await serve(false)));
  after(() => h?.stop());

  test('still answers 404, in plain text', async () => {
    const r = await fetch(h.url);
    assert.equal(r.status, 404);
    assert.match(r.headers.get('content-type') ?? '', /^text\/plain/);
    assert.equal(await r.text(), 'Not Found\n');
  });
});
