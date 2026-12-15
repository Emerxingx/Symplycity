// Media pipeline (M13, docs/media/README.md): turns a supplied photo into a repo-ready original.
// Applies the EXIF orientation, fits it inside 2400 px, converts to sRGB, and writes no EXIF, XMP or
// IPTC (sharp drops metadata unless asked to keep it), then re-reads the file to prove it is clean.
//   node scripts/media/prepare.mjs <input> <output.jpg|.png> [--max 2400]
// Inputs come from an intake folder outside the repo; outputs go under src/assets/ or public/og/.
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { imageHasGps } from '../security/static-checks.mjs';

export const MAX_EDGE = 2400;

/** Lowercase kebab-case, ASCII, a known extension, and no camera-style names (README §Naming). */
export function nameProblems(file) {
  const name = basename(file);
  const problems = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*\.(jpg|png|svg|ico)$/.test(name))
    problems.push(`${name}: use lowercase kebab-case with .jpg, .png, .svg or .ico`);
  if (/^(img|dsc|dscn|pxl|photo|image)[-_]?\d/i.test(name))
    problems.push(`${name}: camera-style name; describe the picture instead`);
  return problems;
}

/** What is still embedded in an image buffer: GPS, EXIF, XMP or IPTC. Empty means clean. */
export async function metadataProblems(buf) {
  const found = [];
  if (imageHasGps(buf)) found.push('GPS');
  const meta = await sharp(buf).metadata();
  if (meta.exif) found.push('EXIF');
  if (meta.xmp) found.push('XMP');
  if (meta.iptc) found.push('IPTC');
  return found;
}

/**
 * Writes `output` from `input`: oriented, ≤ `max` px on the long edge, sRGB, no metadata.
 * Returns the output's size, and throws if anything survived the strip.
 */
export async function prepareImage(input, output, { max = MAX_EDGE } = {}) {
  const ext = extname(output).toLowerCase();
  if (ext !== '.jpg' && ext !== '.png') throw new Error(`${output}: output must be .jpg or .png`);
  const bad = nameProblems(output);
  if (bad.length) throw new Error(bad.join('; '));

  let img = sharp(input, { failOn: 'error' })
    .rotate()
    .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb');
  img =
    ext === '.jpg' ? img.jpeg({ quality: 85, mozjpeg: true }) : img.png({ compressionLevel: 9 });
  const info = await img.toFile(output);

  const left = await metadataProblems(readFileSync(output));
  if (left.length) throw new Error(`${output} still carries ${left.join(', ')}`);
  return { width: info.width, height: info.height, bytes: info.size };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { max: { type: 'string', default: String(MAX_EDGE) } },
  });
  const [input, output] = positionals;
  if (!input || !output) {
    console.error('usage: node scripts/media/prepare.mjs <input> <output.jpg|.png> [--max 2400]');
    process.exit(2);
  }
  try {
    const r = await prepareImage(input, output, { max: Number(values.max) });
    console.log(
      `${output}: ${r.width}×${r.height}, ${(r.bytes / 1024).toFixed(0)} kB, no metadata`,
    );
  } catch (err) {
    console.error(String(err instanceof Error ? err.message : err));
    process.exit(1);
  }
}
