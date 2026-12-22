// Writes dist/.htaccess for the GoDaddy hosting (issue #13). Run after `astro build`, before upload.
//   node scripts/write-htaccess.mjs --target preview --auth-user-file /home/<user>/.htpasswds/.../passwd
//   node scripts/write-htaccess.mjs --target production
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { buildHtaccess, NOT_FOUND_HANDLER, notFoundHandlerPhp } from '../src/lib/htaccess.ts';
import { deployTarget } from '../src/lib/deploy-target.ts';

const { values: opt } = parseArgs({
  options: {
    target: { type: 'string' },
    'auth-user-file': { type: 'string' },
    dist: { type: 'string', default: 'dist' },
  },
});
if (!opt.target) {
  console.error('--target is required (preview or production)');
  process.exit(1);
}
const target = deployTarget({ DEPLOY_TARGET: opt.target });
if (!existsSync(join(opt.dist, 'index.html'))) {
  console.error(`${opt.dist}/index.html not found: build first`);
  process.exit(1);
}
// The 404 handler serves dist/404.html; without it every missing page would answer plain text.
if (!existsSync(join(opt.dist, '404.html'))) {
  console.error(`${opt.dist}/404.html not found: the branded 404 page must be built`);
  process.exit(1);
}
const text = buildHtaccess({ target, authUserFile: opt['auth-user-file'] });
writeFileSync(join(opt.dist, '.htaccess'), text);
writeFileSync(join(opt.dist, NOT_FOUND_HANDLER), notFoundHandlerPhp());
console.log(`wrote ${opt.dist}/.htaccess and ${opt.dist}/${NOT_FOUND_HANDLER} for ${target}`);
