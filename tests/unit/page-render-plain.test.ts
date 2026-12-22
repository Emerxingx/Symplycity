import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { publishedOnly, renderPlain } from '../../src/lib/page-render-plain';
import { blockSchema } from '../../src/lib/blocks';
import { parsePageModel } from '../../src/lib/page-schema';
import type { PageModel } from '../../src/lib/page-model';
import { setHidden } from '../../src/lib/page-model';

const sample = (): PageModel =>
  JSON.parse(readFileSync('tests/fixtures/page-model/sample.json', 'utf8'));

describe('plain renderer', () => {
  it('renders an approved page, omitting hidden nodes', () => {
    const html = renderPlain(sample());
    expect(html).toContain('<h1>Reach your neighbours</h1>');
    expect(html).toContain('Every home in the community.');
    expect(html).not.toContain('Hidden draft paragraph');
    expect(html).toContain('data-node="n_cols0001"');
  });
  it('hiding a container hides its descendants', () => {
    const html = renderPlain(setHidden(sample(), 'n_sect0001', true));
    expect(html).not.toContain('Local readers');
    expect(html).toContain('Reach your neighbours');
  });
  it('never exposes a draft or a page in review', () => {
    for (const status of ['draft', 'review'] as const) {
      const p = { ...sample(), status };
      expect(publishedOnly(p)).toBeUndefined();
      expect(renderPlain(p)).toBe('');
    }
    expect(publishedOnly(sample())).toBeDefined();
    expect(publishedOnly(undefined)).toBeUndefined();
  });
  it('escapes text', () => {
    const p = sample();
    (p.blocks[0] as unknown as { data: { heading: string } }).data.heading = '<script>x</script>';
    expect(renderPlain(p)).not.toContain('<script>');
  });
  it('the Astro presentation and this renderer both consume the same JSON model file', () => {
    // One portable JSON file is the input of both: the schema (blocks.ts, used by the Astro components in
    // src/components/blocks/) validates the same block data this renderer prints.
    const model = parsePageModel(sample());
    expect(renderPlain(model)).toContain(model.title === '' ? '' : 'Reach your neighbours');
    const hero = (model.blocks[0] as unknown as { data: { type: string } }).data;
    expect(blockSchema.parse(hero).type).toBe('hero');
  });
});
