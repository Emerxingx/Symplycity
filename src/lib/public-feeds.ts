// Public JSON feeds (/api/home.json, /api/editions.json). Built from an explicit allow-list of fields
// of already-validated content, so a new field added to a content file never reaches the feed by
// accident. Drafts, upcoming issues' internals, the reader's unapproved pages, leads, advertisers and
// account data are never read here.
import { home } from './home';
import { ALBION_LIFE } from './past-editions';
import { PAGES } from './seo';

const img = (i: { src: string; alt: string; decorative?: boolean }) => ({
  src: i.src,
  alt: i.decorative ? '' : i.alt,
});

export function homeFeed() {
  return {
    hero: {
      heading: home.hero.heading,
      support: home.hero.support,
      image: img(home.hero.image),
    },
    magazines: home.rail.editions.map((e) => ({
      title: e.title,
      community: e.community,
      month: e.month ?? null,
      quarter: e.quarter ?? null,
      status: e.status,
      href: e.href ?? null,
      edition_type: e.edition_type ?? null,
      cover: e.cover ? img(e.cover) : null,
    })),
    panels: home.panels.map((p) => ({ heading: p.heading })),
  };
}

export function editionsFeed() {
  return {
    publication: ALBION_LIFE.name,
    editions: ALBION_LIFE.editions.map((e) => ({
      month: e.month,
      name: e.name,
      summary: e.summary,
      topics: e.topics,
      href: e.month === '2026-11' ? PAGES.albionLifeNov.path : PAGES.albionLifeOct.path,
    })),
  };
}
