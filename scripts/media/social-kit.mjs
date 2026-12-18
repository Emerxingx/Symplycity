// Social brand kit renderer (owner directive Dec 17): Facebook cover and the Annual City Edition coming-soon
// post graphic. Owner photographs (masters stay outside the repo), approved seal, site fonts. Outputs go to the
// planning folder, not the repo. Run: node scripts/media/social-kit.mjs
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const M = 'C:/dev/symplycity-planning/media-library/masters-selected';
const OUT = 'C:/dev/symplycity-planning/media-library/social-kit';
mkdirSync(OUT, { recursive: true });
const fonts = resolve('src/assets/fonts').replace(/\\/g, '/');
const seal = resolve('src/assets/brand/symplycity-seal.svg').replace(/\\/g, '/');
const css = `<meta charset="utf-8"><style>
@font-face{font-family:'SC Serif';src:url('file:///${fonts}/source-serif-4-latin-wght-normal.woff2');font-weight:200 900}
@font-face{font-family:'SC Sans';src:url('file:///${fonts}/dm-sans-latin-wght-normal.woff2');font-weight:100 1000}
*{box-sizing:border-box;margin:0}body{position:relative;overflow:hidden;font-family:'SC Sans';color:#fff}
.name{font:700 var(--n)/1 'SC Serif';letter-spacing:-.01em}.name i,.tag i{font-style:normal;color:#bc0000}.tag{font:500 var(--t)/1.2 'SC Sans'}
.plate{background:#fff;color:#000;display:flex;align-items:center;gap:var(--g);padding:var(--p);border-radius:80px;box-shadow:0 6px 26px #0006}
.plate img{width:var(--s);height:var(--s)}
</style>`;
// Facebook cover: 820 x 312 displayed (rendered 2x). Mobile shows the central 640 x 360 region, so the plate sits centred.
await sharp(`${M}/pitt-meadows-fields-mountains.jpg`)
  .resize(1640, 624, { fit: 'cover', position: 'centre' })
  .modulate({ saturation: 1.05 })
  .jpeg({ quality: 92 })
  .toFile(`${OUT}/_fb-bg.jpg`);
const fb = `<!doctype html>${css}<style>body{width:820px;height:312px;background:url('file:///${OUT}/_fb-bg.jpg') center/cover;--n:40px;--t:15px;--g:14px;--p:12px 30px 12px 14px;--s:84px}
.shade{position:absolute;inset:0;background:linear-gradient(#0000 30%,#0007)}.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}
.sub{font:600 13px 'SC Sans';letter-spacing:.3em;text-transform:uppercase;text-shadow:0 2px 12px #000c}</style>
<div class="shade"></div><div class="c"><div class="plate"><img src="file:///${seal}"><div><div class="name">S<i>y</i>mpl<i>y</i>Cit<i>y</i></div><div class="tag"><i>Y</i>our City. <i>Y</i>our Community. <i>Y</i>our Story.</div></div></div>
<div class="sub">City magazines · Local stories · Video</div></div>`;
// Square post: Annual City Edition 2027, coming soon, from the approved promotional cover.
const cover = resolve('src/assets/promo/maple-meadows-2027-annual-promo-cover.jpg').replace(
  /\\/g,
  '/',
);
const post = `<!doctype html>${css}<style>body{width:1080px;height:1080px;background:#f6f3ee;display:flex;align-items:center;justify-content:center}
.cv{height:960px;box-shadow:0 18px 50px #0004}.cv img{height:100%;display:block}</style><div class="cv"><img src="file:///${cover}"></div>`;
const b = await chromium.launch({ channel: 'msedge' });
for (const [name, html, w, h, scale] of [
  ['facebook-cover', fb, 820, 312, 2],
  ['post-annual-2027-coming-soon', post, 1080, 1080, 1],
]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  writeFileSync(`${OUT}/_${name}.html`, html);
  await p.goto(`file:///${OUT}/_${name}.html`);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${OUT}/${name}.png` });
  await p.close();
}
await b.close();
for (const n of ['facebook-cover', 'post-annual-2027-coming-soon'])
  await sharp(`${OUT}/${n}.png`).jpeg({ quality: 93 }).toFile(`${OUT}/${n}.jpg`);

// YouTube banner (2560 x 1440; all text inside the 1546 x 423 all-device safe area) and square profile picture.
await sharp(`${M}/pitt-meadows-fields-mountains.jpg`)
  .resize(2560, 1440, { fit: 'cover', position: 'centre' })
  .jpeg({ quality: 92 })
  .toFile(`${OUT}/_yt-bg.jpg`);
const yt = `<!doctype html>${css}<style>body{width:2560px;height:1440px;background:url('file:///${OUT}/_yt-bg.jpg') center/cover;--n:96px;--t:36px;--g:30px;--p:28px 72px 28px 32px;--s:190px}
.shade{position:absolute;inset:0;background:linear-gradient(#0000 40%,#0006)}.c{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}</style>
<div class="shade"></div><div class="c"><div class="plate"><img src="file:///${seal}"><div><div class="name">S<i>y</i>mpl<i>y</i>Cit<i>y</i></div><div class="tag"><i>Y</i>our City. <i>Y</i>our Community. <i>Y</i>our Story.</div></div></div></div>`;
const av = `<!doctype html>${css}<style>body{width:800px;height:800px;background:#fff;display:flex;align-items:center;justify-content:center}img{width:720px;height:720px}</style><img src="file:///${seal}">`;
{
  const b2 = await chromium.launch({ channel: 'msedge' });
  for (const [name, html, w, h] of [
    ['youtube-banner', yt, 2560, 1440],
    ['profile-picture-seal', av, 800, 800],
  ]) {
    const pg = await b2.newPage({ viewport: { width: w, height: h } });
    writeFileSync(`${OUT}/_${name}.html`, html);
    await pg.goto(`file:///${OUT}/_${name}.html`);
    await pg.waitForTimeout(1200);
    await pg.screenshot({ path: `${OUT}/${name}.png` });
    await pg.close();
  }
  await b2.close();
  await sharp(`${OUT}/youtube-banner.png`)
    .jpeg({ quality: 92 })
    .toFile(`${OUT}/youtube-banner.jpg`);
}
console.log('ok');
