/* global document */
// Promotional cover for the Langley 2027 Annual City Edition (owner directive SC-LANGLEY-16, Dec 18). Same approved annual
// layout as the Maple Meadows promo (scripts/media/annual-promo.mjs, variation a): seal badge, masthead, geo line, "Annual City
// Edition 2027" and the red Coming soon band. It is a coming-soon promotion, never a published cover.
// Photo: the owner's own IMG_1400.HEIC (iPhone, 2026-12-18, Langley), master kept outside the repo and never written. Steps:
//   1. redact what identifies a private person or names a business: six licence plates and the readable shop signs (blur, listed below)
//   2. measured natural correction only (scripts/media/enhance.mjs plan(): black point, white point, shadow lift, saturation)
//   3. crop the PHOTO to the 17:22 cover ratio (the finished cover is never cropped), resize, then lay the artwork over it
// GPS and EXIF are not carried: sharp drops all metadata unless asked. Run from the repo root:
//   node scripts/media/annual-promo-langley.mjs
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { plan } from './enhance.mjs';
import { photoStats } from './photo-stats.mjs';

const MASTER = 'C:/dev/symplycity-planning/media-library/working-langley/img_1400.jpg'; // decoded once from IMG_1400.HEIC (kept beside the HEIC)
const WORK = 'C:/dev/symplycity-planning/media-library/working-langley';
const OUT = 'src/assets/promo/langley-2027-annual-promo-cover.jpg';
mkdirSync(WORK, { recursive: true });

// [x, y, width, height, sigma] in master pixels (4284 x 5712). Plates: blur strong enough that no character survives.
const REDACT = [
  [300, 4140, 170, 135, 9], // black Honda plate, front left
  [1112, 3955, 95, 100, 8], // white Acura plate
  [1265, 3845, 75, 80, 7], // white 4Runner plate
  [3095, 3780, 70, 70, 7], // grey Nissan plate
  [3255, 3795, 90, 85, 8], // blue RAV4 plate
  [4075, 4230, 185, 175, 10], // white Toyota plate, front right
  [290, 2400, 195, 385, 16], // BLISS THAI SPA banner
  [180, 3255, 190, 135, 14], // BLISS Thai Spa shop sign
  [360, 3220, 245, 125, 14], // SUPPLEMENT KING awning
  [640, 3270, 180, 115, 14], // SUPPLEMENT KING awning
  [765, 3345, 135, 105, 12], // SUPPLEMENT KING hanging sign
  [3930, 2510, 220, 400, 16], // HERMAN MENS WEAR banner
  [3565, 3300, 170, 90, 12], // shop sign behind the tree
  [3290, 3365, 150, 95, 10], // physio and wellness sign
  [1080, 3395, 150, 70, 9], // sales centre sign
];
const meta = await sharp(MASTER).metadata();
const regions = [];
for (const [x, y, w, h, s] of REDACT)
  regions.push({
    input: await sharp(MASTER).extract({ left: x, top: y, width: w, height: h }).blur(s).toBuffer(),
    left: x,
    top: y,
  });
await sharp(MASTER).composite(regions).png().toFile(`${WORK}/redacted.png`);

// Measured correction on the redacted master (same rules the site's other photographs use).
const treat = JSON.parse(readFileSync('scripts/media/photo-treatments.json', 'utf8'));
const before = await photoStats(`${WORK}/redacted.png`);
const p = plan(before, treat.classes.landscape);
const a = 255 / (p.wp - p.bp);

const h = Math.round((meta.width * 22) / 17); // photo is 0.75 wide, the cover 0.773: trim a little height, equal top and bottom
const top = Math.round((meta.height - h) / 2);
let img = sharp(`${WORK}/redacted.png`)
  .extract({ left: 0, top, width: meta.width, height: h })
  .resize(2550, 3300)
  .toColourspace('srgb');
if (p.bp || p.wp !== 255) img = img.linear(a, -p.bp * a);
if (p.gamma !== 1) img = img.gamma(p.gamma);
if (p.sat !== 1) img = img.modulate({ saturation: p.sat });
await img
  .sharpen({ sigma: p.sharpen, m1: 0.6, m2: 1 })
  .jpeg({ quality: 93 })
  .toFile(`${WORK}/photo-langley.jpg`);
const after = await photoStats(`${WORK}/photo-langley.jpg`);
writeFileSync(
  `${WORK}/langley-measure.json`,
  JSON.stringify({ steps: p.steps, before, after, crop: { top, height: h } }, null, 1),
);

const fonts = resolve('src/assets/fonts').replace(/\\/g, '/');
const seal = resolve('src/assets/brand/symplycity-seal.svg').replace(/\\/g, '/');
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Serif;src:url('file:///${fonts}/source-serif-4-latin-wght-normal.woff2');font-weight:200 900}
@font-face{font-family:Serif;font-style:italic;src:url('file:///${fonts}/source-serif-4-latin-wght-italic.woff2');font-weight:200 900}
@font-face{font-family:Sans;src:url('file:///${fonts}/dm-sans-latin-wght-normal.woff2');font-weight:100 1000}
*{box-sizing:border-box;margin:0}
body{width:850px;height:1100px;position:relative;overflow:hidden;background:url('file:///${WORK}/photo-langley.jpg') center/cover;font-family:Sans;color:#fff}
.grade{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#0000 55%,#0004 100%)}
.top{position:absolute;inset:0 0 auto 0;height:470px;background:linear-gradient(#000c,#000b 66%,#0000)}
.bottom{position:absolute;inset:auto 0 0 0;height:470px;background:linear-gradient(#0000,#000c 72%)}
.badge{position:absolute;background:#fff;color:#000;display:flex;align-items:center;gap:14px;padding:12px 26px 12px 14px;border-radius:70px;box-shadow:0 6px 26px #0006}
.badge img{width:76px;height:76px}
.name{font:700 37px/1 Serif;letter-spacing:-.01em}.name i,.tag i{font-style:normal;color:#bc0000}
.tag{font:500 15.5px/1.2 Sans;margin-top:4px}
.mast{position:absolute;font:italic 300 124px/1 Serif;text-shadow:0 3px 26px #000a}
.geo{position:absolute;font:600 17px Sans;letter-spacing:.32em;text-transform:uppercase;text-shadow:0 2px 12px #000b}
.k{font:600 19px Sans;letter-spacing:.3em;text-transform:uppercase;text-shadow:0 2px 14px #000b}
.y{font:300 124px/1.05 Serif;text-shadow:0 2px 18px #000b}
.soon{position:absolute;background:#bc0000;color:#fff;font:700 27px Sans;letter-spacing:.34em;padding:15px 34px 15px 44px;text-transform:uppercase}
.center{left:0;right:0;text-align:center}
</style><div class="grade"></div><div class="top"></div><div class="bottom"></div>
<div class="badge" style="top:44px;left:50%;transform:translateX(-50%)"><img src="file:///${seal}"><div><div class="name">S<i>y</i>mpl<i>y</i>Cit<i>y</i></div><div class="tag"><i>Y</i>our City. <i>Y</i>our Community. <i>Y</i>our Story.</div></div></div>
<div class="mast center" style="top:166px;font-size:118px">Langley</div><div class="geo center" style="top:302px">Langley, BC</div>
<div class="center" style="position:absolute;bottom:138px"><div class="k">Annual City Edition</div><div class="y">2027</div></div>
<div class="soon" style="bottom:52px;left:50%;transform:translateX(-50%)">Coming soon</div>`;
writeFileSync(`${WORK}/promo-langley.html`, html);
const b = await chromium.launch({ channel: 'msedge' });
const pg = await b.newPage({ viewport: { width: 850, height: 1100 }, deviceScaleFactor: 3 });
await pg.goto(`file:///${WORK}/promo-langley.html`);
await pg.evaluate(() => document.fonts.ready);
await pg.waitForTimeout(500);
await pg.screenshot({ path: `${WORK}/promo-langley.png` });
await b.close();
await sharp(`${WORK}/promo-langley.png`)
  .resize(2000, 2588)
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(OUT);
console.log('wrote', OUT, 'steps:', p.steps.join('; ') || 'none');
