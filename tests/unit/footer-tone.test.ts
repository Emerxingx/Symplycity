// SC-FOOTER-UNIFORM-01-R2: one footer structure everywhere; only the colour theme varies, chosen declaratively by route.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { footerTone } from '../../src/lib/footer-tone';

describe('footer theme mapping', () => {
  it('is navy for Home and the pages that close in navy, light for everything else', () => {
    for (const p of [
      '/',
      '/magazines/',
      '/communities/',
      '/become-a-publisher/',
      '/mission-and-vision/',
      '/faq/',
      '/search/',
      '/albion-life/',
      '/albion-life/2026-10/',
      '/enquiry/saved/',
      '/enquiry/thanks/',
      '/advertise/thanks/',
      '/langley/advertise/thanks/',
    ])
      expect(footerTone(p), p).toBe('navy');
    for (const p of [
      '/book/',
      '/maple-meadows/book/',
      '/maple-meadows/',
      '/advertise/',
      '/maple-meadows/advertise/',
      '/about/',
      '/about/standards/',
      '/contact/',
      '/accessibility/',
      '/links/',
      '/404.html',
    ])
      expect(footerTone(p), p).toBe('light');
  });
});

describe('footer source', () => {
  const src = readFileSync('src/components/layout/SiteFooter.astro', 'utf8');
  it('has no per-route structure switch and no extra desktop inset', () => {
    expect(src).not.toMatch(/const home\b/);
    expect(src).not.toMatch(/!home\b/);
    expect(src).not.toMatch(/6vw/);
    expect(src).not.toMatch(/--inset/);
  });
  it('always renders the compact lockup, the corporate accounts and the three link groups', () => {
    expect(src).toContain('size="footer-compact"');
    expect(src).toContain('homeColumns.map');
  });
  it('keeps the city disclaimer and the city accounts', () => {
    expect(src).toContain('is not');
    expect(src).toMatch(/local\.length > 0/);
  });
});
