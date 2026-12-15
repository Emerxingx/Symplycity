// Design tokens (D21): every contrast row in docs/design/COLOUR-PALETTE.md §3, measured with the same
// contrast() the G8 gate uses, against the values actually in src/styles/tokens.css. Light only (D21a).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast } from '../../src/policy/gates';

const css = readFileSync('src/styles/tokens.css', 'utf8');

/** Custom properties declared in the first `:root {…}` after `marker` (or the first one in the file). */
function declarations(marker = ''): Record<string, string> {
  const from = marker ? css.indexOf(marker) : 0;
  expect(from, `${marker} not found in tokens.css`).toBeGreaterThanOrEqual(0);
  const open = css.indexOf(':root {', from);
  const body = css.slice(open, css.indexOf('}', open));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k!, v!.trim()]),
  );
}

const light = declarations();

/** Resolves a token (following var() chains) to a #rrggbb hex. */
function hex(tokens: Record<string, string>, name: string): string {
  let value = tokens[name];
  for (let i = 0; value && i < 10; i++) {
    const ref = /^var\((--[\w-]+)\)$/.exec(value);
    if (!ref) break;
    value = tokens[ref[1]!];
  }
  expect(value, `${name} does not resolve to a colour`).toBeDefined();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value!);
  if (short)
    return `#${short
      .slice(1)
      .map((c) => c + c)
      .join('')}`;
  expect(value).toMatch(/^#[0-9a-f]{6}$/i);
  return value!.toLowerCase();
}

const TEXT = 4.5;
const NON_TEXT = 3;

// [foreground, background, minimum, use, documented ratio] from COLOUR-PALETTE.md §3.
type Pair = [string, string, number, string, number];
const pairs: Pair[] = [
  ['--color-heading', '--color-bg', TEXT, 'headline', 21.0],
  ['--color-text', '--color-bg', TEXT, 'body text', 12.63],
  ['--color-text', '--color-bg-alt', TEXT, 'body text on alt band', 11.59],
  ['--color-text-muted', '--color-bg', TEXT, 'secondary text', 7.0],
  ['--color-text-muted', '--color-bg-alt', TEXT, 'secondary text on alt band', 6.42],
  ['--color-meta', '--color-bg', TEXT, 'metadata', 5.02],
  ['--color-meta', '--color-bg-alt', TEXT, 'metadata on alt band', 4.61],
  ['--color-meta', '--grey-50', TEXT, 'metadata on off-white', 4.81],
  ['--color-link', '--color-bg', TEXT, 'link, kicker, nav active', 6.69],
  ['--color-link', '--color-bg-alt', TEXT, 'link on alt band', 6.14],
  ['--color-link-hover', '--color-bg', TEXT, 'link hover', 9.61],
  ['--color-nav', '--color-bg', TEXT, 'navigation', 21.0],
  ['--color-on-action', '--color-action', TEXT, 'primary button', 6.69],
  ['--color-on-action', '--color-action-hover', TEXT, 'primary button hover', 9.61],
  ['--color-heading', '--color-secondary-bg', TEXT, 'secondary button text', 21.0],
  ['--color-secondary-border', '--color-bg', NON_TEXT, 'secondary button border', 21.0],
  ['--color-border', '--color-bg', NON_TEXT, 'form control border', 5.02],
  ['--color-focus', '--color-bg', NON_TEXT, 'focus ring', 6.69],
  ['--color-focus', '--color-bg-alt', NON_TEXT, 'focus ring on alt band', 6.14],
  ['--color-text-inverse', '--color-bg-inverse', TEXT, 'footer and inverse text', 18.88],
  ['--color-text-inverse-muted', '--color-bg-inverse', TEXT, 'inverse secondary text', 7.94],
  ['--color-focus-inverse', '--color-bg-inverse', NON_TEXT, 'focus ring on #111', 18.88],
  ['--color-on-action-inverse', '--color-action-inverse', TEXT, 'primary button on #111', 18.88],
  [
    '--color-on-action-inverse',
    '--color-action-inverse-hover',
    TEXT,
    'primary on #111, hover',
    14.58,
  ],
  ['--color-action-inverse', '--color-bg-inverse', NON_TEXT, 'primary fill vs #111', 18.88],
  ['--color-text-inverse', '--charcoal-800', TEXT, 'inverse secondary hover fill', 12.63],
  ['--color-paid-text', '--color-paid-bg', TEXT, 'paid label', 19.26],
  ['--color-error', '--color-bg', TEXT, 'error text', 9.61],
  ['--color-success', '--color-bg', TEXT, 'success text', 6.45],
  ['--color-text', '--color-surface-raised', TEXT, 'text on cards', 12.63],
];

describe('contrast (COLOUR-PALETTE.md §3)', () => {
  it.each(pairs)('%s on %s ≥ %d:1 (%s)', (fg, bg, min, _use, documented) => {
    const ratio = contrast(hex(light, fg), hex(light, bg));
    expect(ratio).toBeGreaterThanOrEqual(min);
    expect(ratio).toBeCloseTo(documented, 1);
  });
});

describe('palette rules', () => {
  it('brand red is #BC0000 and the city accent is fixed to it', () => {
    expect(hex(light, '--color-brand')).toBe('#bc0000');
    expect(hex(light, '--city-accent')).toBe('#bc0000');
  });

  it('red text never sits on #111 (2.82:1)', () => {
    expect(contrast(hex(light, '--color-brand'), hex(light, '--color-bg-inverse'))).toBeLessThan(
      NON_TEXT,
    );
  });

  it('is light only: no dark-mode block, color-scheme light (D21a)', () => {
    expect(css).not.toMatch(/prefers-color-scheme:\s*dark/);
    expect(css).toMatch(/color-scheme:\s*light/);
  });

  it('keeps none of the retired M2 primitives', () => {
    expect(css).not.toMatch(/--(night|navy|gold|paper|ink|line)-\d|--red-600/);
  });
});
