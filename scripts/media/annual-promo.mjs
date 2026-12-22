/* global document */
// Promotional cover for the Maple Meadows 2027 Annual City Edition (owner directive Dec 17). It is clearly a
// coming-soon promotion, not the published cover. Photo: the owner's own Pitt Meadows autumn trees (master kept
// outside the repo), cropped to the 17:22 cover ratio and lightly corrected; the badge uses the approved Under One Roof lockup, reverse artwork on a TRANSPARENT ground, centred on the cover (SC-AGENT-RAIL-01; never an opaque badge). Type is rendered with the site fonts in a headless browser, then written as a JPG.
// Run from the repo root: node scripts/media/annual-promo.mjs
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MASTER =
  'C:/dev/symplycity-planning/media-library/masters-selected/pitt-meadows-autumn-trees.jpg';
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
const seal = resolve('src/assets/brand/symplycity-under-one-roof-reverse.svg').replace(/\\/g, '/');
const base = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Serif;src:url('file:///${fonts}/source-serif-4-latin-wght-normal.woff2');font-weight:200 900}
@font-face{font-family:Serif;font-style:italic;src:url('file:///${fonts}/source-serif-4-latin-wght-italic.woff2');font-weight:200 900}
@font-face{font-family:Sans;src:url('file:///${fonts}/dm-sans-latin-wght-normal.woff2');font-weight:100 1000}
*{box-sizing:border-box;margin:0}
body{width:850px;height:1100px;position:relative;overflow:hidden;background:url('file:///${WORK}/photo.jpg') center/cover;font-family:Sans;color:#fff}
.grade{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#0000 55%,#0004 100%),linear-gradient(#ffb04a14,#0000 50%)}
.top{position:absolute;inset:0 0 auto 0;height:380px;background:linear-gradient(#000a,#0000)}
.bottom{position:absolute;inset:auto 0 0 0;height:470px;background:linear-gradient(#0000,#000c 72%)}
.badge{position:absolute;background:none;color:#fff;display:inline-flex;align-items:center;justify-content:center;gap:14px;padding:0;text-shadow:0 2px 14px #000b}
.badge img{width:76px;height:76px}
.name{font:700 37px/1 Serif;letter-spacing:-.01em}.name i{font-style:normal;color:#5ad4dd}
.tag{font:500 15.5px/1.2 Sans;margin-top:4px}
.mast{position:absolute;font:italic 300 124px/1 Serif;text-shadow:0 3px 26px #000a}
.geo{position:absolute;font:600 17px Sans;letter-spacing:.32em;text-transform:uppercase;text-shadow:0 2px 12px #000b}
.k{font:600 19px Sans;letter-spacing:.3em;text-transform:uppercase;text-shadow:0 2px 14px #000b}
.y{font:300 124px/1.05 Serif;text-shadow:0 2px 18px #000b}
.soon{position:absolute;background:#bc0000;color:#fff;font:700 27px Sans;letter-spacing:.34em;padding:15px 34px 15px 44px;text-transform:uppercase}
.center{left:0;right:0;text-align:center}
</style><div class="grade"></div><div class="top"></div><div class="bottom"></div>`;
const variants = {
  a: `<div class="badge" style="top:44px;left:50%;transform:translateX(calc(-50% - 1.9px))"><img src="file:///${seal}"><div><div class="name">S<i>y</i>mplyCity</div><div class="tag">Your City. Your Community. Your Story.</div></div></div>
<div class="mast center" style="top:166px;font-size:100px">Maple Meadows</div><div class="geo center" style="top:290px">Maple Ridge &amp; Pitt Meadows</div>
<div class="center" style="position:absolute;bottom:138px"><div class="k">Annual City Edition</div><div class="y">2027</div></div>
<div class="soon" style="bottom:52px;left:50%;transform:translateX(-50%)">Coming soon</div>`,
  b: `<div class="badge" style="top:44px;left:50%;transform:translateX(calc(-50% - 1.9px))"><img src="file:///${seal}"><div><div class="name">S<i>y</i>mplyCity</div><div class="tag">Your City. Your Community. Your Story.</div></div></div>
<div class="soon" style="top:56px;right:0;padding:14px 30px 14px 38px;font-size:20px">Coming soon</div>
<div style="position:absolute;left:56px;bottom:60px"><div class="geo" style="position:static;margin-bottom:8px;color:#fff">Maple Ridge &amp; Pitt Meadows</div><div class="mast" style="position:static;font-size:104px">Maple Meadows</div><div style="display:flex;align-items:baseline;gap:22px;margin-top:6px"><div class="y" style="font-size:76px">2027</div><div class="k">Annual City Edition</div></div></div>`,
  c: `<div style="position:absolute;inset:26px;border:1.5px solid #fffc"></div>
<div class="mast center" style="top:96px;font-size:100px">Maple Meadows</div><div class="geo center" style="top:222px">Maple Ridge &amp; Pitt Meadows</div>
<div class="badge" style="bottom:210px;left:50%;transform:translateX(calc(-50% - 1.9px))"><img src="file:///${seal}"><div><div class="name">S<i>y</i>mplyCity</div><div class="tag">Your City. Your Community. Your Story.</div></div></div>
<div class="center" style="position:absolute;bottom:92px"><div class="k">Annual City Edition: 2027</div></div>
<div class="soon" style="bottom:26px;left:26px;right:26px;text-align:center;padding:14px 0 14px 0.34em">Coming soon</div>`,
};
const pick = process.argv[2];
const render = async (key) => {
  const html = base + variants[key];
  writeFileSync(`${WORK}/promo-${key}.html`, html);
  const b = await chromium.launch({ channel: 'msedge' });
  const p = await b.newPage({ viewport: { width: 850, height: 1100 }, deviceScaleFactor: 3 });
  await p.goto(`file:///${WORK}/promo-${key}.html`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${WORK}/promo-${key}.png` });
  await b.close();
};
for (const k of Object.keys(variants)) await render(k);
// The chosen variation (default a) becomes the delivered artwork; all three stay in the working folder.
await sharp(`${WORK}/promo-${pick ?? 'a'}.png`)
  .resize(2000, 2588)
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(OUT);
console.log('wrote', OUT, 'variation', pick ?? 'a');
