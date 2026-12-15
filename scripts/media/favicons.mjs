// Favicons from the approved compact mark (M13): the seal's centre medallion, drawn as a square SVG
// (orchestrator decision, Dec 14, 2026). Writes into public/:
//   favicon.svg           the 16 px mark (--small) if given, else the main mark, after a safety check (no
//                         scripts, handlers or external refs). Browsers draw the SVG at 16 px in the tab and
//                         skip the .ico, so the SVG must be the 16 px design (architect, Dec 14)
//   favicon.ico           16, 32 and 48 px PNGs in one ICO: 16 px from --small, 32 px from the main mark,
//                         48 px from --touch (each falls back to the main mark when not given)
//   apple-touch-icon.png  180 × 180, opaque white ground (iOS fills transparency with black), mark at 80%;
//                         drawn from the large mark (--touch) when given, since it has the full ring detail
//   node scripts/media/favicons.mjs <mark-32.svg> [--small <mark-16.svg>] [--touch <mark.svg>] [--out public]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { metadataProblems } from './prepare.mjs';

export const ICO_SIZES = [16, 32, 48];
export const TOUCH_SIZE = 180;

/**
 * The only elements a served icon may contain: static shapes and their grouping, paint and clipping.
 * Everything else is refused, including script, foreignObject, image, a, use, style, text (needs fonts),
 * and the animation elements (animate and set can write href, e.g. javascript: URLs).
 */
export const SVG_ELEMENTS = new Set([
  'svg',
  'g',
  'title',
  'desc',
  'defs',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'clipPath',
  'mask',
  'linearGradient',
  'radialGradient',
  'stop',
]);

/** Reasons an SVG is unsafe to serve as-is (an allow-list, not a deny-list). Empty means it is fine. */
export function svgProblems(text) {
  const found = [];
  const checks = [
    [/<!DOCTYPE/i, 'a DOCTYPE (entities can hide markup)'],
    [/<!ENTITY/i, 'an ENTITY declaration'],
    [/<!\[CDATA\[/i, 'a CDATA section'],
    [/<\?(?!xml\s)/i, 'a processing instruction (e.g. xml-stylesheet)'],
    [
      /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/i,
      'an entity reference other than the XML built-ins',
    ],
    [/\son[a-z]+\s*=/i, 'an on* event handler'],
    [/javascript:/i, 'a javascript: URL'],
    [/(?:xlink:)?href\s*=\s*["'](?!#)/i, 'an external href'],
    [/url\(\s*["']?(?!#)/i, 'an external url()'],
    [/@import\b/i, 'a CSS @import'],
  ];
  for (const [re, why] of checks) if (re.test(text)) found.push(why);
  // Every opening tag, with any namespace prefix kept, so <svg:script> or <x:foreignObject> cannot pass as plain names.
  const names = [...text.matchAll(/<\s*([^\s/>!?]+)/g)].map((m) => m[1] ?? '');
  for (const name of new Set(names)) {
    if (name.includes(':')) found.push(`a namespaced element <${name}>`);
    else if (!SVG_ELEMENTS.has(name)) found.push(`a <${name}> element (not on the allow-list)`);
  }
  if (!/<svg\b[^>]*\bviewBox\s*=/i.test(text)) found.push('no viewBox on <svg>');
  return found;
}

/** Packs square PNG buffers into one .ico (PNG-compressed entries, supported by every current browser). */
export async function icoFromPngs(pngs) {
  const entries = await Promise.all(
    pngs.map(async (png) => ({ png, ...(await sharp(png).metadata()) })),
  );
  const header = Buffer.alloc(6 + 16 * entries.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // type 1 = icon
  header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach((e, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(e.width >= 256 ? 0 : e.width, at);
    header.writeUInt8(e.height >= 256 ? 0 : e.height, at + 1);
    header.writeUInt16LE(1, at + 4); // colour planes
    header.writeUInt16LE(32, at + 6); // bits per pixel
    header.writeUInt32LE(e.png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += e.png.length;
  });
  return Buffer.concat([header, ...entries.map((e) => e.png)]);
}

/** Renders an SVG to a square PNG of `size` px, rasterised at a density high enough to stay sharp. */
async function render(svg, size, background) {
  const { width = size } = await sharp(svg).metadata();
  const density = Math.max(72, Math.ceil((72 * size * 2) / width));
  let img = sharp(svg, { density }).resize(size, size, {
    fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });
  if (background) img = img.flatten({ background });
  return img.png({ compressionLevel: 9 }).toBuffer();
}

/**
 * Writes favicon.svg, favicon.ico and apple-touch-icon.png into `out`.
 * @param {{ svg: string, small?: string, touch?: string, out: string }} opts
 */
export async function buildFavicons({ svg, small, touch: touchSvg, out }) {
  const text = readFileSync(svg, 'utf8');
  for (const [file, body] of [
    [svg, text],
    ...[small, touchSvg].filter(Boolean).map((f) => [f, readFileSync(f, 'utf8')]),
  ]) {
    const bad = svgProblems(body);
    if (bad.length) throw new Error(`${file}: ${bad.join(', ')}`);
  }
  const mark = Buffer.from(text);
  /** The design drawn at each ICO size (D21 brand guidelines §6): 16 px simplest, 48 px the full mark. */
  const sourceFor = (n) => {
    if (n === 16 && small) return readFileSync(small);
    if (n === 48 && touchSvg) return readFileSync(touchSvg);
    return mark;
  };
  const pngs = await Promise.all(ICO_SIZES.map((n) => render(sourceFor(n), n)));
  const ico = await icoFromPngs(pngs);

  const inner = Math.round(TOUCH_SIZE * 0.8);
  const pad = Math.floor((TOUCH_SIZE - inner) / 2);
  const touch = await sharp(await render(touchSvg ? readFileSync(touchSvg) : mark, inner))
    .extend({
      top: pad,
      bottom: TOUCH_SIZE - inner - pad,
      left: pad,
      right: TOUCH_SIZE - inner - pad,
      background: '#ffffff',
    })
    .flatten({ background: '#ffffff' })
    .png({ compressionLevel: 9 })
    .toBuffer();
  for (const png of [...pngs, touch]) {
    const left = await metadataProblems(png);
    if (left.length) throw new Error(`a generated icon still carries ${left.join(', ')}`);
  }

  const iconSvg = small ? readFileSync(small, 'utf8') : text;
  writeFileSync(join(out, 'favicon.svg'), iconSvg.trim() + '\n');
  writeFileSync(join(out, 'favicon.ico'), ico);
  writeFileSync(join(out, 'apple-touch-icon.png'), touch);
  return { svgBytes: Buffer.byteLength(iconSvg), icoBytes: ico.length, touchBytes: touch.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      small: { type: 'string' },
      touch: { type: 'string' },
      out: { type: 'string', default: 'public' },
    },
  });
  const [svg] = positionals;
  if (!svg) {
    console.error(
      'usage: node scripts/media/favicons.mjs <mark-32.svg> [--small <mark-16.svg>] [--touch <mark.svg>] [--out public]',
    );
    process.exit(2);
  }
  try {
    const r = await buildFavicons({
      svg,
      small: values.small,
      touch: values.touch,
      out: values.out,
    });
    console.log(
      `favicon.svg ${(r.svgBytes / 1024).toFixed(1)} kB, favicon.ico ${(r.icoBytes / 1024).toFixed(1)} kB, ` +
        `apple-touch-icon.png ${(r.touchBytes / 1024).toFixed(1)} kB`,
    );
  } catch (err) {
    console.error(String(err instanceof Error ? err.message : err));
    process.exit(1);
  }
}
