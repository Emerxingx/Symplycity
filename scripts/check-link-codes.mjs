// Printed link codes must survive every change (ITD SC-VERIFY-6bc2e82). A QR code or short link that is already on
// paper cannot be recalled, so a pull request may ADD codes and RETIRE codes (status "retired", code kept) but must
// never delete a code, rename it, or move it to another city's register. The build gate G7 only checks the current
// register for format and duplicates; it cannot see what the register used to hold. This compares the base branch
// with the proposed files.
//
// Runs: in CI (.github/workflows/ci.yml, job cms-scope, "Printed codes are never removed"), from the BASE branch's copy of
// this script so a pull request cannot loosen its own check, and locally: node scripts/check-link-codes.mjs --base main
// Limits: it protects codes that are in the base branch's register. A code printed but never committed (or committed
// and merged only after printing) cannot be protected. It does not check that a destination still works, only that the code
// and its city stay. It does not run on direct pushes to main (branch protection must require the PR check).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DIR = 'src/content/links';

/** base and head: { "<file name>": { city, links: [{ code, ... }] } | null }. Returns a list of problems. */
export function checkCodes(base, head) {
  const problems = [];
  const headCodes = new Map(); // code -> file name in head
  for (const [file, reg] of Object.entries(head))
    for (const l of reg?.links ?? []) headCodes.set(l.code, file);
  for (const [file, reg] of Object.entries(base)) {
    if (!reg || !(reg.links ?? []).length) continue;
    const now = head[file];
    if (!now) {
      problems.push(`${file}: the register was removed, but it holds printed codes`);
      continue;
    }
    if (now.city !== reg.city)
      problems.push(`${file}: the city changed from "${reg.city}" to "${now.city}"`);
    const keep = new Set((now.links ?? []).map((l) => l.code));
    for (const l of reg.links) {
      if (keep.has(l.code)) continue;
      const elsewhere = headCodes.get(l.code);
      if (elsewhere) {
        problems.push(
          `${file}: code "${l.code}" moved to ${elsewhere} (a printed code stays with its city)`,
        );
        continue;
      }
      const renamed = (now.links ?? []).find(
        (n) =>
          !(reg.links ?? []).some((b) => b.code === n.code) &&
          n.placement === l.placement &&
          JSON.stringify(n.destination) === JSON.stringify(l.destination),
      );
      problems.push(
        renamed
          ? `${file}: code "${l.code}" was renamed to "${renamed.code}" (keep the printed code and retire it instead)`
          : `${file}: code "${l.code}" was deleted (set status to "retired" and keep it)`,
      );
    }
  }
  return problems;
}

/** Any failure to read the base or the proposed files stops the check: a broken comparison must never look like a pass. */
function load(baseRef) {
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    git('rev-parse', '--verify', '--quiet', `${baseRef}^{commit}`);
  } catch {
    throw new Error(
      `the base "${baseRef}" is not a commit in this repository (shallow clone or wrong name)`,
    );
  }
  const parse = (text, where) => {
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error(`${where} is not valid JSON: ${e.message}`, { cause: e });
    }
  };
  const base = {};
  const head = {};
  // An empty list here is a valid base with no register yet (the first introduction); a git failure is not.
  const names = git('ls-tree', '--name-only', baseRef, `${DIR}/`)
    .split('\n')
    .filter((n) => n.endsWith('.json'))
    .map((n) => n.slice(DIR.length + 1));
  for (const n of names)
    base[n] = parse(git('show', `${baseRef}:${DIR}/${n}`), `${baseRef}:${DIR}/${n}`);
  const nowNames = existsSync(DIR) ? readdirSync(DIR).filter((n) => n.endsWith('.json')) : [];
  for (const n of nowNames) head[n] = parse(readFileSync(`${DIR}/${n}`, 'utf8'), `${DIR}/${n}`);
  return { base, head };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const i = process.argv.indexOf('--base');
  const ref = i > 0 ? process.argv[i + 1] : 'HEAD^1';
  let base;
  let head;
  try {
    ({ base, head } = load(ref));
  } catch (e) {
    console.error(`Cannot compare the printed link codes with ${ref}: ${e.message}`);
    process.exit(2);
  }
  const problems = checkCodes(base, head);
  if (problems.length) {
    console.error(
      `Printed link codes must not be removed, renamed or moved (compared with ${ref}):`,
    );
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(
    `Printed link codes are intact against ${ref} (${Object.keys(base).length} registers).`,
  );
}
