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
          if ((data[y * info.width + x] ?? 0) > 200) {
            min = Math.min(min, x);
            max = Math.max(max, x);
          }
      expect(Math.abs((min + max) / 2 - 1000)).toBeLessThanOrEqual(3);
    });
  }

  it('December Maple Meadows cover generator strips the legacy layers and uses the transparent lockup', () => {
    const py = readFileSync('scripts/media/maple-dec-strip-legacy.py', 'utf8');
    expect(py).toContain('/Im1 Do');
    expect(py).toContain('Fm0 Do');
    expect(py).toContain('MPL|CIT');
    const mjs = readFileSync('scripts/media/maple-dec-cover.mjs', 'utf8');
    expect(mjs).toMatch(/\.badge\{[^}]*background:none/);
    expect(mjs).toContain('symplycity-under-one-roof-reverse.svg');
    expect(mjs).toContain('omitBackground');
    // SC-RAIL-DEC-FINISH: DECEMBER EDITION moved right via its own Tm, subtle full-width top shade, no box
    expect(py).toContain('486.0000');
    expect(py).toMatch(/459\\\.7673/);
    expect(mjs).toMatch(
      /\.shade\{[^}]*width:850px[^}]*linear-gradient\(to bottom,rgba\(0,0,0,\.35\),rgba\(0,0,0,0\)\)/,
    );
    expect(mjs).not.toMatch(/\.shade\{[^}]*(border-radius|background:#)/);
  });
  it('December cover: lockup clears DECEMBER EDITION by at least 8 CSS px at 240 px display', async () => {
    const { data, info } = await sharp(
      'src/assets/magazine-preview/maple-meadows-2026-12-cover.jpg',
    )
      .extract({ left: 1100, top: 110, width: 900, height: 140 })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const lum = (x: number, y: number) => {
      const i = (y * info.width + x) * 3;
      return Math.min(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
    };
    let lockupRight = -1;
    let decLeft = 1e9;
    for (let y = 0; y < info.height; y++)
      for (let x = 0; x < info.width; x++) {
        if (y < 105 && x < 400 && lum(x, y) > 235) lockupRight = Math.max(lockupRight, x + 1100);
        if (y >= 95 && x >= 300 && lum(x, y) > 200) decLeft = Math.min(decLeft, x + 1100);
      }
    expect(lockupRight).toBeGreaterThan(1200);
    expect(decLeft - lockupRight).toBeGreaterThanOrEqual(67); // 8 css px x 2000/240
    expect(decLeft).toBeGreaterThan(1450); // DECEMBER EDITION moved right
  });
  it('December cover keeps 2000x2588 and the lockup ink is centred within 2 px', async () => {
    const f = 'src/assets/magazine-preview/maple-meadows-2026-12-cover.jpg';
    const meta = await sharp(f).metadata();
    expect([meta.width, meta.height]).toEqual([2000, 2588]);
    const { data, info } = await sharp(f)
      .extract({ left: 560, top: 100, width: 820, height: 160 })
      .raw()
      .toBuffer({ resolveWithObject: true });
    // lockup ink is near-white or teal on blue sky; sky is never above 235 in all channels
    let min = 1e9;
    let max = -1;
    for (let y = 0; y < info.height; y++)
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * info.channels;
        if ((data[i] ?? 0) > 235 && (data[i + 1] ?? 0) > 235 && (data[i + 2] ?? 0) > 235) {
          min = Math.min(min, x + 560);
          max = Math.max(max, x + 560);
        }
      }
    expect(Math.abs((min + max) / 2 - 1000)).toBeLessThanOrEqual(2);
  });
});
