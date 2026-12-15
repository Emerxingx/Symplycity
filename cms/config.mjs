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
const num = (name, label, min, max, o = {}) => ({
  name,
  label,
  widget: 'number',
  value_type: 'int',
  min,
  max,
  ...o,
});
const bool = (name, label, o = {}) => ({ name, label, widget: 'boolean', default: false, ...o });
const date = (name, label, o = {}) => ({ name, label, widget: 'datetime', type: 'date', ...o });
const slugField = (name, label, hint) =>
  str(name, label, {
    pattern: ['^[a-z0-9]+(?:-[a-z0-9]+)*$', 'lowercase letters, digits, dashes'],
    hint,
  });

export const image = (name = 'image', label = 'Image') => ({
  name,
  label,
  widget: 'object',
  fields: [
    { name: 'src', label: 'File', widget: 'image' },
    str('alt', 'Alt text', {
      hint: 'Describe the image (5+ characters, not a file name). Leave as is if decorative.',
    }),
    bool('decorative', 'Decorative (no alt text needed)'),
    opt(str('credit', 'Photo credit')),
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
export const BLOCK_FIELDS = {
  hero: [
    str('heading', 'Heading (the page title)'),
    opt(str('lede', 'Intro line')),
    opt(image()),
    opt(cta()),
    opt(cta('cta_secondary', 'Second button')),
  ],
  'section-heading': [str('heading', 'Heading'), opt(str('intro', 'Intro'))],
  'rich-text': [md('body', 'Text')],
  image: [
    image(),
    opt(str('caption', 'Caption')),
    select('size', 'Size', ['content', 'wide'], { default: 'content' }),
  ],
  'image-text': [
    image(),
    md('body', 'Text'),
    select('side', 'Image side', ['left', 'right'], { default: 'left' }),
  ],
  'card-grid': [
    opt(str('heading', 'Heading')),
    {
      name: 'cards',
      label: 'Cards',
      widget: 'list',
      min: 2,
      max: 6,
      fields: [str('title', 'Title'), str('text', 'Text'), target(), opt(image())],
    },
  ],
  'cta-band': [
    str('heading', 'Heading'),
    str('text', 'Text'),
    cta(),
    select('tone', 'Tone', ['default', 'accent'], { default: 'default' }),
  ],
  banner: [
    select('tone', 'Tone', ['info', 'notice'], { default: 'info' }),
    str('text', 'Text'),
    opt(target()),
  ],
  'story-feature': [
    slugField('story', 'Story', 'The story file name'),
    select('layout', 'Layout', ['wide', 'split'], { default: 'wide' }),
  ],
  'story-list': [
    opt(str('heading', 'Heading')),
    select('source', 'Which stories', ['latest', 'topic', 'edition', 'manual']),
    opt(slugField('topic', 'Topic')),
    opt(str('edition', 'Edition (yyyy-mm)')),
    opt({
      name: 'stories',
      label: 'Stories (manual only)',
      widget: 'list',
      max: 12,
      field: slugField('story', 'Story'),
    }),
    num('limit', 'How many', 3, 12, { default: 6 }),
  ],
  'edition-showcase': [
    str('edition', 'Edition (yyyy-mm or latest)', { default: 'latest' }),
    bool('show_pdf_link', 'Link to the PDF', { default: true }),
  ],
  'key-dates': [],
  'rates-ask-us': [
    opt(str('heading', 'Heading')),
    opt(str('text', 'Text', { hint: 'Never a price: the site always says "Ask us".' })),
  ],
  'founding-partners': [
    slugField('city', 'City'),
    select('show', 'Show', ['open-categories', 'partners', 'both'], { default: 'both' }),
  ],
  'advertiser-grid': [slugField('city', 'City'), opt(slugField('category', 'Category'))],
  'offer-list': [slugField('city', 'City'), num('limit', 'How many', 1, 24, { default: 6 })],
  'partner-content': [
    slugField('sponsor', 'Sponsor (advertiser)'),
    opt(slugField('story', 'Story')),
  ],
  'people-spotlight': [
    opt(str('heading', 'Heading')),
    {
      name: 'profiles',
      label: 'People',
      widget: 'list',
      min: 1,
      max: 8,
      field: slugField('profile', 'Profile', 'Needs a signed release covering web'),
    },
  ],
  quote: [
    slugField('profile', 'Profile', 'The quote comes from the profile; needs a signed web release'),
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
  video: [
    str('video_id', 'YouTube video ID', { pattern: ['^[A-Za-z0-9_-]{11}$', '11 characters'] }),
    str('title', 'Title'),
    opt(md('transcript', 'Transcript')),
    bool('captions_verified', 'Captions checked by a person'),
  ],
  'nominate-cta': [
    slugField('city', 'City'),
    opt(str('heading', 'Heading')),
    opt(str('text', 'Text')),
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
    // Uploads go to the city's own media folder, so cms-scope can hold a publisher to it.
    media_folder: `/public/media/${city}`,
    public_folder: `/media/${city}`,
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
      auth_methods: ['token'], // until the OAuth client exists (ADR-0004 build plan PR 8)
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
    media_folder: 'public/media',
    public_folder: '/media',
    output: { omit_empty_optional_fields: true, json: { indent_style: 'space', indent_size: 2 } },
    collections: [
      bannersCollection(cityIds),
      pagesCollection('site'),
      ...cityIds.map(pagesCollection),
    ],
  };
}
