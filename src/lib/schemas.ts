// Content model (HANDOFF §8.3, architect §4). Shared by src/content.config.ts and the policy gates.
// Rule 6: Profile has no address, phone or email field, and .strict() rejects unknown keys.
// Open decisions stay data: cadence and model are null until B1; unconfirmed prices stay `confirmed: false`.
import { z } from 'astro/zod';

// CMS pages and the running banner (ADR-0004); block schemas live in ./blocks.
export { pageSchema, bannerSchema, blockSchema, BLOCK_TYPES } from './blocks';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase a-z0-9 slug');
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');
const isoMonth = z.string().regex(/^\d{4}-\d{2}$/, 'YYYY-MM');
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, '#RRGGBB');
const https = z.string().url().startsWith('https://');

export const settingsSchema = z
  .object({
    series_name: z.string(),
    // D21 brand rule (copy-deck v4): the brand itself is "SymplyCity" (titles, OG, schema, wordmark,
    // footer); prose and attributive uses say "SymplyCity".
    brand_name: z.string().min(1),
    brand_noun: z.string().min(1),
    name_style: z.enum(['SymplyCity', 'SYMPLYCITY', 'SYMPLY CITY']), // decision 14 (B5)
    tagline: z.literal('Your City. Your Community. Your Story.'),
    partner_promise: z.string(),
    publisher_line: z.string(),
    contact: z
      .object({
        email: z.string().email(),
        mailing_address: z.string().optional(),
      })
      .strict(),
    booking: z
      .object({
        calendly_url: https.startsWith('https://calendly.com/'),
        event_label: z.string().optional(),
      })
      .strict(), // one Calendly URL only
    social: z.record(z.string(), https).default({}),
    legal_entity: z.string(),
  })
  .strict();

const colourKey = z.enum(['accent', 'primary', 'surface', 'on_accent', 'focus']);
export const colourwaySchema = z
  .object({
    id: z.string().regex(/^\d{2}$/),
    accent: hex,
    primary: hex,
    surface: hex,
    on_accent: hex,
    focus: hex,
    // How each pair is used; G8 checks the ratio the use needs.
    pairs: z.array(
      z
        .object({ fg: colourKey, bg: colourKey, use: z.enum(['text', 'large-text', 'focus']) })
        .strict(),
    ),
  })
  .strict();

// --- Where a city sells, and who takes its leads (decision D20, advertiser-model §6) -------------------
/** Provinces and territories, with the first letter(s) of their postal codes (Canada Post FSA). */
export const CA_REGIONS: Record<string, string> = {
  AB: 'T',
  BC: 'V',
  MB: 'R',
  NB: 'E',
  NL: 'A',
  NS: 'B',
  NT: 'X',
  NU: 'X',
  ON: 'KLMNP',
  PE: 'C',
  QC: 'GHJ',
  SK: 'S',
  YT: 'Y',
};
/** The 50 states and DC (USPS). */
/**
 * The 50 states and DC, each with the first digits its ZIP Codes can start with (USPS national areas
 * 0-9). Only the first digit is checked: the 3-digit prefix table changes as USPS re-homes sectional
 * centres. Known cross-area prefixes: DC 569 (parcel return), TX 885 (El Paso), NY 063 (Fishers
 * Island). A ZIP that crosses a state line outside its area (42223, Fort Campbell KY/TN) is refused.
 */
export const US_ZIP_AREAS: Record<string, string> = Object.fromEntries(
  (
    'CT0 MA0 ME0 NH0 NJ0 RI0 VT0 DE1 NY01 PA1 DC25 MD2 NC2 SC2 VA2 WV2 AL3 FL3 GA3 MS3 TN3 ' +
    'IN4 KY4 MI4 OH4 IA5 MN5 MT5 ND5 SD5 WI5 IL6 KS6 MO6 NE6 AR7 LA7 OK7 TX78 ' +
    'AZ8 CO8 ID8 NM8 NV8 UT8 WY8 AK9 CA9 HI9 OR9 WA9'
  )
    .split(' ')
    .map((s) => [s.slice(0, 2), s.slice(2)]),
);
export const US_REGIONS = new Set(Object.keys(US_ZIP_AREAS));
/** A Canadian forward sortation area (A1A; D, F, I, O, Q, U never appear, W and Z not first). */
export const CA_PREFIX = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]$/;
/** A US ZIP (12345) or a 3-digit ZIP prefix (123). */
export const US_PREFIX = /^\d{3}(?:\d{2})?$/;

/**
 * The city's publisher, as advertisers see them. Business contact only: a lead inbox, never a home
 * address or personal phone (rule 6). Absent = leads and bookings go to HQ (settings).
 */
const publisherSchema = z
  .object({
    display_name: z.string().trim().min(2).max(80),
    lead_email: z.string().trim().toLowerCase().email().max(120),
    // Framed on /<city>/book/ (D22): the CSP frames Calendly only, so only a Calendly page, no query.
    booking_url: https.refine((u) => {
      const url = new URL(u);
      return url.host === 'calendly.com' && url.pathname.length > 1 && !url.search && !url.hash;
    }, 'a https://calendly.com/ booking page, without a query'),
  })
  .strict();

export const citySchema = z
  .object({
    id: slug,
    title_name: z.string(),
    display_title: z.string(),
    seo_place_label: z.string(),
    status: z.enum(['planned', 'selling', 'live', 'paused']),
    country: z.enum(['CA', 'US']),
    region: z.string(),
    locale: z.enum(['en-CA', 'en-US']),
    currency: z.enum(['CAD', 'USD']),
    timezone: z.string(),
    colourway: colourwaySchema,
    cadence: z.enum(['monthly', 'quarterly']).nullable().default(null), // null until decision B1 (an omitted key means undecided)
    rotation: z
      .object({ start_month: isoMonth, sequence: z.array(slug).min(1) })
      .strict()
      .optional(),
    annual_edition_month: z.number().int().min(1).max(12).optional(),
    sales: z
      .object({
        booking_opens: isoDate.optional(),
        booking_deadline: isoDate.optional(),
        artwork_deadline: isoDate.optional(),
        target_sold: z.number().int().positive().optional(),
      })
      .strict(), // no positions_total: it is derived from categories
    youtube: z
      .object({ channel_id: z.string(), playlists: z.array(z.string()) })
      .strict()
      .optional(),
    legacy_hosts: z.array(z.string()).default([]),
    disclaimer: z.string().optional(),
    // Advertiser routing (D20). Editable by HQ and this city's publisher only (cms-scope).
    service_area: z
      .object({ postal_prefixes: z.array(z.string().trim().toUpperCase()).min(1).max(200) })
      .strict()
      .optional(),
    publisher: publisherSchema.optional(),
    advertise_intro: z.string().trim().min(1).max(600).optional(),
    /** An announced city that is not selling yet but may be chosen on the advertiser enquiry forms. Its enquiries go to
     *  Head Office until a publisher is assigned and the city is marked selling or live. Never changes the launch state. */
    prelaunch_enquiries: z.boolean().default(false),
  })
  .strict()
  .superRefine((c, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    const ca = c.country === 'CA';
    if (ca ? !(c.region in CA_REGIONS) : !US_REGIONS.has(c.region))
      issue(['region'], `"${c.region}" is not a ${ca ? 'province or territory' : 'US state'} code`);
    if ((c.locale === 'en-CA') !== ca || (c.currency === 'CAD') !== ca)
      issue(['country'], 'locale and currency must match the country');
    const first = CA_REGIONS[c.region] ?? '';
    const prefixes = c.service_area?.postal_prefixes ?? [];
    for (const [i, p] of prefixes.entries()) {
      // One city lists a code once, and not inside one of its own wider prefixes (981 covers 98101).
      const wider = prefixes.findIndex((q, j) => j !== i && p.startsWith(q) && (q !== p || j < i));
      if (wider >= 0)
        issue(
          ['service_area', 'postal_prefixes', i],
          `"${p}" is already covered by "${prefixes[wider]}" in this city`,
        );
      if (ca && !(CA_PREFIX.test(p) && first.includes(p[0]!)))
        issue(
          ['service_area', 'postal_prefixes', i],
          `"${p}" is not a ${c.region} postal prefix (A1A, starting ${[...first].join('/')})`,
        );
      if (!ca && !US_PREFIX.test(p))
        issue(['service_area', 'postal_prefixes', i], `"${p}" is not a ZIP or 3-digit ZIP prefix`);
      else if (!ca && US_ZIP_AREAS[c.region] && !US_ZIP_AREAS[c.region]!.includes(p[0]!))
        issue(
          ['service_area', 'postal_prefixes', i],
          `"${p}" is not a ${c.region} ZIP (${c.region} ZIPs start with ${[...US_ZIP_AREAS[c.region]!].join(' or ')})`,
        );
    }
    if (c.status === 'selling' || c.status === 'live')
      if (!c.service_area)
        issue(['service_area'], 'a selling city needs the postal prefixes it serves');
  });

export const adPositionsSchema = z
  .object({
    positions: z.array(
      z
        .object({
          id: slug,
          name: z.string(),
          product: z.enum(['monthly', 'annual', 'both', 'digital']),
          size: z
            .object({ trim: z.string(), bleed: z.string(), live: z.string() })
            .strict()
            .optional(),
          premium: z.boolean(),
          inventory_per_edition: z.number().int().positive().optional(),
          specs_pdf: z.string().optional(),
        })
        .strict(),
    ),
  })
  .strict();

export const rateCardSchema = z
  .object({
    city: slug,
    effective_from: isoDate,
    effective_to: isoDate.optional(),
    status: z.enum(['draft', 'published', 'retired']),
    basis: z.literal('per-month'),
    currency: z.enum(['CAD', 'USD']),
    tax_note: z.string(),
    model: z.enum(['monthly-rotation', 'quarterly']).nullable(), // null until decision B1
    terms: z.array(
      z.object({ months: z.number().int().positive(), tier_label: z.string() }).strict(),
    ),
    prices: z.array(
      z
        .object({
          position: slug,
          months: z.number().int().positive(),
          amount: z.number().nonnegative().nullable(),
          confirmed: z.boolean(), // only confirmed prices are displayed (G5); the rest render "Ask us"
        })
        .strict(),
    ),
    includes: z.array(z.string()).default([]),
    footnotes: z.array(z.string()).default([]),
    calculator: z.record(z.string(), z.unknown()).optional(),
    source: z.string().optional(), // internal: where the numbers came from; never rendered
  })
  .strict();

export const categoriesSchema = z
  .object({
    city: slug,
    categories: z.array(
      z
        .object({
          id: slug,
          name: z.string(),
          definition: z.string(),
          owner_group: z.string(),
          topic: z.string().optional(),
          seats: z.literal(1),
          status_override: z
            .object({ status: z.literal('hold'), until: isoDate })
            .strict()
            .optional(),
          visibility: z.enum(['public', 'qa']), // qa entries never render publicly
        })
        .strict(),
    ),
  })
  .strict();

export const teamSchema = z
  .object({
    name: z.string(),
    role: z.string(),
    order: z.number().int(),
    bio: z.string().optional(),
  })
  .strict();

export const linkSchema = z
  .object({
    code: z.string(), // immutable; format checked by G7
    kind: z.enum(['qr', 'short', 'vanity', 'go']),
    edition: z.string().optional(),
    placement: z.string(),
    destination: z.discriminatedUnion('type', [
      z.object({ type: z.literal('internal'), path: z.string() }).strict(),
      z.object({ type: z.literal('external'), url: z.string() }).strict(),
    ]),
    utm: z.object({ source: z.string(), medium: z.string(), campaign: z.string() }).strict(), // content = code
    advertiser: slug.optional(),
    owner: z.string(),
    status: z.enum(['active', 'retired']),
    retired_to: z.string().optional(),
    reassigned_by: z.string().optional(),
    reassigned_on: isoDate.optional(),
    created_on: isoDate,
    printed_on: isoDate.optional(),
  })
  .strict();
export const linkRegisterSchema = z.object({ city: slug, links: z.array(linkSchema) }).strict();

export const releaseScope = z.enum(['print', 'web', 'social', 'video', 'search']);
export const profileSchema = z
  .object({
    kind: z.enum(['person', 'family', 'business', 'organization']),
    display_name: z.string(),
    municipality: slug.optional(),
    community: slug.optional(),
    minors_present: z.boolean(),
    guardian_consent: z
      .object({ status: z.enum(['none', 'pending', 'signed']), on: isoDate.optional() })
      .strict(),
    release: z
      .object({
        status: z.enum(['pending', 'signed', 'withdrawn', 'expired']),
        signed_on: isoDate.optional(),
        scope: z.array(releaseScope),
        record_ref: z.string().regex(/^[A-Za-z0-9_-]+$/, 'an opaque ID, never a URL'),
      })
      .strict(),
    public_links: z.array(https).default([]),
    quote: z.string().optional(),
  })
  .strict();

export const storySchema = z
  .object({
    kind: z.enum(['cover', 'centre', 'feature', 'buying-guide', 'partner', 'community-news']),
    title: z.string(),
    seo_title: z.string().optional(),
    description: z.string(),
    dek: z.string().optional(),
    byline: z.string(),
    published_at: isoDate,
    updated_at: isoDate.optional(),
    municipality: slug.optional(),
    community: slug.optional(),
    topic: z.string().optional(),
    /** The article text (plain Markdown, no HTML), written in the CMS. Not shown publicly until stories launch (D07). */
    body: z
      .string()
      .max(20000)
      .refine((t) => !/<\/?[a-z]/i.test(t), 'plain Markdown only: no HTML tags')
      .optional(),
    featured: z.array(slug).default([]),
    images: z
      .array(
        z
          .object({
            src: z.string(),
            alt: z.string(),
            decorative: z.boolean(),
            credit: z.string().optional(),
          })
          .strict(),
      )
      .default([]),
    paid: z
      .object({
        status: z.enum(['none', 'partner-content', 'sponsored-feature', 'paid-package']),
        sponsor: slug.optional(),
        disclosure: z.string().optional(),
      })
      .strict(), // the label is derived from paid.status, never free text (G2)
    status: z.enum(['draft', 'scheduled', 'published', 'withdrawn']),
  })
  .strict();

export const offerSchema = z
  .object({
    code: z.string().regex(/^[A-Z]{2,4}\d{2,4}-[A-Z0-9-]+$/),
    advertiser: slug,
    title: z.string(),
    terms: z.string(),
    valid_from: isoDate,
    valid_to: isoDate,
    confirmed_in_writing_on: isoDate.optional(),
    redemption_method: z.string(),
    status: z.enum(['draft', 'published', 'retired']),
  })
  .strict();

// No prices or contract terms (architect §4.1 principle 1).
export const advertiserSchema = z
  .object({
    display_name: z.string(),
    category: slug,
    tier: z.enum(['partner', 'leader', 'icon']),
    term_months: z.number().int().positive(),
    start_month: isoMonth,
    end_month: isoMonth,
    status: z.enum(['prospect', 'hold', 'signed', 'active', 'ended']),
    agreement_ref: z
      .string()
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
    founders_program: z.boolean(),
    public_name_opt_in: z.boolean(),
    positions: z.array(z.object({ ad_position: slug, scope: z.string() }).strict()).default([]),
    website: https.optional(),
  })
  .strict();

export type Settings = z.infer<typeof settingsSchema>;
export type City = z.infer<typeof citySchema>;
export type RateCard = z.infer<typeof rateCardSchema>;
export type Category = z.infer<typeof categoriesSchema>['categories'][number];
export type Link = z.infer<typeof linkSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Story = z.infer<typeof storySchema>;
export type Offer = z.infer<typeof offerSchema>;
export type Advertiser = z.infer<typeof advertiserSchema>;
