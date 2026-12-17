// Labelled contact sheets of a thumbnail folder, 30 per sheet, for selection and owner review.
//   node scripts/media/contact-sheets.mjs <thumb-dir> <exif-index.json> <out-dir>
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const [dir, indexPath, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const idx = Object.fromEntries(
  JSON.parse(readFileSync(indexPath, 'utf8')).map((r) => [
    r.file.replace(/\.heic$/i, '').toLowerCase(),
    r,
  ]),
);
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.jpg'))
  .sort();
const COLS = 6,
  CELL_W = 300,
  CELL_H = 240,
  LAB = 22,
  PER = 30;
for (let s = 0; s * PER < files.length; s++) {
  const part = files.slice(s * PER, (s + 1) * PER);
  const layers = [];
  for (const [i, f] of part.entries()) {
    const x = (i % COLS) * (CELL_W + 4),
      y = Math.floor(i / COLS) * (CELL_H + LAB + 4);
    const name = f.replace('.jpg', '');
    const r = idx[name];
    layers.push({
      input: await sharp(`${dir}/${f}`)
        .rotate()
        .resize(CELL_W, CELL_H, { fit: 'contain', background: '#222' })
        .toBuffer(),
      left: x,
      top: y,
    });
    const label = `${name.replace('img_', '')} ${r?.taken?.slice(5, 10) ?? ''} ${r?.lat?.toFixed(2) ?? ''},${r?.lon?.toFixed(2) ?? ''}`;
    layers.push({
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL_W}" height="${LAB}"><rect width="100%" height="100%" fill="#fff"/><text x="4" y="16" font-family="Arial" font-size="13" fill="#000">${label}</text></svg>`,
      ),
      left: x,
      top: y + CELL_H,
    });
  }
  await sharp({
    create: {
      width: COLS * (CELL_W + 4),
      height: 5 * (CELL_H + LAB + 4),
      channels: 3,
      background: '#fff',
    },
  })
    .composite(layers)
    .jpeg({ quality: 78 })
    .toFile(`${out}/sheet-${s + 1}.jpg`);
}
console.log(files.length, 'thumbnails,', Math.ceil(files.length / PER), 'sheets');
