// Pre-push and CI: branch names follow the handoff rule, e.g. feat/12-rate-card.
import { execFileSync } from 'node:child_process';

const RULE =
  /^(feat|fix|content|chore|docs|refactor|perf|test|ci|build|security|revert)\/[0-9]+-[a-z0-9-]{3,40}$/;
const PROTECTED = new Set(['main', 'utwebqdev', 'production']);

const branch =
  process.argv[2] ??
  execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();

if (PROTECTED.has(branch)) {
  console.error(`✖ Never push to "${branch}" directly. Work on a feature branch and open a PR.`);
  process.exit(1);
}
if (!RULE.test(branch)) {
  console.error(`✖ Branch "${branch}" does not match ${RULE}`);
  console.error('  Example: feat/12-rate-card  (type / issue number - short-slug)');
  process.exit(1);
}
console.log(`✔ Branch name ok: ${branch}`);
