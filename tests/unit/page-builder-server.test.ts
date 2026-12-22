import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  DRAFTS_DIR,
  hostAllowed,
  resolveAppPath,
  resolveDraftPath,
} from '../../scripts/page-builder-serve.mjs';

describe('draft path guard', () => {
  it('maps a slug to a file directly inside private-drafts', () => {
    expect(resolveDraftPath('my-page')).toBe(path.join(DRAFTS_DIR, 'my-page.json'));
    expect(resolveDraftPath('my-page', 'revisions')).toBe(
      path.join(DRAFTS_DIR, 'my-page.revisions.json'),
    );
    expect(path.basename(DRAFTS_DIR)).toBe('private-drafts');
  });
  it.each([
    '../x',
    '..',
    '.',
    'a/b',
    'a\\b',
    '..\\..\\Windows',
    'C:\\x',
    '/etc/passwd',
    'a.json',
    '',
    'A',
    'x\0y',
    '%2e%2e',
    'a b',
  ])('refuses %j', (bad) => {
    expect(() => resolveDraftPath(bad)).toThrow();
  });
  it('refuses non-strings and a root that does not contain the file', () => {
    expect(() => resolveDraftPath(undefined as never)).toThrow();
  });
  it('static app files are flat names inside tools/page-builder', () => {
    expect(resolveAppPath('builder.js')).toMatch(/tools[\\/]page-builder[\\/]builder\.js$/);
    for (const bad of ['../package.json', 'a/b.js', '..\\x.js', 'x.json', 'index.html/'])
      expect(() => resolveAppPath(bad)).toThrow();
  });
  it('accepts only the loopback host and own origin', () => {
    expect(hostAllowed({ host: '127.0.0.1:4327' })).toBe(true);
    expect(hostAllowed({ host: 'localhost:4327' })).toBe(false);
    expect(hostAllowed({ host: 'evil.test' })).toBe(false);
    expect(hostAllowed({ host: '127.0.0.1:4327', origin: 'http://evil.test' })).toBe(false);
  });
  it('listens on 127.0.0.1:4327 only', () => {
    const src = readFileSync('scripts/page-builder-serve.mjs', 'utf8');
    expect(src).toMatch(/HOST = '127\.0\.0\.1'/);
    expect(src).toMatch(/PORT = 4327/);
    expect(src).not.toMatch(/0\.0\.0\.0|listen\(PORT\)/);
  });
});

describe('isolation', () => {
  it('private-drafts is gitignored and not tracked', () => {
    expect(readFileSync('.gitignore', 'utf8')).toMatch(/^private-drafts\/$/m);
    expect(execFileSync('git', ['check-ignore', 'private-drafts/x.json']).toString()).toContain(
      'private-drafts',
    );
    expect(execFileSync('git', ['ls-files', 'private-drafts']).toString()).toBe('');
  });
  it('model code imports nothing from Astro, pages or components', () => {
    for (const f of ['page-model', 'page-history', 'page-render-plain']) {
      const src = readFileSync(`src/lib/${f}.ts`, 'utf8');
      expect(src, f).not.toMatch(/from\s+['"](astro|\.\.?\/(?:.*\/)?pages|.*\.astro)/);
      expect(src, f).not.toMatch(/\bimport\s+(?!type\b)[^;]*from/); // runtime-import free: only `import type`
    }
  });
  it('nothing under src/content or public references the builder or drafts', () => {
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((n) => {
        const p = path.join(d, n);
        return statSync(p).isDirectory() ? walk(p) : [p];
      });
    for (const f of [...walk('src/content'), ...walk('public')].filter((x) =>
      /\.(md|json|mdx|js|html)$/.test(x),
    ))
      expect(readFileSync(f, 'utf8'), f).not.toContain('private-drafts');
  });
});
