// Link targets in CMS blocks (src/lib/blocks.ts targetSchema) to hrefs. Phone, email and booking come
// from settings; outside URLs only through an active entry in the link register (G7), with its UTMs.
// Pure, so it is unit-tested without Astro; components pass the `links` collection in.
import type { z } from 'astro/zod';
import type { targetSchema } from './blocks';
import { linkTarget } from './derive';
import { BOOK_HREF } from './nav';
import { bookingPath } from './cities';
import type { City, Link } from './schemas';
import { ORIGIN } from './seo';
import { site } from './site';

export type Target = z.infer<typeof targetSchema>;

/** `city`: the page's city, so `book` reaches its publisher's /<city>/book/ when there is one (D22). */
export function targetHref(target: Target, links: readonly Link[], city?: City): string {
  switch (target.kind) {
    case 'internal':
      return target.path!;
    case 'book':
      return city ? bookingPath(city) : BOOK_HREF;
    case 'phone':
      return site.contact.phoneHref;
    case 'email':
      return `mailto:${site.contact.email}`;
    case 'link': {
      const link = links.find((l) => l.code === target.code);
      if (!link || link.status !== 'active') {
        throw new Error(`Link code "${target.code}" is not an active entry in the link register.`);
      }
      return linkTarget(link, ORIGIN);
    }
  }
}

/** True for links that leave the site (shown with rel="noopener" and an "external" hint). */
export const isExternal = (href: string) => /^https?:\/\//.test(href) && !href.startsWith(ORIGIN);
