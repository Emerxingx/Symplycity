// Downloads the full-size ORIGINAL of every Commons photo in media-credits.json into a masters folder
// OUTSIDE the repo, so edited derivatives come from the true source and are compressed once
// (docs/design/MEDIA-PRODUCTION-STANDARDS.md §Photo editing). Masters are never edited or committed.
//   node scripts/media/commons-masters.mjs <masters-dir>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { UA, pause, query } from './commons.mjs';

/** A download that gives up after 90 s and tries again: a stalled body must not hang the run. */
async function download(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(90_000) });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
    } catch {
      /* try again */
    }
    await pause(3000);
  }
  throw new Error(`could not download ${url}`);
}

const dir = process.argv[2];
if (!dir) throw new Error('usage: commons-masters.mjs <masters-dir>');
mkdirSync(dir, { recursive: true });
const credits = JSON.parse(readFileSync('src/content/media-credits.json', 'utf8'));
const MAX_BYTES = 40e6;
const done = [];
for (const c of credits) {
  if (!c.file.startsWith('stock-') || c.file === 'stock-preview-hero') continue;
  const out = `${dir}/${c.file}.jpg`;
  if (existsSync(out)) continue;
  const title = decodeURIComponent(c.source.split('/wiki/')[1]);
  const data = await query({ titles: title, prop: 'imageinfo', iiprop: 'url|size|mime' });
  const info = data.query.pages[0].imageinfo[0];
  const url = info.size > MAX_BYTES ? info.thumburl : info.url;
  try {
    writeFileSync(out, await download(url));
  } catch (e) {
    console.log(`SKIPPED ${c.file}: ${e.message.slice(0, 80)}`);
    continue;
  }
  done.push({ file: c.file, width: info.width, height: info.height, bytes: info.size, title });
  console.log(c.file, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)} KB`);
  await pause(1500);
}
if (done.length) writeFileSync(`${dir}/masters.json`, JSON.stringify(done, null, 1));
