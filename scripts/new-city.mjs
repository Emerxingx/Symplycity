// New-city scaffold (ADR-0004 §9, decision D20). Writes a *planned* city and its draft starter pages, so a
// new market starts from the same schemas and gates as Maple Meadows. Nothing goes live: the city stays
// `planned` and the pages `draft` until reviewed copy, a publisher and Avi's go-ahead land in later PRs.
//
//   npm run new-city -- --id langley --name "Langley" --place "Langley City & Township" \
//     --country CA --region BC --timezone America/Vancouver --prefixes V1M,V2Y,V2Z,V3A \
//     [--publisher-name "…" --lead-email ads@… --booking-url https://calendly.com/…] [--colourway-from maple-meadows]
//
// It never writes a personal address or phone, and it invents no copy beyond the place name.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Reads --flag value pairs. */
export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error(`unexpected argument "${a}"`);
    const key = a.slice(2);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) throw new Error(`--${key} needs a value`);
    out[key] = value;
    i++;
  }
  return out;
}

/** The files for one new city: { path: json } relative to the repo root. Throws on bad input. */
export function scaffold(opts, root = '.') {
  const need = ['id', 'name', 'place', 'country', 'region', 'timezone', 'prefixes'];
  const missing = need.filter((k) => !opts[k]);
  if (missing.length) throw new Error(`missing --${missing.join(', --')}`);
  const { id, name, place } = opts;
  if (!SLUG.test(id)) throw new Error(`--id "${id}" must be a lowercase slug like langley`);
  if (id === 'site') throw new Error('"site" is reserved for site-wide pages');
  const country = opts.country.toUpperCase();
  if (country !== 'CA' && country !== 'US') throw new Error('--country is CA or US');
  if (!Intl.supportedValuesOf('timeZone').includes(opts.timezone))
    throw new Error(`--timezone "${opts.timezone}" is not an IANA time zone`);
  const cityFile = `src/content/cities/${id}.json`;
  if (existsSync(join(root, cityFile))) throw new Error(`${cityFile} already exists`);

  const from = opts['colourway-from'] ?? 'maple-meadows';
  const template = JSON.parse(readFileSync(join(root, `src/content/cities/${from}.json`), 'utf8'));
  const pub = ['publisher-name', 'lead-email', 'booking-url'].filter((k) => opts[k]);
  if (pub.length && pub.length < 3)
    throw new Error('a publisher needs all of --publisher-name, --lead-email and --booking-url');

  const city = {
    id,
    title_name: name,
    display_title: `SymplyCity : ${name}`,
    seo_place_label: place,
    status: 'planned',
    country,
    region: opts.region.toUpperCase(),
    locale: country === 'CA' ? 'en-CA' : 'en-US',
    currency: country === 'CA' ? 'CAD' : 'USD',
    timezone: opts.timezone,
    colourway: template.colourway, // a design decision; change it in its own reviewed PR
    cadence: null,
    sales: {},
    legacy_hosts: [],
    service_area: {
      postal_prefixes: opts.prefixes
        .split(',')
        .map((p) => p.trim().toUpperCase())
        .filter(Boolean),
    },
    ...(pub.length && {
      publisher: {
        display_name: opts['publisher-name'],
        lead_email: opts['lead-email'],
        booking_url: opts['booking-url'],
      },
    }),
  };

  const page = (title, seoTitle, description, blocks) => ({
    title,
    city: id,
    status: 'draft',
    seo: { title: seoTitle.slice(0, 60), description: description.slice(0, 155) },
    blocks,
  });
  const brand = `SymplyCity ${name}`;
  return {
    [cityFile]: city,
    [`src/content/pages/${id}/index.json`]: page(
      `${name}: home`,
      brand,
      `Local stories from ${place}, in print and online.`,
      [
        { type: 'hero', heading: brand },
        { type: 'nominate-cta', city: id },
      ],
    ),
    [`src/content/pages/${id}/advertise.json`]: page(
      `${name}: advertise`,
      `Advertise in ${brand}`,
      `Reach readers in ${place} with ${brand}. Rates: ask us.`,
      [
        { type: 'hero', heading: `Advertise in ${brand}`, tone: 'inverse' },
        { type: 'rates-ask-us' },
        { type: 'key-dates' },
      ],
    ),
  };
}

export function write(files, root = '.') {
  const clash = Object.keys(files).find((path) => existsSync(join(root, path)));
  if (clash) throw new Error(`${clash} already exists; nothing was written`);
  for (const [path, data] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, `${JSON.stringify(data, null, 2)}\n`);
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const files = scaffold(opts);
  write(files);
  for (const path of Object.keys(files)) console.log(`created ${path}`);
  console.log(`
Next steps (each in its own reviewed PR):
  1. npm run verify  (schemas and gates check the new city)
  2. Content writer: the home and advertise copy, and advertise_intro on the city.
  3. Avi: the publisher's GitHub login in .github/cms-scope.json under "publishers": { "${opts.id}": [...] }.
  4. When the city sells: status "selling", sales dates, pages "published", and their routes in tests/fixtures/urls.json.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (err) {
    console.error(`✖ new-city: ${err.message}`);
    process.exit(1);
  }
}
