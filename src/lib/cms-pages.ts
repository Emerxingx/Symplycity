// Where a CMS page (src/content/pages/<city|site>/<slug>.json) is served. One rule for the page route
// ([...cmsPage].astro) and the sitemap, so a published page is never built at one path and listed at
// another. A city page lives at /<city>/<slug>/, a site page at /<slug>/.
export function cmsPagePath(id: string): string {
  const [folder, ...rest] = id.split('/');
  const slug = rest.join('/');
  if (!slug) throw new Error(`src/content/pages/${id}.json: put pages in a city or site folder.`);
  return folder === 'site' ? `/${slug}/` : `/${folder}/${slug}/`;
}

type PageState = { status: string; publish_on?: string | undefined };

/** Is this page public in a build made on `today` (YYYY-MM-DD)? Published pages always; a scheduled page from its
 *  publish day on; drafts never. One rule for the page route, the sitemap and the search index. */
export function cmsPageIsLive(data: PageState, today: string): boolean {
  if (data.status === 'published') return true;
  return data.status === 'scheduled' && !!data.publish_on && data.publish_on <= today;
}

/** A CMS page in the sitemap: live (see cmsPageIsLive) and not hidden from search engines.
 *  The CMS saves noindex: false when an editor turns the switch back off, so only true hides it. */
export function cmsPageInSitemap(
  data: PageState & { noindex?: boolean | undefined },
  today: string,
): boolean {
  return cmsPageIsLive(data, today) && data.noindex !== true;
}
