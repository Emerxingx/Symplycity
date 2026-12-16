// The footer links the standards and accessibility pages from every page (R1, DEF-ARCH-2). They are
// CMS pages, so the links only hold while those pages stay published: this fails before a dead link.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cmsPagePath } from '../../src/lib/cms-pages';
import { ACCESSIBILITY_HREF, FOOTER_COLUMNS, STANDARDS_HREF } from '../../src/lib/nav';

const footerHrefs = FOOTER_COLUMNS.flatMap((c) => c.items.map((i) => i.href));

describe('footer R1 links', () => {
  it.each([
    [STANDARDS_HREF, 'site/about/standards'],
    [ACCESSIBILITY_HREF, 'site/accessibility'],
  ])('%s is in the footer and is a published CMS page', (href, id) => {
    expect(footerHrefs).toContain(href);
    expect(cmsPagePath(id)).toBe(href);
    const page = JSON.parse(readFileSync(`src/content/pages/${id}.json`, 'utf8'));
    expect(page.status).toBe('published');
    expect(page.noindex).not.toBe(true);
  });
});
