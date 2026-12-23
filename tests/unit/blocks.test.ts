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
  it('has the 13 R1 block types (UX spec 08) and city-list', () => {
    expect(BLOCK_TYPES).toHaveLength(14);
    expect(new Set(BLOCK_TYPES).size).toBe(14);
  });
  it('a photo hero needs an image', () => {
    const image = { src: 'original-photos/x.jpg', alt: 'Fields below the mountains' };
    expect(ok(page([{ ...hero, layout: 'photo' }]))).toBe(false);
    expect(ok(page([{ ...hero, layout: 'photo', image }]))).toBe(true);
    expect(ok(page([hero]))).toBe(true); // split is the default and needs none
  });
  it('takes an optional noindex flag, and only a boolean (R1 /links/)', () => {
    expect(ok(page([hero]))).toBe(true); // absent = indexable
    expect(ok(page([hero], { noindex: true }))).toBe(true);
    expect(ok(page([hero], { noindex: false }))).toBe(true);
    expect(ok(page([hero], { noindex: 'yes' }))).toBe(false);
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
  it('keeps links in text on the site (QA Sev-2: links are targets)', () => {
    const rt = (body: string) => blockSchema.safeParse({ type: 'rich-text', body }).success;
    expect(rt('See [how to advertise](/maple-meadows/advertise/) and [the FAQ](#faq).')).toBe(true);
    for (const bad of [
      'See [x](https://evil.example/)',
      'See [x](javascript:alert(1))',
      '![a](https://evil.example/x.png)',
      '![a](/media/x.png)',
      '[call](tel:+16045550000)',
      '[mail](mailto:a@example.com)',
      'Go to https://evil.example now',
      'Go to www.evil.example now',
      '[x][1]\n\n[1]: https://evil.example/',
      '[x](//evil.example/)',
    ])
      expect(rt(bad), bad).toBe(false);
    const faq = { type: 'faq', items: [{ q: 'Where?', a: '[here](https://evil.example/)' }] };
    expect(blockSchema.safeParse(faq).success).toBe(false);
  });
  it('rejects setext h1/h2 in text', () => {
    const rt = (body: string) => blockSchema.safeParse({ type: 'rich-text', body }).success;
    expect(rt('Too high\n===')).toBe(false);
    expect(rt('Too high\n---')).toBe(false);
    expect(rt('A paragraph.\n\n---\n\nAnother.')).toBe(true);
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
    expect(img({ src: 'media/maple-meadows/market.jpg', alt: 'IMG_1234.jpg' })).toBe(false);
  });
});

describe('running banner', () => {
  const b = { text: 'Founding Partner seats are open.', active_from: '2027-01-04' };
  it('needs dates in order and a short text', () => {
    expect(bannerSchema.safeParse({ ...b, status: 'published' }).success).toBe(true);
    expect(
      bannerSchema.safeParse({ ...b, status: 'published', active_to: '2027-01-01' }).success,
    ).toBe(false);
    expect(
      bannerSchema.safeParse({ ...b, status: 'draft', active_from: '2027-13-40' }).success,
    ).toBe(false);
    expect(
      bannerSchema.safeParse({ ...b, status: 'draft', active_from: '2028-02-29' }).success,
    ).toBe(true);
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
  it('fails a block or banner naming a city that does not exist', () => {
    const snap = loadSnapshot('src/content');
    const cta = { type: 'nominate-cta', city: 'atlantis' };
    snap.pages = [{ id: 'x', file: 'pages/maple-meadows/x.json', data: page([hero, cta]) }];
    const out = gateContent(snap, { context: 'local', today: '2026-12-14' });
    expect(out.some((v) => v.gate === 'SCHEMA' && v.message.includes('atlantis'))).toBe(true);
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
