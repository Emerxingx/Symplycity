// L2 dist audit (HANDOFF §8.8; qa-plan §4–§7): static checks on the built HTML in dist/, no
// browser and no dependencies. Every page in tests/fixtures/urls.json must be built, and every
// built page must be listed there. `npm run preview:smoke` runs this before it starts a server.
//
// KNOWN_GAPS are checks already assigned to an owner: they print as warnings until fixed. Remove
// the entry in the PR that fixes it, and the check becomes an error.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { RETIRED_PHONE } from './retired-phone.mjs';

// Optional first argument: another build folder (the unit test points it at a fixture).
const DIST = process.argv[2] ?? 'dist';
const ORIGIN = 'https://www.symplycity.com';
// Rules whose failures are warnings while an owner closes them (none open now).
const KNOWN_GAPS = new Set([]);

const urls = JSON.parse(readFileSync(process.env.URLS_JSON ?? 'tests/fixtures/urls.json', 'utf8'));
// The business mailing address (C1, Avi: footer only), as lines; [] while unset. Same rule as
// addressLines() in src/lib/site.ts.
const SETTINGS = process.env.SETTINGS_JSON ?? 'src/content/settings/site.json';
const mailingLines = (JSON.parse(readFileSync(SETTINGS, 'utf8')).contact?.mailing_address ?? '')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);
const allowed = readFileSync('security/third-party-origins.txt', 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'));
// The build's target, as deployTarget() decided it: only production robots.txt has a Sitemap line.
// (version.json's context comes from CONTEXT, which local DEPLOY_TARGET builds don't set.)
const production = (() => {
  try {
    return /^Sitemap: /m.test(readFileSync(join(DIST, 'robots.txt'), 'utf8'));
  } catch {
    return false;
  }
})();

let errors = 0;
let warnings = 0;
const TAGLINE = 'Your City. Your Community. Your Story.';

function report(rule, where, msg) {
  if (KNOWN_GAPS.has(rule)) {
    warnings++;
    console.log(`⚠ [${rule}] ${where}: ${msg} (known gap)`);
  } else {
    errors++;
    console.log(`✖ [${rule}] ${where}: ${msg}`);
  }
}

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return htmlFiles(p);
    return p.endsWith('.html') ? [p] : [];
  });
}
const toPath = (file) => {
  const rel = relative(DIST, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
};
// A valueless attribute (the minifier writes alt="" as bare `alt`) reads as the empty string.
const attr = (tag, name) =>
  tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1] ??
  (new RegExp(`\\s${name}(?=[\\s>/])`, 'i').test(tag) ? '' : undefined);
const metaContent = (html, key, val) =>
  [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]).find((t) => attr(t, key) === val);
const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('✖ dist/ is missing. Run `npm run build` first.');
  process.exit(1);
}

const files = htmlFiles(DIST);
const built = new Map(files.map((f) => [toPath(f), f]));
const listed = new Set(urls.pages.map((p) => p.path));
// /<city>/book/ (D22): built for each selling or live city whose publisher has a booking_url. Those
// pages count as listed, and with /book/ they are the only pages that may link to or frame Calendly.
const CITIES_DIR = process.env.CITIES_DIR ?? 'src/content/cities';
const bookingPages = new Set(['/book/']);
for (const f of readdirSync(CITIES_DIR).filter((n) => n.endsWith('.json'))) {
  const c = JSON.parse(readFileSync(join(CITIES_DIR, f), 'utf8'));
  if (c.publisher?.booking_url && (c.status === 'selling' || c.status === 'live')) {
    const path = `/${f.replace(/\.json$/, '')}/book/`;
    bookingPages.add(path);
    listed.add(path);
  }
}
// Pages that are noindex in every build (thanks pages): no canonical or og:url, never in the sitemap.
const noindexOnly = new Set(urls.noindex ?? []);
// Review pages built outside production only (/design-system/): noindex, never in a production dist.
for (const p of urls.devOnly ?? []) if (!production) noindexOnly.add(p);

// SC-HERO-42: the private hero cut lives in public/dev-only and must never reach a production build.
if (production && existsSync(join(DIST, 'dev-only')))
  report('urls', '/dev-only/', 'private review assets (hero cut) are in a production build');

for (const p of [...listed, ...noindexOnly]) {
  if (!built.has(p)) report('urls', p, 'listed in urls.json but not built');
}
for (const p of built.keys()) {
  if (production && (urls.devOnly ?? []).includes(p))
    report('urls', p, 'a dev-only page in a production build');
  else if (p !== '/404.html' && !listed.has(p) && !noindexOnly.has(p))
    report('urls', p, 'built but missing from urls.json');
}

for (const [path, file] of built) {
  if (path === '/404.html') continue;
  const html = readFileSync(file, 'utf8');
  const row = urls.pages.find((r) => r.path === path);
  const body = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '');
  const text = decode(body.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  if (RETIRED_PHONE.test(html))
    report('contact', path, 'the retired corporate phone number is on this page');

  // Structure and accessibility basics.
  if (!/<html\b[^>]*\slang="en-CA"/i.test(html)) report('lang', path, 'missing lang="en-CA"');
  const h1 = (html.match(/<h1\b/gi) ?? []).length;
  if (h1 !== 1) report('h1', path, `${h1} <h1> elements`);
  if ((html.match(/<main\b/gi) ?? []).length !== 1) report('landmarks', path, 'needs one <main>');
  if (!/<footer\b/i.test(html)) report('landmarks', path, 'no <footer>');
  for (const nav of html.matchAll(/<nav\b[^>]*>/gi)) {
    if (!attr(nav[0], 'aria-label')) report('landmarks', path, '<nav> without aria-label');
  }
  if (!/<a\b[^>]*href="#main"/i.test(html) || !/<main\b[^>]*id="main"/i.test(html)) {
    report('skip-link', path, 'no skip link to main#main');
  }
  for (const img of html.matchAll(/<img\b[^>]*>/gi)) {
    const alt = attr(img[0], 'alt');
    if (alt === undefined) report('alt', path, `img without alt: ${img[0].slice(0, 80)}`);
    else if (/\.(jpe?g|png|webp|avif|gif|svg)$/i.test(alt))
      report('alt', path, `filename alt "${alt}"`);
    if (!attr(img[0], 'width') || !attr(img[0], 'height')) {
      report('cls', path, `img without width/height: ${img[0].slice(0, 80)}`);
    }
  }
  for (const f of html.matchAll(/<iframe\b[^>]*>/gi)) {
    if (!attr(f[0], 'title')) report('iframe', path, 'iframe without title');
    // D24: Calendly's frame loads trackers, so it is inserted on the visitor's click, never built in.
    if (/calendly\.com/i.test(attr(f[0], 'src') ?? ''))
      report('calendly-frame', path, 'frames Calendly in the HTML; load it on click (D24)');
  }
  if (/<[a-z]+\b[^>]*\bdata-src="[^"]*calendly\.com/i.test(html) && !bookingPages.has(path))
    report('calendly-link', path, 'Calendly booking frame; only /book/ and /<city>/book/ (D22)');

  // SEO.
  const title = decode(html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? '');
  if (!title) report('title', path, 'no <title>');
  else if (title.length > 60) report('title', path, `title ${title.length} > 60`);
  const desc = metaContent(html, 'name', 'description');
  const d = desc ? decode(attr(desc, 'content') ?? '') : '';
  if (!d) report('description', path, 'no meta description');
  else if (d.length > 155) report('description', path, `description ${d.length} > 155`);
  const canon = html.match(/<link\b[^>]*rel="canonical"[^>]*>/i)?.[0];
  const expected = new URL(path, ORIGIN).toString();
  if (noindexOnly.has(path)) {
    if (canon) report('canonical', path, 'a noindex page has no canonical');
  } else if (!canon || attr(canon, 'href') !== expected) {
    report('canonical', path, `canonical should be ${expected}`);
  }
  for (const [k, v] of [
    ['property', 'og:title'],
    ['property', 'og:description'],
    ['property', 'og:type'],
    ...(noindexOnly.has(path) ? [] : [['property', 'og:url']]),
    ['property', 'og:locale'],
    ['name', 'twitter:card'],
  ]) {
    if (!metaContent(html, k, v)) report('og', path, `missing ${v}`);
  }
  // Link previews (DEF-WEB-4): every page names a preview image that is a built file on this origin,
  // with its size, type and alt text, and the large X card points at the same image.
  const ogImage = attr(metaContent(html, 'property', 'og:image') ?? '', 'content');
  if (!ogImage) report('og-image', path, 'missing og:image');
  else if (!ogImage.startsWith(`${ORIGIN}/`))
    report('og-image', path, `og:image must be absolute on ${ORIGIN}: ${ogImage}`);
  else if (!existsSync(join(DIST, new URL(ogImage).pathname)))
    report('og-image', path, `og:image is not a built file: ${ogImage}`);
  for (const p of ['og:image:width', 'og:image:height', 'og:image:type', 'og:image:alt']) {
    if (!attr(metaContent(html, 'property', p) ?? '', 'content'))
      report('og-image', path, `missing ${p}`);
  }
  if (attr(metaContent(html, 'name', 'twitter:card') ?? '', 'content') !== 'summary_large_image')
    report('og-image', path, 'twitter:card must be summary_large_image');
  if (ogImage && attr(metaContent(html, 'name', 'twitter:image') ?? '', 'content') !== ogImage)
    report('og-image', path, 'twitter:image must match og:image');
  const robots = metaContent(html, 'name', 'robots');
  const noindex = !!robots && /noindex/.test(attr(robots, 'content') ?? '');
  if (production && row?.indexable && noindex) report('robots', path, 'noindex in production');
  if (!production && !noindex) report('robots', path, 'non-production page without noindex');
  if (noindexOnly.has(path) && !noindex) report('robots', path, 'must be noindex in every build');

  // The mailing address is in every page's footer once it is set, exactly as set; never before.
  const address = html.match(/<address\b[^>]*class="mailing-address"[^>]*>([\s\S]*?)<\/address>/i);
  if (!mailingLines.length) {
    if (address) report('address', path, 'a mailing address is shown, but none is set');
  } else if (!address) {
    report('address', path, 'the mailing address is set but missing from the footer');
  } else {
    const shown = decode(address[1].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (shown.join('|') !== mailingLines.join('|'))
      report('address', path, `the footer address differs from the setting: ${shown.join(', ')}`);
  }

  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  if (ld.length !== 1) report('json-ld', path, `${ld.length} JSON-LD blocks (want 1)`);
  for (const [, json] of ld) {
    let doc;
    try {
      doc = JSON.parse(json);
    } catch (e) {
      report('json-ld', path, `does not parse: ${e.message}`);
      continue;
    }
    if (!Array.isArray(doc['@graph'])) report('json-ld', path, 'no @graph array');
    if (/"(FAQPage|HowTo|NewsArticle)"/.test(json))
      report('json-ld', path, 'FAQPage/HowTo/NewsArticle');
    if (/"(price|priceSpecification|aggregateRating)"/.test(json))
      report('json-ld', path, 'price or rating');
    for (const [, id] of json.matchAll(/"@id":"([^"]+)"/g)) {
      if (!id.startsWith(`${ORIGIN}/`)) report('json-ld', path, `unstable @id ${id}`);
    }
  }

  // Brand (directive §1, BRAND-GUIDELINES §4): the tagline as its own display line (a block whose whole
  // text is the tagline, or a .lede ending with it) shows each initial Y of "Your" in the brand red,
  // which TaglineText.astro does by wrapping the letter. Quoted inside a sentence it stays one colour.
  for (const el of body.matchAll(
    /<(p|h[1-6]|div|li|figcaption|blockquote)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
  )) {
    const said = decode(el[3].replace(/<[^>]+>/g, ''))
      .replace(/\s+/g, ' ')
      .trim();
    const display = said === TAGLINE || (/\blede\b/.test(el[2]) && said.endsWith(` ${TAGLINE}`));
    if (display && /(^|>)[^<]*\bYour (City|Community|Story)\b/.test(el[3]))
      report('tagline', path, 'display tagline without the red Ys; use TaglineText.astro');
  }
  // The wrapped letter must join its word: a space after it would read "Y our" on screen.
  if (/class="[^"]*\btagline-y\b[^"]*"[^>]*>Y<\/span>\s/.test(body))
    report('tagline', path, 'a space after the red Y ("Y our")');

  // Brand (Avi, Dec 16): every "y" of SymplyCity is red in headings, so a heading that names it has
  // each of those letters wrapped by BrandText.astro, three per mention.
  // Per occurrence and per position: every SymplyCity in a heading is either "S●mpl●Cit●" (BrandText.astro, all three ys) or "S●mplyCity" (BrandY.astro, the
  // lockup signature: only the first y), where ● is a wrapped y. A misplaced wrap, a stray wrapped y elsewhere or a name left plain fails.
  for (const h of body.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const marked = h[2]
      .replace(/<span\b[^>]*\bclass="[^"]*\bbrand-y\b[^"]*"[^>]*>y<\/span>/g, '\u0001')
      .replace(/<[^>]+>/g, '');
    // eslint-disable-next-line no-control-regex -- the pattern deliberately matches control characters
    const said = decode(marked.replace(/\u0001/g, 'y'));
    const names = said.split('SymplyCity').length - 1;
    if (names === 0) continue;
    // eslint-disable-next-line no-control-regex -- the pattern deliberately matches control characters
    const good = (marked.match(/S\u0001mpl\u0001Cit\u0001|S\u0001mplyCity/g) ?? []).length;
    // eslint-disable-next-line no-control-regex -- the pattern deliberately matches control characters
    const stray = (marked.match(/\u0001/g) ?? []).length;
    const accounted =
      // eslint-disable-next-line no-control-regex -- the pattern deliberately matches control characters
      (marked.match(/S\u0001mpl\u0001Cit\u0001/g) ?? []).length * 3 +
      // eslint-disable-next-line no-control-regex -- the pattern deliberately matches control characters
      (marked.match(/S\u0001mplyCity/g) ?? []).length;
    if (good < names || stray > accounted)
      report(
        'brand-y',
        path,
        `<${h[1]}> "${said.trim()}" without the red ys in the right places; use BrandText.astro or BrandY.astro`,
      );
  }

  // Owner wording rules (Dec 17): public text names British Columbia and Canada only (never the United
  // States, "USA" or ZIP codes) and makes no "first edition" or "the first community we serve" claims.
  {
    const visible = decode(
      body.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '),
    );
    const meta = decode(metaContent(html, 'name', 'description') ?? '');
    for (const [re, what] of [
      [/\bUnited States\b|\bUSA\b|\bU\.S\.A?\b/, 'names the United States'],
      [/\bZIP\b/, 'mentions ZIP codes'],
      [/\bfirst (edition|issue)\b/i, 'claims a "first edition"'],
      [/\bthe first (community|city|title|magazine)\b/i, 'claims "the first" community or title'],
    ]) {
      const hit = (visible + ' ' + meta).match(re);
      if (hit) report('wording', path, `${what}: "${hit[0]}"`);
    }
  }

  // Security and markup hygiene.
  for (const s of html.matchAll(/<script\b[^>]*>/gi)) {
    if (attr(s[0], 'type') !== 'application/ld+json' && !attr(s[0], 'src')) {
      report('inline-script', path, 'inline <script>');
    }
  }
  if (/\son[a-z]+\s*=/i.test(html.replace(/<script\b[\s\S]*?<\/script>/gi, ''))) {
    report('inline-script', path, 'on* event handler attribute');
  }
  for (const tag of html.matchAll(/<(script|iframe|img|link|source|form)\b[^>]*>/gi)) {
    const url = attr(tag[0], 'src') ?? attr(tag[0], 'href') ?? attr(tag[0], 'action');
    if (
      url &&
      // Absolute and protocol-relative URLs both load from another origin. Browsers read \ as /,
      // so //host, \\host, /\host and \/host are all protocol-relative.
      /^(https?:)?[\\/]{2}/i.test(url) &&
      !(tag[1].toLowerCase() === 'link' && /rel="canonical"/i.test(tag[0]))
    ) {
      if (!allowed.includes(new URL(url, ORIGIN).origin))
        report('third-party', path, `${tag[1]} → ${url}`);
    }
  }
  for (const a of html.matchAll(/<a\b[^>]*>/gi)) {
    const href = attr(a[0], 'href');
    if (href === undefined || href === '' || href === '#')
      report('links', path, `empty link ${a[0]}`);
    else if (/^javascript:/i.test(href)) report('links', path, `javascript: link`);
    else if (/calendly\.com/i.test(href) && !bookingPages.has(path)) {
      report('calendly-link', path, `links to ${href}; use /book/ (Appendix H)`);
    } else if (href.startsWith('/')) {
      const target = href.split('#')[0];
      if (!built.has(target) && !existsSync(join(DIST, target))) {
        report('links', path, `broken internal link ${href}`);
      } else if (!/\.[a-z0-9]+$/i.test(target) && !target.endsWith('/')) {
        report('links', path, `no trailing slash ${href}`);
      }
    } else if (RETIRED_PHONE.test(href)) {
      report('contact', path, `retired corporate phone number in a link: ${href}`);
    } else if (/^mailto:/i.test(href) && /[?&]body=/i.test(href)) {
      report('contact', path, 'mailto with a body');
    }
  }

  // Policy wording (Appendix H, G5).
  if (/\bNews\b/.test(text)) report('wording', path, '"News" (use "Stories")');
  if (/\$\s?\d/.test(text))
    report('prices', path, `price text "${text.match(/.{0,30}\$\s?\d.{0,20}/)?.[0]}"`);
  for (const re of [/\[TO CONFIRM\]/i, /\bTBD\b/, /\bTODO\b/, /lorem ipsum/i, /\bXXX\b/]) {
    if (re.test(text)) report('placeholder', path, `placeholder ${re}`);
  }
  for (const re of [
    /valued at/i,
    /regular price/i,
    /\bimpressions\b/i,
    /guarantee/i,
    /Trusted Advisor/,
    /Hometown Expert/,
  ]) {
    if (re.test(text)) report('claims', path, `banned wording ${re}`);
  }
}

// 404 page and machine files.
if (!built.has('/404.html')) report('404-page', '/404.html', 'no 404 page in dist');
if (production) {
  if (!existsSync(join(DIST, 'sitemap.xml'))) {
    report('sitemap', '/sitemap.xml', 'missing in production');
  } else {
    const xml = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    for (const row of urls.pages) {
      const loc = new URL(row.path, ORIGIN).toString();
      if (row.indexable && !locs.includes(loc)) report('sitemap', loc, 'indexable, not in sitemap');
      if (!row.indexable && locs.includes(loc)) report('sitemap', loc, 'noindex page in sitemap');
    }
    for (const p of noindexOnly) {
      const loc = new URL(p, ORIGIN).toString();
      if (locs.includes(loc)) report('sitemap', loc, 'noindex page in sitemap');
    }
    for (const p of bookingPages) {
      const loc = new URL(p, ORIGIN).toString();
      if (!locs.includes(loc)) report('sitemap', loc, 'booking page, not in sitemap');
    }
  }
} else if (existsSync(join(DIST, 'sitemap.xml'))) {
  report('sitemap', '/sitemap.xml', 'sitemap outside production');
}
// Phase 1 ships no client JS, except the lead form's progressive enhancement (D7 rev., D20): these
// same-origin files, each at most 2 kB, loaded only by the advertise and contact pages.
const CLIENT_JS = new Map([
  ['js/lead-form.js', /^\/(([a-z0-9-]+\/)?advertise|contact)\/$/],
  // Enquiry forms (Dec 18): error summary, focus, pending and duplicate-submit handling.
  ['js/phone-mask.js', /^\/(([a-z0-9-]+\/)?advertise|contact|become-a-publisher)\/$/],
  ['js/enquiry-form.js', /^\/(contact|become-a-publisher)\/$/],
  ['js/lead-thanks.js', /^\/(([a-z0-9-]+\/)?advertise|contact)\/thanks\/$/],
  ['js/book.js', /^\/([a-z0-9-]+\/)?book\/$/],
  // Owner directive (supplementary §04-05, Dec 2026): hero video, magazine rail and digital reader.
  // Same-origin, no third-party code, no analytics; larger cap (6 kB) than the lead form's. Architect
  // to confirm this widening of the phase-1 rule before the production release.
  ['js/hero-video.js', /^\/(design-concepts\/[a-d]\/)?$/],
  ['js/rail.js', /^\/(design-concepts\/([a-d]\/)?)?$/],
  // The moving photo bands on Home and About (owner, Dec 22): starts, rests and registers their CSS sequences.
  ['js/moving-photos.js', /^\/(about\/)?$/],
  ['js/reader.js', /^\/(read|design-concepts\/reader)\/$/],
  // Share bar (Dec 17 social directive): Copy link and device Share, same-origin, no tracking.
  ['js/share.js', /^\/(maple-meadows|albion-life\/\d{4}-\d{2})\/$/],
  // Primary navigation dropdowns (owner directive SC-NAV-01, Dec 18): one open at a time, Escape, outside click. Same-origin, every page.
  ['js/nav.js', /^\//],
  // Masthead hide on scroll down, reveal on up (SC-NAV-43): same-origin, every page, no storage.
  ['js/header-hide.js', /^\//],
  // Script-capable flag in <head> (SC-NAV-28): one line, so the closed menu never flashes open.
  ['js/js-flag.js', /^\//],
  // Site search (Dec 17): filters /search-index.json in the browser, only on /search/.
  ['js/search.js', /^\/search\/$/],
]);
// rail.js carries the marquee experiment (Dec 17, owner): 12 kB until the owner decides whether it ships.
const CAP = new Map([
  ['js/hero-video.js', 6144],
  ['js/nav.js', 6144], // menu toggle, secondary panels, compact state and the Pause motion utility (SC-NAV-28, SC-HOME-10)
  ['js/header-hide.js', 3072],
  ['js/js-flag.js', 256],
  ['js/rail.js', 13312], // marquee plus drift plus motion-utility wiring (SC-HOME-10)
  ['js/reader.js', 6144],
  ['js/share.js', 2048],
  ['js/phone-mask.js', 3072], // shared (___) ___-____ phone mask with caret and deletion handling (SC-FORM-15)
  ['js/enquiry-form.js', 3072], // plus opening the optional-details disclosure before focusing a field (SC-FORM-13)
  ['js/lead-form.js', 3584], // plus revalidation of flagged fields (SC-LEAD-RECOVERY-12) and opening the message disclosure (SC-FORM-13)
  ['js/search.js', 4096], // plus unique results, contextual links and an outage recovery path (SC-SEARCH-12)
]);
// The development-only portal sandbox ships an Astro-bundled script; its pages never reach production.
const PROTOTYPE_JS = /^_astro\/ProofSandbox\.astro_astro_type_script/;
const js =
  files.length &&
  readdirSync(DIST, { recursive: true })
    .map((f) => String(f).split(sep).join('/'))
    .filter((f) => f.endsWith('.js'));
const extra = js ? js.filter((f) => !CLIENT_JS.has(f) && !PROTOTYPE_JS.test(f)) : [];
if (extra.length)
  report('js', 'dist', `client JS shipped: ${extra.join(', ')} (phase 1 is zero JS)`);
for (const f of js || []) {
  const size = statSync(join(DIST, f)).size;
  const cap = CAP.get(f) ?? 2048;
  if (CLIENT_JS.has(f) && size > cap)
    report('js', f, `${size} bytes (the cap is ${cap / 1024} kB)`);
}
for (const [path, file] of built) {
  for (const s of readFileSync(file, 'utf8').matchAll(/<script\b[^>]*\ssrc="\/([^"]+)"/gi)) {
    const allowed = CLIENT_JS.get(s[1]);
    if (allowed && !allowed.test(path)) report('js', path, `${s[1]} outside its pages`);
  }
}
// Magazine PDFs (SC-ED-PDF-01): a file in public/ is public the moment it is deployed, whatever its edition record says.
// So no PDF may reach the public output unless the owner has listed its address in src/data/approved-pdfs.json.
const approvedPdfs = JSON.parse(
  readFileSync(process.env.APPROVED_PDFS_JSON ?? 'src/data/approved-pdfs.json', 'utf8'),
).approved;
for (const f of readdirSync(DIST, { recursive: true }).map((x) => String(x).split(sep).join('/')))
  if (/\.pdf$/i.test(f) && !approvedPdfs.includes(`/${f}`))
    report(
      'pdf',
      `/${f}`,
      'a PDF in the public output that is not on the approved release list (src/data/approved-pdfs.json)',
    );
const maps = readdirSync(DIST, { recursive: true }).filter((f) => String(f).endsWith('.map'));
if (maps.length) report('hygiene', 'dist', `source maps: ${maps.join(', ')}`);

console.log(
  `${errors ? '✖' : '✔'} dist audit: ${built.size} HTML files, ${errors} errors, ${warnings} known-gap warnings (${production ? 'production' : 'non-production'} build)`,
);
process.exit(errors ? 1 : 0);
