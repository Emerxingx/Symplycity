// Runs the policy gates inside `astro build`: content gates before the build, dist gates after it.
import type { AstroIntegration } from 'astro';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { runDistGates } from './gates';
import { enforce, envFromProcess, gateContent, listFiles, loadSnapshot } from './run';

export function policyGates(dir?: string): AstroIntegration {
  let contentDir = dir ?? 'src/content';
  return {
    name: 'symply-policy-gates',
    hooks: {
      // Resolve against the project root, not the working directory.
      'astro:config:done': ({ config }) => {
        if (!dir) contentDir = fileURLToPath(new URL('src/content/', config.root));
      },
      'astro:build:start': ({ logger }) => {
        const warnings = enforce(gateContent(loadSnapshot(contentDir), envFromProcess()));
        for (const w of warnings) logger.warn(`${w.gate} ${w.where}: ${w.message}`);
        logger.info('content gates G1–G9 passed');
      },
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const dist = listFiles(root)
          .filter((f) => /\.(html|xml|json|txt|js)$|(^|[\\/])_(headers|redirects)$/.test(f))
          .map((f) => ({
            file: relative(root, f).replaceAll('\\', '/'),
            text: readFileSync(f, 'utf8'),
          }));
        const warnings = enforce(runDistGates(dist, loadSnapshot(contentDir), envFromProcess()));
        for (const w of warnings) logger.warn(`${w.gate} ${w.where}: ${w.message}`);
        logger.info(`dist gates passed on ${dist.length} files`);
      },
    },
  };
}
