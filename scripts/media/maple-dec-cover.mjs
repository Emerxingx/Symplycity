/* global document */
// December Maple Meadows website cover with the approved Under One Roof lockup (SC-RAIL-DEC-LAYERS).
// Input: PNG from scripts/media/maple-dec-strip-legacy.py (layered print PDF with the legacy red seal and SYMPLYCITY wordmark removed).
// SC-RAIL-DEC-FINISH: a subtle full-width top shade (rgba(0,0,0,.35) fading to 0 by 15% of the height; no box, no badge) lifts the white/teal mark over the pale sky.
// The lockup (scaled .78 so it clears DECEMBER EDITION) is the same reverse artwork, teal first y, TRANSPARENT ground, same top offset and centring as annual-promo.mjs; no opaque badge.
//   node scripts/media/maple-dec-cover.mjs <trim.png>
import { chromium } from 'playwright';
import sharp from 'sharp';
import { resolve } from 'node:path';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const input = process.argv[2];
if (!input) throw new Error('usage: maple-dec-cover.mjs <trim.png>');
const OUT = 'src/assets/magazine-preview/maple-meadows-2026-12-cover.jpg';
const fonts = resolve('src/assets/fonts').replace(/\\/g, '/');
const seal = resolve('src/assets/brand/symplycity-under-one-roof-reverse.svg').replace(/\\/g, '/');
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Serif;src:url('file:///${fonts}/source-serif-4-latin-wght-normal.woff2');font-weight:200 900}
@font-face{font-family:Sans;src:url('file:///${fonts}/dm-sans-latin-wght-normal.woff2');font-weight:100 1000}
*{box-sizing:border-box;margin:0}html,body{background:transparent}
body{width:850px;height:1100px;position:relative;overflow:hidden;font-family:Sans;color:#fff}
.shade{position:absolute;left:0;top:0;width:850px;height:165px;background:linear-gradient(to bottom,rgba(0,0,0,.35),rgba(0,0,0,0))}
.badge{position:absolute;background:none;color:#fff;display:inline-flex;align-items:center;justify-content:center;gap:14px;padding:0;text-shadow:0 2px 14px #000b}
.badge img{width:76px;height:76px}
.name{font:700 37px/1 Serif;letter-spacing:-.01em}.name i{font-style:normal;color:#5ad4dd}
.tag{font:500 15.5px/1.2 Sans;margin-top:4px}
</style><div class="shade"></div><div class="badge" style="top:44px;left:50%;transform:translateX(calc(-50% - 1.9px)) scale(.78);transform-origin:50% 0"><img src="file:///${seal}"><div><div class="name">S<i>y</i>mplyCity</div><div class="tag">Your City. Your Community. Your Story.</div></div></div>`;
const dir = mkdtempSync(`${tmpdir()}/maple-dec-`);
writeFileSync(`${dir}/l.html`, html);
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 850, height: 1100 }, deviceScaleFactor: 3 });
await p.goto(`file:///${dir}/l.html`);
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(500);
await p.screenshot({ path: `${dir}/l.png`, omitBackground: true });
await b.close();
const photo = await sharp(input).resize(2550, 3300, { fit: 'fill' }).toBuffer();
const merged = await sharp(photo)
  .composite([{ input: `${dir}/l.png`, left: 0, top: 0 }])
  .png()
  .toBuffer();
await sharp(merged)
  .resize(2000, 2588)
  .toColourspace('srgb')
  .jpeg({ quality: 90, mozjpeg: true })
  .toFile(OUT);
console.log('wrote', OUT);
