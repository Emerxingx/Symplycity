// The link-preview image for each page (og:image, twitter:image): Facebook, LinkedIn, X and messaging
// apps show it when a page is shared. Files are media's registered cards in public/og/ (1200 x 630 PNG);
// each alt text is the card's alt in docs/media/register.csv. tests/unit/og.test.ts checks both, and
// the dist audit fails a page without an og:image that is a built file.

export interface OgImage {
  /** Site path of the PNG, e.g. /og/home.png. */
  path: string;
  alt: string;
  width: number;
  height: number;
}

const card = (name: string, alt: string): OgImage => ({
  path: `/og/${name}.png`,
  alt,
  width: 1200,
  height: 630,
});

const CARDS = {
  default: card(
    'default',
    'SymplyCity.com. Your City. Your Community. Your Story. A SymplyCity publication by EmerXing Media.',
  ),
  home: card(
    'home',
    'SymplyCity.com. Your City. Your Community. Your Story. Local stories, in their own words.',
  ),
  mapleMeadows: card(
    'maple-meadows',
    'Maple Ridge & Pitt Meadows. SymplyCity: Maple Meadows. The free magazine about the place you live.',
  ),
  mapleMeadowsAdvertise: card(
    'maple-meadows-advertise',
    'SymplyCity.com: Maple Ridge & Pitt Meadows. Become a Founding Partner. One business per category.',
  ),
  advertise: card(
    'advertise',
    'SymplyCity.com: For local businesses. Advertise with SymplyCity. Be known in your city, beside local stories.',
  ),
  about: card(
    'about',
    'SymplyCity.com: About SymplyCity. Stories before sales. One magazine for each city, built community by community.',
  ),
  albionLife: card(
    'albion-life',
    'SymplyCity.com: Where we started. Albion Life. The magazines that grew into SymplyCity.',
  ),
  contact: card(
    'contact',
    'SymplyCity.com: Contact SymplyCity. Get in touch. Share a story, or talk to us about advertising.',
  ),
  standards: card(
    'standards',
    'SymplyCity.com: Our editorial standards. What readers can count on. Paid pages are always labelled.',
  ),
} as const;

/** Pages with a card of their own. /book/ uses the default: book.png still says "Book a Founding Partner
 *  call", and since D13 /book/ is the neutral "Book a call with SymplyCity" (media's neutral card is R2). */
const BY_PATH: Record<string, OgImage> = {
  '/': CARDS.home,
  '/maple-meadows/': CARDS.mapleMeadows,
  '/maple-meadows/advertise/': CARDS.mapleMeadowsAdvertise,
  '/advertise/': CARDS.advertise,
  '/about/': CARDS.about,
  '/albion-life/': CARDS.albionLife,
  '/contact/': CARDS.contact,
  '/about/standards/': CARDS.standards,
};

/** The card for a page: its own, else the Maple Meadows card under /maple-meadows/, else the default. */
export function ogImage(path: string): OgImage {
  return BY_PATH[path] ?? (path.startsWith('/maple-meadows/') ? CARDS.mapleMeadows : CARDS.default);
}

/** Every card, for the tests. */
export const ogCards: readonly OgImage[] = Object.values(CARDS);
