// Magazine cover derivatives from the owner's print PDFs (docs/design/MEDIA-PRODUCTION-STANDARDS.md §Covers).
// The PDF page is rendered OUTSIDE the repo (Windows PDF renderer, `render-hires.ps1` in the masters folder);
// this script only trims the printer's bleed and registration marks (finds the artwork's edges by how much of
// each row and column is not white), converts to sRGB, strips metadata and writes the web derivative. It never
// alters the artwork: no colour change, no sharpening, no crop inside the trim. The result is checked to have
// the print proportions.
//   node scripts/media/covers.mjs <masters-dir>
import { existsSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

/** Finds the first and last index of `fractions` at or above `min`; throws if there is no such run. */
export function artworkRange(fractions, min = 0.6) {
  const first = fractions.findIndex((f) => f >= min);
  const last = fractions.findLastIndex((f) => f >= min);
  if (first < 0 || last <= first) throw new Error('no artwork found');
  return [first, last];
}

/** Fraction of non-white pixels per column and per row of a greyscale raw buffer. */
export function darkFractions(data, w, h, white = 235) {
  const cols = new Array(w).fill(0);
  const rows = new Array(h).fill(0);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[y * w + x] < white) {
        cols[x]++;
        rows[y]++;
      }
  return { cols: cols.map((c) => c / h), rows: rows.map((r) => r / w) };
}

export async function trimCover(input, output, { maxWidth = 2000, trim = true } = {}) {
  let crop;
  if (trim) {
    const { data, info } = await sharp(input)
      .resize({ width: 640 })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { cols, rows } = darkFractions(data, info.width, info.height);
    const [x0, x1] = artworkRange(cols);
    const [y0, y1] = artworkRange(rows);
    const k = (await sharp(input).metadata()).width / info.width;
    const inset = 3;
    crop = {
      left: Math.round(x0 * k) + inset,
      top: Math.round(y0 * k) + inset,
      width: Math.round((x1 - x0 + 1) * k) - 2 * inset,
      height: Math.round((y1 - y0 + 1) * k) - 2 * inset,
    };
  }
  let img = sharp(input);
  if (crop) img = img.extract(crop);
  const info = await img
    .resize({ width: maxWidth, withoutEnlargement: true })
    .toColourspace('srgb')
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(output);
  return { ...info, crop };
}

if (process.argv[1]?.endsWith('covers.mjs')) {
  const { positionals } = parseArgs({ allowPositionals: true });
  const dir = positionals[0];
  if (!dir) throw new Error('usage: covers.mjs <masters-dir>');
  const out = 'src/assets/magazine-preview';
  const jobs = [
    ['albion-final-oct31', 'albion-life-2026-10-cover'],
    ['albion-november', 'albion-life-2026-11-cover'],
    // The owner's exported page JPG (publication-assets/MapleMeadows-Dec-2026, page 1) is already the trimmed 8.5x11 page, so no trim.
    // maple-meadows-2026-12-cover is NO LONGER built here (it carried the legacy mark): see maple-dec-cover.mjs.
  ];
  const log = {};
  for (const [src, name, opts] of jobs) {
    const input = existsSync(`${dir}/${src}.jpg`) ? `${dir}/${src}.jpg` : `${dir}/${src}.png`;
    const r = await trimCover(input, `${out}/${name}.jpg`, opts);
    const ratio = +(r.width / r.height).toFixed(4);
    log[name] = {
      master: `${src}.png (rendered from the owner's PDF, outside the repo)`,
      crop: r.crop,
      output: { width: r.width, height: r.height, bytes: r.size, ratio },
    };
    console.log(name, `${r.width}x${r.height}`, ratio, JSON.stringify(r.crop));
    if (Math.abs(ratio - 8.5 / 11) > 0.01)
      console.log(`  WARNING: ratio differs from 8.5:11 (${(8.5 / 11).toFixed(4)})`);
  }
  writeFileSync('docs/media/cover-processing-log.json', `${JSON.stringify(log, null, 1)}\n`);
}
