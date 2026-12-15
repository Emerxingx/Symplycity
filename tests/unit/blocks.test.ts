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
  it('has the 13 R1 block types (UX spec 08)', () => {
    expect(BLOCK_TYPES).toHaveLength(13);
    expect(new Set(BLOCK_TYPES).size).toBe(13);
  });
  it('keeps variants to closed two-value enums', () => {
    const b = (v: object) => blockSchema.safeParse(v).success;
    expect(
      b({
        type: 'cta-band',
        heading: 'H',
        text: 'T',
        cta: { label: 'Go', target: { kind: 'book' } },
        tone: 'inverse',
      }),
    ).toBe(true);
    expect(
      b({
        type: 'cta-band',
        heading: 'H',
        text: 'T',
        cta: { label: 'Go', target: { kind: 'book' } },
        tone: 'accent',
      }),
    ).toBe(false);
    expect(b({ ...hero, tone: 'inverse' })).toBe(true);
    expect(b({ type: 'edition-showcase', layout: 'strip' })).toBe(true);
  });
  it('holds card copy to the word budgets', () => {
    const grid = (title: string) => ({
      type: 'card-grid',
      style: 'numbered',
      cards: [
        { title, text: 'We talk about your goals.' },
        { title: 'Pick a seat', text: 'One business per category.' },
      ],
    });
    expect(blockSchema.safeParse(grid('Book a call')).success).toBe(true);
    expect(blockSchema.safeParse(grid('one two three four five six seven')).success).toBe(false);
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
  it('takes images only from src/assets, with real alt text', () => {
    const img = (image: object) => blockSchema.safeParse({ type: 'image', image }).success;
    const alt = 'A local market stall';
    expect(img({ src: 'media/maple-meadows/market.jpg', alt, focus: 'top' })).toBe(true);
    expect(img({ src: 'media/maple-meadows/rule.svg', alt: '', decorative: true })).toBe(true);
    expect(img({ src: 'media/maple-meadows/market.jpg', alt: '' })).toBe(false);
    expect(img({ src: 'https://cdn.example.com/a.jpg', alt })).toBe(false);
    expect(img({ src: '/media/maple-meadows/market.jpg', alt })).toBe(false);
    expect(img({ src: 'media/../../secrets/x.jpg', alt })).toBe(false);
    expect(img({ src: 'media/maple-meadows/market.gif', alt })).toBe(false);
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
  it('warns when a non-decorative image has no credit', () => {
    const snap = loadSnapshot('src/content');
    const image = { src: 'media/maple-meadows/market.jpg', alt: 'A local market stall' };
    snap.pages = [
      { id: 'x', file: 'pages/maple-meadows/x.json', data: page([{ ...hero, image }]) },
    ];
    const out = gateContent(snap, { context: 'local', today: '2026-12-14' });
    expect(out.find((v) => v.message.includes('no credit'))?.severity).toBe('warn');
  });
});
