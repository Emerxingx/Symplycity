// ADR-0004 §7d: per-city scope for CMS users. GitHub can't limit write access to a folder, so this
// required check fails a pull request whose author is a publisher or editor and which touches files
// outside what that role may change. Owners (and authors with no CMS role, such as agents and
// Dependabot) are not limited here; CODEOWNERS review still applies to every PR.
// Usage (CI): node scripts/check-cms-scope.mjs --author <login> [--base <ref>] [--config <path>]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Collections whose entries live in a per-city folder: src/content/<collection>/<city>/... */
export const CITY_FOLDERS = ['pages', 'stories', 'editions', 'profiles', 'advertisers', 'offers'];
/** Per-city single files: src/content/<collection>/<city>.json */
export const CITY_FILES = ['categories'];
/**
 * A city's own publisher may change only these keys of src/content/cities/<city>.json: who takes the
 * city's advertiser leads and where it sells (decision D20). Everything else in a city stays owner-only.
 */
export const CITY_PUBLISHER_FIELDS = ['publisher', 'advertise_intro', 'service_area'];
/** Only the owner changes these (printed codes, rates, cities, settings, team). */
export const OWNER_ONLY = ['cities', 'links', 'rate-cards', 'settings', 'team', 'ad-positions'];

/**
 * Why `file` is out of scope for `role`, or undefined if allowed.
 * `bannerCity(file, side)` returns the `city` of a banner file on the PR `head` or its `base`:
 * undefined = a banner on every page, null = the file doesn't exist on that side.
 */
export function violation(
  file,
  role,
  city,
  bannerCity = () => undefined,
  changedKeys = () => undefined,
) {
  const parts = file.split('/');
  // CMS uploads (src/assets/media/<city>/, Astro's image pipeline). Other src/assets paths are not CMS media.
  const isMedia =
    parts[0] === 'src' && parts[1] === 'assets' && parts[2] === 'media' && parts.length > 4;
  if (isMedia) {
    if (role === 'editor' || parts[3] === city) return undefined;
    return `media outside src/assets/media/${city}/`;
  }
  if (parts[0] !== 'src' || parts[1] !== 'content') return 'not content (code, config or docs)';
  const collection = parts[2] ?? '';
  if (collection === 'cities' && role === 'publisher' && parts[3] === `${city}.json`) {
    const keys = changedKeys(file);
    if (!keys) return 'only the owner adds or removes a city';
    const other = keys.filter((k) => !CITY_PUBLISHER_FIELDS.includes(k));
    return other.length
      ? `only ${CITY_PUBLISHER_FIELDS.join(', ')} are the publisher's to change (also changed: ${other.join(', ')})`
      : undefined;
  }
  if (OWNER_ONLY.includes(collection)) return `${collection} is owner-only`;
  if (role === 'editor') return undefined;
  if (CITY_FOLDERS.includes(collection))
    return parts[3] === city && parts.length > 4 ? undefined : `not in ${collection}/${city}/`;
  if (CITY_FILES.includes(collection))
    return parts[3] === `${city}.json` ? undefined : `not ${collection}/${city}.json`;
  if (collection === 'banners') {
    // Both sides count: a publisher may not take over another city's banner, or a site-wide one, by
    // setting its city to their own, and may delete only their own city's banners.
    const before = bannerCity(file, 'base');
    const after = bannerCity(file, 'head');
    if (before !== null && before !== city)
      return `the banner belongs to ${before ? `"${before}"` : 'every page'}, not "${city}"`;
    if (after !== null && after !== city) return `a banner must have "city": "${city}"`;
    if (before === null && after === null) return 'no such banner';
    return undefined;
  }
  return `${collection} is not editable by publishers`;
}

/** The role of `login`: owner, editor, publisher (with its city) or none. */
export function roleOf(config, login) {
  const l = String(login).toLowerCase();
  const has = (list) => (list ?? []).some((x) => String(x).toLowerCase() === l);
  if (has(config.owners)) return { role: 'owner' };
  if (has(config.editors)) return { role: 'editor' };
  for (const [city, logins] of Object.entries(config.publishers ?? {}))
    if (has(logins)) return { role: 'publisher', city };
  return { role: 'none' };
}

/** Top-level keys whose values differ between two JSON objects. */
export function diffKeys(before, after) {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].filter((k) => JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k])).sort();
}

export function check(config, login, files, bannerCity, changedKeys) {
  const { role, city } = roleOf(config, login);
  if (role === 'owner' || role === 'none') return { role, problems: [] };
  const problems = files
    .map((f) => [f, violation(f, role, city, bannerCity, changedKeys)])
    .filter(([, why]) => why)
    .map(([f, why]) => `${f}: ${why}`);
  return { role, city, problems };
}

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
}

function main() {
  const author = arg('author');
  if (!author) throw new Error('--author <login> is required');
  const config = JSON.parse(readFileSync(arg('config', '.github/cms-scope.json'), 'utf8'));
  // On a pull_request checkout HEAD is the merge commit, so HEAD^1 is the base branch tip.
  const base = arg('base', 'HEAD^1');
  const files = execFileSync('git', ['diff', '--name-only', '--no-renames', base, 'HEAD'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);
  const bannerCity = (f, side) => {
    if (side === 'head') return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).city : null;
    try {
      const text = execFileSync('git', ['show', `${base}:${f}`], {
        encoding: 'utf8',
        stdio: 'pipe',
      });
      return JSON.parse(text).city;
    } catch {
      return null; // new on this PR
    }
  };
  // undefined when the file is new or deleted: only the owner adds or removes a city.
  const changedKeys = (f) => {
    if (!existsSync(f)) return undefined;
    let before;
    try {
      before = JSON.parse(
        execFileSync('git', ['show', `${base}:${f}`], { encoding: 'utf8', stdio: 'pipe' }),
      );
    } catch {
      return undefined;
    }
    return diffKeys(before, JSON.parse(readFileSync(f, 'utf8')));
  };
  const { role, city, problems } = check(config, author, files, bannerCity, changedKeys);
  if (problems.length) {
    console.error(
      `✖ ${author} (${role}${city ? `, ${city}` : ''}) changed files outside their scope:`,
    );
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(
    `✔ cms-scope ok: ${author} (${role}${city ? `, ${city}` : ''}), ${files.length} files`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
