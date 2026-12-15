// CMS page blocks (ADR-0004 §5a): the rules editors can't break.
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, bannerSchema, blockSchema, pageSchema } from '../../src/lib/blocks';
import { gateContent, loadSnapshot } from '../../src/policy/run';

const hero = { type: 'hero', heading: 'Maple Ridge and Pitt Meadows' };
const page = (blocks: object[], extra: object = {}) => ({
  title: 'Test page',
  city: 'maple-meadows',
  status: 'draft',
  seo: { title: 'A synthetic test page', description: 'Fixture only.' },
  blocks,
  ...extra,
});
const ok = (v: unknown) => pageSchema.safeParse(v).success;

describe('page blocks', () => {
  it('has the 23 agreed block types', () => {
    expect(BLOCK_TYPES).toHaveLength(23);
    expect(new Set(BLOCK_TYPES).size).toBe(23);
  });
  it('needs exactly one hero, first', () => {
    expect(ok(page([hero]))).toBe(true);
    expect(ok(page([{ type: 'team-list' }, hero]))).toBe(false);
    expect(ok(page([hero, hero]))).toBe(false);
    expect(ok(page([]))).toBe(false);
  });
  it('rejects unknown block types and unknown fields (no colours, prices or classes)', () => {
    expect(ok(page([hero, { type: 'pricing-table' }]))).toBe(false);
    expect(ok(page([{ ...hero, colour: '#CF1F2E' }]))).toBe(false);
    expect(ok(page([hero, { type: 'rates-ask-us', price: 220 }]))).toBe(false);
  });
  it('keeps SEO within 60 and 155 characters', () => {
    expect(ok(page([hero], { seo: { title: 'x'.repeat(61), description: 'ok' } }))).toBe(false);
    expect(ok(page([hero], { seo: { title: 'ok', description: 'x'.repeat(156) } }))).toBe(false);
  });
  it('allows only site paths, Settings targets and registered link codes', () => {
    const band = (target: object) => ({
      type: 'cta-band',
      heading: 'Book',
      text: 'Talk to us.',
      cta: { label: 'Book a call', target },
    });
    expect(ok(page([hero, band({ kind: 'book' })]))).toBe(true);
    expect(ok(page([hero, band({ kind: 'internal', path: '/maple-meadows/advertise/' })]))).toBe(
      true,
    );
    expect(ok(page([hero, band({ kind: 'internal', path: 'https://evil.example/' })]))).toBe(false);
    expect(ok(page([hero, band({ kind: 'internal', path: '/a/?url=x' })]))).toBe(false);
    expect(ok(page([hero, band({ kind: 'link' })]))).toBe(false);
    expect(ok(page([hero, band({ kind: 'book', path: '/x/' })]))).toBe(false);
  });
  it('allows Markdown without raw HTML or h1/h2', () => {
    const rt = (body: string) => blockSchema.safeParse({ type: 'rich-text', body }).success;
    expect(rt('### What we publish\n\nStories from **your** community.')).toBe(true);
    expect(rt('## Too high')).toBe(false);
    expect(rt('<script>alert(1)</script>')).toBe(false);
    expect(rt('Hi <img src=x onerror=alert(1)>')).toBe(false);
  });
  it('takes images only from repo media', () => {
    const img = (src: string) =>
      blockSchema.safeParse({ type: 'image', image: { src, alt: 'A local market stall' } }).success;
    expect(img('/media/maple-meadows/market.jpg')).toBe(true);
    expect(img('https://cdn.example.com/a.jpg')).toBe(false);
  });
  it('needs a transcript or verified captions on a video', () => {
    const v = { type: 'video', video_id: 'abcdefghijk', title: 'A local maker' };
    expect(ok(page([hero, v]))).toBe(false);
    expect(ok(page([hero, { ...v, captions_verified: true }]))).toBe(true);
  });
});

describe('running banner', () => {
  const b = { text: 'Founding Partner seats are open.', active_from: '2027-01-04' };
  it('needs dates in order and a short text', () => {
    expect(bannerSchema.safeParse({ ...b, status: 'published' }).success).toBe(true);
    expect(
      bannerSchema.safeParse({ ...b, status: 'published', active_to: '2027-01-01' }).success,
    ).toBe(false);
    expect(bannerSchema.safeParse({ ...b, status: 'draft', text: 'x'.repeat(141) }).success).toBe(
      false,
    );
  });
});

describe('page folders', () => {
  it('fails a page whose city does not match its folder', () => {
    const snap = loadSnapshot('src/content');
    snap.pages = [{ id: 'x', file: 'pages/langley/x.json', data: page([hero]) }];
    const out = gateContent(snap, { context: 'local', today: '2026-12-14' });
    expect(out.some((v) => v.gate === 'SCHEMA' && v.message.includes('folder'))).toBe(true);
  });
});
