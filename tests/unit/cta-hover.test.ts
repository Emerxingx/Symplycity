// DC-37: `a:hover` sets the link-hover colour at (0,1,1), which outranks a button's own label colour
// at (0,1,0). A hovered button keeps a readable label only if its :hover rule sets `color` itself.
// Checks every stylesheet in src/styles: each rule whose selector hovers a .cta must set color.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = 'src/styles';
const rules = readdirSync(dir)
  .filter((f) => f.endsWith('.css'))
  .flatMap((f) => {
    const css = readFileSync(`${dir}/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
      file: f,
      selector: sel!.trim().replace(/\s+/g, ' '),
      body: body!,
    }));
  });

describe('button hover labels (DC-37)', () => {
  const hovers = rules.filter((r) => /\.cta[^,{]*:hover/.test(r.selector));

  it('finds the button hover rules', () => {
    expect(hovers.length).toBeGreaterThan(0);
  });

  it.each(hovers.map((r) => [`${r.file}: ${r.selector}`, r] as const))(
    '%s sets the label colour',
    (_, r) => {
      expect(r.body).toMatch(/(^|[;\s])color\s*:/);
    },
  );
});
