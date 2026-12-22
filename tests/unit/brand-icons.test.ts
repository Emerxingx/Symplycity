import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

// HOME-ICON-0919: the tab, touch and app icons carry the approved Under One Roof mark (navy and teal on a white tile), never the retired red Y.
const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url));
describe('brand icons', () => {
  it('favicon.svg uses the approved mark colours and not the retired red', () => {
    const svg = read('public/favicon.svg').toString();
    expect(svg).toContain('#0F344C');
    expect(svg).toContain('#0094A2');
    expect(svg).not.toMatch(/CF1F2E|9E1622/i);
  });
  it('theme colour is the brand navy in the page head and the manifest', () => {
    expect(read('src/layouts/Base.astro').toString()).toContain(
      '<meta name="theme-color" content="#0F344C" />',
    );
    expect(JSON.parse(read('public/site.webmanifest').toString()).theme_color).toBe('#0F344C');
  });
  it('icon links carry a revision so a cached old icon is dropped', () => {
    const base = read('src/layouts/Base.astro').toString();
    expect(base).toMatch(/const ICON_REV = '\d+'/);
    expect(base.match(/\?v=\$\{ICON_REV\}/g)?.length).toBeGreaterThanOrEqual(6);
  });
  it.each([
    ['public/favicon-16x16.png', 16],
    ['public/favicon-32x32.png', 32],
    ['public/apple-touch-icon.png', 180],
    ['public/android-chrome-192x192.png', 192],
    ['public/android-chrome-512x512.png', 512],
    ['public/maskable-icon-192x192.png', 192],
    ['public/maskable-icon-512x512.png', 512],
  ])('%s is %d px square and carries no retired-red pixels', async (file, size) => {
    const img = sharp(read(file));
    const meta = await img.metadata();
    expect([meta.width, meta.height]).toEqual([size, size]);
    const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let red = 0;
    for (let i = 0; i < data.length; i += info.channels)
      if (data[i]! > 180 && data[i + 1]! < 70 && data[i + 2]! < 80) red++;
    expect(red).toBe(0);
  });
  it('favicon.ico holds 16, 32 and 48 px PNG entries', () => {
    const b = read('public/favicon.ico');
    const n = b.readUInt16LE(4);
    expect(Array.from({ length: n }, (_, i) => b.readUInt8(6 + 16 * i))).toEqual([16, 32, 48]);
  });
});
