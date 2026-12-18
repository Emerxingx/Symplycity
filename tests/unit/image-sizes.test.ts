// D19: the cover grid `sizes` is calculated from the layout, so the chosen file is never narrower than the slot.
import { describe, expect, it } from 'vitest';
import {
  COVER_GRID_SIZES,
  COVER_GRID_SIZES_6,
  coverSlot6Px,
  coverSlotPx,
} from '../../src/lib/image-sizes';

/** Evaluates the sizes string at a viewport width the way the browser does (rem = 16 px). */
function evalSizes(sizes: string, vw: number): number {
  const em = vw / 16;
  const parts = sizes.split(/, (?=\(width >= |min\()/);
  for (const part of parts) {
    const m = /^\(width >= (\d+)em\) (.*)$/.exec(part);
    if (m && em < Number(m[1])) continue;
    const body = (m ? m[2]! : part)
      .replaceAll('100vw', String(vw))
      .replace(/([\d.]+)rem/g, (_, n) => String(Number(n) * 16))
      .replaceAll('min(', 'Math.min(');
    return Function(`"use strict"; return (${body});`)() as number;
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
  it('known slots: 390 -> 171 px, 820 -> 280 px (cap), 1024 -> 218 px, 1440 and 1920 -> 280 px (cap)', () => {
    expect(coverSlotPx(390)).toBe(171);
    expect(coverSlotPx(820)).toBe(280);
    expect(coverSlotPx(1024)).toBe(218);
    expect(coverSlotPx(1440)).toBe(280);
    expect(coverSlotPx(1920)).toBe(280);
  });
  it('the six-cover (3 column) sizes equal its slot at every width (SC-VR-05-SIZES)', () => {
    for (const w of widths)
      expect(evalSizes(COVER_GRID_SIZES_6, w), `${w}px`).toBeCloseTo(coverSlot6Px(w), 3);
    expect(coverSlot6Px(896)).toBeCloseTo(261.33, 1);
    expect(coverSlot6Px(1440)).toBe(280);
  });
  it('is never the old approximation (45vw / 23vw)', () => {
    expect(COVER_GRID_SIZES).not.toMatch(/45vw|23vw/);
  });
});
