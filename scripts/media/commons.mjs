// Finds freely licensed media on Wikimedia Commons through its public API and builds a numbered
// contact sheet, so every pick has a source page, a creator and a licence on record. Nothing is
// hotlinked: picks are downloaded and processed locally (scripts/media/commons-import.mjs).
//   node scripts/media/commons.mjs <queries.json> <out-dir>   (queries: {"group": "search terms"})
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

export const API = 'https://commons.wikimedia.org/w/api.php';
export const UA = { 'User-Agent': 'SymplyCityMediaFetch/1.0 (local development)' };
export const FREE =
  /^(cc0|public domain|cc by( |-)(2\.0|2\.5|3\.0|4\.0)|cc by-sa( |-)(2\.0|2\.5|3\.0|4\.0))/i;
export const plain = (s = '') =>
  s
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function get(url) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok) return res;
    if (res.status !== 429 && res.status < 500) throw new Error(`${res.status} ${url}`);
    await pause(Number(res.headers.get('retry-after') ?? 5) * 1000);
  }
  throw new Error(`gave up: ${url}`);
}

export async function query(params) {
  const q = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    maxlag: '5',
    ...params,
  });
  // The public API refuses work when it is busy: wait and ask again, politely.
  for (let i = 1; i <= 6; i++) {
    const data = await (await get(`${API}?${q}`)).json();
    if (!data.error) return data;
    await pause(i * 5000);
  }
  throw new Error('Commons API still busy');
}

async function search(terms) {
  const data = await query({
    generator: 'search',
    gsrsearch: `${terms} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '40',
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '500',
  });
  return (data.query?.pages ?? [])
    .sort((a, b) => a.index - b.index)
    .map((p) => {
      const i = p.imageinfo[0];
      const m = i.extmetadata ?? {};
      return {
        title: p.title,
        page: i.descriptionurl,
        thumb: i.thumburl,
        width: i.width,
        height: i.height,
        mime: i.mime,
        creator: plain(m.Artist?.value),
        licence: plain(m.LicenseShortName?.value),
        licenceUrl: m.LicenseUrl?.value ?? '',
      };
    })
    .filter((c) => c.mime === 'image/jpeg' && c.width >= 2000 && c.width > c.height * 1.2)
    .filter((c) => FREE.test(c.licence) && c.creator);
}

if (process.argv[1]?.endsWith('commons.mjs')) {
  const [file, out] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  const all = {};
  for (const [group, terms] of Object.entries(JSON.parse(readFileSync(file, 'utf8')))) {
    await pause(3000);
    const found = (await search(terms)).slice(0, 12);
    const tiles = [];
    for (const [n, c] of found.entries()) {
      const buf = Buffer.from(await (await get(c.thumb)).arrayBuffer());
      const label = Buffer.from(
        `<svg width="400" height="270"><rect width="60" height="30" fill="#000"/><text x="8" y="22" font-size="20" fill="#fff" font-family="Arial">${n}</text></svg>`,
      );
      tiles.push({
        input: await sharp(buf)
          .resize(400, 270, { fit: 'cover' })
          .composite([{ input: label }])
          .jpeg()
          .toBuffer(),
        left: (n % 4) * 404,
        top: Math.floor(n / 4) * 274,
      });
      await pause(400);
    }
    if (tiles.length)
      await sharp({
        create: {
          width: 1612,
          height: Math.ceil(tiles.length / 4) * 274,
          channels: 3,
          background: '#fff',
        },
      })
        .composite(tiles)
        .jpeg({ quality: 72 })
        .toFile(`${out}/${group}.jpg`);
    all[group] = found;
    console.log(
      group,
      found.length,
      found.map((c, n) => `\n  ${n} ${c.title.slice(5, 70)} | ${c.licence}`).join(''),
    );
  }
  // Merge, so a later run never forgets the groups of an earlier one.
  const file2 = `${out}/candidates.json`;
  const prior = existsSync(file2) ? JSON.parse(readFileSync(file2, 'utf8')) : {};
  writeFileSync(file2, JSON.stringify({ ...prior, ...all }, null, 1));
}
