// Which deploy a build is for (noindex guard, handoff G9 and S4). On Netlify the deploy context
// decides: only CONTEXT=production is production, whatever DEPLOY_TARGET says, so a variable
// scoped to the wrong contexts cannot make a preview indexable. Off Netlify, DEPLOY_TARGET decides.
// Unset or unknown values fail safe (an unknown value stops the build).
export type DeployTarget = 'preview' | 'utwebqdev' | 'production';

const TARGETS: Record<string, DeployTarget> = {
  preview: 'preview',
  utwebqdev: 'utwebqdev',
  e2e: 'utwebqdev',
  production: 'production',
};

export function deployTarget(env: Record<string, string | undefined> = process.env): DeployTarget {
  const explicit = env['DEPLOY_TARGET'];
  if (explicit !== undefined && !TARGETS[explicit]) {
    throw new Error(`DEPLOY_TARGET="${explicit}" is not one of ${Object.keys(TARGETS).join(', ')}`);
  }
  const wanted = explicit ? TARGETS[explicit] : undefined;
  if (env['NETLIFY'] === 'true') {
    if (env['CONTEXT'] === 'production') return 'production';
    return wanted === 'utwebqdev' ? 'utwebqdev' : 'preview';
  }
  return wanted ?? 'preview';
}
