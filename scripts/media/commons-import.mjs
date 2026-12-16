// Downloads the picks in stock-picks.json from Wikimedia Commons into src/assets/stock-preview/ (metadata
// stripped by prepare.mjs), records creator and licence in the media register and in
// src/content/media-credits.json, and points home.json at them. These are preview assets: a production
// build fails while any is used (src/lib/placeholder.ts) until the owner approves them.
//   node scripts/media/commons-import.mjs <candidates.json>
import { appendFileSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { get, pause, plain, query, FREE } from './commons.mjs';
import { prepareImage } from './prepare.mjs';

const DIR = 'src/assets/stock-preview';
const TODAY = '2026-12-16';
const picks = JSON.parse(readFileSync('scripts/media/stock-picks.json', 'utf8'));
const candidates = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const home = JSON.parse(readFileSync('src/content/home/home.json', 'utf8'));
const register = readFileSync('docs/media/register.csv', 'utf8');
const csv = (v) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
mkdirSync(DIR, { recursive: true });
const credits = [];

for (const [name, [group, n, alt, slot, local]] of Object.entries(picks)) {
  const pick = candidates[group]?.[n];
  if (!pick) throw new Error(`${name}: no candidate ${group} ${n}`);
  const data = await query({
    titles: pick.title,
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '1920',
  });
  const info = data.query.pages[0].imageinfo[0];
  const meta = info.extmetadata ?? {};
  const licence = plain(meta.LicenseShortName?.value);
  if (!FREE.test(licence)) throw new Error(`${name}: licence "${licence}" is not on the free list`);
  const creator = plain(meta.Artist?.value).slice(0, 80);
  const file = `${DIR}/${name}.jpg`;
  const tmp = `${file}.download`;
  writeFileSync(tmp, Buffer.from(await (await get(info.thumburl)).arrayBuffer()));
  await prepareImage(tmp, file);
  unlinkSync(tmp);

  const row = [
    file,
    'photo',
    'stock',
    creator,
    licence,
    info.descriptionurl,
    'n',
    '',
    '',
    'n',
    'n',
    'active',
    TODAY,
    `Preview only; production approval pending. Slot: ${slot}. ${local ? 'Shows the place named in its alt text' : 'Generic illustration, not a local business, person or event'}`,
  ];
  if (!register.includes(file))
    appendFileSync('docs/media/register.csv', `${row.map(csv).join(',')}\n`);
  credits.push({
    file: name,
    alt,
    creator,
    licence,
    licenceUrl: meta.LicenseUrl?.value ?? '',
    source: info.descriptionurl,
    slot,
    local,
  });

  const image = { src: `stock-preview/${name}.jpg`, alt, decorative: false, focus: 'centre' };
  for (const s of slot.split(',')) {
    const [key, sub] = s.split('.');
    if (s === 'hero.image' || s === 'hero.image_mobile') home.hero[sub] = image;
    else if (key === 'panels' || key === 'stories') home[key][Number(sub)].image = image;
    else if (key === 'featured') home.featured.image = image;
    else home[key][sub] = image;
  }
  console.log(name, licence, creator);
  await pause(1500);
}
writeFileSync('src/content/home/home.json', `${JSON.stringify(home, null, 2)}\n`);
writeFileSync('src/content/media-credits.json', `${JSON.stringify(credits, null, 2)}\n`);
