// Reader page derivatives from an owner-supplied page-export folder (masters stay OUTSIDE the repo, never edited).
// Resize only: no crop, no sharpening, no colour change. Writes src/assets/magazine-preview/reader/<issue>/page-NN.jpg
// and src/content/reader/<issue>.json (alt text states the page number only: nothing is invented about page content).
//   node scripts/media/reader-pages.mjs "<master folder>" maple-meadows-2026-12 "SymplyCity: Maple Meadows" "Maple Ridge and Pitt Meadows" 2026-12
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const [dir, id, title, community, month] = process.argv.slice(2);
if (!month)
  throw new Error('usage: reader-pages.mjs <folder> <issue-id> <title> <community> <YYYY-MM>');
// "Name.jpg" is page 1; "Name2.jpg" … "Name32.jpg" follow.
const files = readdirSync(dir)
  .filter((f) => /\.jpe?g$/i.test(f))
  .map((f) => ({ f, n: Number(/(\d+)\.jpe?g$/i.exec(f)?.[1] ?? 1) }))
  .sort((a, b) => a.n - b.n);
files.forEach((x, i) => {
  if (x.n !== i + 1) throw new Error(`page sequence broken at ${x.f}`);
});
const out = `src/assets/magazine-preview/reader/${id}`;
mkdirSync(out, { recursive: true });
const pages = [];
for (const { f, n } of files) {
  const name = `page-${String(n).padStart(2, '0')}.jpg`;
  await sharp(`${dir}/${f}`)
    .resize({ width: 1400 })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(`${out}/${name}`);
  pages.push({
    image: {
      src: `magazine-preview/reader/${id}/${name}`,
      alt: `${title}, page ${n} of ${files.length}`,
      decorative: false,
      focus: 'centre',
    },
    hotspots: [],
  });
}
const issue = {
  title: `${title}, ${new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`,
  community,
  month,
  download: false,
  text_alternative: '/maple-meadows/',
  approved: false,
  pages,
};
writeFileSync(`src/content/reader/${id}.json`, JSON.stringify(issue, null, 2) + '\n');
console.log(`${files.length} pages -> ${out}`);
