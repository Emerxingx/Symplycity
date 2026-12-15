// Policy gates G1–G9 (HANDOFF §8.4, architect §4.3). They read raw content so a broken file still
// fails with its gate's name, not just a schema error. Each gate has a broken fixture in tests/fixtures/gates.
import { liveOffers } from '../lib/derive';
import { findFreeLink } from '../lib/blocks';
import noindexAllowedJson from './noindex-allowed.json';

export type Gate = 'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6' | 'G7' | 'G8' | 'G9' | 'SCHEMA';
export interface Violation {
  gate: Gate;
  where: string;
  message: string;
  severity: 'error' | 'warn';
}
/* eslint-disable @typescript-eslint/no-explicit-any -- gates inspect raw, unvalidated content */
export interface Entry {
  id: string;
  file: string;
  data: any;
}
export const COLLECTIONS = [
  'settings',
  'cities',
  'ad-positions',
  'rate-cards',
  'categories',
  'team',
  'links',
  'advertisers',
  'profiles',
  'stories',
  'offers',
  'events',
  'pages',
  'banners',
] as const;
export type Collection = (typeof COLLECTIONS)[number];
export type Snapshot = Record<Collection, Entry[]> & { files: { file: string; text: string }[] };
export interface GateEnv {
  context: string; // Netlify CONTEXT: production | deploy-preview | branch-deploy | local
  symplyNow?: string;
  today: string; // YYYY-MM-DD from now()
}

type Report = (gate: Gate, where: string, message: string, severity?: 'error' | 'warn') => void;

// --- G1 Consent ------------------------------------------------------------------------------
function g1(s: Snapshot, report: Report) {
  const profiles = new Map(s.profiles.map((p) => [p.id, p]));
  for (const story of s.stories.filter((x) => x.data?.status === 'published')) {
    for (const ref of story.data.featured ?? []) {
      const p = profiles.get(ref)?.data;
      if (!p) report('G1', story.file, `featured profile "${ref}" does not exist`);
      else if (p.release?.status === 'withdrawn')
        continue; // the story is taken down (410), not failed
      else if (p.release?.status !== 'signed')
        report('G1', story.file, `"${ref}" has no signed release`);
      else if (!p.release.scope?.includes('web'))
        report('G1', story.file, `"${ref}" release does not cover web`);
      if (p?.minors_present && p.guardian_consent?.status !== 'signed')
        report('G1', story.file, `"${ref}" shows minors without signed guardian consent`);
    }
  }
}

// --- G2 Paid label ---------------------------------------------------------------------------
function g2(s: Snapshot, report: Report) {
  for (const { file, data } of s.stories) {
    const paid = data?.paid ?? {};
    if ('label' in (data ?? {}) || 'label' in paid)
      report('G2', file, 'free-text label; the label is derived from paid.status');
    if (['cover', 'centre'].includes(data?.kind) && paid.status === 'partner-content')
      report('G2', file, `a ${data.kind} story can never be partner content`);
    if ((paid.status === 'partner-content') !== (data?.kind === 'partner'))
      report('G2', file, 'partner content must be kind "partner" (served only under /partner/)');
    if (paid.status && paid.status !== 'none' && !paid.sponsor)
      report('G2', file, 'paid story without a sponsor');
    if (paid.status === 'paid-package' && !paid.disclosure)
      report('G2', file, 'paid package without a disclosure line');
  }
}

// --- G3 No home address ----------------------------------------------------------------------
const ADDRESS_KEY = /^(address|street|postal_?code|postcode|zip|phone|email|home_\w+)$/i;
const STREET =
  /\b\d{1,6}\s+(?:[a-z0-9]+\s+){1,4}(?:road|rd|street|st|avenue|ave|drive|dr|crescent|cres|way|place|pl|lane|ln|court|ct|boulevard|blvd|highway|hwy|trail|close|terrace)\b/i;
const BC_POSTAL = /\bV\d[A-Z][ -]?\d[A-Z]\d\b/i;

function walk(value: any, visit: (key: string, v: any) => void, key = '') {
  visit(key, value);
  if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) walk(v, visit, Array.isArray(value) ? key : k);
}
function g3(s: Snapshot, report: Report) {
  const scan = (entries: Entry[], severity: 'error' | 'warn') => {
    for (const { file, data } of entries)
      walk(data, (key, v) => {
        if (severity === 'error' && ADDRESS_KEY.test(key))
          report('G3', file, `field "${key}" can hold an address`);
        if (typeof v === 'string' && (STREET.test(v) || BC_POSTAL.test(v)))
          report('G3', file, `address-like text: "${v.slice(0, 60)}"`, severity);
      });
  };
  scan([...s.profiles, ...s.events], 'error');
  scan([...s.stories, ...s.pages, ...s.banners], 'warn');
}

// --- G4 Alt text -----------------------------------------------------------------------------
const FILENAME = /\.(jpe?g|png|gif|webp|avif|svg|heic)$|^(img|dsc|pxl)[_-]?\d+/i;
function g4(s: Snapshot, report: Report) {
  for (const c of COLLECTIONS)
    for (const { file, data } of s[c])
      walk(data, (_k, v) => {
        if (!v || typeof v !== 'object' || !('alt' in v) || v.decorative === true) return;
        const alt = String(v.alt ?? '').trim();
        if (alt.length < 5 || FILENAME.test(alt))
          report('G4', file, `alt text "${alt}" is too short or a filename`);
      });
}

// --- G5 Rates and placeholders -----------------------------------------------------------------
const PLACEHOLDER = [
  /\[\s*to\s+confirm\s*\]/i,
  /\[TBC\]/i,
  /\bTBD\b/,
  /\bTODO\b/,
  /\bXXX\b/,
  /\blorem\b/i,
  /\[[A-Z][A-Z ]{2,}\]/, // bracketed all-caps such as [CITY NAME]
];
// Hard rule 6: no struck-through prices, "$NNN value" claims or impression/reach counts on a page.
const MONEY = String.raw`\$\s?\d[\d,]*(?:\.\d{2})?`;
const BANNED_CLAIM = [
  new RegExp(String.raw`<(s|del|strike)\b[^>]*>[^<]{0,40}${MONEY}`, 'i'),
  new RegExp(String.raw`line-through[^>]*>[^<]{0,40}${MONEY}`, 'i'),
  new RegExp(String.raw`${MONEY}\s+value\b|\bvalued\s+at\s+${MONEY}`, 'i'),
  /\d[\d,.]*\s*(?:k\b|\+)?\s*(?:monthly\s+)?(?:impressions|reach)\b/i,
  /\b(?:impressions|reach(?:es)?\s+(?:of|over|up\s+to))\s*:?\s*\d[\d,]{2,}/i,
];
export function findBannedClaim(text: string): string | undefined {
  for (const re of BANNED_CLAIM) {
    const m = re.exec(text);
    if (m) return m[0];
  }
}
/** "$1,290" or "$1290" (optionally ".00") for one rate-card amount, not part of a longer number. */
function amountPattern(amount: number): RegExp {
  const digits = String(Math.trunc(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ',?');
  return new RegExp(String.raw`\$\s?${digits}(?:\.\d{2})?(?![\d,])`);
}
/** Decision B1: rate-card prices never appear on the site; the first rate amount found, if any. */
export function findRatePrice(text: string, amounts: number[]): string | undefined {
  for (const a of amounts) {
    const m = amountPattern(a).exec(text);
    if (m) return m[0];
  }
}
export function findPlaceholder(text: string): string | undefined {
  for (const re of PLACEHOLDER) {
    const m = re.exec(text);
    if (m) return m[0];
  }
}
/** Every positive rate-card amount, confirmed or not: none may appear on the site (decision B1). */
function rateAmounts(s: Snapshot): number[] {
  return [
    ...new Set(
      s['rate-cards'].flatMap((c) =>
        (c.data?.prices ?? [])
          .map((p: { amount?: unknown }) => p.amount)
          .filter((a: unknown): a is number => typeof a === 'number' && a > 0),
      ),
    ),
  ];
}
function g5(s: Snapshot, report: Report) {
  for (const { file, text } of s.files) {
    const hit = findPlaceholder(text);
    if (hit) report('G5', file, `placeholder "${hit}" in content`);
  }
  // CMS-edited copy (pages, banners) fails before it renders, not only in dist.
  const amounts = rateAmounts(s);
  for (const { file, data } of [...s.pages, ...s.banners]) {
    const text = JSON.stringify(data);
    const claim = findBannedClaim(text);
    if (claim) report('G5', file, `banned price or reach claim "${claim}"`);
    const rate = findRatePrice(text, amounts);
    if (rate) report('G5', file, `rate-card price "${rate}" (decision B1: "Ask us")`);
  }
  const published = s['rate-cards'].filter((c) => c.data?.status === 'published');
  for (const { file, data } of s['rate-cards']) {
    for (const key of ['lead_offer', 'from_price'])
      if (data && key in data) report('G5', file, `"${key}" is derived, never typed`);
    if (data?.status !== 'published') continue;
    for (const p of data.prices ?? [])
      if (p.confirmed && typeof p.amount !== 'number')
        report('G5', file, `${p.position}/${p.months}: confirmed without an amount`);
  }
  for (const [i, a] of published.entries())
    for (const b of published.slice(i + 1)) {
      if (a.data.city !== b.data.city) continue;
      const end = (c: Entry) => c.data.effective_to ?? '9999-12-31';
      if (a.data.effective_from <= end(b) && b.data.effective_from <= end(a))
        report('G5', b.file, `effective dates overlap ${a.file}`);
    }
}

// --- G6 Offers ---------------------------------------------------------------------------------
function g6(s: Snapshot, report: Report) {
  for (const { file, data } of s.offers) {
    if (data?.status === 'published' && !data.confirmed_in_writing_on)
      report('G6', file, 'published offer not confirmed in writing');
    if (data?.valid_to < data?.valid_from) report('G6', file, 'valid_to is before valid_from');
  }
}

// --- G7 Link register --------------------------------------------------------------------------
const CODE = /^[a-z]{2,4}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UTM_SOURCE = new Set(
  'instagram facebook youtube linkedin google-business newsletter sales-email postcard print-monthly print-annual venue-poster chamber partner-share'.split(
    ' ',
  ),
);
const UTM_MEDIUM = new Set('social paid-social email qr vanity-url referral video'.split(' '));
export const LINK_HOSTS = new Set(['www.youtube.com', 'youtube.com', 'youtu.be', 'calendly.com']);

function g7(s: Snapshot, report: Report) {
  const hosts = new Set(LINK_HOSTS);
  for (const a of s.advertisers)
    if (URL.canParse(a.data?.website)) hosts.add(new URL(a.data.website).host);
  const seen = new Map<string, string>();
  for (const { file, data } of s.links)
    for (const link of data?.links ?? []) {
      const code = String(link.code);
      const where = `${file} ${code}`;
      if (!CODE.test(code)) report('G7', where, 'code does not match {city}-{piece}-{slot}');
      if (seen.has(code)) report('G7', where, `duplicate code (also in ${seen.get(code)})`);
      seen.set(code, file);
      const d = link.destination ?? {};
      const target = String(d.type === 'internal' ? d.path : d.url);
      if (target.includes('?')) report('G7', where, 'destination carries a query string');
      if (d.type === 'internal' && (!target.startsWith('/') || target.startsWith('//')))
        report('G7', where, 'internal destination must be a site path');
      if (d.type === 'external') {
        let url: URL | undefined;
        try {
          url = new URL(target);
        } catch {
          report('G7', where, 'external destination is not a URL');
        }
        if (url && (url.protocol !== 'https:' || !hosts.has(url.host)))
          report('G7', where, `host ${url.host} is not allow-listed HTTPS`);
      }
      const utm = link.utm ?? {};
      if (!UTM_SOURCE.has(utm.source))
        report('G7', where, `utm source "${utm.source}" is not in the convention`);
      if (!UTM_MEDIUM.has(utm.medium))
        report('G7', where, `utm medium "${utm.medium}" is not in the convention`);
      if (!/^[a-z0-9-]+$/.test(String(utm.campaign)))
        report('G7', where, 'utm campaign must be lowercase a-z0-9-');
      if (link.status === 'retired' && !link.retired_to)
        report('G7', where, 'retired code without retired_to');
    }
  for (const { file, data } of s.links)
    for (const link of data?.links ?? [])
      if (link.retired_to && !seen.has(link.retired_to))
        report(
          'G7',
          `${file} ${link.code}`,
          `retired_to "${link.retired_to}" is not a registered code`,
        );
}

// --- CMS pages and banners: folders, link codes, image credits (ADR-0004 §7) ------------------
// R1 blocks hold no person or sponsor references; R2 adds those checks with the blocks that need them.
function targets(value: any): any[] {
  const out: any[] = [];
  walk(value, (_k, v) => {
    if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.kind === 'string') out.push(v);
  });
  return out;
}
function gPages(s: Snapshot, report: Report) {
  const codes = new Set(s.links.flatMap((l) => (l.data?.links ?? []).map((x: any) => x.code)));
  const cities = new Set(s.cities.map((c) => c.id));
  for (const { file, data } of [...s.pages, ...s.banners]) {
    // The schema refuses these too; the gate names the rule (G7) and also covers hand-edited files.
    walk(data, (_k, v) => {
      const why = typeof v === 'string' ? findFreeLink(v) : undefined;
      if (why) report('G7', file, `off-site link in text: ${why}`);
    });
    walk(data, (k, v) => {
      if (k === 'city' && typeof v === 'string' && v !== 'site' && !cities.has(v))
        report('SCHEMA', file, `city "${v}" does not exist`);
    });
    const folder = file.split('/')[1];
    if (file.startsWith('pages/') && data?.city !== folder)
      report('SCHEMA', file, `city "${data?.city}" does not match its folder "${folder}"`);
    for (const t of targets(data))
      if (t.kind === 'link' && !codes.has(t.code))
        report('G7', file, `link code "${t.code}" is not in the register`);
    walk(data, (_k, v) => {
      if (v && typeof v === 'object' && typeof v.src === 'string' && !v.decorative && !v.credit)
        report('G4', file, `image "${v.src}" has no credit`, 'warn');
    });
  }
}

// --- City routing (decision D20): who gets an advertiser's lead -----------------------------------
/** Free-mail domains: a publisher's lead inbox should be a business address, not a personal one. */
const FREE_MAIL =
  /@(?:gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|mac|aol|proton(?:mail)?|gmx|shaw|telus)\./i;
function gCities(s: Snapshot, report: Report) {
  // Every postal code has at most one home city. A city's prefix may not equal another city's
  // prefix or sit inside it (98101 inside 981), so the routing table never has to choose: there is
  // no longest-prefix-wins rule to get wrong. One city's own prefixes are checked by its schema.
  const claimed: { code: string; id: string }[] = [];
  for (const { id, file, data } of s.cities) {
    for (const p of data?.service_area?.postal_prefixes ?? []) {
      const code = String(p).toUpperCase();
      const clash = claimed.find(
        (c) => c.id !== id && (code.startsWith(c.code) || c.code.startsWith(code)),
      );
      if (clash)
        report(
          'SCHEMA',
          file,
          clash.code === code
            ? `postal prefix ${code} is already served by ${clash.id}: a lead would have two homes`
            : `postal prefix ${code} overlaps ${clash.code}, served by ${clash.id}: a lead would have two homes`,
        );
    }
    for (const p of data?.service_area?.postal_prefixes ?? [])
      claimed.push({ code: String(p).toUpperCase(), id });
    const pub = data?.publisher;
    if (!pub) continue;
    let url: URL | undefined;
    try {
      url = new URL(String(pub.booking_url));
    } catch {
      /* the schema reports it */
    }
    // The /book/ page frames the booking page, and the CSP frames Calendly only.
    if (url && (url.protocol !== 'https:' || url.host !== 'calendly.com' || url.search))
      report(
        'G7',
        file,
        `booking_url must be an https://calendly.com/ page without a query (got ${url.host})`,
      );
    if (FREE_MAIL.test(String(pub.lead_email ?? '')))
      report(
        'G3',
        file,
        `lead_email ${pub.lead_email} looks personal: use a business inbox`,
        'warn',
      );
  }
}

// --- G8 Contrast -------------------------------------------------------------------------------
const HEX = /^#[0-9a-f]{6}$/i;
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
const NEEDS = { text: 4.5, 'large-text': 3, focus: 3 } as const;
function g8(s: Snapshot, report: Report) {
  for (const { file, data } of s.cities) {
    const cw = data?.colourway ?? {};
    for (const p of cw.pairs ?? []) {
      if (!HEX.test(cw[p.fg]) || !HEX.test(cw[p.bg])) {
        report('G8', file, `pair ${p.fg} on ${p.bg} names a colour that is not #RRGGBB`);
        continue;
      }
      const ratio = contrast(cw[p.fg], cw[p.bg]);
      const need = NEEDS[p.use as keyof typeof NEEDS] ?? 4.5;
      if (!(ratio >= need))
        report(
          'G8',
          file,
          `${p.fg} on ${p.bg} for ${p.use} is ${ratio.toFixed(2)}:1, needs ${need}:1`,
        );
    }
  }
}

// --- G9 Noindex and clock ----------------------------------------------------------------------
function g9(env: GateEnv, report: Report) {
  if (env.context === 'production' && env.symplyNow)
    report('G9', 'env', 'SYMPLY_NOW is set in a production build');
}

const NOINDEX_META = /<meta\b(?=[^>]*\brobots\b)(?=[^>]*\bnoindex\b)[^>]*>/i;
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Previews show these as banners instead of failing (HANDOFF §8.4).
const SOFT_IN_PREVIEW = new Set<Gate>(['G1', 'G2', 'G4', 'G5', 'G6']);
function collector(env: GateEnv) {
  const out: Violation[] = [];
  const report: Report = (gate, where, message, severity = 'error') => {
    const soft = env.context === 'deploy-preview' && SOFT_IN_PREVIEW.has(gate);
    out.push({ gate, where, message, severity: soft ? 'warn' : severity });
  };
  return { out, report };
}

export function runContentGates(s: Snapshot, env: GateEnv): Violation[] {
  const { out, report } = collector(env);
  for (const gate of [g1, g2, g3, g4, g5, g6, g7, gPages, g8, gCities]) gate(s, report);
  g9(env, report);
  return out;
}

/** Pages allowed to stay noindex in production: the list S4 noindex reads too. */
const NOINDEX_PATTERNS = noindexAllowedJson.patterns.map((p) => new RegExp(p));
export const noindexAllowedInProduction = (file: string, files = noindexAllowedJson.files) =>
  files.includes(file) || NOINDEX_PATTERNS.some((re) => re.test(file));

/** Gates on the built site: placeholders (G5), expired offers (G6), noindex and sitemaps (G9). */
export function runDistGates(
  dist: { file: string; text: string }[],
  s: Snapshot,
  env: GateEnv,
  noindexAllowed: string[] = noindexAllowedJson.files,
): Violation[] {
  const { out, report } = collector(env);
  const live = new Set(
    liveOffers(
      s.offers.map((o) => o.data),
      env.today,
    ).map((o) => o.code),
  );
  const dead = s.offers.map((o) => o.data?.code).filter((c) => c && !live.has(c));
  const rateAmountList = rateAmounts(s);
  for (const { file, text } of dist) {
    const hit = findPlaceholder(text);
    if (hit) report('G5', file, `placeholder "${hit}" in built output`);
    const claim = findBannedClaim(text);
    if (claim) report('G5', file, `banned price or reach claim "${claim}" in built output`);
    const rate = findRatePrice(text, rateAmountList);
    if (rate) report('G5', file, `rate-card price "${rate}" on the site (decision B1: "Ask us")`);
    for (const code of dead)
      if (new RegExp(`offer-${escapeRegExp(String(code))}(?![A-Za-z0-9-])`).test(text))
        report('G6', file, `offer ${code} is not live but renders`);
    const isProd = env.context === 'production';
    if (
      isProd &&
      file.endsWith('.html') &&
      !noindexAllowedInProduction(file, noindexAllowed) &&
      NOINDEX_META.test(text)
    )
      report('G9', file, 'production page sends noindex');
    // Outside production every full HTML page carries a robots noindex meta (the header comes with P-06).
    if (!isProd && file.endsWith('.html') && /<html[\s>]/i.test(text) && !NOINDEX_META.test(text))
      report('G9', file, 'non-production page without noindex');
    if (!isProd && /(^|\/)sitemap[^/]*\.xml$/.test(file))
      report('G9', file, 'sitemap outside production');
  }
  return out;
}
