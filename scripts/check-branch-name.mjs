// Pre-push and CI: branch names follow the handoff rule, e.g. feat/12-rate-card.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const RULE =
  /^(feat|fix|content|chore|docs|refactor|perf|test|ci|build|security|revert)\/[0-9]+-[a-z0-9-]{3,40}$/;
const PROTECTED = new Set(['main', 'utwebqdev', 'production']);
const CI = process.argv.includes('--ci');

function check(branch, where) {
  if (PROTECTED.has(branch)) {
    console.error(`✖ Never push to "${branch}" directly. Work on a feature branch and open a PR.`);
    return false;
  }
  // CMS editorial branches and Dependabot branches are named by their tools. Accepted in CI
  // only (--ci), so nobody can dodge the naming rule locally by calling a branch cms/....
  if (CI && (/^cms\/.+/.test(branch) || /^dependabot\/.+/.test(branch))) {
    console.log(`✔ ${where} ok (tool branch): ${branch}`);
    return true;
  }
  if (!RULE.test(branch)) {
    console.error(`✖ ${where} "${branch}" does not match ${RULE}`);
    console.error('  Example: feat/12-rate-card  (type / issue number - short-slug)');
    return false;
  }
  console.log(`✔ ${where} ok: ${branch}`);
  return true;
}

let ok;
if (CI) process.argv.splice(process.argv.indexOf('--ci'), 1);
if (process.argv[2] === '--pre-push') {
  // git feeds "<local ref> <local sha> <remote ref> <remote sha>" lines on stdin.
  // Check where each push is going, not just the current branch (git push origin HEAD:main).
  const lines = readFileSync(0, 'utf8').split(/\r?\n/).filter(Boolean);
  ok = lines.every((line) => {
    const remoteRef = line.split(' ')[2] ?? '';
    if (!remoteRef.startsWith('refs/heads/')) return true; // tags etc.
    return check(remoteRef.slice('refs/heads/'.length), 'Push target');
  });
} else {
  const branch =
    process.argv[2] ??
    execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
  ok = check(branch, 'Branch');
}
process.exit(ok ? 0 : 1);
