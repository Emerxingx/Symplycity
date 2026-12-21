// Generates the site icons from the approved Under One Roof mark (src/assets/brand/symplycity-under-one-roof.svg).
// The mark sits on a white tile so its navy half stays readable on light and dark browser chrome. No tagline in a tiny icon.
// Run: node scripts/brand-icons.mjs   (writes public/favicon.svg, favicon-16/32, favicon.ico, apple-touch-icon, android-chrome, maskable)
import fs from 'node:fs';
import sharp from 'sharp';
const mark = fs.readFileSync('src/assets/brand/symplycity-under-one-roof.svg', 'utf8');
const paths = [...mark.matchAll(/<path[^>]*\/>/g)].map((m) => m[0]).join('');
// tile: rounded square (any purpose) or full-bleed (maskable); mark scaled into the given fraction of the tile
const svg = (full, scale, title) => {
  const o = (100 - 100 * scale) / 2;
  const bg = full
    ? '<rect width="100" height="100" fill="#fff"/>'
    : '<rect width="100" height="100" rx="22" fill="#fff"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="32" height="32" role="img" aria-label="${title}"><title>${title}</title>${bg}<g transform="translate(${o} ${o}) scale(${scale})">${paths}</g></svg>`;
};
const any = svg(false, 0.78, 'SymplyCity');
fs.writeFileSync('public/favicon.svg', any);
const png = (s, size, out) =>
  sharp(Buffer.from(s), { density: 600 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(out);
await png(any, 16, 'public/favicon-16x16.png');
await png(any, 32, 'public/favicon-32x32.png');
await png(svg(true, 0.62, 'SymplyCity'), 180, 'public/apple-touch-icon.png');
await png(any, 192, 'public/android-chrome-192x192.png');
await png(any, 512, 'public/android-chrome-512x512.png');
await png(svg(true, 0.6, 'SymplyCity'), 192, 'public/maskable-icon-192x192.png');
await png(svg(true, 0.6, 'SymplyCity'), 512, 'public/maskable-icon-512x512.png');
// favicon.ico: PNG-compressed entries at 16, 32 and 48
const sizes = [16, 32, 48];
const bufs = await Promise.all(
  sizes.map((n) => sharp(Buffer.from(any), { density: 600 }).resize(n, n).png().toBuffer()),
);
const head = Buffer.alloc(6);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let off = 6 + 16 * sizes.length;
const dir = [];
sizes.forEach((n, i) => {
  const e = Buffer.alloc(16);
  e[0] = n;
  e[1] = n;
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(bufs[i].length, 8);
  e.writeUInt32LE(off, 12);
  off += bufs[i].length;
  dir.push(e);
});
fs.writeFileSync('public/favicon.ico', Buffer.concat([head, ...dir, ...bufs]));
console.log('icons written');
