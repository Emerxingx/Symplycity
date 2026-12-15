// Design tokens (M2): every contrast pair in ux-spec 04 §2.3, light and dark, measured with the same
// contrast() the G8 gate uses, against the values actually in src/styles/tokens.css.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast } from '../../src/policy/gates';
import cityJson from '../../src/content/cities/maple-meadows.json';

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
const dark = { ...light, ...declarations('@media (prefers-color-scheme: dark)') };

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
const LARGE_OR_UI = 3;

// [foreground, background, minimum, use] from ux-spec 04 §2.3.
type Pair = [string, string, number, string];
const lightPairs: Pair[] = [
  ['--color-text', '--color-bg', TEXT, 'body text'],
  ['--color-text', '--color-bg-alt', TEXT, 'body text on paper'],
  ['--color-text-muted', '--color-bg', TEXT, 'muted text'],
  ['--color-text-muted', '--color-bg-alt', TEXT, 'muted text on paper'],
  ['--color-brand', '--color-bg', TEXT, 'red text, kicker labels'],
  ['--color-brand', '--color-bg-alt', TEXT, 'red text on paper'],
  ['--color-link', '--color-bg', TEXT, 'links'],
  ['--color-link', '--color-bg-alt', TEXT, 'links on paper'],
  ['--color-on-action', '--color-action', TEXT, 'primary button'],
  ['--color-on-action', '--color-action-hover', TEXT, 'primary button hover'],
  ['--color-text-inverse', '--color-bg-inverse', TEXT, 'inverse bands'],
  ['--color-text-inverse-muted', '--color-bg-inverse', TEXT, 'muted on inverse'],
  ['--color-brand', '--color-bg-inverse', LARGE_OR_UI, 'red on navy: large text only (G8)'],
  ['--color-focus-inverse', '--color-bg-inverse', TEXT, 'gold on navy'],
  ['--color-accent-inverse', '--color-bg-inverse', TEXT, 'gold-role text on navy'],
  ['--color-text-inverse', '--color-inverse-hover', TEXT, 'button hover on navy'],
  ['--color-border', '--color-bg', LARGE_OR_UI, 'input borders'],
  ['--color-border', '--color-bg-alt', LARGE_OR_UI, 'input borders on paper'],
  ['--color-focus', '--color-bg', LARGE_OR_UI, 'focus ring'],
  ['--color-paid-text', '--color-paid-bg', TEXT, 'paid label'],
  ['--color-error', '--color-bg', TEXT, 'error text'],
  ['--color-success', '--color-bg', TEXT, 'success text'],
  ['--color-text', '--color-surface-raised', TEXT, 'text on cards'],
];
const darkPairs: Pair[] = [
  ['--color-text', '--color-bg', TEXT, 'body text'],
  ['--color-text-muted', '--color-bg', TEXT, 'muted text'],
  ['--color-text', '--color-bg-alt', TEXT, 'text on alternate bands'],
  ['--color-brand', '--color-bg', TEXT, 'red text'],
  ['--color-brand', '--color-bg-alt', TEXT, 'red text on alternate bands'],
  ['--color-link', '--color-bg', TEXT, 'links'],
  ['--color-on-action', '--color-action', TEXT, 'primary button'],
  ['--color-on-action', '--color-action-hover', TEXT, 'primary button hover'],
  ['--color-text-muted', '--color-bg-alt', TEXT, 'muted text on alternate bands'],
  ['--color-border', '--color-bg', LARGE_OR_UI, 'input borders'],
  ['--color-border', '--color-bg-alt', LARGE_OR_UI, 'input borders on alternate bands'],
  ['--color-focus', '--color-bg', LARGE_OR_UI, 'focus ring'],
  ['--color-text', '--color-surface-raised', TEXT, 'text on raised cards'],
  ['--color-text-muted', '--color-surface-raised', TEXT, 'muted on raised cards'],
  ['--color-brand', '--color-surface-raised', TEXT, 'red on raised cards'],
  ['--color-link', '--color-surface-raised', TEXT, 'links on raised cards'],
  ['--color-border', '--color-surface-raised', LARGE_OR_UI, 'borders on raised cards'],
  ['--color-focus', '--color-surface-raised', LARGE_OR_UI, 'focus on raised cards'],
  ['--color-text-inverse', '--color-bg-inverse', TEXT, 'inverse bands'],
  ['--color-text-inverse-muted', '--color-bg-inverse', TEXT, 'muted on inverse bands'],
  ['--color-focus-inverse', '--color-bg-inverse', LARGE_OR_UI, 'focus ring on inverse bands'],
  ['--color-accent-inverse', '--color-bg-inverse', TEXT, 'gold-role text on inverse bands'],
  ['--color-text-inverse', '--color-inverse-hover', TEXT, 'button hover on inverse bands'],
  ['--color-paid-text', '--color-paid-bg', TEXT, 'paid label'],
  ['--color-error', '--color-bg', TEXT, 'error text'],
  ['--color-success', '--color-bg', TEXT, 'success text'],
];

describe.each([
  ['light', light, lightPairs],
  ['dark', dark, darkPairs],
] as const)('%s mode contrast', (_mode, tokens, pairs) => {
  it.each(pairs)('%s on %s ≥ %d:1 (%s)', (fg, bg, min) => {
    expect(contrast(hex(tokens, fg), hex(tokens, bg))).toBeGreaterThanOrEqual(min);
  });
});

describe('brand values', () => {
  it('match the master colourway in the city JSON (G8 checks that file)', () => {
    expect(hex(light, '--red-600')).toBe(cityJson.colourway.accent.toLowerCase());
    expect(hex(light, '--navy-900')).toBe(cityJson.colourway.primary.toLowerCase());
  });

  it('keep the documented ratios that sit close to the limit', () => {
    // red-600 on paper-50 is 4.92 and red on navy is 3.20 (ux-spec 04 §2.3).
    expect(contrast(hex(light, '--red-600'), hex(light, '--paper-50'))).toBeCloseTo(4.92, 1);
    expect(contrast(hex(light, '--red-600'), hex(light, '--navy-900'))).toBeCloseTo(3.2, 1);
    expect(contrast(hex(light, '--red-600'), hex(light, '--navy-900'))).toBeLessThan(TEXT);
  });

  it('uses only colour tokens components may read, and every semantic colour has a dark value', () => {
    const lightSemantic = Object.keys(light).filter((k) => k.startsWith('--color-'));
    const darkOverrides = Object.keys(declarations('@media (prefers-color-scheme: dark)'));
    for (const k of lightSemantic) expect(darkOverrides, `${k} has no dark value`).toContain(k);
  });
});
