// CMS pages (src/content/pages/<city|site>/<slug>.json): which ones search engines may see.

/** A CMS page in the sitemap: published (drafts are not built) and not hidden from search engines.
 *  The CMS saves noindex: false when an editor turns the switch back off, so only true hides it. */
export function cmsPageInSitemap(data: { status: string; noindex?: boolean }): boolean {
  return data.status === 'published' && data.noindex !== true;
}
