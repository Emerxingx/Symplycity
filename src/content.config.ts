// Content collections (hot file, P-05). Schemas live in src/lib/schemas.ts so the policy gates
// (src/policy) use the same ones. Advertisers, profiles, stories and offers are registered by the
// rows that first add their content (F-13, C-09); the gates already check them.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import * as s from './lib/schemas';

const json = (base: string) => glob({ pattern: '**/*.json', base: `./src/content/${base}` });

export const collections = {
  settings: defineCollection({ loader: json('settings'), schema: s.settingsSchema }),
  cities: defineCollection({ loader: json('cities'), schema: s.citySchema }),
  'ad-positions': defineCollection({ loader: json('ad-positions'), schema: s.adPositionsSchema }),
  'rate-cards': defineCollection({ loader: json('rate-cards'), schema: s.rateCardSchema }),
  categories: defineCollection({ loader: json('categories'), schema: s.categoriesSchema }),
  team: defineCollection({ loader: json('team'), schema: s.teamSchema }),
  links: defineCollection({ loader: json('links'), schema: s.linkRegisterSchema }),
  // ADR-0004: CMS pages built from blocks (pages/<city|site>/<slug>.json) and the running banner.
  pages: defineCollection({ loader: json('pages'), schema: s.pageSchema }),
  banners: defineCollection({ loader: json('banners'), schema: s.bannerSchema }),
};
