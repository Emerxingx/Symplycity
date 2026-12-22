// Sveltia CMS configuration (ADR-0004 §4, §5). Generated, never hand-edited: `npm run build:cms` writes
// dist-cms/config.yml from cmsConfig(). tests/unit/cms-config.test.ts checks it against src/lib/blocks.ts
// so the CMS can't offer a field or option the schemas would reject.
import { readdirSync } from 'node:fs';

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

export const TARGET_KINDS = ['internal', 'book', 'phone', 'email', 'link'];
export const target = (name = 'target', label = 'Link to') => ({
  name,
  label,
  widget: 'object',
  fields: [
    select('kind', 'Kind', [
      { label: 'A page on this site', value: 'internal' },
      { label: 'Book a call (from Settings)', value: 'book' },
      { label: 'Phone (from Settings)', value: 'phone' },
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
      select('status', 'Status', ['draft', 'published'], { default: 'draft' }),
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

export function cmsConfig({ cityIds = cities(), siteUrl = SITE_URL } = {}) {
  return {
    backend: {
      name: 'github',
      repo: REPO,
      branch: 'main',
      // Local-repository mode (served on 127.0.0.1) needs no sign-in. Editors sign in with GitHub (a same-origin PHP
      // OAuth client for a private GitHub App, cms/auth/, issue #114) or, as the fallback, a fine-grained token.
      // Sveltia 5.8.0's GitHub backend has no PKCE of its own: without auth_type it opens base_url/auth_endpoint in a
      // popup (Netlify/Decap protocol) and POSTs its refresh grant to that same URL. Our endpoint is the file
      // auth/index.php, not the directory, so a POST is never turned into a GET by a trailing-slash redirect.
      base_url: 'https://cms.symplycity.com',
      auth_endpoint: 'auth/index.php',
      app_id: 'Iv23lig06yFK7iSRVKgP', // the GitHub App's public client ID (sent in the refresh grant)
      auth_methods: ['oauth', 'token'],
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
    app_title: 'SymplyCity.com CMS',
    logo: { src: './symplycity-under-one-roof.svg' },
    media_folder: 'src/assets/media',
    public_folder: 'media',
    output: { omit_empty_optional_fields: true, json: { indent_style: 'space', indent_size: 2 } },
    collections: [
      bannersCollection(cityIds),
      pagesCollection('site'),
      ...cityIds.map(pagesCollection),
    ],
  };
}
