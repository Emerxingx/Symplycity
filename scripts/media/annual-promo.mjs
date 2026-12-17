// Promotional cover for the Maple Meadows 2027 Annual City Edition (owner directive Dec 17). It is clearly a
// coming-soon promotion, not the published cover. Photo: the owner's own Pitt Meadows autumn trees (master kept
// outside the repo), cropped to the 17:22 cover ratio and lightly corrected; the SymplyCity seal is the approved
// artwork, unmodified. Type is rendered with the site fonts in a headless browser, then written as a JPG.
// Run from the repo root: node scripts/media/annual-promo.mjs
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MASTER = 'C:/dev/symplycity-planning/media-library/masters-selected/pitt-meadows-autumn-trees.jpg';
const WORK = 'C:/dev/symplycity-planning/media-library/working-promo';
const OUT = 'src/assets/promo/maple-meadows-2027-annual-promo-cover.jpg';
mkdirSync(WORK, { recursive: true });

const meta = await sharp(MASTER).metadata();
const w = Math.round((meta.height * 17) / 22);
const left = Math.round(meta.width * 0.04);
await sharp(MASTER)
  .extract({ left, top: 0, width: Math.min(w, meta.width - left), height: meta.height })
  .resize(2550, 3300)
  .modulate({ saturation: 1.08, brightness: 1.0 })
  .linear(1.06, -6)
  .sharpen({ sigma: 1.1 })
  .jpeg({ quality: 93 })
  .toFile(`${WORK}/photo.jpg`);

const fonts = resolve('src/assets/fonts').replace(/\\/g, '/');
const seal = resolve('src/assets/brand/symplycity-seal.svg').replace(/\\/g, '/');
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Serif;src:url('file:///${fonts}/source-serif-4-latin-wght-normal.woff2');font-weight:200 900}
@font-face{font-family:Serif;font-style:italic;src:url('file:///${fonts}/source-serif-4-latin-wght-italic.woff2');font-weight:200 900}
@font-face{font-family:Sans;src:url('file:///${fonts}/dm-sans-latin-wght-normal.woff2');font-weight:100 1000}
*{box-sizing:border-box;margin:0}
body{width:850px;height:1100px;position:relative;overflow:hidden;background:url('file:///${WORK}/photo.jpg') center/cover;font-family:Sans}
.plate{position:absolute;inset:0 0 auto 0;height:92px;background:#fff;display:flex;align-items:center;gap:14px;padding:0 36px}
.plate img{width:60px;height:60px}
.name{font:700 30px/1 Serif;color:#000;letter-spacing:-.01em}.name i{font-style:normal;color:#bc0000}
.tag{font:500 13.5px/1.2 Sans;color:#000;margin-top:4px}.tag i{font-style:normal;color:#bc0000}
.top{position:absolute;top:92px;left:0;right:0;height:300px;background:linear-gradient(#000c,#0000)}
.mast{position:absolute;top:118px;left:0;right:0;text-align:center;color:#fff;font:italic 300 118px/1 Serif;text-shadow:0 3px 24px #0008}
.sub{position:absolute;top:258px;left:0;right:0;text-align:center;color:#fff;font:600 17px Sans;letter-spacing:.32em;text-transform:uppercase;text-shadow:0 2px 12px #0009}
.bottom{position:absolute;left:0;right:0;bottom:0;height:430px;background:linear-gradient(#0000,#000c 70%)}
.edition{position:absolute;bottom:128px;left:0;right:0;text-align:center;color:#fff;text-shadow:0 2px 16px #000a}
.edition .k{font:600 19px Sans;letter-spacing:.3em;text-transform:uppercase}
.edition .y{font:300 120px/1.05 Serif}
.soon{position:absolute;bottom:50px;left:50%;transform:translateX(-50%);background:#bc0000;color:#fff;font:700 26px Sans;letter-spacing:.34em;padding:14px 34px 14px 44px;text-transform:uppercase}
</style>
<div class="plate"><img src="file:///${seal}"><div><div class="name">S<i>y</i>mpl<i>y</i>Cit<i>y</i></div><div class="tag"><i>Y</i>our City. <i>Y</i>our Community. <i>Y</i>our Story.</div></div></div>
<div class="top"></div><div class="mast">Maple Meadows</div><div class="sub">Maple Ridge &amp; Pitt Meadows</div>
<div class="bottom"></div>
<div class="edition"><div class="k">Annual City Edition</div><div class="y">2027</div></div>
<div class="soon">Coming soon</div>`;
writeFileSync(`${WORK}/promo.html`, html);

const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 850, height: 1100 }, deviceScaleFactor: 3 });
await p.goto(`file:///${WORK}/promo.html`);
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(500);
await p.screenshot({ path: `${WORK}/promo.png` });
await b.close();
await sharp(`${WORK}/promo.png`).resize(2000, 2588).jpeg({ quality: 86, mozjpeg: true }).toFile(OUT);
console.log('wrote', OUT);
