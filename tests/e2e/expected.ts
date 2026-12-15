// Values from src/lib (seo.ts, site.ts), loaded through Vite by global-setup.ts.
type Seo = { path: string; title: string; description: string };
const raw = process.env.E2E_EXPECTED;
if (!raw) throw new Error('E2E_EXPECTED is not set: run the specs through playwright.config.ts');
export const expected = JSON.parse(raw) as {
  origin: string;
  pages: Record<string, Seo>;
  canonical: Record<string, string>;
  contact: { email: string; phoneDisplay: string; phoneHref: string };
  bookingUrl: string;
};
