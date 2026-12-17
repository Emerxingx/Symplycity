// Before/after contact sheet for the editing review: each photo is shown as "before | after", whole
// frame (nothing cropped), three pairs to a row. The review is visual; the numbers are in processing-log.json.
//   node scripts/media/contact-sheet.mjs <before-dir> <after-dir> <out.jpg> name,name,...
import sharp from 'sharp';

const [beforeDir, afterDir, out, list] = process.argv.slice(2);
const names = list.split(',');
const W = 440;
const H = 300;
const GAP = 10;
const tile = async (file) =>
  sharp(file)
    .resize({ width: W, height: H, fit: 'contain', background: '#808080' })
    .jpeg()
    .toBuffer();
const items = [];
for (const n of names) {
  items.push(await tile(`${beforeDir}/${n}.jpg`), await tile(`${afterDir}/${n}.jpg`));
}
const cols = 6;
const rows = Math.ceil(items.length / cols);
await sharp({
  create: { width: cols * (W + GAP), height: rows * (H + GAP), channels: 3, background: '#ffffff' },
})
  .composite(
    items.map((input, i) => ({
      input,
      left: (i % cols) * (W + GAP) + (i % 2 ? 0 : 0),
      top: Math.floor(i / cols) * (H + GAP),
    })),
  )
  .jpeg({ quality: 82 })
  .toFile(out);
console.log(out, rows, 'rows');
