// Which deploy a build is for (noindex guard, handoff G9 and S4). DEPLOY_TARGET wins; on Netlify,
// CONTEXT=production means production. Everything else (local, deploy-preview, branch-deploy) is
// not production, so it is noindex: forgetting the variable can only hide a page, never expose one.
export type DeployTarget = 'preview' | 'utwebqdev' | 'production';

export function deployTarget(env: Record<string, string | undefined> = process.env): DeployTarget {
  const explicit = env['DEPLOY_TARGET'];
  if (explicit === 'production' || explicit === 'utwebqdev') return explicit;
  if (explicit === 'e2e') return 'utwebqdev';
  if (!explicit && env['CONTEXT'] === 'production') return 'production';
  return 'preview';
}
