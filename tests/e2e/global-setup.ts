// The site modules import JSON content without an import attribute, which only Vite resolves, so
// the specs can't import them directly. Load them once through Vite here and hand the values the
// specs compare against to every worker in an environment variable (Playwright passes it on).
import { runnerImport } from 'vite';
import { urls } from './support';

export default async function globalSetup() {
  const { module: seo } =
    await runnerImport<typeof import('../../src/lib/seo')>('./src/lib/seo.ts');
  const { module: lib } =
    await runnerImport<typeof import('../../src/lib/site')>('./src/lib/site.ts');
  const expected = {
    origin: seo.ORIGIN,
    pages: seo.PAGES,
    canonical: Object.fromEntries(urls.pages.map((p) => [p.path, seo.canonical(p.path)])),
    contact: lib.site.contact,
    bookingUrl: lib.site.booking.url,
  };
  process.env.E2E_EXPECTED = JSON.stringify(expected);
}
