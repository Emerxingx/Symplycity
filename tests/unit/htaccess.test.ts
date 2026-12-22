import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildHtaccess, COMPRESSIBLE_TYPES, CSP, SECURITY_HEADERS } from '../../src/lib/htaccess';
import expected from '../../security/expected-headers.json';

const AUTH = '/home/u/.htpasswds/public_html/staging.symplycity.com/passwd';
const staging = buildHtaccess({ target: 'preview', authUserFile: AUTH });
const production = buildHtaccess({ target: 'production' });

type Rule = { equals?: string; includes?: string[]; forbid?: string[] };

describe('security headers', () => {
  // The same rules the deployed S6.3 probe applies, so a header change fails here first.
  for (const [name, rule] of Object.entries(expected.headers as Record<string, Rule>)) {
    it(`${name} meets security/expected-headers.json`, () => {
      const key = Object.keys(SECURITY_HEADERS).find((k) => k.toLowerCase() === name);
      expect(key, `${name} is not set`).toBeDefined();
      const value = SECURITY_HEADERS[key!]!;
      if (rule.equals) expect(value.toLowerCase()).toBe(rule.equals.toLowerCase());
      for (const frag of rule.includes ?? []) expect(value).toContain(frag);
      for (const re of rule.forbid ?? []) expect(value).not.toMatch(new RegExp(re, 'i'));
    });
  }

  it('only names third-party origins listed in security/third-party-origins.txt', () => {
    const allowed = readFileSync('security/third-party-origins.txt', 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    for (const origin of CSP.match(/https:\/\/[^\s;]+/g) ?? []) expect(allowed).toContain(origin);
  });

  it('are sent on both targets', () => {
    for (const text of [staging, production])
      expect(text).toContain(`Header always set X-Frame-Options "DENY"`);
  });
});

describe('staging', () => {
  it('asks for a password on https pages only, from the given file', () => {
    expect(staging).toContain(`AuthUserFile "${AUTH}"`);
    expect(staging).toMatch(
      /<If "%\{HTTPS\} == 'on'[^\n]*\.well-known[^\n]*">\n {2}Require valid-user\n<\/If>/,
    );
  });
  it('is noindex and redirects to https://staging.symplycity.com', () => {
    expect(staging).toContain('X-Robots-Tag "noindex, nofollow"');
    expect(staging).toContain(
      'RewriteRule ^ https://staging.symplycity.com%{REQUEST_URI} [R=301,L]',
    );
  });
  it('refuses to build without a password file', () => {
    expect(() => buildHtaccess({ target: 'preview' })).toThrow(/authUserFile/);
    const relativePath = 'not/absolute';
    const withSpace = '/a b/file';
    expect(() => buildHtaccess({ target: 'utwebqdev', authUserFile: relativePath })).toThrow();
    expect(() => buildHtaccess({ target: 'preview', authUserFile: withSpace })).toThrow();
  });
});

describe('caching and compression', () => {
  const targets = { staging, production };

  for (const [name, text] of Object.entries(targets)) {
    it(`${name}: fingerprinted /_astro/ files are immutable for a year`, () => {
      expect(text).toContain(
        `<If "%{REQUEST_URI} =~ m#^/_astro/#">\n    Header set Cache-Control "public, max-age=31536000, immutable"\n  </If>`,
      );
    });

    it(`${name}: everything else (HTML, version.json, robots.txt, sitemap.xml) revalidates`, () => {
      expect(text).toContain(`  <Else>\n    Header set Cache-Control "no-cache"\n  </Else>`);
      // Successful responses only: a 404 under /_astro/ must never be cached as immutable.
      expect(text).not.toMatch(/Header always set Cache-Control/);
    });

    it(`${name}: compresses text with brotli then gzip, never fonts or images`, () => {
      const brotli = text.indexOf('BROTLI_COMPRESS');
      const deflate = text.indexOf('AddOutputFilterByType DEFLATE');
      expect(brotli).toBeGreaterThan(-1);
      expect(deflate).toBeGreaterThan(brotli);
      for (const type of ['text/html', 'text/css', 'text/javascript', 'application/json'])
        expect(COMPRESSIBLE_TYPES).toContain(type);
      expect(COMPRESSIBLE_TYPES.join(' ')).not.toMatch(/font|woff|image\/(png|jpe?g|webp|avif)/);
    });

    it(`${name}: serves the built 404 page for every 404`, () => {
      expect(text).toContain('ErrorDocument 404 /404.html');
    });

    it(`${name}: missing paths go to the 404 script, guarded so a deploy without it still uses ErrorDocument (SC-LIVE-92)`, () => {
      expect(text).toContain('RewriteCond %{DOCUMENT_ROOT}/404.php -f');
      expect(text).toContain('RewriteRule ^ /404.php [L]');
      // Before the R=404 rules, which stay as the fallback; never a redirect: the script sets the status itself.
      const script = text.indexOf('RewriteRule ^ /404.php [L]');
      expect(script).toBeGreaterThan(text.indexOf('RewriteRule ^\\.well-known/ - [L]'));
      expect(script).toBeGreaterThan(text.indexOf('RewriteRule ^nominate/?$ /maple-meadows/#'));
      expect(script).toBeLessThan(text.indexOf('RewriteRule ^ - [R=404,L]'));
      expect(text).toContain('RewriteRule (^|/)\\. /404.php [L]');
      expect(text).toContain('RewriteRule (^|/)\\. - [R=404,L]');
    });

    it(`${name}: every 404 script rule is guarded and skips /_astro/, so a missing asset is never cached as immutable`, () => {
      const blocks = text.split('RewriteCond %{DOCUMENT_ROOT}/404.php -f\n').slice(1);
      expect(blocks).toHaveLength(2);
      expect(text.match(/ \/404\.php \[L\]/g)).toHaveLength(2);
      for (const b of blocks) expect(b).toMatch(/^RewriteCond %\{REQUEST_URI\} !\^\/_astro\/\n/);
    });

    it(`${name}: switches off inherited Passenger apps (static site)`, () => {
      expect(text).toContain('<IfModule mod_passenger.c>\n  PassengerEnabled off\n</IfModule>');
    });

    it(`${name}: every cache and compression directive sits inside <IfModule>`, () => {
      let depth = 0;
      for (const line of text.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.startsWith('<IfModule')) depth++;
        else if (trimmed === '</IfModule>') depth--;
        else if (/^(Header set Cache-Control|AddOutputFilterByType)/.test(trimmed))
          expect(depth, trimmed).toBeGreaterThan(0);
        expect(depth).toBeGreaterThanOrEqual(0);
      }
      expect(depth).toBe(0);
    });
  }
});

describe('security settings are unchanged by the cache rules', () => {
  for (const [name, text] of Object.entries({ staging, production })) {
    it(`${name}: every security header, the CSP and X-Powered-By removal are sent`, () => {
      for (const [k, v] of Object.entries(SECURITY_HEADERS))
        expect(text).toContain(`  Header always set ${k} "${v}"`);
      expect(text).toContain(`Header always set Content-Security-Policy "${CSP}"`);
      expect(text).toContain('Header always unset X-Powered-By');
      expect(text).toContain('Options -Indexes -MultiViews');
    });
  }

  it('staging keeps its password block and noindex', () => {
    expect(staging).toContain('AuthType Basic');
    expect(staging).toContain(`AuthUserFile "${AUTH}"`);
    expect(staging).toContain('  Require valid-user');
    expect(staging).toContain('Header always set X-Robots-Tag "noindex, nofollow"');
  });
});

describe('/nominate/ (R1)', () => {
  for (const [name, text] of Object.entries({ staging, production })) {
    it(`${name}: 302s /nominate and /nominate/ to /maple-meadows/#nominate on the same host`, () => {
      const rule = 'RewriteRule ^nominate/?$ /maple-meadows/#nominate [R=302,NE,L]';
      expect(text).toContain(rule);
      // with a query (UTMs), it goes before the fragment, never after it
      expect(text).toContain(
        [
          'RewriteCond %{QUERY_STRING} .',
          'RewriteRule ^nominate/?$ /maple-meadows/?%{QUERY_STRING}#nominate [R=302,NE,L]',
          rule,
        ].join('\n'),
      );
      // after the one-hop canonical redirect, so http and apex reach the canonical host first
      expect(text.indexOf(rule)).toBeGreaterThan(text.indexOf('[R=301,L]'));
    });
  }
});

describe('production', () => {
  it('has no password and no noindex', () => {
    expect(production).not.toMatch(/Auth|Require|noindex/);
  });
  it('sends apex and http to https://www in one hop', () => {
    expect(production).toContain('RewriteCond %{HTTP_HOST} !^www\\.symplycity\\.com$ [NC]');
    expect(production).toContain(
      'RewriteRule ^ https://www.symplycity.com%{REQUEST_URI} [R=301,L]',
    );
  });
  it('hides dotfiles and index-less folders behind 404, and keeps .well-known reachable', () => {
    expect(production).toContain('Options -Indexes');
    expect(production).toContain('RewriteRule (^|/)\\. - [R=404,L]');
    expect(production.indexOf('^\\.well-known/ - [L]')).toBeLessThan(
      production.indexOf('[R=301,L]'),
    );
  });
});
