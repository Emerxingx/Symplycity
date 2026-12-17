// Social accounts and sharing (owner directive Dec 17): only verified, active, real profile URLs are ever
// shown; sameAs and the footer read the same single source; share links use the canonical URL.
import { describe, expect, it } from 'vitest';
import raw from '../../src/data/social.json';
import {
  allAccounts,
  cityAccounts,
  corporateAccounts,
  PLATFORMS,
  sameAs,
  shareTargets,
  socialSchema,
} from '../../src/lib/social';
import { organization } from '../../src/lib/seo';
import { ICON_PATHS } from '../../src/lib/social-icons';

describe('social accounts', () => {
  it('parse against the schema (https, platform host, profile path, city rule)', () => {
    expect(() => socialSchema.parse(raw)).not.toThrow();
  });

  it('are never placeholders, empty, or platform home pages', () => {
    for (const a of allAccounts()) {
      expect(a.url).toMatch(/^https:\/\/[^/]+\/.+/);
      expect(a.url).not.toMatch(/example|placeholder|your-?handle|todo|tbd|#$/i);
      expect(a.verified, `${a.id} is listed but unverified`).toBe(true);
      expect(PLATFORMS[a.platform]).toBeTruthy();
      expect(ICON_PATHS[a.platform], `${a.platform} has an icon`).toBeTruthy();
    }
  });

  it('keep the corporate and city accounts apart', () => {
    for (const a of corporateAccounts()) expect(a.city).toBeNull();
    expect(cityAccounts('maple-meadows').every((a) => a.city === 'maple-meadows')).toBe(true);
  });

  it('feed Organization sameAs from the same source', () => {
    expect(sameAs()).toEqual(corporateAccounts().map((a) => a.url));
    const org = organization() as { sameAs?: string[] };
    expect(org.sameAs ?? []).toEqual(sameAs());
  });

  it('build share links for the canonical URL, without an Instagram share', () => {
    const t = shareTargets(
      'https://symplycity.com/albion-life/2026-11/',
      'Albion Life, November 2026',
    );
    expect(t.map((x) => x.id)).toEqual(['facebook', 'linkedin', 'whatsapp', 'email']);
    for (const x of t)
      expect(decodeURIComponent(x.href)).toContain('https://symplycity.com/albion-life/2026-11/');
  });
});
