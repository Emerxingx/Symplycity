import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildHtaccess, CSP, SECURITY_HEADERS } from '../../src/lib/htaccess';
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
