// Measures a photo the way an editor reads a histogram: luminance, clipping, spread, colour cast and
// saturation, on a 640 px copy. The editing script uses these numbers to decide what (if anything) to fix.
import sharp from 'sharp';

export async function photoStats(input) {
  const { data, info } = await sharp(input)
    .rotate()
    .resize({ width: 640, withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const hist = new Uint32Array(256);
  let r = 0;
  let g = 0;
  let b = 0;
  let sat = 0;
  for (let i = 0; i < data.length; i += 3) {
    const R = data[i];
    const G = data[i + 1];
    const B = data[i + 2];
    r += R;
    g += G;
    b += B;
    hist[Math.round(0.2126 * R + 0.7152 * G + 0.0722 * B)]++;
    const mx = Math.max(R, G, B);
    sat += mx ? (mx - Math.min(R, G, B)) / mx : 0;
  }
  const pct = (p) => {
    let acc = 0;
    for (let v = 0; v < 256; v++) if ((acc += hist[v]) / n >= p) return v;
    return 255;
  };
  const mean = hist.reduce((s, c, v) => s + c * v, 0) / n / 255;
  const clipLow = hist.slice(0, 4).reduce((s, c) => s + c, 0) / n;
  const clipHigh = hist.slice(252).reduce((s, c) => s + c, 0) / n;
  const grey = (r + g + b) / 3 / n;
  return {
    mean: +mean.toFixed(3),
    p1: pct(0.01),
    p99: pct(0.99),
    clipLow: +clipLow.toFixed(4),
    clipHigh: +clipHigh.toFixed(4),
    sat: +(sat / n).toFixed(3),
    cast: {
      r: +(r / n / grey).toFixed(3),
      g: +(g / n / grey).toFixed(3),
      b: +(b / n / grey).toFixed(3),
    },
  };
}
