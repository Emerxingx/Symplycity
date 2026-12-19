// Nondestructive derivative proof (Priority 05): for one source image, resizes to the budgeted width once, then encodes WebP at a
// sweep of qualities and reports delivered size and PSNR against the lossless resize, so a quality can be chosen (or refused)
// on evidence. The source file is only read. Output goes to the folder given, never into src/.
//   node scripts/media/derivative-proof.mjs <source> <width> <out-dir> [q,q,q]
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const [src, w, out, qs] = process.argv.slice(2);
if (!src || !w || !out)
  throw new Error('usage: derivative-proof.mjs <source> <width> <out-dir> [q,q,...]');
mkdirSync(out, { recursive: true });
const width = Number(w);
const base = sharp(src).resize({ width, withoutEnlargement: true });
const ref = await base.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
const name = src
  .split('/')
  .pop()
  .replace(/\.[a-z]+$/, '');
const rows = [];
for (const q of (qs ?? '80,76,72,68,64,60').split(',').map(Number)) {
  const buf = await base.clone().webp({ quality: q }).toBuffer();
  const dec = await sharp(buf).removeAlpha().raw().toBuffer();
  let se = 0;
  for (let i = 0; i < dec.length; i++) {
    const d = dec[i] - ref.data[i];
    se += d * d;
  }
  const psnr = 10 * Math.log10((255 * 255) / (se / dec.length));
  await sharp(buf).toFile(`${out}/${name}-${width}-q${q}.webp`);
  rows.push({ q, kb: Math.round(buf.length / 1024), psnr: Number(psnr.toFixed(2)) });
}
console.log(JSON.stringify({ source: src, width, rows }));
