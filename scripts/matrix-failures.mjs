#!/usr/bin/env node
// Prints the failed launch-matrix rows of one matrix-results/<engine>.json as a markdown table (id and
// the first failure lines), for the CI job summary, so a failure's reason reads without the full log.
//
//   node scripts/matrix-failures.mjs matrix-results/chromium.json
import { readFileSync } from 'node:fs';

const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const failed = Object.entries(rows).filter(([, r]) => r.status === 'failed');
const blocked = Object.entries(rows).filter(([, r]) => r.status === 'blocked');
const total = Object.keys(rows).length;
const passed = total - failed.length - blocked.length;
console.log(
  `${total} rows: ${passed} passed, ${failed.length} failed, ${blocked.length} blocked\n`,
);
if (failed.length || blocked.length) {
  console.log('| row | status | why |\n|---|---|---|');
  for (const [id, r] of [...failed, ...blocked])
    console.log(
      `| ${id} | ${r.status} | ${String(r.actual).replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 600)} |`,
    );
}
