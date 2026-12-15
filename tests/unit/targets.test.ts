import { describe, expect, it } from 'vitest';
import { targetHref, isExternal } from '../../src/lib/targets';
import { disallowedMarkup, unsafeMarkdownLinks, renderMarkdown } from '../../src/lib/markdown';
import { BOOK_HREF } from '../../src/lib/nav';
import { site } from '../../src/lib/site';
import type { Link } from '../../src/lib/schemas';

const link = (over: Partial<Link> = {}): Link => ({
  code: 'MM01-COVER',
  kind: 'qr',
  placement: 'cover',
  destination: { type: 'external', url: 'https://example.org/menu' },
  utm: { source: 'print', medium: 'qr', campaign: 'mm-2027-01' },
  owner: 'avi',
  status: 'active',
  created_on: '2026-12-01',
  ...over,
});

describe('block link targets', () => {
  it('internal paths, booking, phone and email come from the site, not the page', () => {
    expect(targetHref({ kind: 'internal', path: '/about/' }, [])).toBe('/about/');
    expect(targetHref({ kind: 'book' }, [])).toBe(BOOK_HREF);
    expect(targetHref({ kind: 'phone' }, [])).toBe(site.contact.phoneHref);
    expect(targetHref({ kind: 'email' }, [])).toBe(`mailto:${site.contact.email}`);
  });

  it('outside URLs only through an active register entry, with its UTMs', () => {
    const href = targetHref({ kind: 'link', code: 'MM01-COVER' }, [link()]);
    expect(href).toMatch(/^https:\/\/example\.org\/menu\?/);
    expect(href).toContain('utm_content=MM01-COVER');
    expect(isExternal(href)).toBe(true);
  });

  it('fails the build for an unknown or retired code', () => {
    expect(() => targetHref({ kind: 'link', code: 'NOPE' }, [link()])).toThrow(/not an active/);
    expect(() =>
      targetHref({ kind: 'link', code: 'MM01-COVER' }, [link({ status: 'retired' })]),
    ).toThrow(/not an active/);
  });
});

describe('rich-text Markdown', () => {
  it('keeps site links and anchors', async () => {
    const html = await renderMarkdown('### Hi\n\nSee [about](/about/) and [faq](#faq).', 'test');
    expect(html).toContain('<h3');
    expect(html).toContain('href="/about/"');
  });

  it('refuses outside, protocol-relative and script links', async () => {
    expect(
      unsafeMarkdownLinks('<a href="https://x.com">x</a><a href="//x.com">y</a>'),
    ).toHaveLength(2);
    await expect(renderMarkdown('[x](javascript:alert(1))', 'page.json')).rejects.toThrow(
      /page\.json: Markdown links must be site paths/,
    );
    await expect(renderMarkdown('[x](https://example.org)', 'p')).rejects.toThrow(/site paths/);
  });

  it('refuses raw HTML, images and stray attributes', async () => {
    await expect(renderMarkdown('<div>x</div>', 'p')).rejects.toThrow(/<div>/);
    await expect(renderMarkdown('![a cat](/cat.jpg)', 'p')).rejects.toThrow(/<img>/);
    expect(disallowedMarkup('<p onclick="x">a</p><h3 id="a">b</h3>')).toEqual(['onclick on <p>']);
  });
});
