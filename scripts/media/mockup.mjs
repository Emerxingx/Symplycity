// Publication mockup from the owner's cover artwork: three covers, fanned, soft restrained shadows, on the
// site's light grey ground. The covers themselves are placed unmodified (resized only); nothing is redrawn.
//   node scripts/media/mockup.mjs
import sharp from 'sharp';

const W = 1800;
const H = 1200;
const dir = 'src/assets/magazine-preview';
const covers = [
  { file: 'albion-life-2026-10-cover.jpg', x: 330, y: 220, h: 780, rot: -7 },
  { file: 'albion-life-2026-11-cover.jpg', x: 1000, y: 200, h: 780, rot: 6 },
  { file: 'maple-meadows-2026-12-cover.jpg', x: 660, y: 170, h: 900, rot: 0 },
];

const layers = [];
for (const c of covers) {
  const base = await sharp(`${dir}/${c.file}`).resize({ height: c.h }).png().toBuffer();
  const meta = await sharp(base).metadata();
  const shadow = await sharp({
    create: {
      width: meta.width,
      height: meta.height,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0.35 },
    },
  })
    .extend({
      top: 60,
      bottom: 60,
      left: 60,
      right: 60,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .blur(22)
    .png()
    .toBuffer();
  const rotate = (b) =>
    sharp(b)
      .rotate(c.rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
  const [s, p] = await Promise.all([rotate(shadow), rotate(base)]);
  const sm = await sharp(s).metadata();
  const pm = await sharp(p).metadata();
  layers.push({
    input: s,
    left: Math.round(c.x - (sm.width - pm.width) / 2 + 12),
    top: Math.round(c.y - (sm.height - pm.height) / 2 + 22),
  });
  layers.push({ input: p, left: c.x, top: c.y });
}
await sharp({ create: { width: W, height: H, channels: 3, background: '#f4f4f4' } })
  .composite(layers)
  .toColourspace('srgb')
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile(`${dir}/mockup-three-covers.jpg`);
console.log('mockup-three-covers.jpg written');
