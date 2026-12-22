import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

// SC-AGENT-RAIL-01: website covers carry the approved lockup, transparent, centred. No opaque badge.
const gens = ['scripts/media/annual-promo.mjs', 'scripts/media/annual-promo-langley.mjs'];
describe('cover lockup generators', () => {
  for (const g of gens) {
    const src = readFileSync(g, 'utf8');
    it(`${g}: no opaque badge, reverse artwork, centred`, () => {
      expect(src).toMatch(/\.badge\{[^}]*background:none/);
      expect(src).not.toMatch(/\.badge\{[^}]*background:#fff/);
      expect(src).toContain('symplycity-under-one-roof-reverse.svg');
      expect(src).not.toMatch(/class="badge" style="[^"]*left:44px/);
    });
  }
  it('Coquitlam preview SVG has no white pill and a centred lockup', () => {
    const svg = readFileSync('src/assets/dev-placeholder/dev-ph-annual-coquitlam-2027.svg', 'utf8');
    expect(svg).not.toMatch(/rx="46"/);
    expect(svg).toContain('translate(290.5 54) scale(0.91)'); // 290.5 + 439/2 = 510 = 1020/2
  });
  for (const f of ['maple-meadows-2027', 'langley-2027']) {
    it(`${f} cover: lockup ink centred within 3 px (of 2000)`, async () => {
      const { data, info } = await sharp(`src/assets/promo/${f}-annual-promo-cover.jpg`)
        .extract({ left: 0, top: 60, width: 2000, height: 300 })
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true });
      let min = 1e9;
      let max = -1;
      for (let y = 0; y < info.height; y++)
        for (let x = 0; x < info.width; x++)
          if (data[y * info.width + x] > 200) {
            min = Math.min(min, x);
            max = Math.max(max, x);
          }
      expect(Math.abs((min + max) / 2 - 1000)).toBeLessThanOrEqual(3);
    });
  }
});
