// Drift check (SC-CMS-17): the generated admin config (dist-cms/config.yml) must be exactly what cms/config.mjs produces now.
// A stale build can still offer retired fields, so an editor could save outdated copy. Exit 0: in step (or no build yet,
// which is reported); exit 1: stale or retired fields present. Fix: node scripts/build-cms.mjs (offline, pinned cache).
//   node scripts/cms-drift.mjs
import { existsSync, readFileSync } from 'node:fs';
import { configYaml } from './build-cms.mjs';

/** Fields removed on purpose; they must never be offered by the admin again. */
export const RETIRED_FIELDS = ['form_intro', 'submit_label'];

export function drift(file = 'dist-cms/config.yml') {
  const want = configYaml();
  const problems = RETIRED_FIELDS.filter((f) => want.includes(`"${f}"`)).map(
    (f) => `source config still defines retired field ${f}`,
  );
  if (!existsSync(file)) return { built: false, problems };
  const have = readFileSync(file, 'utf8');
  if (have !== want) problems.push(`${file} differs from cms/config.mjs (stale build)`);
  for (const f of RETIRED_FIELDS)
    if (have.includes(`"${f}"`)) problems.push(`${file} offers retired field ${f}`);
  return { built: true, problems };
}

if (process.argv[1]?.endsWith('cms-drift.mjs')) {
  const r = drift();
  if (!r.built)
    console.log(
      'dist-cms/config.yml not built: nothing to compare (run node scripts/build-cms.mjs)',
    );
  for (const p of r.problems) console.error(`DRIFT: ${p}`);
  if (r.problems.length) process.exit(1);
  console.log(
    r.built
      ? 'CMS config in step with source; no retired fields.'
      : 'Source config has no retired fields.',
  );
}
