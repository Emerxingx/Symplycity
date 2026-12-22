// The routes that ship together as the public release (SC-CLOSE-01 to 04). Search, feeds and candidate pages use this one list so nothing outside
// it is offered to a visitor. Add a path here only when its page has been independently approved for the release.
export const RELEASE_PATHS: readonly string[] = [
  '/',
  '/about/',
  '/about/standards/',
  '/accessibility/',
  '/advertise/',
  '/albion-life/',
  '/book/',
  '/contact/',
  '/links/',
  '/maple-meadows/',
  '/maple-meadows/advertise/',
  // Approved for the release candidate in sequence (P01 to P03); the next pages join when they pass.
  '/magazines/',
  '/communities/',
  '/become-a-publisher/',
];

export const inReleaseScope = (href: string): boolean =>
  RELEASE_PATHS.includes(href.split('#')[0] ?? href);
