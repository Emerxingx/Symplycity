import { describe, expect, it } from 'vitest';
import { brandParts } from '../../src/lib/brand-text';

const join = (text: string) =>
  brandParts(text)
    .map((p) => (p.y ? `[${p.text}]` : p.text))
    .join('');

describe('brandParts (every y of SymplyCity red in headings)', () => {
  it('wraps the three ys of the name and nothing else', () => {
    expect(join('About SymplyCity')).toBe('About S[y]mpl[y]Cit[y]');
  });

  it('covers SymplyCity.com and more than one mention', () => {
    expect(join('SymplyCity.com links')).toBe('S[y]mpl[y]Cit[y].com links');
    expect(join('SymplyCity and SymplyCity')).toBe('S[y]mpl[y]Cit[y] and S[y]mpl[y]Cit[y]');
  });

  it('leaves other ys, and text without the name, as one part', () => {
    expect(brandParts('Your City story')).toEqual([{ text: 'Your City story', y: false }]);
    expect(join('Every symplycity is lowercase')).toBe('Every symplycity is lowercase');
  });

  it('keeps the text unchanged when joined', () => {
    const t = 'Be part of SymplyCity: Maple Meadows';
    expect(
      brandParts(t)
        .map((p) => p.text)
        .join(''),
    ).toBe(t);
  });
});
