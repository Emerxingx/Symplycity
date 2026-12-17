import { describe, expect, it, vi } from 'vitest';
import { assertNotPlaceholderInProduction, isPlaceholder } from '../../src/lib/placeholder';

describe('unapproved media guard', () => {
  it('treats drawn placeholders and preview stock as unshippable, and owned media as fine', () => {
    expect(isPlaceholder('dev-placeholder/x.jpg')).toBe(true);
    expect(isPlaceholder('stock-preview/x.jpg')).toBe(true);
    expect(isPlaceholder('magazine-preview/x.jpg')).toBe(true);
    expect(isPlaceholder('cities/maple-meadows/scenery/x.jpg')).toBe(false);
  });

  it('fails a production build', () => {
    vi.stubEnv('DEPLOY_TARGET', 'production');
    expect(() => assertNotPlaceholderInProduction('stock-preview/x.jpg')).toThrow(/cannot ship/);
    vi.unstubAllEnvs();
  });
});
