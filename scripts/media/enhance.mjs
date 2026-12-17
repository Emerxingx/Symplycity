// Non-destructive photo editing (docs/design/MEDIA-PRODUCTION-STANDARDS.md): masters stay untouched in a
// folder outside the repo; this writes the web derivative into src/assets/stock-preview/ and logs what it
// measured and changed in docs/media/processing-log.json. Only measured faults are corrected:
//   - black point: lifts a hazy black (1st percentile above 12) to about 4
//   - white point: pulls a dull highlight (99th percentile below 205) toward 226
//   - shadow lift: gamma 1.12 when the mean is below the class limit
//   - saturation: eased 5% when above the class ceiling
//   - sharpening: mild, after resizing, amount set by class
// Colour cast is measured and logged but never "corrected": sky, water and snow are legitimately blue.
// An image with nothing to fix is just resized and re-encoded once from the master.
//   node scripts/media/enhance.mjs <masters-dir> [--only name,name]
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { photoStats } from './photo-stats.mjs';

/** Decides the edit from measured statistics. Pure, so the tests can pin it. */
export function plan(stats, cls) {
  const steps = [];
  let bp = 0;
  let wp = 255;
  if (stats.p1 > 12) {
    bp = Math.min(stats.p1 - 4, 30);
    steps.push(`black point ${bp}`);
  }
  if (stats.p99 < 205) {
    wp = Math.round(Math.min(255, stats.p99 + (226 - stats.p99) * 0.7));
    steps.push(`white point ${wp}`);
  }
  const gamma = stats.mean < cls.shadowLiftBelowMean ? 1.12 : 1;
  if (gamma !== 1) steps.push(`shadow lift gamma ${gamma}`);
  const sat = stats.sat > cls.maxSat ? 0.95 : 1;
  if (sat !== 1) steps.push('saturation -5%');
  return { bp, wp, gamma, sat, sharpen: cls.sharpen, steps };
}

if (process.argv[1]?.endsWith('enhance.mjs')) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      only: { type: 'string' },
      photos: { type: 'string' },
      out: { type: 'string', default: 'src/assets/stock-preview' },
      source: { type: 'string', default: 'media-masters (outside the repo, not edited)' },
    },
  });
  const dir = positionals[0];
  if (!dir) throw new Error('usage: enhance.mjs <masters-dir> [--only a,b]');
  const treat = JSON.parse(readFileSync('scripts/media/photo-treatments.json', 'utf8'));
  // --photos <json>: another photo list ({photos:{name:class}, crops:{...}}) using the same classes.
  if (values.photos) Object.assign(treat, JSON.parse(readFileSync(values.photos, 'utf8')));
  const LOG = 'docs/media/processing-log.json';
  const log = JSON.parse(readFileSync(LOG, 'utf8').trim() || '{}');
  const only = values.only?.split(',');
  for (const [name, clsName] of Object.entries(treat.photos)) {
    if (only && !only.includes(name)) continue;
    const master = `${dir}/${name}.jpg`;
    const before = await photoStats(master);
    const p = plan(before, treat.classes[clsName]);
    const a = 255 / (p.wp - p.bp);
    const render = async (crop, out) => {
      let img = sharp(master, { failOn: 'error' }).rotate();
      if (crop) {
        const { width, height } = await sharp(master).rotate().metadata();
        const [rw, rh] = crop.ratio;
        const w = Math.min(width, Math.round((height * rw) / rh));
        const h = Math.min(height, Math.round((width * rh) / rw));
        const left = Math.min(width - w, Math.max(0, Math.round(crop.x * width - w / 2)));
        const top = Math.min(height - h, Math.max(0, Math.round(crop.y * height - h / 2)));
        img = img.extract({ left, top, width: w, height: h });
      }
      img = img
        .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .toColourspace('srgb');
      if (p.bp || p.wp !== 255) img = img.linear(a, -p.bp * a);
      if (p.gamma !== 1) img = img.gamma(p.gamma);
      if (p.sat !== 1) img = img.modulate({ saturation: p.sat });
      return img
        .sharpen({ sigma: p.sharpen, m1: 0.6, m2: 1 })
        .jpeg({ quality: 86, mozjpeg: true })
        .toFile(out);
    };
    const out = `${values.out}/${name}.jpg`;
    const info = await render(null, out);
    for (const crop of treat.crops?.[name] ?? []) {
      const o = `${values.out}/${crop.name}.jpg`;
      const ci = await render(crop, o);
      log[crop.name] = {
        cropOf: name,
        crop: { ratio: crop.ratio.join(':'), x: crop.x, y: crop.y },
        output: { width: ci.width, height: ci.height, bytes: ci.size },
        steps: p.steps,
        date: '2026-12-16',
      };
      console.log(
        crop.name.padEnd(30),
        `${ci.width}x${ci.height}`,
        `${Math.round(ci.size / 1024)} KB`,
      );
    }
    const after = await photoStats(out);
    log[name] = {
      class: clsName,
      master: values.source,
      steps: p.steps.length ? p.steps : ['none needed; resized and encoded once'],
      sharpen: p.sharpen,
      before,
      after,
      output: { width: info.width, height: info.height, bytes: info.size },
      date: '2026-12-16',
    };
    console.log(
      name.padEnd(30),
      p.steps.join('; ') || 'resize only',
      `${Math.round(info.size / 1024)} KB`,
    );
  }
  writeFileSync(LOG, `${JSON.stringify(log, null, 1)}\n`);
}
