// Writes dist/.htaccess for the GoDaddy hosting (issue #13). Run after `astro build`, before upload.
//   node scripts/write-htaccess.mjs --target preview --auth-user-file /home/<user>/.htpasswds/.../passwd
//   node scripts/write-htaccess.mjs --target production
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { buildHtaccess } from '../src/lib/htaccess.ts';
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
const text = buildHtaccess({ target, authUserFile: opt['auth-user-file'] });
writeFileSync(join(opt.dist, '.htaccess'), text);
console.log(`wrote ${opt.dist}/.htaccess for ${target}`);
