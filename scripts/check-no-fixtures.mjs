#!/usr/bin/env node
// Guard for the test-only fixture build (scripts/build-fixtures.mjs): a real build must never contain
// fixture content. Fails if any built file mentions a fixture slug or the fixture city.
//
//   node scripts/check-no-fixtures.mjs [dist]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist';
const NEEDLES = [
  'fixture-city',
  'Fixture City',
  '/fixture-sparse/',
  '/fixture-long/',
  '/fixture-missing/',
  'calendly.com/fixture-stub',
];
const TEXT = /\.(html|xml|txt|json|js|css|webmanifest)$/;
const found = [];
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (TEXT.test(name)) {
      const s = readFileSync(p, 'utf8');
      for (const n of NEEDLES) if (s.includes(n)) found.push(`${p}: ${n}`);
    }
  }
};
try {
  walk(dir);
} catch (e) {
  console.error(`check-no-fixtures: can't read ${dir}: ${e.message}`);
  process.exit(2);
}
if (found.length) {
  console.error(`check-no-fixtures: fixture content in ${dir}:\n${found.slice(0, 20).join('\n')}`);
  process.exit(1);
}
console.log(`check-no-fixtures: no fixture content in ${dir}`);
