// Square (1080) post graphics for the SymplyCity Facebook Page (owner directive Dec 17): owner photographs, approved
// seal and site fonts, with the approved wording. Outputs to the planning folder. Run: node scripts/media/social-posts.mjs
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const M = 'C:/dev/symplycity-planning/media-library/masters-selected';
const CAL = process.argv[2] === 'calendar';
const OUT = `C:/dev/symplycity-planning/media-library/social-kit/${CAL ? 'calendar' : 'posts'}`;
mkdirSync(OUT, { recursive: true });
const fonts = resolve('src/assets/fonts').replace(/\\/g, '/');
const seal = resolve('src/assets/brand/symplycity-seal.svg').replace(/\\/g, '/');
const launch = [
  {
    id: 'vision',
    photo: 'maple-ridge-lake-reflection',
    label: 'Our vision',
    head: 'The trusted local voice of every city we serve.',
    sub: 'Across British Columbia and Canada.',
  },
  {
    id: 'one-magazine',
    photo: 'kanaka-creek-wetland',
    label: 'Our mission',
    head: 'One magazine for each city, built community by community.',
    sub: 'Twelve monthly editions reach homes, each month in a different community.',
  },
  {
    id: 'maple-meadows',
    photo: 'fraser-river-boats-bridge',
    label: 'Current title',
    head: 'Maple Meadows',
    sub: 'Maple Ridge and Pitt Meadows, BC. December 2026 edition: Albion and Kanaka Creek.',
  },
  {
    id: 'your-story',
    photo: 'pitt-meadows-fields-red-trees',
    label: 'Your Story',
    head: 'The cover and centre story always belong to a local family, person, business or organization.',
    sub: 'Told in their own words.',
  },
  {
    id: 'businesses',
    photo: 'pitt-meadows-autumn-trees',
    label: 'For businesses and publishers',
    head: "Local businesses grow by earning their neighbours' trust.",
    sub: 'Advertise With Us. Become a Publisher. symplycity.com',
  },
];
// 30-day calendar graphics (coordination/SOCIAL-CONTENT-CALENDAR-30-DAY.md). Approved wording only. Run: node scripts/media/social-posts.mjs calendar
const calendar = [
  {
    id: 'd01-welcome',
    photo: 'maple-ridge-lake-reflection',
    label: 'Welcome',
    head: 'Thank you for following SymplyCity.',
    sub: 'Watch our two-minute introduction on YouTube.',
  },
  {
    id: 'd02-december-edition',
    photo: 'kanaka-creek-wetland',
    label: 'Maple Meadows',
    head: 'December 2026: Albion and Kanaka Creek.',
    sub: 'Maple Ridge, BC.',
  },
  {
    id: 'd05-holiday',
    photo: 'pitt-meadows-fields-mountains',
    label: 'Season\u2019s greetings',
    head: 'Warm wishes from SymplyCity to every community we serve.',
    sub: 'Published by EmerXing Media.',
  },
  {
    id: 'd08-year-end',
    photo: 'fraser-river-boats-bridge',
    label: 'Thank you',
    head: 'Thank you for a year of local stories.',
    sub: 'Your City. Your Community. Your Story.',
  },
  {
    id: 'd10-your-story',
    photo: 'pitt-meadows-fields-red-trees',
    label: 'Your Story',
    head: 'How a local story becomes the cover story.',
    sub: 'Told in their own words, never a display ad.',
  },
  {
    id: 'd11-advertise',
    photo: 'pitt-meadows-autumn-trees',
    label: 'Advertise With Us',
    head: 'A recognized local brand across the city.',
    sub: 'In print, on video and on social. symplycity.com',
  },
  {
    id: 'd15-publisher',
    photo: 'maple-ridge-lake-reflection',
    label: 'Become a Publisher',
    head: 'Bring SymplyCity to your city.',
    sub: 'One magazine for each city. symplycity.com',
  },
  {
    id: 'd16-nominate',
    photo: 'kanaka-creek-wetland',
    label: 'Your Story',
    head: 'Know a local story that deserves to be told?',
    sub: 'Tell us about a family, person, business or organization.',
  },
  {
    id: 'd21-paid-marked',
    photo: 'pitt-meadows-autumn-trees',
    label: 'Our promise',
    head: 'Paid content is always marked as paid.',
    sub: 'Stories come before sales.',
  },
  {
    id: 'd23-monthly',
    photo: 'fraser-river-boats-bridge',
    label: 'Monthly editions',
    head: 'Twelve editions a year, each month in a different community.',
    sub: 'One magazine for each city.',
  },
];
const posts = CAL ? calendar : launch;
const b = await chromium.launch({ channel: 'msedge' });
for (const p of posts) {
  await sharp(`${M}/${p.photo}.jpg`)
    .resize(1080, 1080, { fit: 'cover' })
    .jpeg({ quality: 90 })
    .toFile(`${OUT}/_${p.id}.jpg`);
  const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:'SC Serif';src:url('file:///${fonts}/source-serif-4-latin-wght-normal.woff2');font-weight:200 900}
@font-face{font-family:'SC Sans';src:url('file:///${fonts}/dm-sans-latin-wght-normal.woff2');font-weight:100 1000}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1080px;position:relative;overflow:hidden;background:url('file:///${OUT}/_${p.id}.jpg');color:#fff}
.g{position:absolute;inset:0;background:linear-gradient(#0000 20%,#000d 70%)}.t{position:absolute;left:70px;right:70px;bottom:210px}
.l{font:600 22px 'SC Sans';letter-spacing:.28em;text-transform:uppercase;color:#ffd0d0;margin-bottom:18px;text-shadow:0 2px 10px #000}h1{font:600 70px/1.08 'SC Serif';text-shadow:0 2px 14px #0008}.s{font:400 30px/1.35 'SC Sans';margin-top:22px;color:#eee}
.f{position:absolute;left:70px;bottom:56px;display:flex;align-items:center;gap:20px;background:#fff;color:#000;border-radius:60px;padding:10px 30px 10px 12px}.f img{width:76px;height:76px}
.n{font:700 38px 'SC Serif'}.n i,.k i{font-style:normal;color:#bc0000}.k{font:500 15px 'SC Sans'}</style>
<div class="g"></div><div class="t"><div class="l">${p.label}</div><h1>${p.head}</h1><div class="s">${p.sub}</div></div>
<div class="f"><img src="file:///${seal}"><div><div class="n">S<i>y</i>mpl<i>y</i>Cit<i>y</i></div><div class="k"><i>Y</i>our City. <i>Y</i>our Community. <i>Y</i>our Story.</div></div></div>`;
  writeFileSync(`${OUT}/_${p.id}.html`, html);
  const pg = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  await pg.goto(`file:///${OUT}/_${p.id}.html`);
  await pg.waitForTimeout(1000);
  await pg.screenshot({ path: `${OUT}/${p.id}.png` });
  await pg.close();
  await sharp(`${OUT}/${p.id}.png`).jpeg({ quality: 92 }).toFile(`${OUT}/post-${p.id}.jpg`);
}
await b.close();
console.log('ok');
