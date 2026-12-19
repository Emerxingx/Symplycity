// SC-Q-BUDGET: exactly two bounded WebP-fallback exceptions, each with a growth ceiling just above the independently measured size.
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs without types
import { BUDGET_EXCEPTIONS, BUDGET_KB } from '../../scripts/media/qa.mjs';

describe('media budget exceptions', () => {
  it('are limited to the two approved derivatives, with ceilings within 1.5% of the measured bytes', () => {
    const ex = BUDGET_EXCEPTIONS as Record<string, number>;
    expect(Object.keys(ex).sort()).toEqual([
      'maple-meadows-2027-annual-promo-cover',
      'pitt-meadows-autumn-trees',
    ]);
    expect(ex['pitt-meadows-autumn-trees']).toBeGreaterThanOrEqual(422322);
    expect(ex['pitt-meadows-autumn-trees']).toBeLessThanOrEqual(422322 * 1.015);
    expect(ex['maple-meadows-2027-annual-promo-cover']).toBeGreaterThanOrEqual(308516);
    expect(ex['maple-meadows-2027-annual-promo-cover']).toBeLessThanOrEqual(308516 * 1.015);
  });
  it('leave the budgets themselves unrelaxed', () => {
    expect(BUDGET_KB).toEqual({
      hero: 500,
      large: 350,
      feature: 250,
      card: 150,
      cover: 200,
      thumb: 60,
    });
  });
});
