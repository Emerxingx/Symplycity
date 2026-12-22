// Builds the CMS admin (ADR-0004 §4) into dist-cms/: the pinned Sveltia CMS bundle (downloaded from the
// npm registry and checked against its sha512 integrity, so it adds no npm dependency), a generated
// config.yml, index.html and an .htaccess with the admin's own CSP and noindex. Upload target: the
// cms subdomain (a separate deploy job, ADR-0004 build plan PR 7). Usage: node scripts/build-cms.mjs
// Never part of `astro build` or deploy.yml. Fails closed: dist-cms/ exists only after a verified build.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cmsConfig } from '../cms/config.mjs';

/**
 * The pinned bundle and the editor UI's fonts: each an npm tarball URL with its `dist.integrity`, bumped
 * together in a reviewed PR. `fonts[].files` maps the CDN URL the bundle names to the file in the package.
 */
export const SVELTIA = JSON.parse(
  readFileSync(new URL('../cms/sveltia.lock.json', import.meta.url), 'utf8'),
);

// Everything the admin loads is served from its own origin: the bundle, its chunks and the fonts (copied
// from pinned npm packages, licences included). No third-party script, style, font or image origin is
// allowed, and since #117 not even GitHub's API: the browser talks only to this origin, whose PHP proxy
// (cms/server) holds the GitHub App credential and forwards the allowlisted calls (docs/cms/OWNER-LOGIN.md).
// Sveltia's update check (unpkg) and GitHub's status banner stay blocked on purpose.
export const CMS_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  'frame-src blob:',
  "connect-src 'self' blob: data:",
  "manifest-src 'self' blob:",
  "worker-src 'self' blob:",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

/**
 * The admin shell, served as app.html ONLY by the PHP front door after the session check (cms/server/lib/_pages.php fills in the
 * CSRF meta tag). owner-session.js runs before the pinned bundle and is the whole "no Sveltia login screen" mechanism.
 */
export const INDEX_HTML = `<!doctype html>
<html lang="en-CA">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>SymplyCity.com CMS</title>
    <link rel="icon" type="image/svg+xml" href="./favicon.svg?v=__ICON_V__" />
    <link rel="alternate icon" href="./favicon.ico?v=__ICON_V__" sizes="any" />
    <link rel="stylesheet" href="./brand.css?v=__ICON_V__" />
    <meta name="sc-csrf" content="__SC_CSRF__" />
  </head>
  <body>
    <script src="./owner-clear.js"></script>
    <script src="./owner-session.js"></script>
    <script src="./sveltia-cms.js"></script>
    <script src="./brand.js"></script>
  </body>
</html>
`;

/** index.html: shown only if PHP is not running here. It holds no admin code, so a missing handler fails closed. */
export const STUB_INDEX_HTML = `<!doctype html>
<html lang="en-CA">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>SymplyCity.com CMS</title>
  </head>
  <body>
    <main>
      <h1>SymplyCity.com CMS</h1>
      <p>The sign-in service is not available right now.</p>
    </main>
  </body>
</html>
`;

/**
 * The server files shipped with the admin: an explicit allowlist (source under cms/server, same path in dist-cms). Nothing else is
 * ever copied, and the build fails if a file here is missing. No secret, state or password file belongs in this list; those live in
 * the account home and are created only on the server (docs/cms/OWNER-LOGIN.md).
 */
export const SERVER_FILES = [
  'index.php',
  'auth/login.php',
  'auth/logout.php',
  'api/index.php',
  'lib/.htaccess',
  'lib/_boot.php',
  'lib/_core.php',
  'lib/_auth.php',
  'lib/_pages.php',
  'lib/_gql.php',
  'lib/_github.php',
  'lib/_handlers.php',
  'lib/setup-owner.php',
];
/** Browser-side files from cms/assets that the sign-in page and the admin shell load. */
export const OWNER_ASSETS = [
  'owner-clear.js',
  'owner-clear-run.js',
  'owner-session.js',
  'login.css',
];

// D21 branding. The site's own tokens (src/styles/tokens.css, read at build time) style the admin shell
// and the preview, so the admin follows whatever theme main has, with no colours of its own.
const fontFaces = (fonts) =>
  fonts
    .flatMap((f) =>
      Object.entries(f.files).map(
        ([style, file]) =>
          `@font-face{font-family:'${f.family}';font-style:${style};font-weight:${f.weight};` +
          `font-display:swap;src:url('./fonts/${f.package.split('/')[1]}/${file}') format('woff2')}`,
      ),
    )
    .join('\n');

/** The admin shell: Sveltia's UI variables (--sui-*) mapped onto the site tokens. */
export function brandCss(tokens, fonts = SVELTIA.brand_fonts) {
  return `${fontFaces(fonts)}
${tokens}
/* Sveltia's own rules are :root[data-theme=…]; html:root[…] outranks them whatever the load order. */
html:root[data-theme] {
  --sui-base-hue: 205; /* the Under One Roof navy; the neutrals use 5-10% saturation, so they stay near-grey */
  --sui-font-family-default: var(--font-ui, 'DM Sans', system-ui, sans-serif);
  --sui-control-font-family: var(--sui-font-family-default);
  --sui-heading-font-family: var(--font-heading, var(--sui-font-family-default));
}
html:root[data-theme=light] {
  /* Navy and teal, never the old red: navy #0f344c is 12.9:1 on white, the teal #007989 link is 5.4:1 on white, white on navy 12.9:1. */
  --sui-primary-accent-color: #0f344c;
  --sui-primary-accent-color-text: #007989;
  --sui-primary-accent-color-dark: #0a2536;
  --sui-primary-accent-color-inverted: #fff;
  --sui-focus-ring-color: #007989;
}
html:root[data-theme=dark] {
  color-scheme: dark; /* the site is light only, but an editor may choose Sveltia's dark theme */
}
`;
}

/** The entry preview reads like the site: its body and heading type and colours. */
export function previewCss(tokens, fonts = SVELTIA.brand_fonts) {
  return `${fontFaces(fonts)}
${tokens}
body {
  margin: 0;
  padding: var(--space-4, 1rem);
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-body);
}
h1, h2, h3, h4 {
  color: var(--color-heading, var(--color-text));
  font-family: var(--font-heading);
}
a { color: var(--color-link, var(--color-brand)); }
:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
`;
}

export const BRAND_JS = `// Generated by scripts/build-cms.mjs: the entry preview uses the site's tokens and fonts.
window.CMS.registerPreviewStyle('./preview.css');
`;

/** Copies the D21 fonts and their licences from their pinned, verified npm tarballs. */
async function vendorBrandFonts(tmp, cache) {
  for (const font of SVELTIA.brand_fonts) {
    const tgz = await fetchVerified(font.url, font.integrity, font.package, cache);
    const dir = join(cache, `unpacked-${font.package.replace(/[@/]/g, '_')}-${font.version}`);
    const files = Object.values(font.files);
    untar(tgz, dir, ['package/LICENSE', ...files.map((f) => `package/files/${f}`)]);
    const to = join(tmp, 'fonts', font.package.split('/')[1]);
    mkdirSync(to, { recursive: true });
    cpSync(join(dir, 'package', 'LICENSE'), join(to, 'LICENSE'));
    for (const file of files) cpSync(join(dir, 'package', 'files', file), join(to, file));
  }
}

/** The brand pack's mark (feat/0-brand), served from the admin's own origin as its logo. */
export const LOGO = 'src/assets/brand/symplycity-under-one-roof.svg';
/** The same mark for dark surfaces, and the browser-tab icons (cms/assets/, the approved Under One Roof icons). The approved vectors, copied byte for byte. */
export const LOGO_REVERSE = 'src/assets/brand/symplycity-under-one-roof-reverse.svg';
export const FAVICONS = ['cms/assets/favicon.svg', 'cms/assets/favicon.ico'];

export const HTACCESS = `# CMS admin (ADR-0004, #117). Static files plus four named PHP entry points; noindex; its own CSP. Generated by scripts/build-cms.mjs.
Options -Indexes -MultiViews
# index.php is the front door (sign-in page or admin). index.html is a static stub that holds no admin code, so a PHP outage fails closed.
DirectoryIndex index.php index.html
# PHP runs ONLY for the named entry points (/index.php, /auth/login.php, /auth/logout.php, /api/index.php). Every other .php or .phtml
# file is denied here, and lib/ (libraries, setup script) is denied again by lib/.htaccess. The admin shell template is never served directly.
<FilesMatch "\\.(php|phtml|phar|php[0-9])$">
  <IfModule mod_authz_core.c>
    Require all denied
  </IfModule>
  <IfModule !mod_authz_core.c>
    Order allow,deny
    Deny from all
  </IfModule>
</FilesMatch>
<FilesMatch "^(index|login|logout)\\.php$">
  <IfModule mod_authz_core.c>
    Require all granted
  </IfModule>
  <IfModule !mod_authz_core.c>
    Order allow,deny
    Allow from all
  </IfModule>
</FilesMatch>
<FilesMatch "^app\\.html$">
  <IfModule mod_authz_core.c>
    Require all denied
  </IfModule>
  <IfModule !mod_authz_core.c>
    Order allow,deny
    Deny from all
  </IfModule>
</FilesMatch>
# This folder is a plain static site. A Node/Passenger application configured higher up the account (the parent public_html) must not
# try to start here: that is the 'Web application could not be started' 500.
<IfModule mod_passenger.c>
  PassengerEnabled off
</IfModule>
<IfModule mod_headers.c>
  Header always set Content-Security-Policy "${CMS_CSP}"
  Header always set X-Robots-Tag "noindex, nofollow"
  Header always set Referrer-Policy "no-referrer"
  Header always set X-Content-Type-Options "nosniff"
  Header always set Cross-Origin-Opener-Policy "same-origin"
  Header always set Strict-Transport-Security "max-age=31536000"
  Header always set Cache-Control "no-store"
</IfModule>
<IfModule mod_rewrite.c>
  # Rules from a parent .htaccess are not inherited once this file enables rewriting (the inherit option is not set), so a parent's folder
  # mapping cannot add its own folder name to the URL a second time.
  RewriteEngine On
  RewriteBase /
  RewriteCond %{HTTPS} !=on
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
  RewriteRule (^|/)\\. - [R=404,L]
  RewriteRule ^auth/login/?$ auth/login.php [L]
  RewriteRule ^auth/logout/?$ auth/logout.php [L]
  RewriteRule ^api/(v3/.+|graphql)$ api/index.php [L]
</IfModule>
`;

/** JSON is valid YAML 1.2, so the generated config needs no YAML library. */
export function configYaml(config = cmsConfig()) {
  return `# Generated by scripts/build-cms.mjs from cms/config.mjs. Do not edit by hand.\n${JSON.stringify(config, null, 2)}\n`;
}

export function verifyIntegrity(bytes, integrity = SVELTIA.integrity, what = '@sveltia/cms') {
  const [algo, expected] = integrity.split('-');
  const actual = createHash(algo).update(bytes).digest('base64');
  if (actual !== expected) throw new Error(`${what} tarball integrity mismatch (${algo})`);
}

/** Downloads a pinned tarball into the cache once and checks it; an unverified file is never kept. */
async function fetchVerified(url, integrity, what, cache) {
  const tgz = join(cache, url.split('/').pop());
  if (!existsSync(tgz)) {
    mkdirSync(cache, { recursive: true });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`download failed: ${res.status} ${url}`);
    writeFileSync(tgz, Buffer.from(await res.arrayBuffer()));
  }
  try {
    verifyIntegrity(readFileSync(tgz), integrity, what);
  } catch (err) {
    rmSync(tgz, { force: true });
    throw err;
  }
  return tgz;
}

function untar(tgz, dir, paths) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  execFileSync('tar', ['-xzf', tgz, '-C', dir, ...paths], { stdio: 'inherit' });
}

/** Copies each font and its licence to fonts/<package>/ and points the bundle at them. */
async function vendorFonts(tmp, cache) {
  const bundle = join(tmp, 'sveltia-cms.js');
  let js = readFileSync(bundle, 'utf8');
  for (const font of SVELTIA.fonts) {
    const tgz = await fetchVerified(font.url, font.integrity, font.package, cache);
    const dir = join(cache, `unpacked-${font.package.replace(/[@/]/g, '_')}-${font.version}`);
    const files = Object.values(font.files);
    untar(tgz, dir, ['package/LICENSE', ...files.map((f) => `package/files/${f}`)]);
    const to = join(tmp, 'fonts', font.package.split('/')[1]);
    mkdirSync(to, { recursive: true });
    cpSync(join(dir, 'package', 'LICENSE'), join(to, 'LICENSE'));
    for (const [cdn, file] of Object.entries(font.files)) {
      if (!js.includes(cdn))
        throw new Error(`the bundle no longer names ${cdn}: update the lock file`);
      cpSync(join(dir, 'package', 'files', file), join(to, file));
      js = js.replaceAll(cdn, `./fonts/${font.package.split('/')[1]}/${file}`);
    }
  }
  const left = js.match(/https:\/\/cdn\.jsdelivr\.net\/fontsource\/[^"'`)\s]*/);
  if (left) throw new Error(`a font is still loaded from the CDN: ${left[0]}`);
  writeFileSync(bundle, js);
}

export async function main(out = 'dist-cms', cache = 'node_modules/.cache/sveltia') {
  // Fail closed: remove any earlier build first, assemble in a temp folder, rename only at the end.
  rmSync(out, { recursive: true, force: true });
  const tmp = `${out}.tmp`;
  rmSync(tmp, { recursive: true, force: true });
  let iconV;
  try {
    const tgz = await fetchVerified(SVELTIA.url, SVELTIA.integrity, '@sveltia/cms', cache);
    const unpack = join(cache, `unpacked-${SVELTIA.version}`);
    untar(tgz, unpack, ['package/dist']);
    // The classic script and the chunks it loads; no source maps (as on the site) and no ESM copy.
    cpSync(join(unpack, 'package', 'dist'), tmp, {
      recursive: true,
      filter: (src) => !/\.map$|sveltia-cms\.mjs$/.test(src),
    });
    await vendorFonts(tmp, cache);
    await vendorBrandFonts(tmp, cache);
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    writeFileSync(join(tmp, 'brand.css'), brandCss(tokens));
    writeFileSync(join(tmp, 'preview.css'), previewCss(tokens));
    writeFileSync(join(tmp, 'brand.js'), BRAND_JS);
    if (!existsSync(LOGO))
      throw new Error(`${LOGO} is missing: the admin logo needs the brand pack`);
    cpSync(LOGO, join(tmp, 'symplycity-under-one-roof.svg'));
    cpSync(LOGO_REVERSE, join(tmp, 'symplycity-under-one-roof-reverse.svg'));
    const iconHash = createHash('sha256');
    for (const f of FAVICONS) {
      cpSync(f, join(tmp, f.split('/')[2]));
      iconHash.update(readFileSync(f));
    }
    for (const f of [LOGO, LOGO_REVERSE]) iconHash.update(readFileSync(f));
    // The icons and brand.css carry a version taken from their bytes, so a browser that cached the old red mark fetches the new one.
    iconV = iconHash.digest('hex').slice(0, 10);
    writeFileSync(join(tmp, 'app.html'), INDEX_HTML.replaceAll('__ICON_V__', iconV));
    writeFileSync(join(tmp, 'index.html'), STUB_INDEX_HTML);
    for (const f of OWNER_ASSETS) cpSync(join('cms/assets', f), join(tmp, f));
    for (const f of SERVER_FILES) {
      if (!existsSync(join('cms/server', f))) throw new Error(`cms/server/${f} is missing`);
      mkdirSync(join(tmp, f, '..'), { recursive: true });
      cpSync(join('cms/server', f), join(tmp, f));
    }
    writeFileSync(join(tmp, 'config.yml'), configYaml());
    writeFileSync(join(tmp, '.htaccess'), HTACCESS);
  } catch (err) {
    rmSync(tmp, { recursive: true, force: true });
    throw err;
  }
  renameSync(tmp, out);
  console.log(`CMS admin built in ${out}/ (Sveltia CMS ${SVELTIA.version}, integrity verified)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
