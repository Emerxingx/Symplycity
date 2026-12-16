// DEV-ONLY placeholder art (supplementary directive §02/§04): abstract tonal landscapes and typographic
// cover mock-ups, each stamped "DEV PLACEHOLDER". They are not photographs, show no people and no real
// place, and are NOT approved for publication. src/lib/placeholder.ts fails a production build that
// uses them. Replace each file with a cleared photo of the same name pattern (docs/media/REPLACEMENT-REGISTER.md).
// Usage: node scripts/media/dev-placeholders.mjs
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const OUT = 'src/assets/dev-placeholder';
mkdirSync(OUT, { recursive: true });

const TONES = {
  warm: ['#e9e4de', '#cfc7bd', '#a69d92', '#6f675e', '#3a3530'],
  cool: ['#e3e6e8', '#c5ccd0', '#97a1a7', '#5f6a70', '#2e363a'],
  ink: ['#d9d9d9', '#a8a8a8', '#6f6f6f', '#333333', '#0a0a0a'],
  sand: ['#efe8dc', '#d9cdb8', '#b5a58a', '#7a6c55', '#3b342a'],
};

function hills(w, h, tone, seed) {
  const [sky, a, b, c, d] = TONES[tone];
  const wave = (base, amp, k, phase) => {
    let p = `M0 ${h} L0 ${h * base}`;
    for (let x = 0; x <= w; x += w / 40) {
      const y = h * base + Math.sin((x / w) * k + phase + seed) * h * amp;
      p += ` L${x.toFixed(0)} ${y.toFixed(0)}`;
    }
    return `${p} L${w} ${h} Z`;
  };
  const fs = Math.round(Math.min(w, h) * 0.022);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <circle cx="${w * (0.25 + (seed % 3) * 0.2)}" cy="${h * 0.28}" r="${Math.min(w, h) * 0.07}" fill="#ffffff" opacity="0.55"/>
  <path d="${wave(0.55, 0.07, 5, 0.3)}" fill="${b}" opacity="0.85"/>
  <path d="${wave(0.68, 0.06, 7, 1.6)}" fill="${c}" opacity="0.9"/>
  <path d="${wave(0.82, 0.04, 9, 2.8)}" fill="${d}"/>
  <rect x="${fs}" y="${fs}" width="${fs * 13}" height="${fs * 2.2}" fill="#000" opacity="0.7"/>
  <text x="${fs * 1.6}" y="${fs * 2.5}" font-family="Arial, sans-serif" font-size="${fs}" font-weight="700" fill="#fff" letter-spacing="1">DEV PLACEHOLDER</text>
</svg>`;
}

function cover(w, h, name, sub, date, tone) {
  const [sky, , b, c] = TONES[tone];
  const fs = Math.round(w * 0.022);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="${sky}"/>
  <rect y="${h * 0.52}" width="${w}" height="${h * 0.48}" fill="${b}"/>
  <path d="M0 ${h * 0.7} Q ${w * 0.3} ${h * 0.55} ${w * 0.6} ${h * 0.68} T ${w} ${h * 0.6} L${w} ${h} L0 ${h} Z" fill="${c}"/>
  <rect x="${w * 0.07}" y="${h * 0.06}" width="${w * 0.86}" height="${h * 0.003}" fill="#000"/>
  <text x="${w * 0.07}" y="${h * 0.15}" font-family="Georgia, serif" font-size="${w * 0.12}" fill="#000">${name}</text>
  <text x="${w * 0.07}" y="${h * 0.2}" font-family="Arial, sans-serif" font-size="${w * 0.035}" fill="#333" letter-spacing="3">${sub.toUpperCase()}</text>
  <text x="${w * 0.07}" y="${h * 0.93}" font-family="Arial, sans-serif" font-size="${w * 0.04}" fill="#fff" letter-spacing="3">${date.toUpperCase()}</text>
  <rect x="${fs}" y="${h - fs * 3.4}" width="${fs * 13}" height="${fs * 2.2}" fill="#000" opacity="0.7" transform="translate(${w * 0.55} 0)"/>
  <text x="${fs * 1.6 + w * 0.55}" y="${h - fs * 1.9}" font-family="Arial, sans-serif" font-size="${fs}" font-weight="700" fill="#fff" letter-spacing="1">DEV PLACEHOLDER</text>
</svg>`;
}

const jobs = [
  ['dev-ph-hero-16x9.jpg', hills(2400, 1350, 'warm', 1)],
  ['dev-ph-hero-4x5.jpg', hills(1200, 1500, 'warm', 1)],
  ['dev-ph-band-21x9.jpg', hills(2400, 1030, 'cool', 2)],
  ['dev-ph-band-maple-meadows-21x9.jpg', hills(2400, 1030, 'warm', 12)],
  ['dev-ph-band-about-21x9.jpg', hills(2400, 1030, 'ink', 13)],
  ['dev-ph-band-advertise-21x9.jpg', hills(2400, 1030, 'sand', 14)],
  ['dev-ph-band-contact-21x9.jpg', hills(2400, 1030, 'cool', 15)],
  ['dev-ph-band-albion-life-21x9.jpg', hills(2400, 1030, 'warm', 16)],
  ['dev-ph-story-lead-3x2.jpg', hills(1600, 1067, 'sand', 3)],
  ['dev-ph-story-a-3x2.jpg', hills(1200, 800, 'cool', 4)],
  ['dev-ph-story-b-3x2.jpg', hills(1200, 800, 'warm', 5)],
  ['dev-ph-story-c-3x2.jpg', hills(1200, 800, 'ink', 6)],
  ['dev-ph-story-d-3x2.jpg', hills(1200, 800, 'sand', 7)],
  ['dev-ph-panel-readers-4x5.jpg', hills(1200, 1500, 'sand', 8)],
  ['dev-ph-panel-business-4x5.jpg', hills(1200, 1500, 'ink', 9)],
  ['dev-ph-panel-publishers-4x5.jpg', hills(1200, 1500, 'cool', 10)],
  ['dev-ph-feature-split-4x5.jpg', hills(1200, 1500, 'warm', 11)],
  [
    'dev-ph-cover-maple-meadows-2701.jpg',
    cover(1200, 1600, 'SymplyCity', 'Maple Meadows', 'January 2027', 'warm'),
  ],
  [
    'dev-ph-cover-albion-life-2611.jpg',
    cover(1200, 1600, 'Albion Life', 'Albion and Kanaka Creek', 'November 2026', 'cool'),
  ],
  [
    'dev-ph-cover-albion-life-2610.jpg',
    cover(1200, 1600, 'Albion Life', 'Albion and Kanaka Creek', 'October 2026', 'sand'),
  ],
];
function page(w, h, n, tone) {
  const [sky, , b, c, d] = TONES[tone];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#fff"/>
  <rect x="${w * 0.08}" y="${h * 0.06}" width="${w * 0.84}" height="${h * 0.004}" fill="#000"/>
  <text x="${w * 0.08}" y="${h * 0.13}" font-family="Georgia, serif" font-size="${w * 0.07}" fill="#000">Page ${n}</text>
  <rect x="${w * 0.08}" y="${h * 0.18}" width="${w * 0.84}" height="${h * 0.36}" fill="${sky}"/>
  <path d="M${w * 0.08} ${h * 0.54} L${w * 0.08} ${h * 0.42} Q ${w * 0.35} ${h * 0.3} ${w * 0.6} ${h * 0.42} T ${w * 0.92} ${h * 0.38} L${w * 0.92} ${h * 0.54} Z" fill="${c}"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${w * 0.08}" y="${h * (0.6 + i * 0.03)}" width="${w * (0.84 - (i % 3) * 0.12)}" height="${h * 0.012}" fill="${i % 2 ? b : d}" opacity="0.5"/>`).join('')}
  <rect x="${w * 0.08}" y="${h * 0.93}" width="${w * 0.34}" height="${h * 0.035}" fill="#000" opacity="0.7"/>
  <text x="${w * 0.1}" y="${h * 0.955}" font-family="Arial, sans-serif" font-size="${w * 0.022}" font-weight="700" fill="#fff" letter-spacing="1">DEV PLACEHOLDER</text>
</svg>`;
}
for (let n = 1; n <= 8; n++)
  jobs.push([
    `dev-ph-page-${String(n).padStart(2, '0')}.jpg`,
    page(1200, 1600, n, ['warm', 'cool', 'sand', 'ink'][n % 4]),
  ]);

for (const [file, svg] of jobs) {
  await sharp(Buffer.from(svg)).jpeg({ quality: 82, mozjpeg: true }).toFile(`${OUT}/${file}`);
  console.log(file);
}
