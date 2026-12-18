// The site search index (owner directive Dec 17): built at deploy time from the pages, the magazine
// editions and the communities, so a new page, edition or city is searchable with no change here. It lists
// only public, indexable destinations; the search page filters it in the browser (public/js/search.js), with
// no third-party service and no tracking.
import { getCollection } from 'astro:content';
import { cities } from './cities';
import { cmsPageInSitemap, cmsPagePath } from './cms-pages';
import { cardText } from './editions';
import { home } from './home';
import { today } from './now';
import { PAGES } from './seo';

export interface SearchEntry {
  /** What kind of result: Page, Magazine, Community. */
  kind: string;
  title: string;
  text: string;
  href: string;
}

export async function searchIndex(): Promise<SearchEntry[]> {
  const entries: SearchEntry[] = [];
  const seen = new Set<string>();
  const add = (e: SearchEntry) => {
    if (seen.has(e.href + e.kind)) return;
    seen.add(e.href + e.kind);
    entries.push(e);
  };
  for (const p of Object.values(PAGES))
    add({
      kind: 'Page',
      title: p.title.replace(/ \| SymplyCity$/, ''),
      text: p.description,
      href: p.path,
    });
  for (const c of await getCollection('pages', (x) => cmsPageInSitemap(x.data, today())))
    add({
      kind: 'Page',
      title: c.data.seo.title.replace(/ \| SymplyCity$/, ''),
      text: c.data.seo.description,
      href: cmsPagePath(c.id),
    });
  for (const e of home.rail.editions) {
    const t = cardText(e);
    const href = e.edition_href ?? e.href;
    if (!href) continue; // a quarter-only preview has no page to search for
    add({
      kind: 'Magazine',
      title: `${t.title}, ${t.edition}`,
      text: `${t.label}${t.upcoming ? '. Coming soon' : ''}`,
      href,
    });
  }
  for (const c of cities)
    add({
      kind: 'Community',
      title: c.display_title,
      text: c.seo_place_label,
      href: `/${c.id}/`,
    });
  return entries;
}
