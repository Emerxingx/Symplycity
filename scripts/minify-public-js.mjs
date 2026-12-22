// Builds the size-capped production scripts public/js/nav.js and public/js/rail.js from their readable, linted sources in
// src/scripts-source/ (dist-audit caps: nav.js 6 kB, rail.js 13 kB). Edit the sources, run `npm run build:js`, commit both.
// `npm run build:js -- --check` fails when the committed minified files are out of date (used by npm run verify).
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync } from 'node:fs';
const check = process.argv.includes('--check');
let stale = 0;
for (const name of ['nav', 'rail']) {
  const bundle = await rolldown({
    input: `src/scripts-source/${name}.js`,
    treeshake: false,
    logLevel: 'silent',
  });
  const { output } = await bundle.generate({ format: 'iife', minify: true });
  const out = `public/js/${name}.js`;
  if (check) {
    if (readFileSync(out, 'utf8') !== output[0].code) {
      console.error(`${out} is out of date: run npm run build:js`);
      stale++;
    }
  } else {
    writeFileSync(out, output[0].code);
    console.log(out, output[0].code.length, 'bytes');
  }
}
process.exit(stale ? 1 : 0);
