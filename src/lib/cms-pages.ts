// Where a CMS page (src/content/pages/<city|site>/<slug>.json) is served. One rule for the page route
// ([...cmsPage].astro) and the sitemap, so a published page is never built at one path and listed at
// another. A city page lives at /<city>/<slug>/, a site page at /<slug>/.
export function cmsPagePath(id: string): string {
  const [folder, ...rest] = id.split('/');
  const slug = rest.join('/');
  if (!slug) throw new Error(`src/content/pages/${id}.json: put pages in a city or site folder.`);
  return folder === 'site' ? `/${slug}/` : `/${folder}/${slug}/`;
}

/** A CMS page in the sitemap: published (drafts are not built) and not hidden from search engines.
 *  The CMS saves noindex: false when an editor turns the switch back off, so only true hides it. */
export function cmsPageInSitemap(data: { status: string; noindex?: boolean }): boolean {
  return data.status === 'published' && data.noindex !== true;
}
