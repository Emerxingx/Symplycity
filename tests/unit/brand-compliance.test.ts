// Corporate brand and contact rules (owner decisions, Dec 16): the brand is "SymplyCity", the domain
// symplycity.com, the publisher EmerXing Media; the corporate phone number is retired. These tests read the
// source the site is built from, so a regression fails before a build. dist-audit.mjs checks the built pages.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RETIRED_PHONE } from '../../scripts/retired-phone.mjs';

const TEXT = /\.(astro|ts|tsx|json|md|mdx|css|txt|yml|yaml|html|svg)$/i;
// Authentic historical publication content is exempt (owner decision): none of it is text in src today.
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : TEXT.test(p) ? [p] : [];
  });
}
const files = walk('src');
const read = (f: string) => readFileSync(f, 'utf8');

describe('corporate brand and contact', () => {
  it('has no retired corporate phone number in any source file', () => {
    expect(files.filter((f) => RETIRED_PHONE.test(read(f)))).toEqual([]);
  });

  it('has no tel: link in the site source', () => {
    expect(files.filter((f) => /["'`]tel:/i.test(read(f)) && !f.endsWith('blocks.ts') && !f.endsWith('.css'))).toEqual([]);
  });

  it('never misspells the brand', () => {
    const bad = /\b(Symlycity|SimplyCity|Simplycity|SYMPLYCITY\.COM)\b/;
    expect(files.filter((f) => bad.test(read(f)))).toEqual([]);
  });

  it('does not use "SymplyCity.com" as the corporate name (the domain is symplycity.com)', () => {
    // Narrow exception: og.ts holds the alt text of the rendered share-card PNGs, whose pixels still read
    // "SymplyCity.com" until they are re-rendered (owner to authorize; the generator is not in the repo).
    expect(
      files.filter(
        (f) => /SymplyCity\.com/.test(read(f)) && !f.endsWith('.svg') && !f.endsWith('og.ts'),
      ),
    ).toEqual([]);
  });

  it('keeps the exact official tagline in settings', () => {
    const s = JSON.parse(read('src/content/settings/site.json'));
    expect(s.tagline).toBe('Your City. Your Community. Your Story.');
    expect(s.brand_name).toBe('SymplyCity');
  });
});
