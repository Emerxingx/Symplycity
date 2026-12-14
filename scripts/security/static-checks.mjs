// Static security checks S3 (code rules) and S4 (build output), handoff Appendix C.
// Pure functions over a folder: each returns a list of findings (strings). Empty = pass.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

const TEXT = /\.(astro|[cm]?[jt]sx?|html?|css|json|md|mdx|txt|xml|svg|toml|ya?ml|webmanifest)$/i;
const IMAGE = /\.(jpe?g|png|webp)$/i;

/** Every file under `dir` (recursive), as absolute paths. Missing dir = []. */
export function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') out.push(...walk(p));
    } else out.push(p);
  }
  return out;
}

const rel = (root, p) => relative(root, p).split(sep).join('/');

/** Non-comment, non-blank lines of a config file in security/. */
export function listFile(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+#.*$/, '').trim())
    .filter((l) => l && !l.startsWith('#'));
}

/** S3: project grep rules over src/, public/ and netlify/, minus security/allowlist.txt. */
export function grepRules(root, rules, allowlist) {
  const allowed = new Set(allowlist);
  const findings = [];
  for (const dir of ['src', 'public', 'netlify']) {
    for (const file of walk(join(root, dir)).filter((f) => TEXT.test(f))) {
      const path = rel(root, file);
      const text = readFileSync(file, 'utf8');
      for (const rule of rules) {
        if (allowed.has(`${path}:${rule.id}`)) continue;
        const re = new RegExp(rule.pattern);
        text.split(/\r?\n/).forEach((line, i) => {
          if (re.test(line)) findings.push(`${path}:${i + 1} ${rule.id} (${rule.why})`);
        });
      }
      // A postMessage listener must check event.origin (C11).
      if (/addEventListener\(\s*['"]message['"]/.test(text) && !/\.origin\b/.test(text)) {
        if (!allowed.has(`${path}:message-origin`)) {
          findings.push(`${path} message-origin (message listener without an origin check)`);
        }
      }
    }
  }
  return findings;
}

/** S4: source maps, dotfiles, junk and dev-server leftovers in dist/. */
export function outputHygiene(dist) {
  const findings = [];
  const junk =
    /(^|\/)(\.env[^/]*|[^/]*\.(pem|key|bak|orig|swp|log|map)|\.git|\.DS_Store|desktop\.ini|Thumbs\.db|package(-lock)?\.json)$/i;
  const dev =
    /\/@vite\/client|\/@fs\/|\/@id\/|__vite_ping|astro-dev-toolbar|localhost:\d+|127\.0\.0\.1/;
  for (const file of walk(dist)) {
    const path = rel(dist, file);
    if (path.startsWith('.well-known/')) continue;
    if (junk.test(path) || path.split('/').some((s) => s === '.git')) {
      findings.push(`${path} must not be in the build output`);
      continue;
    }
    if (!TEXT.test(path)) continue;
    const text = readFileSync(file, 'utf8');
    if (/sourceMappingURL=/.test(text)) findings.push(`${path} references a source map`);
    const m = text.match(dev);
    if (m) findings.push(`${path} contains dev-server string "${m[0]}"`);
  }
  return findings;
}

/** S4: the value of each named secret env var must not appear in dist/ (prints names only). */
export function secretValues(dist, names, env = process.env) {
  const values = names.map((n) => [n, env[n]]).filter(([, v]) => v && v.length >= 8);
  if (values.length === 0) return [];
  const findings = [];
  for (const file of walk(dist).filter((f) => TEXT.test(f))) {
    const text = readFileSync(file, 'utf8');
    for (const [name, value] of values) {
      if (text.includes(value)) findings.push(`${rel(dist, file)} contains the value of ${name}`);
    }
  }
  return findings;
}

const htmlFiles = (dist) => walk(dist).filter((f) => /\.html?$/i.test(f));
const attr = (tag, name) =>
  tag
    .match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
    ?.slice(1)
    .find((v) => v !== undefined);
const hasAttr = (tag, name) => new RegExp(`\\s${name}(\\s|=|/?>)`, 'i').test(tag);

/** S4 / G9: noindex by target. Non-production: every page noindex. Production: none. */
export function noindex(dist, target) {
  const findings = [];
  for (const file of htmlFiles(dist)) {
    const html = readFileSync(file, 'utf8');
    const robots = (html.match(/<meta\b[^>]*>/gi) ?? []).find((t) =>
      /name\s*=\s*["']?robots/i.test(t),
    );
    const isNoindex = robots ? /noindex/i.test(attr(robots, 'content') ?? '') : false;
    if (target !== 'production' && !isNoindex) {
      findings.push(
        `${rel(dist, file)} has no <meta name="robots" content="noindex"> (target ${target})`,
      );
    }
    if (target === 'production' && isNoindex) {
      findings.push(`${rel(dist, file)} is noindex in a production build`);
    }
  }
  if (target !== 'production' && existsSync(join(dist, 'sitemap-index.xml'))) {
    findings.push(`sitemap-index.xml must not exist outside production`);
  }
  return findings;
}

/** S4: forms (POST, honeypot, no uploads, no pre-ticked consent). */
export function forms(dist) {
  const findings = [];
  for (const file of htmlFiles(dist)) {
    const path = rel(dist, file);
    const html = readFileSync(file, 'utf8');
    for (const form of html.match(/<form\b[\s\S]*?<\/form>/gi) ?? []) {
      const open = form.match(/<form\b[^>]*>/i)[0];
      if ((attr(open, 'method') ?? 'get').toLowerCase() !== 'post')
        findings.push(`${path} form is not method=post`);
      if (!/netlify-honeypot|name\s*=\s*["']?(bot-field|website_url)/i.test(form)) {
        findings.push(`${path} form has no honeypot field`);
      }
      for (const input of form.match(/<input\b[^>]*>/gi) ?? []) {
        const type = (attr(input, 'type') ?? 'text').toLowerCase();
        if (type === 'file') findings.push(`${path} has a file upload (none allowed in phase 1)`);
        if (type === 'checkbox' && hasAttr(input, 'checked')) {
          findings.push(`${path} has a pre-ticked checkbox "${attr(input, 'name') ?? '?'}" (CASL)`);
        }
      }
    }
  }
  return findings;
}

/** S4: third-party origins, and inline scripts by SHA-256 (they must also be in the CSP). */
export function thirdParty(dist, allowedOrigins, inlineHashes = []) {
  const allowed = new Set(allowedOrigins);
  const hashes = new Set(inlineHashes);
  const findings = [];
  const pairs = [
    ['script', 'src'],
    ['iframe', 'src'],
    ['img', 'src'],
    ['source', 'src'],
    ['link', 'href'],
    ['form', 'action'],
  ];
  for (const file of htmlFiles(dist)) {
    const path = rel(dist, file);
    const html = readFileSync(file, 'utf8');
    for (const [tag, name] of pairs) {
      for (const t of html.match(new RegExp(`<${tag}\\b[^>]*>`, 'gi')) ?? []) {
        if (tag === 'link' && !/rel\s*=\s*["']?(stylesheet|preload|modulepreload|icon)/i.test(t))
          continue;
        const url = attr(t, name) ?? '';
        if (/^http:\/\//i.test(url)) findings.push(`${path} <${tag}> loads over http: ${url}`);
        else if (/^(https:)?\/\//i.test(url)) {
          const origin = new URL(url, 'https://x.invalid').origin;
          if (!allowed.has(origin))
            findings.push(`${path} <${tag}> origin ${origin} is not in third-party-origins.txt`);
        }
      }
    }
    for (const [, open, body] of html.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)) {
      if (attr(open, 'src') || /application\/ld\+json/i.test(open) || !body.trim()) continue;
      const hash = `sha256-${createHash('sha256').update(body).digest('base64')}`;
      if (!hashes.has(hash))
        findings.push(
          `${path} has an inline <script> (${hash}) not in security/inline-script-hashes.txt`,
        );
    }
  }
  return findings;
}

/** True if IFD0 of the TIFF block at `start` has a GPS IFD pointer (tag 0x8825). */
function tiffHasGps(buf, start) {
  const le = buf.toString('latin1', start, start + 2) === 'II';
  const u16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  if (start + 8 > buf.length) return false;
  const ifd = start + u32(start + 4);
  if (ifd + 2 > buf.length) return false;
  const count = u16(ifd);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > buf.length) return false;
    if (u16(entry) === 0x8825) return true;
  }
  return false;
}

/** True if a JPEG, PNG or WebP carries an Exif GPS block. */
export function imageHasGps(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let o = 2;
    while (o + 4 <= buf.length && buf[o] === 0xff) {
      const marker = buf[o + 1];
      const len = buf.readUInt16BE(o + 2);
      if (marker === 0xe1 && buf.toString('latin1', o + 4, o + 10) === 'Exif\0\0') {
        if (tiffHasGps(buf, o + 10)) return true;
      }
      if (marker === 0xda) break; // start of scan: no more metadata
      o += 2 + len;
    }
    return false;
  }
  if (buf.toString('latin1', 1, 4) === 'PNG') {
    for (let o = 8; o + 8 <= buf.length;) {
      const len = buf.readUInt32BE(o);
      if (buf.toString('latin1', o + 4, o + 8) === 'eXIf' && tiffHasGps(buf, o + 8)) return true;
      o += 12 + len;
    }
    return false;
  }
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') {
    for (let o = 12; o + 8 <= buf.length;) {
      const len = buf.readUInt32LE(o + 4);
      if (buf.toString('latin1', o, o + 4) === 'EXIF') {
        const s = buf.toString('latin1', o + 8, o + 14) === 'Exif\0\0' ? o + 14 : o + 8;
        if (tiffHasGps(buf, s)) return true;
      }
      o += 8 + len + (len % 2);
    }
  }
  return false;
}

/** S4: no GPS EXIF in images under any of `dirs`. */
export function exifGps(dirs) {
  const findings = [];
  for (const dir of dirs) {
    for (const file of walk(dir).filter((f) => IMAGE.test(f))) {
      if (statSync(file).size > 0 && imageHasGps(readFileSync(file))) {
        findings.push(`${rel(dir, file)} has GPS EXIF data (strip it before committing)`);
      }
    }
  }
  return findings;
}

/** S4: server endpoints must all be in security/endpoints.txt. */
export function endpoints(root, listed) {
  const known = new Set(listed.map((l) => l.split('|')[0].trim()));
  const found = [
    ...walk(join(root, 'netlify', 'functions')),
    ...walk(join(root, 'netlify', 'edge-functions')),
    ...walk(join(root, 'src', 'pages')).filter((f) => {
      const p = rel(root, f);
      if (p.startsWith('src/pages/api/')) return true;
      return (
        /\.(astro|[jt]s)$/.test(p) &&
        /export\s+const\s+prerender\s*=\s*false/.test(readFileSync(f, 'utf8'))
      );
    }),
  ].map((f) => rel(root, f));
  return found
    .filter((p) => !known.has(p))
    .map((p) => `${p} is a server endpoint not listed in security/endpoints.txt`);
}
