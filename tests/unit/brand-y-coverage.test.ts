// SC-BRAND-Y-AGENT-01: the second character of "SymplyCity" (the first y) carries the brand accent wherever the name is visible text.
// A static scan cannot see strings that arrive from data (src/content, src/data) or from frontmatter variables, so this guards three things:
//  1. no template under src/pages or src/components types the name as plain markup text (it goes through BrandY / BrandText);
//  2. the components that print data strings (blocks, hero, FAQ, captions, forms) route them through BrandY, BrandText or brandHtml;
//  3. brandHtml accents text nodes only, never attributes, and never the y of "City".
// Not covered: the browser-built search results (public/js/search.js builds its own span), the footer (SiteFooter.astro, separate owner)
// and any new data-driven component that prints a string without BrandY; the Playwright render checks cover those.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { brandHtml } from '../../src/lib/brand-text';

const root = join(__dirname, '..', '..');

function astroFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? astroFiles(p) : p.endsWith('.astro') ? [p] : [];
  });
}

/** Technical exceptions: files whose literal name is not running text. */
const ALLOWED_FILES = new Set([
  'src/components/Wordmark.astro', // the logo artwork and its alt/aria name, not running text
  'src/components/BrandLockup.astro', // the lockup renders the accent itself (BrandText firstOnly)
  'src/components/BrandY.astro',
  'src/components/BrandText.astro',
  'src/components/layout/SiteFooter.astro', // owned by another engineer; its accent is checked by the footer specs
]);

/** The template body with everything that is not rendered text removed: frontmatter, comments, style/script, attribute values. */
function templateText(src: string): string {
  const body = src.replace(/^---[\s\S]*?\n---/, '');
  return body
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/g, '')
    .replace(/=\{(?:[^{}]|\{[^{}]*\})*\}/g, '=""') // attribute expressions, e.g. text={...} aria-label={`...`}
    .replace(/="[^"]*"|='[^']*'/g, '=""'); // alt, title, aria-label, text="SymplyCity" props
}

describe('brand y coverage (static)', () => {
  const files = [
    ...astroFiles(join(root, 'src/pages')),
    ...astroFiles(join(root, 'src/components')),
  ];

  it('finds the templates it is meant to scan', () => {
    expect(files.length).toBeGreaterThan(40);
  });

  it('no template spells the name as plain text outside BrandY / BrandText', () => {
    const offenders: string[] = [];
    for (const f of files) {
      const rel = relative(root, f).replaceAll('\\', '/');
      if (ALLOWED_FILES.has(rel)) continue;
      const hits = templateText(readFileSync(f, 'utf8')).match(/.{0,30}SymplyCity.{0,20}/g);
      if (hits) offenders.push(`${rel}: ${hits.map((h) => JSON.stringify(h)).join(', ')}`);
    }
    expect(offenders).toEqual([]);
  });

  it('data-driven components print their strings through the brand components', () => {
    const must: Record<string, RegExp[]> = {
      'src/components/blocks/CardGrid.astro': [/<BrandY text=\{card\.text\}/],
      'src/components/blocks/CtaBand.astro': [/<BrandY text=\{text\}/],
      'src/components/blocks/Hero.astro': [/<BrandY text=\{lede\}/],
      'src/components/blocks/Faq.astro': [/<BrandY text=\{item\.q\}/],
      'src/components/blocks/Markdown.astro': [/brandHtml\(/],
      'src/components/blocks/SectionHeading.astro': [/<BrandY text=\{intro\}/],
      'src/components/blocks/Image.astro': [/<BrandY text=\{caption\}/],
      'src/components/page/PageHero.astro': [/<BrandY text=\{kicker\}/],
      'src/components/page/EnquiryForm.astro': [/<BrandY text=\{consent\}/],
      'src/components/advertise/CityLocator.astro': [/<BrandY text=\{c\.display_title\}/],
      'src/pages/advertise/index.astro': [
        /<BrandY text=\{b\(copy\.hero\.lede\)\}/,
        /<BrandY text=\{b\(a\)\}/,
      ],
      'src/pages/maple-meadows/advertise/index.astro': [
        /<BrandY text=\{lede\}/,
        /<BrandY text=\{title\}/,
      ],
    };
    for (const [file, patterns] of Object.entries(must)) {
      const src = readFileSync(join(root, file), 'utf8');
      for (const p of patterns) expect(src, `${file} ${p}`).toMatch(p);
    }
  });

  it('BrandText accents only the first y by default', () => {
    const src = readFileSync(join(root, 'src/components/BrandText.astro'), 'utf8');
    expect(src).toMatch(/firstOnly \?\? true/);
  });
});

describe('brandHtml', () => {
  const y = '<span class="brand-y">y</span>';

  it('accents the first y of each name in text nodes only', () => {
    expect(brandHtml('<p>About SymplyCity and SymplyCity.</p>')).toBe(
      `<p>About S${y}mplyCity and S${y}mplyCity.</p>`,
    );
  });

  it('leaves attributes, other text and the y of City alone', () => {
    const html = '<a href="/symplycity/" title="SymplyCity">Symplicity, city</a>';
    expect(brandHtml(html)).toBe(html);
    expect(brandHtml('SymplyCity').replace(/<[^>]+>/g, '')).toBe('SymplyCity');
    expect(brandHtml('SymplyCity').match(/brand-y/g)).toHaveLength(1);
  });
});
