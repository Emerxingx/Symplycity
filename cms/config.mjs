// Sveltia CMS configuration (ADR-0004 §4, §5). Generated, never hand-edited: `npm run build:cms` writes
// dist-cms/config.yml from cmsConfig(). tests/unit/cms-config.test.ts checks it against src/lib/blocks.ts
// so the CMS can't offer a field or option the schemas would reject.
import { readdirSync, readFileSync } from 'node:fs';

export const REPO = 'Emerxingx/Symplycity';
export const SITE_URL = 'https://staging.symplycity.com';

// --- field helpers --------------------------------------------------------------------------------
const str = (name, label, o = {}) => ({ name, label, widget: 'string', ...o });
const opt = (f) => ({ ...f, required: false });
const select = (name, label, options, o = {}) => ({ name, label, widget: 'select', options, ...o });
const md = (name, label, o = {}) => ({
  name,
  label,
  widget: 'markdown',
  modes: ['rich_text', 'raw'],
  buttons: [
    'bold',
    'italic',
    'link',
    'heading-three',
    'heading-four',
    'bulleted-list',
    'numbered-list',
  ],
  editor_components: [],
  hint: 'No raw HTML. Headings start at level 3 (the block heading is level 2).',
  ...o,
});
const bool = (name, label, o = {}) => ({ name, label, widget: 'boolean', default: false, ...o });
const date = (name, label, o = {}) => ({ name, label, widget: 'datetime', type: 'date', ...o });
const slugField = (name, label, hint) =>
  str(name, label, {
    pattern: ['^[a-z0-9]+(?:-[a-z0-9]+)*$', 'lowercase letters, digits, dashes'],
    hint,
  });

export const FOCUS = ['centre', 'top', 'bottom', 'left', 'right', 'attention'];
export const image = (name = 'image', label = 'Image') => ({
  name,
  label,
  widget: 'object',
  fields: [
    {
      name: 'src',
      label: 'File',
      widget: 'image',
      hint: 'JPG, PNG or SVG. Stored under src/assets.',
    },
    str('alt', 'Alt text', {
      hint: 'Describe what\'s shown, 125 characters or fewer, no "image of". Not a file name.',
    }),
    bool('decorative', 'Decorative', { hint: 'Only for pure ornament: screen readers skip it.' }),
    opt(
      str('credit', 'Photo credit', {
        hint: 'Shown with the caption. A missing credit is a warning.',
      }),
    ),
    select('focus', 'Keep in view when cropped', FOCUS, { default: 'centre' }),
  ],
});

export const TARGET_KINDS = ['internal', 'book', 'email', 'link'];
export const target = (name = 'target', label = 'Link to') => ({
  name,
  label,
  widget: 'object',
  fields: [
    select('kind', 'Kind', [
      { label: 'A page on this site', value: 'internal' },
      { label: 'Book a call (from Settings)', value: 'book' },
      { label: 'Email (from Settings)', value: 'email' },
      { label: 'A registered link code', value: 'link' },
    ]),
    opt(
      str('path', 'Page path', {
        hint: 'Only for "A page on this site", e.g. /maple-meadows/advertise/',
      }),
    ),
    opt(str('code', 'Link code', { hint: 'Only for "A registered link code", e.g. mm-letter-01' })),
  ],
});
const cta = (name = 'cta', label = 'Button') => ({
  name,
  label,
  widget: 'object',
  fields: [str('label', 'Button text'), target()],
});

// --- blocks (ADR-0004 §5a); names and enums must equal src/lib/blocks.ts ------------------------------
const tone = () =>
  select('tone', 'Look', ['default', 'inverse'], {
    default: 'default',
    hint: 'inverse = navy ground',
  });

/** R1: the 13 launch blocks (UX spec 08). R2 blocks arrive with their collections. */
export const BLOCK_FIELDS = {
  hero: [
    str('heading', 'Heading (the page title)'),
    opt(
      str('lede', 'Intro', { hint: 'Answer first: 40 to 60 words on pages search engines index.' }),
    ),
    opt(image()),
    opt(image('image_mobile', 'Phone crop (4:5)')),
    opt(cta()),
    opt(cta('cta_secondary', 'Second button')),
    tone(),
  ],
  'section-heading': [str('heading', 'Heading'), opt(str('intro', 'Intro'))],
  'rich-text': [
    md('body', 'Text'),
    select('width', 'Width', ['text', 'wide'], { default: 'text' }),
  ],
  image: [
    image(),
    opt(str('caption', 'Caption')),
    select('size', 'Size', ['content', 'wide'], { default: 'content' }),
  ],
  'card-grid': [
    opt(str('heading', 'Heading', { hint: '8 words or fewer' })),
    select('style', 'Style', ['cards', 'numbered'], {
      default: 'cards',
      hint: 'numbered = steps',
    }),
    {
      name: 'cards',
      label: 'Cards',
      widget: 'list',
      min: 2,
      max: 6,
      fields: [
        str('title', 'Title', { hint: '6 words or fewer' }),
        str('text', 'Text', { hint: '45 words or fewer' }),
        opt(target('target', 'Whole card links to')),
        opt(image()),
      ],
    },
  ],
  'cta-band': [
    str('heading', 'Heading'),
    str('text', 'Text', { hint: 'Two sentences at most.' }),
    cta(),
    opt(cta('cta_secondary', 'Second button')),
    tone(),
  ],
  banner: [
    select('tone', 'Tone', ['info', 'notice'], { default: 'info' }),
    str('text', 'Text', { hint: '60 words or fewer. No prices or figures.' }),
    opt(target()),
  ],
  'edition-showcase': [
    select('layout', 'Layout', ['feature', 'strip'], {
      default: 'feature',
      hint: 'strip = 2 or 3 covers with text',
    }),
    str('edition', 'Edition (yyyy-mm or latest)', { default: 'latest' }),
    opt(str('heading', 'Heading')),
    opt(str('text', 'Text', { hint: '50 words or fewer' })),
    bool('show_pdf_link', 'Link to the PDF', { default: true }),
  ],
  'key-dates': [],
  'rates-ask-us': [
    opt(str('heading', 'Heading')),
    opt(str('text', 'Text', { hint: 'Never a price: the site always says "Ask us".' })),
  ],
  'team-list': [],
  faq: [
    opt(str('heading', 'Heading')),
    {
      name: 'items',
      label: 'Questions',
      widget: 'list',
      min: 1,
      max: 20,
      fields: [str('q', 'Question'), md('a', 'Answer')],
    },
  ],
  'nominate-cta': [
    slugField('city', 'City'),
    opt(str('heading', 'Heading')),
    opt(str('text', 'Text')),
    tone(),
  ],
};

const label = (type) => type.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const blocksField = () => ({
  name: 'blocks',
  label: 'Blocks',
  label_singular: 'Block',
  widget: 'list',
  typeKey: 'type',
  min: 1,
  allow_reorder: true,
  hint: 'Drag to reorder. The first block must be the Hero, and there is only one Hero.',
  types: Object.entries(BLOCK_FIELDS).map(([name, fields]) => ({
    name,
    label: label(name),
    widget: 'object',
    fields,
  })),
});

// --- collections --------------------------------------------------------------------------------
export function cities(dir = 'src/content/cities') {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
    .sort();
}

const seo = {
  name: 'seo',
  label: 'Search and sharing',
  widget: 'object',
  fields: [
    str('title', 'Search title', { hint: '60 characters or fewer' }),
    str('description', 'Search description', { hint: '155 characters or fewer' }),
  ],
};

function pagesCollection(city) {
  return {
    name: `pages-${city}`,
    label: city === 'site' ? 'Site pages' : `${city}: Pages`,
    label_singular: 'Page',
    folder: `src/content/pages/${city}`,
    // Uploads go to the city's own folder under src/assets (Astro's image pipeline, src/lib/media.ts),
    // stored as media/<city>/<file>, so cms-scope can hold a publisher to it.
    media_folder: `/src/assets/media/${city}`,
    public_folder: `media/${city}`,
    format: 'json',
    extension: 'json',
    create: true,
    slug: '{{slug}}',
    identifier_field: 'title',
    summary: '{{title}} ({{status}})',
    fields: [
      str('title', 'Name in the CMS'),
      { name: 'city', label: 'City', widget: 'hidden', default: city },
      select('status', 'Status', ['draft', 'scheduled', 'published'], { default: 'draft' }),
      opt(
        date('publish_on', 'Publish on (for Scheduled)', {
          hint: 'The page is included in the first site build on or after this day (Vancouver time). The test site is rebuilt daily; the live site changes only when a production release is run.',
        }),
      ),
      seo,
      bool('noindex', 'Hide from search engines', {
        required: false,
        hint: 'On for pages like /links/: no search listing and left out of the sitemap.',
      }),
      blocksField(),
    ],
  };
}

const bannersCollection = (cityIds) => ({
  name: 'banners',
  label: 'Running banners',
  label_singular: 'Banner',
  folder: 'src/content/banners',
  format: 'json',
  extension: 'json',
  create: true,
  identifier_field: 'text',
  summary: '{{text}} ({{active_from}} to {{active_to}})',
  description: 'Shown above the header on every page. Dates take effect on the next publish.',
  fields: [
    str('text', 'Text', { hint: '140 characters or fewer. No prices or figures.' }),
    opt(target()),
    opt(select('city', 'Only on this city (empty = every page)', cityIds)),
    date('active_from', 'Show from'),
    opt(date('active_to', 'Show until')),
    select('status', 'Status', ['draft', 'published'], { default: 'draft' }),
  ],
});

// The homepage (src/content/home/home.json), one file collection; schema in src/lib/home.ts. Editors
// and the owner may change it, publishers may not (scripts/check-cms-scope.mjs). Images are stored as
// media/site/<file> under src/assets (Astro's image pipeline); video files live in public/media/video/
// and need the owner's review, because they are not under src/content or src/assets/media.
const homeImage = (name, label) => image(name, label);
const videoFile = (name, label) => ({
  name,
  label,
  widget: 'file',
  required: false,
  media_folder: '/public/media/video',
  public_folder: '/media/video',
  hint: 'MP4 (H.264) and/or WebM, 15 to 30 seconds, muted, under 6 MB. Approved footage only.',
});
export const homeCollection = () => ({
  name: 'home',
  label: 'Homepage',
  media_folder: '/src/assets/media/site',
  public_folder: 'media/site',
  format: 'json',
  extension: 'json',
  files: [
    {
      name: 'home',
      label: 'Homepage',
      file: 'src/content/home/home.json',
      fields: [
        {
          name: 'hero',
          label: 'Hero',
          widget: 'object',
          fields: [
            str('heading', 'Headline', {
              hint: '60 characters or fewer, used exactly as written, for example One City. Many Communities. Countless Stories.',
            }),
            opt(
              str('emphasis', 'Closing phrase set in italics', {
                hint: 'The last words of the headline, for example Countless Stories.',
              }),
            ),
            opt(
              str('lede', 'One short sentence under the headline', {
                hint: '200 characters or fewer',
              }),
            ),
            opt(cta('cta', 'Primary action')),
            opt(cta('cta2', 'Second action')),
            homeImage('image', 'Desktop photo (16:9, at least 1920 px wide)'),
            opt(homeImage('image_mobile', 'Phone photo (4:5, at least 1080 x 1350)')),
            {
              name: 'video',
              label: 'Background video (optional)',
              widget: 'object',
              required: false,
              hint: 'Plays muted and looped when visitors allow motion; the photo shows otherwise.',
              fields: [
                videoFile('mp4', 'MP4 file'),
                videoFile('webm', 'WebM file'),
                homeImage('poster', 'Poster photo (shown before and instead of the video)'),
                str('description', 'What the video shows', { hint: 'Read by screen readers.' }),
                bool('approved', 'Approved for publication', {
                  hint: 'Leave off until the footage has releases and sign-off.',
                }),
              ],
            },
          ],
        },
        {
          name: 'rail',
          label: 'Magazine rail',
          widget: 'object',
          fields: [
            str('heading', 'Heading'),
            {
              name: 'editions',
              label: 'Editions (newest first)',
              widget: 'list',
              min: 1,
              max: 24,
              fields: [
                str('title', 'Magazine title'),
                str('community', 'Communities covered (annual: the city geography)'),
                opt(
                  select('edition_type', 'Edition type', ['monthly', 'annual', 'historical'], {
                    hint: 'annual shows ANNUAL EDITION: [year] automatically. A quarter-only preview may only be annual.',
                  }),
                ),
                opt(
                  bool('preview', 'Show a "Preview" marker', {
                    default: false,
                    hint: 'Tick while the picture is a provisional stand-in. Untick when the approved cover is set below.',
                  }),
                ),
                opt(
                  str('month', 'Month (yyyy-mm)', {
                    pattern: ['^\\d{4}-\\d{2}$', 'like 2027-01'],
                    hint: 'Give a month OR a quarter, never both.',
                  }),
                ),
                {
                  name: 'quarter',
                  label: 'Quarter only (for an upcoming title with no month yet)',
                  widget: 'object',
                  required: false,
                  fields: [
                    {
                      name: 'year',
                      label: 'Year',
                      widget: 'number',
                      value_type: 'int',
                      min: 2026,
                      max: 2100,
                    },
                    {
                      name: 'quarter',
                      label: 'Quarter (1 to 4)',
                      widget: 'number',
                      value_type: 'int',
                      min: 1,
                      max: 4,
                    },
                  ],
                },
                select('status', 'Status', ['published', 'archive', 'upcoming'], {
                  hint: 'upcoming = no reading action yet.',
                }),
                {
                  ...homeImage('cover', 'Cover (3:4, at least 1200 x 1600)'),
                  required: false,
                  hint: 'Leave empty until an approved cover exists: the card shows a coming-soon panel.',
                },
                opt(
                  str('href', 'Link', {
                    hint: 'A site path, like /albion-life/. Empty only for a quarter-only preview.',
                  }),
                ),
                opt(str('action', 'Link text')),
                {
                  ...str('edition_href', "This edition's own page", {
                    hint: 'Optional site path, like /albion-life/2026-11/. The card links here; falls back to the link above.',
                  }),
                  required: false,
                },
              ],
            },
          ],
        },
        {
          name: 'panels',
          label: 'Three audience panels (readers, businesses, publishers)',
          widget: 'list',
          min: 3,
          max: 3,
          fields: [
            str('audience', 'Label'),
            str('heading', 'Heading'),
            cta('cta', 'Button'),
            homeImage('image', 'Photo (4:5)'),
          ],
        },
        {
          name: 'mb',
          label:
            'Homepage sections (selector, photo features, standards band, about, questions, contact invitation)',
          widget: 'object',
          required: false,
          fields: [
            {
              name: 'split',
              label: 'Read, Advertise, Publish selector',
              widget: 'object',
              fields: [
                opt(str('kicker', 'Label (optional)')),
                str('heading', 'Heading', {
                  hint: 'Type | where the heading breaks onto a new line.',
                }),
                str('text', 'Text'),
                homeImage('image', 'Photo (4:3)'),
                {
                  name: 'choices',
                  label: 'Three choices (Read, Advertise, Publish)',
                  widget: 'list',
                  min: 3,
                  max: 3,
                  fields: [
                    str('label', 'Tab label'),
                    str('heading', 'Heading'),
                    str('text', 'Text'),
                    cta('cta', 'Link'),
                  ],
                },
              ],
            },
            {
              name: 'features',
              label: 'Two photo features',
              widget: 'list',
              min: 2,
              max: 2,
              fields: [
                str('kicker', 'Label'),
                str('heading', 'Heading'),
                cta('cta', 'Link'),
                homeImage('image', 'Photo'),
              ],
            },
            {
              name: 'band',
              label: 'Standards band',
              widget: 'object',
              fields: [
                str('heading', 'Heading', {
                  hint: 'Type | where the heading breaks onto a new line.',
                }),
                str('text', 'Statement (approved wording only)'),
                cta('cta', 'Link'),
              ],
            },
            {
              name: 'about',
              label: 'About split',
              widget: 'object',
              fields: [
                str('kicker', 'Label'),
                str('heading', 'Heading', {
                  hint: 'Type | where the heading breaks onto a new line.',
                }),
                str('text', 'Text'),
                opt(str('tagline', 'Signature line')),
                cta('cta', 'Link'),
                homeImage('image', 'Photo'),
              ],
            },
            {
              name: 'faq',
              label: 'Questions (approved answers only)',
              widget: 'object',
              fields: [
                str('heading', 'Heading'),
                {
                  name: 'items',
                  label: 'Questions',
                  widget: 'list',
                  fields: [
                    str('q', 'Question'),
                    str('a', 'Answer'),
                    opt(cta('cta', 'Link inside the answer')),
                  ],
                },
                opt(cta('cta', 'View all link')),
              ],
            },
            {
              name: 'contact',
              label: 'Contact invitation',
              widget: 'object',
              fields: [
                str('heading', 'Heading', {
                  hint: 'Type | where the heading breaks onto a new line.',
                }),
                str('text', 'Text'),
                homeImage('image', 'Photo'),
                opt(cta('cta', 'Primary button')),
                opt(cta('cta2', 'Second button')),
              ],
            },
            {
              name: 'themes',
              label: 'Storytelling themes (two photo cards, then a text card)',
              widget: 'object',
              required: false,
              fields: [
                str('kicker', 'Label'),
                str('heading', 'Heading', {
                  hint: 'Type | where the heading breaks onto a new line.',
                }),
                str('text', 'Text'),
                {
                  name: 'cards',
                  label: 'Three cards',
                  widget: 'list',
                  min: 3,
                  max: 3,
                  fields: [
                    str('heading', 'Heading'),
                    str('text', 'Text'),
                    cta('cta', 'Link'),
                    opt(homeImage('image', 'Photo (leave empty for the navy text card)')),
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'intro',
          label: 'Statement under the cover strip',
          widget: 'object',
          required: false,
          fields: [
            opt(str('heading', 'Statement', { hint: '60 characters or fewer' })),
            opt(
              str('emphasis', 'Second line (set in italics)', { hint: '60 characters or fewer' }),
            ),
            str('text', 'Supporting copy', {
              hint: '200 characters or fewer; keep it the same for every city',
            }),
            cta('cta', 'Link'),
          ],
        },
        {
          name: 'featured',
          label: 'Featured publication',
          widget: 'object',
          fields: [
            str('kicker', 'Label'),
            str('heading', 'Heading'),
            str('dek', 'Supporting headline'),
            str('text', 'Text', { hint: '400 characters or fewer' }),
            cta('cta', 'Button'),
            homeImage('image', 'Photo (4:5)'),
          ],
        },
        {
          name: 'bands',
          label: 'Wide photos under the header on inner pages (21:9)',
          widget: 'object',
          fields: [
            homeImage('maple_meadows', 'Maple Meadows page'),
            homeImage('about', 'About page'),
            homeImage('advertise', 'Advertise page'),
            homeImage('contact', 'Contact page'),
            homeImage('albion_life', 'Albion Life archive page'),
          ],
        },
        {
          name: 'figures',
          label: 'Supporting photos on inner pages (3:2)',
          widget: 'object',
          fields: [
            homeImage('community', 'Community / stories'),
            homeImage('process', 'How we tell stories'),
            homeImage('team', 'Team'),
            homeImage('nominate', 'Nominate a story'),
            homeImage('advertise', 'Advertising'),
            homeImage('publisher', 'Publishing (4:5)'),
            homeImage('archive', 'Albion Life archive'),
          ],
        },
        {
          name: 'stories',
          label: 'Stories worth sharing (first one is the lead)',
          widget: 'list',
          min: 3,
          max: 9,
          fields: [
            str('category', 'Category'),
            str('headline', 'Headline'),
            str('month', 'Month (yyyy-mm)', { pattern: ['^\\d{4}-\\d{2}$', 'like 2026-11'] }),
            str('source', 'Where it appeared'),
            str('href', 'Link', {
              hint: 'A site path, optionally with #anchor to a line on the page',
            }),
            opt(
              str('action', 'Action line shown under the headline', {
                hint: 'Say where the link goes when the story has no article of its own, for example View issue contents. 48 characters or fewer.',
              }),
            ),
            homeImage('image', 'Photo (3:2, at least 1600 x 1067)'),
          ],
        },
      ],
    },
  ],
});

// Owner-only site data (ADR-0004 §7d: settings, team and social are owner-only in .github/cms-scope.json).
// Every field of each file is listed so a save never drops a key; names match src/lib/schemas.ts and social.ts.
const PLATFORM_IDS = [
  'facebook',
  'instagram',
  'linkedin',
  'youtube',
  'tiktok',
  'threads',
  'pinterest',
  'x',
  'whatsapp',
];
const navGroups = (name, label) => ({
  name,
  label,
  widget: 'list',
  summary: '{{fields.heading}}',
  fields: [
    str('heading', 'Column heading'),
    {
      name: 'items',
      label: 'Links',
      widget: 'list',
      summary: '{{fields.label}}',
      fields: [
        str('label', 'Link text'),
        str('href', 'Page address', {
          pattern: ['^/[a-z0-9\\-/]*(#[a-z0-9-]+)?$', 'an address on this site, like /about/'],
          hint: 'Only pages that exist. A wrong address is caught by the automatic checks before it can go live.',
        }),
        bool('dev_only', 'Hide on the live website', {
          required: false,
          hint: 'Shows only in the preview. Use for pages that are not ready.',
        }),
      ],
    },
  ],
});
const siteDataCollection = () => ({
  name: 'site-data',
  label: 'Site settings and social links (owner only)',
  files: [
    {
      name: 'settings',
      label: 'Contact, booking and brand lines',
      file: 'src/content/settings/site.json',
      format: 'json',
      extension: 'json',
      fields: [
        str('series_name', 'Series name'),
        str('brand_name', 'Brand name'),
        str('brand_noun', 'Brand noun'),
        select('name_style', 'Name style', ['SymplyCity', 'SYMPLYCITY', 'SYMPLY CITY']),
        str('tagline', 'Tagline', {
          hint: 'Fixed by the brand rules: Your City. Your Community. Your Story.',
        }),
        str('partner_promise', 'Partner promise'),
        str('publisher_line', 'Publisher line'),
        {
          name: 'contact',
          label: 'Contact',
          widget: 'object',
          fields: [
            str('email', 'Public email address', {
              pattern: ['^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$', 'an email address'],
            }),
            opt(str('mailing_address', 'Mailing address')),
          ],
        },
        {
          name: 'booking',
          label: 'Booking',
          widget: 'object',
          fields: [
            str('calendly_url', 'Calendly link', {
              pattern: ['^https://calendly\\.com/', 'a https://calendly.com/ link'],
            }),
            opt(str('event_label', 'Event label')),
          ],
        },
        str('legal_entity', 'Legal entity'),
      ],
    },
    {
      name: 'navigation',
      label: 'Menu and footer links',
      file: 'src/data/navigation.json',
      format: 'json',
      extension: 'json',
      fields: [
        {
          name: 'primary',
          label:
            'Main navigation (the links in the header, in order; Search is added automatically)',
          widget: 'list',
          summary: '{{fields.label}}',
          min: 1,
          max: 8,
          fields: [
            str('label', 'Label shown in the header'),
            str('href', 'Where the label goes', {
              pattern: ['^/[a-z0-9\\-/]*(#[a-z0-9-]+)?$', 'an address on this site, like /'],
              hint: 'Every label is a real link to its own page.',
            }),
            opt({
              name: 'items',
              label:
                'More choices (optional). They open from a small arrow button beside the label.',
              widget: 'list',
              summary: '{{fields.label}}',
              fields: [
                str('label', 'Link text'),
                str('href', 'Page address', {
                  pattern: [
                    '^/[a-z0-9\\-/]*(#[a-z0-9-]+)?$',
                    'an address on this site, like /about/ or /advertise/#faq-heading',
                  ],
                  hint: 'Only pages that exist. A wrong address is caught by the automatic checks before it can go live.',
                }),
                bool('dev_only', 'Hide on the live website', {
                  required: false,
                  hint: 'Shows only in the preview. Use for pages that are not ready.',
                }),
              ],
            }),
            bool('action', 'Show as the red button', {
              required: false,
              hint: 'Only one entry may be the red button (Contact).',
            }),
            bool('mobile_only', 'Show only in the phone menu', {
              required: false,
              hint: 'Used for Home, which the logo covers on larger screens.',
            }),
          ],
        },
        navGroups('footer', 'Footer columns'),
      ],
    },
    {
      name: 'seo-overrides',
      label: 'Search titles and descriptions for the main pages',
      file: 'src/data/seo-overrides.json',
      format: 'json',
      extension: 'json',
      fields: [
        {
          name: 'overrides',
          label: 'Replacements',
          widget: 'list',
          required: false,
          hint: 'Leave empty to use the built-in wording. A page listed here replaces only its search title and description.',
          summary: '{{page}}',
          fields: [
            select('page', 'Page', PAGE_KEYS),
            str('title', 'Search title', {
              hint: '10 to 60 characters, ending with | SymplyCity is recommended',
            }),
            str('description', 'Search description', {
              widget: 'text',
              hint: '50 to 155 characters',
            }),
          ],
        },
      ],
    },
    {
      name: 'copy-mission-and-vision',
      label: 'Page text: Mission and vision',
      file: 'src/data/page-copy/mission-and-vision.json',
      format: 'json',
      extension: 'json',
      fields: [
        {
          name: 'hero',
          label: 'Top of the page',
          widget: 'object',
          fields: [
            str('kicker', 'Small line above the title', { hint: '40 characters or fewer' }),
            str('title', 'Title'),
            str('lede', 'Introduction'),
            str('cta_label', 'Button label'),
          ],
        },
        copyBlock('vision', 'Our vision'),
        copyBlock('mission', 'Our mission'),
        {
          name: 'promise',
          label: 'Our promise',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'The three promises (exactly three)',
              widget: 'list',
              min: 3,
              max: 3,
              fields: [str('heading', 'Heading'), str('text', 'Text', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'how',
          label: 'How we work',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            str('lead', 'Opening sentence'),
            {
              name: 'principles',
              label: 'Principles',
              widget: 'list',
              min: 1,
              max: 8,
              field: str('principle', 'Principle'),
            },
            str('standards_label', 'Link label to the editorial standards'),
          ],
        },
      ],
    },
    {
      name: 'copy-about',
      label: 'Page text: About us',
      file: 'src/data/page-copy/about.json',
      format: 'json',
      extension: 'json',
      fields: [
        {
          name: 'hero',
          label: 'Top of the page',
          widget: 'object',
          fields: [str('kicker', 'Small line above the title'), str('cta_label', 'Button label')],
        },
        {
          name: 'brand_story',
          label: 'Why the Y in SymplyCity (the approved brand story; keep the wording as approved)',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            str('question', 'The question'),
            str('text', 'The answer', { widget: 'text' }),
          ],
        },
        {
          name: 'who',
          label:
            'Who we are (the first paragraph, which names the magazine and links to it, is kept in the page template)',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            str('second_paragraph', 'Second paragraph', { widget: 'text' }),
          ],
        },
        {
          name: 'channels',
          label: 'What we publish',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'The four channels (exactly four)',
              widget: 'list',
              min: 4,
              max: 4,
              fields: [str('heading', 'Heading'), str('text', 'Text', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'how',
          label: 'How we tell stories',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'promises',
              label: 'Promises',
              widget: 'list',
              min: 1,
              max: 8,
              field: str('promise', 'Promise'),
            },
            str('standards_label', 'Link label to the editorial standards'),
          ],
        },
        {
          name: 'team',
          label: 'Team heading (the people come from Team in this CMS)',
          widget: 'object',
          fields: [str('kicker', 'Small line'), str('heading', 'Heading')],
        },
        {
          name: 'take_part',
          label: 'Take part',
          widget: 'object',
          fields: [
            str('heading', 'Heading'),
            str('text', 'Text', { widget: 'text' }),
            str('story_label', 'Story button label'),
            str('advertise_label', 'Advertise link label'),
            str('publisher_label', 'Publisher link label'),
          ],
        },
      ],
    },
    {
      name: 'copy-contact',
      label:
        'Page text: Contact us (the form fields and consent wording stay in code: they must match the server)',
      file: 'src/data/page-copy/contact.json',
      format: 'json',
      extension: 'json',
      fields: [
        {
          name: 'hero',
          label: 'Top of the page',
          widget: 'object',
          fields: [
            str('kicker', 'Small line above the title'),
            str('lede', 'Introduction', { widget: 'text' }),
          ],
        },
        {
          name: 'doors',
          label: 'Who would you like to talk to? (the three addresses are fixed)',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'Advertise, Become a publisher, Share a story (in this order)',
              widget: 'list',
              min: 3,
              max: 3,
              fields: [str('label', 'Link text'), str('text', 'Text', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'form',
          label: 'Form',
          widget: 'object',
          fields: [str('heading', 'Heading')],
        },
        {
          name: 'aside',
          label: 'Side column',
          widget: 'object',
          fields: [str('heading', 'Heading')],
        },
      ],
    },
    {
      name: 'copy-advertise',
      label:
        'Page text: Advertise (the form, city list, covers, rates and links stay in code). Write {brand} where the magazine brand name goes.',
      file: 'src/data/page-copy/advertise.json',
      format: 'json',
      extension: 'json',
      fields: [
        {
          name: 'hero',
          label: 'Top of the page',
          widget: 'object',
          fields: [
            str('kicker', 'Small line above the title'),
            str('lede', 'Introduction', { widget: 'text' }),
          ],
        },
        {
          name: 'benefits',
          label: 'A place beside local stories (the third card keeps its link to the standards)',
          widget: 'object',
          fields: [
            str('heading', 'Heading'),
            {
              name: 'cards',
              label: 'Exactly three cards',
              widget: 'list',
              min: 3,
              max: 3,
              fields: [str('title', 'Title'), str('text', 'Text', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'steps',
          label: 'Three steps',
          widget: 'object',
          fields: [
            str('heading', 'Heading'),
            {
              name: 'cards',
              label: 'Exactly three cards',
              widget: 'list',
              min: 3,
              max: 3,
              fields: [str('title', 'Title'), str('text', 'Text', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'channels',
          label: 'Channels',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'The four channels (exactly four)',
              widget: 'list',
              min: 4,
              max: 4,
              fields: [
                str('name', 'Name'),
                str('what', 'What it is', { widget: 'text' }),
                str('status', 'Status line'),
              ],
            },
          ],
        },
        {
          name: 'faq',
          label: 'Questions',
          widget: 'object',
          fields: [
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'Questions and answers (1 to 10)',
              widget: 'list',
              min: 1,
              max: 10,
              fields: [str('q', 'Question'), str('a', 'Answer', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'cta',
          label: 'Closing band',
          widget: 'object',
          fields: [str('heading', 'Heading'), str('text', 'Text', { widget: 'text' })],
        },
      ],
    },
    {
      name: 'copy-become-a-publisher',
      label:
        'Page text: Become a Publisher (the enquiry form, consent wording and covers stay in code). Never add fees, earnings, territories or training: none are approved.',
      file: 'src/data/page-copy/become-a-publisher.json',
      format: 'json',
      extension: 'json',
      fields: [
        {
          name: 'hero',
          label: 'Top of the page',
          widget: 'object',
          fields: [
            str('kicker', 'Small line above the title'),
            str('title', 'Title'),
            str('lede', 'Introduction', { widget: 'text' }),
          ],
        },
        {
          name: 'why',
          label: 'Why publish',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'cards',
              label: 'Exactly three cards',
              widget: 'list',
              min: 3,
              max: 3,
              fields: [str('title', 'Title'), str('text', 'Text', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'role',
          label: 'The role',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'Exactly four points',
              widget: 'list',
              min: 4,
              max: 4,
              fields: [str('lead', 'Bold lead'), str('text', 'Text', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'model',
          label: 'The model',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'The four channels (exactly four)',
              widget: 'list',
              min: 4,
              max: 4,
              fields: [
                str('name', 'Name'),
                str('what', 'What it is', { widget: 'text' }),
                str('status', 'Status line'),
              ],
            },
          ],
        },
        {
          name: 'who',
          label: 'Who it is for',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'Points (1 to 6)',
              widget: 'list',
              min: 1,
              max: 6,
              field: str('point', 'Point'),
            },
          ],
        },
        {
          name: 'support',
          label: 'Support and terms (the link goes to the editorial standards)',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            str('before_link', 'Text before the link', { widget: 'text' }),
            str('link_label', 'Link label'),
            str('after_link', 'Text after the link', { widget: 'text' }),
          ],
        },
        {
          name: 'start',
          label: 'How to get started',
          widget: 'object',
          fields: [
            str('kicker', 'Small line'),
            str('heading', 'Heading'),
            {
              name: 'cards',
              label: 'Exactly three cards',
              widget: 'list',
              min: 3,
              max: 3,
              fields: [str('title', 'Title'), str('text', 'Text', { widget: 'text' })],
            },
          ],
        },
        {
          name: 'faq',
          label: 'Questions',
          widget: 'object',
          fields: [
            str('heading', 'Heading'),
            {
              name: 'items',
              label: 'Questions and answers (1 to 10)',
              widget: 'list',
              min: 1,
              max: 10,
              fields: [str('q', 'Question'), str('a', 'Answer', { widget: 'text' })],
            },
          ],
        },
      ],
    },
    {
      name: 'social',
      label: 'Official social accounts',
      file: 'src/data/social.json',
      format: 'json',
      extension: 'json',
      fields: [
        {
          name: 'accounts',
          label: 'Accounts',
          widget: 'list',
          hint: 'Only accounts that are active AND verified are shown on the site. Never add an account the owner has not confirmed.',
          fields: [
            slugField('id', 'Id', 'For example corporate-facebook'),
            select('platform', 'Platform', PLATFORM_IDS),
            str('url', 'Profile address', { pattern: ['^https://', 'must start with https://'] }),
            str('name', 'Display name'),
            select('owner', 'Owner', ['corporate', 'publication']),
            opt(str('city', 'City id (publication accounts only)')),
            select('status', 'Status', ['active', 'inactive']),
            bool('verified', 'Verified by the owner'),
            { name: 'order', label: 'Order', widget: 'number', value_type: 'int', default: 1 },
            str('source', 'Source of the confirmation'),
          ],
        },
      ],
    },
  ],
});

const teamCollection = () => ({
  name: 'team',
  label: 'Team (owner only)',
  folder: 'src/content/team',
  format: 'json',
  extension: 'json',
  create: true,
  slug: '{{fields.name}}',
  fields: [
    str('name', 'Name'),
    str('role', 'Role'),
    { name: 'order', label: 'Order', widget: 'number', value_type: 'int', default: 1 },
    opt(str('bio', 'Short bio', { widget: 'text' })),
  ],
});

/** A kicker, heading and one paragraph: plain text only (the build rejects angle brackets). */
const copyBlock = (name, label) => ({
  name,
  label,
  widget: 'object',
  fields: [
    str('kicker', 'Small line'),
    str('heading', 'Heading'),
    str('body', 'Paragraph', { widget: 'text', hint: 'Plain text, 600 characters or fewer' }),
  ],
});

// Keys of the coded page registry in src/lib/seo.ts (tests/unit/cms-config.test.ts checks this list against it).
export const PAGE_KEYS = [
  'home',
  'city',
  'advertiseNational',
  'advertise',
  'about',
  'albionLife',
  'book',
  'contact',
  'publisher',
  'magazines',
  'communities',
  'mission',
  'faq',
  'albionLifeNov',
  'albionLifeOct',
];

// --- cities (Head Office only) ------------------------------------------------------------------------
// Creating a city and assigning its publisher is Head Office work: `cities` is in OWNER_ONLY (scope check), and a
// city's own publisher may change only publisher, advertise_intro and service_area (CITY_PUBLISHER_FIELDS).
// The brand colourway, locale and currency are not editable here: a new city starts from the approved Maple Meadows
// colourway (protected corporate branding). Public text names Canada only, so the country is fixed to CA.
export const CA_REGION_CODES = [
  'AB',
  'BC',
  'MB',
  'NB',
  'NL',
  'NS',
  'NT',
  'NU',
  'ON',
  'PE',
  'QC',
  'SK',
  'YT',
];
export const CA_TIMEZONES = [
  'America/Vancouver',
  'America/Edmonton',
  'America/Regina',
  'America/Winnipeg',
  'America/Toronto',
  'America/Halifax',
  'America/St_Johns',
  'America/Whitehorse',
  'America/Yellowknife',
  'America/Iqaluit',
];
const cityStarterColourway = () =>
  JSON.parse(readFileSync('src/content/cities/maple-meadows.json', 'utf8')).colourway;

const citiesCollection = () => ({
  name: 'cities',
  label: 'Cities and publications (Head Office only)',
  folder: 'src/content/cities',
  format: 'json',
  extension: 'json',
  create: true,
  delete: false,
  slug: '{{fields.id}}',
  summary: '{{title_name}} ({{status}})',
  description:
    'Head Office only. A new city starts as Planned and appears in the advertiser locator only once it is Selling or Live and has postal prefixes. To retire a city, set it to Paused; cities are never deleted here.',
  fields: [
    slugField(
      'id',
      'City id',
      'Lowercase, for example langley. It becomes the address /langley/ and cannot be changed later.',
    ),
    str('title_name', 'Publication name', { hint: 'For example Maple Meadows' }),
    str('display_title', 'Full title', { hint: 'For example SymplyCity: Maple Meadows' }),
    str('seo_place_label', 'Place name for search results', {
      hint: 'For example Maple Ridge & Pitt Meadows',
    }),
    select('status', 'Status', ['planned', 'selling', 'live', 'paused'], { default: 'planned' }),
    { name: 'country', label: 'Country', widget: 'hidden', default: 'CA' },
    select('region', 'Province or territory', CA_REGION_CODES, { default: 'BC' }),
    { name: 'locale', label: 'Locale', widget: 'hidden', default: 'en-CA' },
    { name: 'currency', label: 'Currency', widget: 'hidden', default: 'CAD' },
    select('timezone', 'Time zone', CA_TIMEZONES, { default: 'America/Vancouver' }),
    {
      name: 'colourway',
      label: 'Colourway (approved brand, not editable)',
      widget: 'hidden',
      default: cityStarterColourway(),
    },
    opt(select('cadence', 'Edition cadence (leave empty until decided)', ['monthly', 'quarterly'])),
    opt({
      name: 'rotation',
      label: 'Zone rotation',
      widget: 'object',
      fields: [
        str('start_month', 'First month (YYYY-MM)', { pattern: ['^\\d{4}-\\d{2}$', 'YYYY-MM'] }),
        {
          name: 'sequence',
          label: 'Zone order',
          widget: 'list',
          field: slugField('zone', 'Zone'),
          min: 1,
        },
      ],
    }),
    opt({
      name: 'annual_edition_month',
      label: 'Annual City Edition month (1 to 12)',
      widget: 'number',
      value_type: 'int',
      min: 1,
      max: 12,
    }),
    {
      name: 'sales',
      label: 'Booking dates',
      widget: 'object',
      fields: [
        opt(
          str('booking_opens', 'Booking opens (YYYY-MM-DD)', {
            pattern: ['^\\d{4}-\\d{2}-\\d{2}$', 'YYYY-MM-DD'],
          }),
        ),
        opt(
          str('booking_deadline', 'Booking deadline (YYYY-MM-DD)', {
            pattern: ['^\\d{4}-\\d{2}-\\d{2}$', 'YYYY-MM-DD'],
          }),
        ),
        opt(
          str('artwork_deadline', 'Artwork deadline (YYYY-MM-DD)', {
            pattern: ['^\\d{4}-\\d{2}-\\d{2}$', 'YYYY-MM-DD'],
          }),
        ),
        opt({
          name: 'target_sold',
          label: 'Target positions sold',
          widget: 'number',
          value_type: 'int',
          min: 1,
        }),
      ],
    },
    opt({
      name: 'youtube',
      label: 'YouTube (only once the owner has confirmed the channel)',
      widget: 'object',
      fields: [
        str('channel_id', 'Channel id'),
        {
          name: 'playlists',
          label: 'Playlist ids',
          widget: 'list',
          field: str('playlist', 'Playlist id'),
          required: false,
          default: [],
        },
      ],
    }),
    {
      name: 'legacy_hosts',
      label: 'Older web addresses that redirect here',
      widget: 'list',
      field: str('host', 'Host name'),
      required: false,
      default: [],
    },
    opt(str('disclaimer', 'City disclaimer', { widget: 'text' })),
    opt({
      name: 'service_area',
      label: 'Where this city sells (postal prefixes). The city publisher may edit this.',
      widget: 'object',
      fields: [
        {
          name: 'postal_prefixes',
          label: 'Postal prefixes',
          widget: 'list',
          field: str('prefix', 'Prefix', {
            hint: 'Three characters, for example V2X',
            pattern: ['^[A-Za-z]\\d[A-Za-z]$', 'a Canadian postal prefix like V2X'],
          }),
          min: 1,
          max: 200,
        },
      ],
    }),
    opt({
      name: 'publisher',
      label:
        'Publisher assignment (who takes advertiser leads). Head Office assigns; the city publisher may edit.',
      widget: 'object',
      fields: [
        str('display_name', 'Publisher display name', {
          hint: 'Business name only, no personal phone or home address',
        }),
        str('lead_email', 'Lead email'),
        str('booking_url', 'Calendly booking page', {
          pattern: [
            '^https://calendly\\.com/[^?#]+$',
            'a https://calendly.com/ page without a query',
          ],
        }),
      ],
    }),
    opt(
      str('advertise_intro', 'Advertise page introduction (600 characters or fewer)', {
        widget: 'text',
      }),
    ),
    bool('prelaunch_enquiries', 'Show on the advertiser enquiry forms before launch', {
      hint: 'For an announced city that is not selling yet. Its enquiries go to Head Office. This does not make the city live or selling.',
    }),
  ],
});

// --- printed link register (Head Office only) -----------------------------------------------------------
// One file per city: src/content/links/<city>.json. Printed QR and short codes must never change once printed
// (build gate G7 checks the format and uniqueness); to stop using a code set its status to Retired and say where
// it now goes. The register is owner-only (scope check), so a publisher cannot reroute a printed code.
const linksCollection = (cityIds) => ({
  name: 'links',
  label: 'Printed links and QR codes (Head Office only)',
  description:
    'A code printed in a magazine or on a postcard must keep working. Never change a code; retire it and point it somewhere else.',
  format: 'json',
  extension: 'json',
  files: cityIds.map((city) => ({
    name: city,
    label: city,
    file: `src/content/links/${city}.json`,
    fields: [
      { name: 'city', label: 'City id', widget: 'hidden', default: city },
      {
        name: 'links',
        label: 'Links',
        widget: 'list',
        required: false,
        summary: '{{code}} ({{status}})',
        fields: [
          slugField('code', 'Code', 'Printed on paper: never change it once printed'),
          select('kind', 'Kind', ['qr', 'short', 'vanity', 'go']),
          opt(str('edition', 'Edition (for example 2027-01)')),
          str('placement', 'Where it is printed'),
          {
            name: 'destination',
            label: 'Goes to',
            widget: 'object',
            hint: 'Internal: fill only the site path (for example /maple-meadows/advertise/). External: fill only the full https address.',
            fields: [
              select('type', 'Type', ['internal', 'external']),
              opt(str('path', 'Site path', { hint: 'Internal only, starts with /' })),
              opt(str('url', 'Full address', { hint: 'External only, starts with https://' })),
            ],
          },
          {
            name: 'utm',
            label: 'Campaign tags',
            widget: 'object',
            fields: [str('source', 'Source'), str('medium', 'Medium'), str('campaign', 'Campaign')],
          },
          opt(slugField('advertiser', 'Advertiser id (if tied to one)')),
          str('owner', 'Owner (team)'),
          select('status', 'Status', ['active', 'retired'], { default: 'active' }),
          opt(str('retired_to', 'Retired: now goes to')),
          opt(str('reassigned_by', 'Reassigned by')),
          opt(date('reassigned_on', 'Reassigned on')),
          date('created_on', 'Created on'),
          opt(date('printed_on', 'Printed on')),
        ],
      },
    ],
  })),
});

// --- stories / articles (one collection per city) ---------------------------------------------------------
// src/content/stories/<city>/<slug>.json, shaped by storySchema. The policy gates apply to every story: a featured
// person needs a signed web release (G1), paid content is labelled from `paid.status` and never free text (G2), and
// no unapproved claims (G5). Stories are NOT shown publicly yet: the /stories/ route is a development template until
// the owner decides launch pages (ITD-D07), so saving or publishing one here changes no public page.
const storiesCollection = (city) => ({
  name: `stories-${city}`,
  label: `${city}: Stories and articles`,
  description:
    'Not shown on the public site until stories launch. A featured person must have a signed release; paid content must be marked, and the label is added by the site.',
  folder: `src/content/stories/${city}`,
  media_folder: `/src/assets/media/${city}`,
  public_folder: `media/${city}`,
  format: 'json',
  extension: 'json',
  create: true,
  slug: '{{slug}}',
  summary: '{{title}} ({{status}})',
  fields: [
    select('kind', 'Kind', [
      'cover',
      'centre',
      'feature',
      'buying-guide',
      'partner',
      'community-news',
    ]),
    str('title', 'Headline'),
    opt(str('seo_title', 'Search title (60 characters or fewer)')),
    str('description', 'Standfirst and search description (155 characters or fewer)', {
      widget: 'text',
    }),
    opt(str('dek', 'Deck (one line under the headline)')),
    str('byline', 'Byline'),
    date('published_at', 'Publish date'),
    opt(date('updated_at', 'Updated on')),
    opt(slugField('municipality', 'Municipality id')),
    opt(slugField('community', 'Community id')),
    opt(str('topic', 'Topic')),
    opt(
      md('body', 'Article text', {
        hint: 'Plain text with simple formatting. No HTML. Never print a home address.',
      }),
    ),
    {
      name: 'featured',
      label: 'Featured people and businesses (profile ids; each needs a signed release)',
      widget: 'list',
      field: slugField('profile', 'Profile id'),
      required: false,
      default: [],
    },
    {
      name: 'images',
      label: 'Photographs (each needs alt text and a credit; the release must be on file)',
      widget: 'list',
      required: false,
      default: [],
      fields: [
        { name: 'src', label: 'Photograph', widget: 'image' },
        str('alt', 'Alt text'),
        bool('decorative', 'Decorative'),
        opt(str('credit', 'Photo credit')),
      ],
    },
    {
      name: 'paid',
      label: 'Paid content',
      widget: 'object',
      fields: [
        select(
          'status',
          'Paid status',
          ['none', 'partner-content', 'sponsored-feature', 'paid-package'],
          { default: 'none' },
        ),
        opt(slugField('sponsor', 'Sponsor (advertiser id)')),
        opt(str('disclosure', 'Disclosure note')),
      ],
    },
    select('status', 'Status', ['draft', 'scheduled', 'published', 'withdrawn'], {
      default: 'draft',
    }),
  ],
});

// --- editions (the city's publisher or Head Office) -------------------------------------------------------
// One file per edition: src/content/editions/<city>/<YYYY-MM>.json. The cover goes through the image pipeline (under
// src/assets/media/<city>/ so the scope check holds a publisher to their city); a PDF would be stored under public/editions/
// and is NOT uploadable here (see the pdf field). Not yet wired to the rail or the
// reader: see src/lib/edition-records.ts.
const editionsCollection = (cityIds) => ({
  name: 'editions',
  label: 'Magazine editions',
  description:
    'A draft or in-review edition is never public. Scheduled editions go public on their release date at the next site rebuild.',
  folder: 'src/content/editions',
  path: '{{city}}/{{publication}}-{{month}}-{{edition_type}}',
  format: 'json',
  extension: 'json',
  create: true,
  slug: '{{city}}-{{publication}}-{{month}}-{{edition_type}}',
  summary: '{{title}} ({{month}}, {{status}})',
  fields: [
    select('city', 'City', cityIds),
    slugField(
      'publication',
      'Publication id',
      'Usually the same as the city id. A second publication in the same city needs its own id.',
    ),
    str('month', 'Month (YYYY-MM)', { pattern: ['^\\d{4}-(0[1-9]|1[0-2])$', 'YYYY-MM'] }),
    select('edition_type', 'Edition type', ['monthly', 'annual'], { default: 'monthly' }),
    str('title', 'Publication title', { hint: 'For example SymplyCity: Maple Meadows' }),
    str('community', 'Communities covered'),
    select('status', 'Status', ['draft', 'in_review', 'scheduled', 'published', 'unpublished'], {
      default: 'draft',
    }),
    opt(
      str('release_date', 'Release date (YYYY-MM-DD, required when scheduled)', {
        pattern: ['^\\d{4}-\\d{2}-\\d{2}$', 'YYYY-MM-DD'],
      }),
    ),
    opt(image('cover', 'Cover')),
    // PDF UPLOADS ARE OFF (SC-ED-PDF-01): a file in public/ is public once deployed, and an edition record cannot hold it
    // back. The field stays in the record but is hidden, so no editor can add or change a PDF here. A PDF reaches the public
    // output only if its address is on the owner's list in src/data/approved-pdfs.json (dist-audit rule `pdf`).
    { name: 'pdf', label: 'Magazine PDF (uploads disabled)', widget: 'hidden' },
    opt(str('description', 'Edition description (300 characters or fewer)', { widget: 'text' })),
    {
      name: 'articles',
      label: 'Article ids',
      widget: 'list',
      field: slugField('article', 'Article id'),
      required: false,
      default: [],
    },
    {
      name: 'advertisers',
      label: 'Advertiser ids',
      widget: 'list',
      field: slugField('advertiser', 'Advertiser id'),
      required: false,
      default: [],
    },
  ],
});

/**
 * Sveltia ignores `extension` (and warns) on file collections: each file's path already says what it is. Dropping it
 * removes the warning without changing any path or output format (tests/unit/cms-config.test.ts checks the paths).
 */
function withoutFileExtension(c) {
  if (!c.files) return c;
  const strip = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'extension'));
  return { ...strip(c), files: c.files.map(strip) };
}

export function cmsConfig({ cityIds = cities(), siteUrl = SITE_URL } = {}) {
  return {
    backend: {
      name: 'github',
      repo: REPO,
      branch: 'main',
      // Local-repository mode (served on 127.0.0.1) needs no sign-in. Once cms.symplycity.com exists, editors
      // sign in with a token until the OAuth client exists (ADR-0004 build plan PR 8).
      auth_methods: ['token'],
      squash_merges: true,
      commit_messages: {
        create: 'content(cms): create {{collection}} "{{slug}}"',
        update: 'content(cms): update {{collection}} "{{slug}}"',
        delete: 'content(cms): delete {{collection}} "{{slug}}"',
        uploadMedia: 'content(cms): upload "{{path}}"',
        updateMedia: 'content(cms): update "{{path}}"',
        deleteMedia: 'content(cms): delete "{{path}}"',
      },
    },
    publish_mode: { type: 'editorial_workflow', direct_publish: false },
    site_url: siteUrl,
    // D21: the sign-in screen and header show the SymplyCity mark (copied by scripts/build-cms.mjs).
    app_title: 'SymplyCity CMS',
    logo: { src: './symplycity-mark.svg' },
    media_folder: 'src/assets/media',
    public_folder: 'media',
    output: { omit_empty_optional_fields: true, json: { indent_style: 'space', indent_size: 2 } },
    collections: [
      homeCollection(),
      bannersCollection(cityIds),
      pagesCollection('site'),
      ...cityIds.map(pagesCollection),
      ...cityIds.map(storiesCollection),
      citiesCollection(),
      linksCollection(cityIds),
      editionsCollection(cityIds),
      siteDataCollection(),
      teamCollection(),
    ].map(withoutFileExtension),
  };
}
