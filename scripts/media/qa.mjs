// Static media QA over the built site (docs/design/MEDIA-PRODUCTION-STANDARDS.md §QA): every <img> and
// <video> in dist/ is checked for alt text, intrinsic size, existing files, a duplicate on the same page,
// and the delivered size of its WebP at the width it really loads against the starting budget for its kind. Browser-measured
// checks (upscaling, distortion) are in scripts/design/layout-audit.mjs. Errors exit 1; budget overruns
// are listed as warnings with their numbers because the budgets are starting targets, not law.
//   npm run build && node scripts/media/qa.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
/** KB budgets for the ~1200 px WebP, by kind (directive §40). */
export const BUDGET_KB = { hero: 500, large: 350, feature: 250, card: 150, cover: 200, thumb: 60 };

/** The budget kind of one picture, from how it is placed. */
export function kindOf({ priority = false, className = '', src = '' }) {
  if (priority) return 'hero';
  if (/hc-story-img|pg-card/.test(className)) return 'card';
  if (/hc-feature-img|hc-panel-img/.test(className)) return 'feature';
  if (/cover/.test(src)) return 'cover';
  return 'large';
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
  );
}
// A minified empty attribute (`alt`, from alt="") is a present, empty value.
const attr = (tag, name) =>
  tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ??
  (new RegExp(`\\s${name}(?=[\\s/>])`).test(tag.replace(/"[^"]*"/g, '""')) ? '' : undefined);
const onDisk = (url) =>
  existsSync(join(DIST, decodeURIComponent(url.split('?')[0]).replace(/^\//, '')));
const kb = (url) => Math.round(statSync(join(DIST, url.replace(/^\//, ''))).size / 1024);

/** The width each kind of picture really loads on a typical screen (what the budget is measured at). */
export const TARGET_PX = {
  hero: 1600,
  large: 1200,
  feature: 800,
  card: 800,
  cover: 800,
  thumb: 480,
};

/**
 * Bounded exceptions (SC-Q-BUDGET, answered Dec 18): two WebP fallback derivatives may exceed their budget at the approved
 * quality, up to a growth ceiling in bytes (independently measured 422,322 and 308,516, plus 1%). Their AVIF, which current
 * browsers download, is inside budget and is printed beside the WebP. Anything else over budget, or either of these growing past
 * its ceiling, is an error.
 */
export const BUDGET_EXCEPTIONS = {
  'pitt-meadows-autumn-trees': 427000,
  'maple-meadows-2027-annual-promo-cover': 312000,
};

/** The WebP (or other format) among a picture's sources closest to `target` px wide. */
function webpNear(picture, target, type = 'webp') {
  const m = picture.match(new RegExp(`<source[^>]*type="image\\/${type}"[^>]*srcset="([^"]+)"`));
  if (!m) return undefined;
  const cands = m[1].split(',').map((c) => c.trim().split(/\s+/));
  cands.sort((a, b) => Math.abs(parseInt(a[1]) - target) - Math.abs(parseInt(b[1]) - target));
  return cands[0][0];
}

if (process.argv[1]?.endsWith('qa.mjs')) {
  const errors = [];
  const warnings = [];
  let images = 0;
  for (const file of walk(DIST)) {
    const page = file.slice(DIST.length).replace(/\\/g, '/');
    const html = readFileSync(file, 'utf8');
    const seen = new Map();
    for (const m of html.matchAll(/(<picture[^>]*>[\s\S]*?<\/picture>|<img[^>]*>)/g)) {
      const block = m[1];
      const img = block.match(/<img[^>]*>/)?.[0];
      if (
        !img ||
        (m[1].startsWith('<img') && html.slice(m.index - 20, m.index).includes('<picture'))
      )
        continue;
      const src = attr(img, 'src') ?? '';
      if (/\.svg$/.test(src) || src.startsWith('data:')) continue;
      images++;
      const where = `${page} ${src.split('/').pop()}`;
      if (attr(img, 'alt') === undefined) errors.push(`${where}: no alt attribute`);
      if (!attr(img, 'width') || !attr(img, 'height'))
        errors.push(`${where}: no width and height (layout shift)`);
      if (src && !onDisk(src)) errors.push(`${where}: file missing from dist`);
      const base = src.replace(/\.[A-Za-z0-9_-]{6,}(_[A-Za-z0-9_-]+)?\.(jpg|png)$/, '');
      if (seen.has(base)) warnings.push(`${where}: same photo used twice on this page`);
      seen.set(base, true);
      const kind = kindOf({
        priority: attr(img, 'fetchpriority') === 'high',
        className: attr(block.slice(0, block.indexOf('>') + 1), 'class') ?? '',
        src,
      });
      const w = webpNear(block, TARGET_PX[kind]);
      const av = webpNear(block, TARGET_PX[kind], 'avif');
      if (w && onDisk(w)) {
        const avifKb = av && onDisk(av) ? ` (AVIF ${kb(av)} KB)` : '';
        const over = `${where}: WebP ${kb(w)} KB${avifKb} at ~${TARGET_PX[kind]} px exceeds the ${kind} budget of ${BUDGET_KB[kind]} KB`;
        if (kb(w) > BUDGET_KB[kind]) {
          const ceiling = BUDGET_EXCEPTIONS[base.split('/').pop()];
          if (ceiling === undefined) errors.push(over);
          else if (statSync(join(DIST, w.replace(/^\//, ''))).size > ceiling)
            errors.push(`${over}; grew past its bounded-exception ceiling of ${ceiling} bytes`);
          else warnings.push(`${over}; bounded exception (WebP fallback only)`);
        }
      }
    }
    for (const v of html.matchAll(/<video[^>]*>/g)) {
      const poster = attr(v[0], 'poster');
      // The hero layers its still <picture> under the video and fades the video in once it plays.
      const stillBelow = /<picture[\s\S]{0,6000}$/.test(
        html.slice(Math.max(0, v.index - 6000), v.index),
      );
      if (!poster && !stillBelow)
        errors.push(`${page}: <video> without a poster or a still image under it`);
      else if (poster && !onDisk(poster)) errors.push(`${page}: video poster missing: ${poster}`);
    }
  }
  console.log(
    `media QA: ${images} images checked, ${errors.length} errors, ${warnings.length} budget or duplicate warnings`,
  );
  for (const w of [...new Set(warnings)]) console.log(`  warn  ${w}`);
  for (const e of [...new Set(errors)]) console.log(`  ERROR ${e}`);
  process.exit(errors.length ? 1 : 0);
}
