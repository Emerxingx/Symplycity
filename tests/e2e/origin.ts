// The origin `astro preview` serves the site on during e2e (playwright.config.ts binds exactly this).
// One place for it: the config starts the server here, and support.ts only treats responses from
// this exact origin as the site's own (any other host, port or scheme is a third party).
export const PORT = 4323;
export const OWN_ORIGIN = `http://127.0.0.1:${PORT}`;

/** Whether a response or request URL is the site's own, served by the e2e preview server. */
export function isOwnUrl(url: string): boolean {
  try {
    return new URL(url).origin === OWN_ORIGIN;
  } catch {
    return false;
  }
}
