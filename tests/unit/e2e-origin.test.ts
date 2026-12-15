// tests/e2e/origin.ts: only the exact e2e preview origin counts as the site's own. support.ts adds the
// site's security headers to those responses only, and counts every other origin as a third party.
import { describe, expect, it } from 'vitest';
import { isOwnUrl, OWN_ORIGIN } from '../e2e/origin';

describe('e2e own origin', () => {
  it('is the preview server the Playwright config starts', () => {
    expect(OWN_ORIGIN).toBe('http://127.0.0.1:4323');
  });

  it.each([`${OWN_ORIGIN}/`, `${OWN_ORIGIN}/book/?utm_source=x`, `${OWN_ORIGIN}/_astro/a.css`])(
    'own: %s',
    (url) => expect(isOwnUrl(url)).toBe(true),
  );

  it.each([
    'https://calendly.com/emerxing?embed_domain=www.symplycity.com',
    'https://www.youtube-nocookie.com/embed/x',
    'http://127.0.0.1:4324/', // another port
    'https://127.0.0.1:4323/', // another scheme
    'http://localhost:4323/', // the server binds 127.0.0.1 only
    'http://127.0.0.1.evil.example:4323/', // a look-alike host
    'data:text/html,x',
    'not a url',
  ])('not own: %s', (url) => expect(isOwnUrl(url)).toBe(false));
});
