// Link-preview cards (src/lib/og.ts) must be real 1200 x 630 PNGs in public/og/ whose alt text is the
// one media registered, and each page must get the right card.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ogCards, ogImage } from '../../src/lib/og';

const register = readFileSync('docs/media/register.csv', 'utf8');

describe('link-preview cards', () => {
  it.each(ogCards.map((c) => [c.path, c] as const))('%s is a registered PNG', (_, c) => {
    const png = readFileSync(`public${c.path}`);
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([c.width, c.height]);
    const row = register.split('\n').find((l) => l.startsWith(`public${c.path},`));
    expect(row, `${c.path} is not in docs/media/register.csv`).toBeDefined();
    const alt = row!.match(/"alt: (.*?) D21 template/)?.[1]?.replaceAll('""', '"');
    expect(c.alt).toBe(alt);
  });

  it('gives each page its card, city pages the city card and the rest the default', () => {
    expect(ogImage('/').path).toBe('/og/home.png');
    expect(ogImage('/maple-meadows/').path).toBe('/og/maple-meadows.png');
    expect(ogImage('/maple-meadows/book/').path).toBe('/og/maple-meadows.png');
    expect(ogImage('/maple-meadows/advertise/').path).toBe('/og/maple-meadows-advertise.png');
    expect(ogImage('/albion-life/').path).toBe('/og/albion-life.png');
    expect(ogImage('/book/').path).toBe('/og/default.png');
    expect(ogImage('/advertise/thanks/').path).toBe('/og/default.png');
    expect(ogImage('/links/').path).toBe('/og/default.png');
  });
});
