// The footer has ONE structure and geometry on every page (SC-FOOTER-UNIFORM-01-R2); only its colour theme varies, and the theme is decided here,
// declaratively by route, never by guessing at runtime. navy = the page closes in navy or dark imagery (Home and the pages that end in a navy band);
// light = every other page (booking, city pages, utility, standards, 404 ...), which end on white.
const NAVY_EXACT = [
  '/',
  '/magazines/',
  '/communities/',
  '/become-a-publisher/',
  '/mission-and-vision/',
  '/faq/',
  '/search/',
] as const;
const NAVY_PREFIX = ['/albion-life/', '/enquiry/'] as const;

export type FooterTone = 'navy' | 'light';

export function footerTone(path: string): FooterTone {
  return (NAVY_EXACT as readonly string[]).includes(path) ||
    NAVY_PREFIX.some((p) => path.startsWith(p)) ||
    path.endsWith('/advertise/thanks/')
    ? 'navy'
    : 'light';
}
