// D19: the cover grid `sizes` is calculated from the layout, so the chosen file is never narrower than the slot.
import { describe, expect, it } from 'vitest';
import { COVER_GRID_SIZES, coverSlotPx } from '../../src/lib/image-sizes';

/** Evaluates the sizes string at a viewport width the way the browser does (rem = 16 px). */
function evalSizes(sizes: string, vw: number): number {
  const em = vw / 16;
  for (const part of sizes.split(/, (?=\(width|calc)/)) {
    const m = /^\(width >= (\d+)em\) (.*)$/.exec(part);
    const [, min, expr] = m ?? [];
    if (m && em < Number(min)) continue;
    const body = (m ? expr! : part)
      .replaceAll('100vw', String(vw))
      .replace(/min\(([\d.]+), ([\d.]+)rem\)/g, (_, a, b) =>
        String(Math.min(Number(a), Number(b) * 16)),
      )
      .replace(/([\d.]+)rem/g, (_, n) => String(Number(n) * 16));
    return Function(`"use strict"; return (${body.replace(/^calc/, '')});`)() as number;
  }
  throw new Error('no sizes branch matched');
}

describe('cover grid sizes', () => {
  const widths = [
    320, 390, 640, 767, 768, 820, 1000, 1023, 1024, 1280, 1399, 1400, 1439, 1440, 1920, 2560,
  ];
  it('equals the slot the CSS gives, at every width including either side of each breakpoint', () => {
    for (const w of widths)
      expect(evalSizes(COVER_GRID_SIZES, w), `${w}px`).toBeCloseTo(coverSlotPx(w), 3);
  });
  it('known slots: 390 -> 171 px, 820 -> 376 px, 1024 -> 218 px, 1440 and 1920 -> 306 px', () => {
    expect(coverSlotPx(390)).toBe(171);
    expect(coverSlotPx(820)).toBe(376);
    expect(coverSlotPx(1024)).toBe(218);
    expect(coverSlotPx(1440)).toBe(306);
    expect(coverSlotPx(1920)).toBe(306);
  });
  it('is never the old approximation (45vw / 23vw)', () => {
    expect(COVER_GRID_SIZES).not.toMatch(/45vw|23vw/);
  });
});
