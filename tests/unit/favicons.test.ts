import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { buildFavicons, ICO_SIZES, svgProblems } from '../../scripts/media/favicons.mjs';

// A stand-in mark (not the brand artwork): a ring and a bar on a square viewBox.
const MARK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="c"><circle cx="50" cy="50" r="48"/></clipPath></defs>' +
  '<circle cx="50" cy="50" r="46" fill="#fff" stroke="#9A640B" stroke-width="6"/>' +
  '<rect x="44" y="25" width="12" height="50" fill="#9A640B" clip-path="url(#c)"/></svg>';

/** Reads an .ico directory: the size of each entry and whether its data is a PNG. */
function readIco(buf: Buffer) {
  expect(buf.readUInt16LE(2)).toBe(1);
  return Array.from({ length: buf.readUInt16LE(4) }, (_, i) => {
    const at = 6 + 16 * i;
    const [size, offset] = [buf.readUInt32LE(at + 8), buf.readUInt32LE(at + 12)];
    const data = buf.subarray(offset, offset + size);
    return {
      w: buf.readUInt8(at),
      h: buf.readUInt8(at + 1),
      png: data.subarray(1, 4).toString() === 'PNG',
      data,
    };
  });
}

describe('favicons (scripts/media/favicons.mjs)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fav-'));
  const svg = join(dir, 'mark.svg');
  writeFileSync(svg, MARK);

  it('writes favicon.svg, a 16/32/48 PNG .ico and an opaque 180 px apple-touch-icon', async () => {
    await buildFavicons({ svg, out: dir });
    expect(readFileSync(join(dir, 'favicon.svg'), 'utf8')).toBe(MARK + '\n');

    const entries = readIco(readFileSync(join(dir, 'favicon.ico')));
    expect(entries.map((e) => [e.w, e.h, e.png])).toEqual(ICO_SIZES.map((n) => [n, n, true]));
    for (const e of entries) expect((await sharp(e.data).metadata()).width).toBe(e.w);

    const touch = await sharp(readFileSync(join(dir, 'apple-touch-icon.png'))).metadata();
    expect([touch.width, touch.height, touch.hasAlpha]).toEqual([180, 180, false]);
  }, 30_000);

  it('uses the --small mark for 16 px and the --touch mark for the 180 px icon', async () => {
    const small = join(dir, 'mark-16.svg');
    writeFileSync(small, MARK.replace('#9A640B', '#20232B'));
    const out = mkdtempSync(join(tmpdir(), 'fav16-'));
    await buildFavicons({ svg, small, touch: small, out });
    const entries = readIco(readFileSync(join(out, 'favicon.ico')));
    expect(entries).toHaveLength(3);
    expect(readFileSync(join(out, 'favicon.svg'), 'utf8')).toBe(readFileSync(small, 'utf8') + '\n');
    const touch = await sharp(readFileSync(join(out, 'apple-touch-icon.png'))).metadata();
    expect([touch.width, touch.hasAlpha]).toEqual([180, false]);
  }, 30_000);

  it('draws the 32 px frame from the main mark and the 48 px frame from --touch', async () => {
    const big = join(dir, 'mark-full.svg');
    writeFileSync(big, MARK.replace('#9A640B', '#BC0000'));
    const both = mkdtempSync(join(tmpdir(), 'favb-'));
    const mainOnly = mkdtempSync(join(tmpdir(), 'favm-'));
    const bigOnly = mkdtempSync(join(tmpdir(), 'favf-'));
    await buildFavicons({ svg, touch: big, out: both });
    await buildFavicons({ svg, out: mainOnly });
    await buildFavicons({ svg: big, out: bigOnly });
    const frames = (out: string) => readIco(readFileSync(join(out, 'favicon.ico')));
    const [b, m, f] = [frames(both), frames(mainOnly), frames(bigOnly)];
    expect(b[1]?.data.equals(m[1]!.data)).toBe(true);
    expect(b[2]?.data.equals(f[2]!.data)).toBe(true);
    expect(b[2]?.data.equals(m[2]!.data)).toBe(false);
  }, 30_000);

  // QA probe on 4054f4d: each of these passed the old deny-list.
  it.each([
    ['a namespaced script', MARK.replace('</svg>', '<svg:script>x()</svg:script></svg>')],
    [
      'an entity that expands to a script',
      '<!DOCTYPE svg [<!ENTITY s "&#60;script&#62;x()&#60;/script&#62;">]>' +
        MARK.replace('</svg>', '&s;</svg>'),
    ],
    [
      'animate writing a javascript: href',
      MARK.replace(
        '</svg>',
        '<a><animate attributeName="href" values="javascript:x()"/><rect width="9" height="9"/></a></svg>',
      ),
    ],
    [
      'set writing a javascript: href',
      MARK.replace('</svg>', '<a><set attributeName="href" to="javascript:x()"/></a></svg>'),
    ],
    [
      'a namespaced foreignObject',
      MARK.replace('</svg>', '<x:foreignObject><div>x</div></x:foreignObject></svg>'),
    ],
    ['an xml-stylesheet instruction', '<?xml-stylesheet href="a.css"?>' + MARK],
  ])('refuses %s', (_why, text) => {
    expect(svgProblems(text)).not.toEqual([]);
  });

  it('accepts an XML declaration and plain shapes', () => {
    expect(svgProblems('<?xml version="1.0" encoding="UTF-8"?>\n' + MARK)).toEqual([]);
  });

  it('refuses unsafe SVG', () => {
    expect(svgProblems(MARK)).toEqual([]);
    expect(svgProblems(MARK.replace('</svg>', '<script>x()</script></svg>'))).toContain(
      'a <script> element (not on the allow-list)',
    );
    expect(svgProblems(MARK.replace('<rect', '<rect onload="x()"'))).toContain(
      'an on* event handler',
    );
    expect(
      svgProblems(MARK.replace('</svg>', '<use href="https://e.example/a.svg#x"/></svg>')),
    ).toContain('an external href');
    expect(
      svgProblems(MARK.replace('</svg>', '<image href="data:image/png;base64,AA"/></svg>')),
    ).not.toEqual([]);
    expect(svgProblems(MARK.replace(' viewBox="0 0 100 100"', ''))).toContain(
      'no viewBox on <svg>',
    );
  });
});
