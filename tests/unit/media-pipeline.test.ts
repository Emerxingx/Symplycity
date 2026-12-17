// The photo-editing decisions and the media budget classifier (docs/design/MEDIA-PRODUCTION-STANDARDS.md).
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script
import { plan } from '../../scripts/media/enhance.mjs';
// @ts-expect-error plain .mjs script
import { BUDGET_KB, TARGET_PX, kindOf } from '../../scripts/media/qa.mjs';
import treatments from '../../scripts/media/photo-treatments.json';

const good = { mean: 0.47, p1: 6, p99: 232, sat: 0.3, clipLow: 0, clipHigh: 0, cast: {} };
const landscape = treatments.classes.landscape;

describe('plan (photo editing decisions)', () => {
  it('leaves a well exposed photo alone', () => {
    const p = plan(good, landscape);
    expect(p.steps).toEqual([]);
    expect(p.gamma).toBe(1);
    expect(p.sat).toBe(1);
  });

  it('lifts a hazy black point, never past 30', () => {
    expect(plan({ ...good, p1: 20 }, landscape).bp).toBe(16);
    expect(plan({ ...good, p1: 60 }, landscape).bp).toBe(30);
  });

  it('pulls in a dull white point but never beyond 255', () => {
    const p = plan({ ...good, p99: 186 }, landscape);
    expect(p.wp).toBeGreaterThan(186);
    expect(p.wp).toBeLessThanOrEqual(226);
  });

  it('lifts shadows only for dark photos in a class that allows it', () => {
    expect(plan({ ...good, mean: 0.3 }, landscape).gamma).toBe(1.12);
    expect(plan({ ...good, mean: 0.2 }, treatments.classes.dusk).gamma).toBe(1);
  });

  it('eases saturation only above the class ceiling', () => {
    expect(plan({ ...good, sat: 0.47 }, landscape).sat).toBe(0.95);
    expect(plan({ ...good, sat: 0.35 }, landscape).sat).toBe(1);
  });

  it('never corrects a colour cast (sky and water are blue)', () => {
    const blue = { ...good, cast: { r: 0.7, g: 1.1, b: 1.2 } };
    expect(plan(blue, landscape).steps.join(' ')).not.toMatch(/balance|cast/i);
  });
});

describe('media budget classifier', () => {
  it('gives the hero the largest budget', () => {
    expect(kindOf({ priority: true })).toBe('hero');
    expect(BUDGET_KB.hero).toBeGreaterThan(BUDGET_KB.large);
  });

  it('classes story images as cards and covers as covers', () => {
    expect(kindOf({ className: 'hc-story-img' })).toBe('card');
    expect(kindOf({ src: '/_astro/dev-ph-cover-x.jpg' })).toBe('cover');
  });

  it('measures each kind at a width it really loads', () => {
    for (const k of Object.keys(BUDGET_KB)) expect(TARGET_PX[k]).toBeGreaterThan(0);
  });
});
