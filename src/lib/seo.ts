// On-page SEO for the launch pages (handoff §6.3, Appendix I): titles, descriptions, canonicals,
// robots.txt, the sitemap and JSON-LD. One registry, so the sitemap, the pages and the length
// tests all read the same titles. D21: titles and schema names use site.brandName ("SymplyCity");
// descriptions are prose and keep the plain noun.
import { z } from 'zod';
import type { DeployTarget } from './deploy-target';
import seoOverridesJson from '../data/seo-overrides.json';
import { ALBION_LIFE, type PastEdition } from './past-editions';
import type { City } from './schemas';
import { site } from './site';
import { sameAs } from './social';

export const ORIGIN = 'https://www.symplycity.com';
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

export interface PageSeo {
  path: string;
  title: string;
  description: string;
}

const BASE_PAGES = {
  home: {
    path: '/',
    title: `${site.brandName} | Community Magazines and Local Stories`,
    description:
      'A family of community magazines published by EmerXing Media. Meet the neighbours, groups and local businesses that shape your city.',
  },
  city: {
    path: '/maple-meadows/',
    title: `Maple Ridge & Pitt Meadows Magazine | ${site.brandName}`,
    description: `${site.title} tells the stories of Maple Ridge & Pitt Meadows, BC. Meet local people and businesses, or nominate a story.`,
  },
  advertiseNational: {
    path: '/advertise/',
    title: `Advertise in Your Local Community Magazine | ${site.brandName}`,
    description:
      "Advertise in SymplyCity, the free community magazine built around local stories. Find your city's magazine or tell us your postal code. Rates: ask us.",
  },
  advertise: {
    path: '/maple-meadows/advertise/',
    title: `Advertise in Maple Ridge & Pitt Meadows | ${site.brandName}`,
    description: `Become a Founding Partner of ${site.title}, one business per category. Book a Meeting and ask us about rates for your business.`,
  },
  about: {
    path: '/about/',
    title: `About ${site.brandName} | Community Magazines by EmerXing Media`,
    description:
      'A family of free community magazines published by EmerXing Media. Each city has its own title, built around the people who live and work there.',
  },
  albionLife: {
    path: '/albion-life/',
    title: `Albion Life, Maple Ridge: Back Issues | ${site.brandName}`,
    description:
      'The October and November 2026 editions of Albion Life, the Maple Ridge community magazine EmerXing Media published before SymplyCity.',
  },
  book: {
    path: '/book/',
    title: `Book a Meeting: Advertising or Publishing | ${site.brandName}`,
    description:
      'Book a Meeting with the SymplyCity team: plan your place as a Founding Partner advertiser, or talk about publishing SymplyCity in your own city.',
  },
  contact: {
    path: '/contact/',
    title: `Contact Us | ${site.brandName}`,
    description: `Send ${site.brandName} a question about our magazines, advertising, community stories or publishing. We reply by email.`,
  },
  publisher: {
    path: '/become-a-publisher/',
    title: `Become a Publisher | ${site.brandName}`,
    description:
      'Interested in publishing a community magazine in your city? Tell us about yourself and your community, and we will reply by email.',
  },
  magazines: {
    path: '/magazines/',
    title: `Our Magazines | ${site.brandName}`,
    description:
      'One community magazine for each city, written with the people who live there. Browse our titles and their back issues, or find your city.',
  },
  communities: {
    path: '/communities/',
    title: `Find Your Community | ${site.brandName}`,
    description:
      'Find your city or community and open its SymplyCity magazine. More cities will appear here as their magazines are ready.',
  },
  mission: {
    path: '/mission-and-vision/',
    title: `Mission and Vision | ${site.brandName}`,
    description:
      'What SymplyCity is for: one magazine for each city, built community by community, and the trusted local voice of every city it serves.',
  },
  faq: {
    path: '/faq/',
    title: `Questions and Answers | ${site.brandName}`,
    description:
      'Answers about SymplyCity magazines: how to be featured, how paid content is labelled, what we never print, and how to ask about advertising or publishing.',
  },
  albionLifeNov: {
    path: '/albion-life/2026-11/',
    title: `Albion Life, November 2026 Edition | ${site.brandName}`,
    description:
      'Inside the November 2026 edition of Albion Life: the Bell-Irving Hatchery, Albion and Kanaka history, local events and more from Maple Ridge.',
  },
  albionLifeOct: {
    path: '/albion-life/2026-10/',
    title: `Albion Life, October 2026 Launch Edition | ${site.brandName}`,
    description:
      'Inside the October 2026 edition of Albion Life: a family-run Albion market, a guide to shopping local and the start of a new sports column.',
  },
} as const satisfies Record<string, PageSeo>;

export type PageKey = keyof typeof BASE_PAGES;
export const PAGE_KEYS = Object.keys(BASE_PAGES) as [PageKey, ...PageKey[]];

/**
 * src/data/seo-overrides.json: search title and description replacements for the coded pages, editable in the CMS
 * (owner only). Only the title and description can change; the address never does. Lengths are the same limits the
 * build enforces, so a CMS save cannot publish a title Google would cut.
 */
export const seoOverridesSchema = z
  .object({
    overrides: z.array(
      z
        .object({
          page: z.enum(PAGE_KEYS),
          title: z.string().trim().min(10).max(TITLE_MAX),
          description: z.string().trim().min(50).max(DESCRIPTION_MAX),
        })
        .strict(),
    ),
  })
  .strict()
  .superRefine((v, ctx) => {
    const seen = new Set<string>();
    for (const [i, o] of v.overrides.entries()) {
      if (seen.has(o.page))
        ctx.addIssue({
          code: 'custom',
          path: ['overrides', i, 'page'],
          message: `${o.page} is listed twice`,
        });
      seen.add(o.page);
    }
  });

const overrides = seoOverridesSchema.parse(seoOverridesJson).overrides;

/** The registry the pages, sitemap and tests read: the coded defaults with any CMS override applied. */
export const PAGES = Object.fromEntries(
  PAGE_KEYS.map((k) => {
    const o = overrides.find((x) => x.page === k);
    return [
      k,
      o ? { ...BASE_PAGES[k], title: o.title, description: o.description } : BASE_PAGES[k],
    ];
  }),
) as unknown as typeof BASE_PAGES;

/** /<city>/book/ (D22): a publisher's booking page. Indexable and in the sitemap. */
export function cityBookPage(city: City): PageSeo {
  // Names are not length-bound in the schema: past the limits, the copy-deck v4.1 fallbacks.
  const publisher = city.publisher?.display_name ?? site.name;
  const title = `Book a Meeting in ${city.title_name} | ${site.brandName}`;
  const description = `Book a Founding Partner call with ${publisher} to check that your category is open and go through rates and key dates.`;
  return {
    path: `/${city.id}/book/`,
    title: title.length <= TITLE_MAX ? title : PAGES.book.title,
    description:
      description.length <= DESCRIPTION_MAX
        ? description
        : 'Book a Founding Partner call with your local SymplyCity publisher: check that your category is open and go through rates and key dates.',
  };
}

/** Pages that are never indexed and stay out of the sitemap (copy-deck v3.1, v4 titles). */
export const NOINDEX_PAGES = {
  advertiseThanks: {
    path: '/advertise/thanks/',
    title: `Thanks for Your Enquiry | ${site.brandName}`,
    description: 'Your enquiry about advertising in SymplyCity reached our team.',
  },
  contactThanks: {
    path: '/contact/thanks/',
    title: `Thanks for Your Message | ${site.brandName}`,
    description: 'Your message to SymplyCity reached our team.',
  },
  enquirySaved: {
    path: '/enquiry/saved/',
    title: `Message Saved | ${site.brandName}`,
    description:
      'Your message to SymplyCity is saved and the notification to our team will be retried.',
  },
  enquiryThanks: {
    path: '/enquiry/thanks/',
    title: `Thanks for Your Message | ${site.brandName}`,
    description: 'Your message to SymplyCity reached our team.',
  },
} as const satisfies Record<string, PageSeo>;

export const canonical = (path: string) => new URL(path, ORIGIN).toString();

/** robots.txt (Appendix I). Outside production everything is disallowed and there is no sitemap. */
export function robotsTxt(target: DeployTarget): string {
  if (target !== 'production') return 'User-agent: *\nDisallow: /\n';
  const allow = [
    'Googlebot',
    'Bingbot',
    'Applebot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'PerplexityBot',
    'Perplexity-User',
    'Claude-SearchBot',
    'Claude-User',
  ];
  const deny = [
    'GPTBot',
    'Google-Extended',
    'CCBot',
    'ClaudeBot',
    'Applebot-Extended',
    'Meta-ExternalAgent',
    'Bytespider',
  ];
  const paths = ['/search', '/q/', '/api/', '/*?*sort='].map((p) => `Disallow: ${p}`);
  return [
    ...deny.flatMap((bot) => [`User-agent: ${bot}`, 'Disallow: /', '']),
    ...allow.map((bot) => `User-agent: ${bot}`),
    'User-agent: *',
    ...paths,
    '',
    `Sitemap: ${ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');
}

/** The sitemap of indexable pages (production builds only; G9 fails a sitemap elsewhere). */
export function sitemapXml(paths: string[]): string {
  const urls = paths.map((p) => `  <url><loc>${canonical(p)}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

// --- JSON-LD (one @graph per page, stable @ids; handoff §6.3) ----------------------------------
export const ORG_ID = `${ORIGIN}/#org`;
export const WEBSITE_ID = `${ORIGIN}/#website`;
export const PERIODICAL_ID = `${ORIGIN}/maple-meadows/#periodical`;

const places = [
  { '@type': 'City', name: 'Maple Ridge, BC' },
  { '@type': 'City', name: 'Pitt Meadows, BC' },
];

export function organization() {
  return {
    '@type': 'NewsMediaOrganization',
    '@id': ORG_ID,
    name: site.brandName,
    alternateName: site.name,
    url: `${ORIGIN}/`,
    slogan: site.tagline,
    email: site.contact.email,
    parentOrganization: { '@type': 'Organization', name: 'EmerXing Media' },
    ...(sameAs().length ? { sameAs: sameAs() } : {}),
  };
}

export function website() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: `${ORIGIN}/`,
    name: site.brandName,
    alternateName: site.name,
    inLanguage: 'en-CA',
    publisher: { '@id': ORG_ID },
  };
}

export function periodical() {
  return {
    '@type': 'Periodical',
    '@id': PERIODICAL_ID,
    name: site.title,
    url: canonical(PAGES.city.path),
    inLanguage: 'en-CA',
    publisher: { '@id': ORG_ID },
    spatialCoverage: places,
  };
}

export const ALBION_LIFE_ID = `${ORIGIN}/albion-life/#periodical`;

/** Albion Life as a Periodical with one PublicationIssue per printed edition. */
export function albionLifePeriodical(editions: readonly PastEdition[] = ALBION_LIFE.editions) {
  return {
    '@type': 'Periodical',
    '@id': ALBION_LIFE_ID,
    name: ALBION_LIFE.name,
    url: canonical(PAGES.albionLife.path),
    inLanguage: 'en-CA',
    publisher: { '@type': 'Organization', name: ALBION_LIFE.publisher },
    spatialCoverage: { '@type': 'Place', name: 'Albion and Kanaka Creek, Maple Ridge, BC' },
    hasPart: editions.map((e) => ({
      '@type': 'PublicationIssue',
      '@id': `${canonical(PAGES.albionLife.path)}#${e.month}`,
      name: e.name,
      datePublished: e.month,
      description: e.summary,
      isPartOf: { '@id': ALBION_LIFE_ID },
    })),
  };
}

export function webPage(page: PageSeo, type = 'WebPage', about?: string) {
  return {
    '@type': type,
    '@id': `${canonical(page.path)}#webpage`,
    url: canonical(page.path),
    name: page.title,
    description: page.description,
    inLanguage: 'en-CA',
    isPartOf: { '@id': WEBSITE_ID },
    ...(about ? { about: { '@id': about } } : {}),
  };
}

/** JSON for a <script type="application/ld+json">; "<" is escaped so no "</script>" can close it. */
export function jsonLd(graph: object[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
    /</g,
    '\\u003c',
  );
}

/** "Monday, January 4, 2027" for a plain YYYY-MM-DD content date (no clock read). */
export function longDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'UTC',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(`${iso}T12:00:00Z`));
}
