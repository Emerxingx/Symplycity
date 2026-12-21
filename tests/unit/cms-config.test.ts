// ADR-0004 §7a: the CMS field config can't drift from the Zod block schemas, and the admin build stays
// locked down (pinned bundle, its own CSP, noindex, token sign-in, editorial workflow).
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { z } from 'astro/zod';
import { homeSchema } from '../../src/lib/home';
import homeJson from '../../src/content/home/home.json';
import { BLOCKS, BLOCK_TYPES, bannerSchema, pageSchema } from '../../src/lib/blocks';
import { BLOCK_FIELDS, TARGET_KINDS, cmsConfig } from '../../cms/config.mjs';
import {
  CMS_CSP,
  HTACCESS,
  INDEX_HTML,
  SVELTIA,
  configYaml,
  main,
  verifyIntegrity,
  BRAND_JS,
  LOGO,
  brandCss,
  previewCss,
} from '../../scripts/build-cms.mjs';
import { resolve as resolveCmsUrl } from '../../scripts/serve-cms.mjs';

/* eslint-disable @typescript-eslint/no-explicit-any -- walks Zod internals and CMS field objects */
type Field = {
  name: string;
  widget: string;
  required?: boolean;
  default?: unknown;
  options?: any[];
  fields?: Field[];
  field?: Field;
};

/** Strips optional/default/effects wrappers to reach the inner schema. */
function inner(s: any): any {
  let cur = s;
  for (;;) {
    const def = cur?._zod?.def ?? cur?._def;
    if (def?.type === 'optional' || def?.type === 'default' || def?.type === 'nullable')
      cur = def.innerType;
    else if (def?.type === 'pipe') cur = def.in;
    else return cur;
  }
}
/** Optional without a default: the CMS may leave it out. Fields with a default always get a value. */
const optional = (s: any) => (s?._zod?.def ?? s?._def)?.type === 'optional';
const shapeOf = (s: any) => inner(s)?.shape as Record<string, z.ZodType> | undefined;
const enumOf = (s: any) => {
  const i = inner(s);
  return i?._zod?.def?.type === 'enum' ? Object.values(i._zod.def.entries) : undefined;
};
const values = (f: Field) =>
  (f.options ?? []).map((o: any) => (typeof o === 'string' ? o : o.value));

/** Every CMS field matches the Zod key: same names, same optionality, same enum options. */
function compare(fields: Field[], shape: Record<string, z.ZodType>, where: string) {
  expect(fields.map((f) => f.name).sort(), where).toEqual(
    Object.keys(shape)
      .filter((k) => k !== 'type')
      .sort(),
  );
  for (const f of fields) {
    const zs = shape[f.name]!;
    const cmsOptional = f.required === false;
    expect(cmsOptional, `${where}.${f.name} optional`).toBe(optional(zs));
    // A Zod enum must list the same options; a select over generated values (city ids) must pass Zod.
    const choices = enumOf(zs);
    if (f.widget === 'select' && choices)
      expect(values(f).sort(), `${where}.${f.name} options`).toEqual([...choices].sort());
    else if (f.widget === 'select')
      for (const v of values(f))
        expect(zs.safeParse(v).success, `${where}.${f.name}=${v}`).toBe(true);
    if (f.widget === 'object' && f.fields) compare(f.fields, shapeOf(zs)!, `${where}.${f.name}`);
    if (f.widget === 'list' && f.fields) {
      const el = (inner(zs) as any)._zod.def.element;
      compare(f.fields, shapeOf(el)!, `${where}.${f.name}[]`);
    }
  }
}

describe('CMS config matches src/lib/blocks.ts', () => {
  it('offers exactly the agreed block types', () => {
    expect(Object.keys(BLOCK_FIELDS).sort()).toEqual([...BLOCK_TYPES].sort());
  });
  it.each(BLOCKS.map((b) => [b.shape.type.value, b] as const))(
    '%s fields match',
    (type, schema) => {
      compare(BLOCK_FIELDS[type], schema.shape as any, type);
    },
  );
  it('target kinds match', () => {
    const target = shapeOf(shapeOf(BLOCKS[0].shape.cta)!.target)!;
    expect([...enumOf(target.kind)!].sort()).toEqual([...TARGET_KINDS].sort());
  });
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const collection = (name: string): any => config.collections.find((c: any) => c.name === name);
  const page = collection('pages-maple-meadows');
  it('page and banner collections match their schemas', () => {
    compare(page.fields, shapeOf(pageSchema)!, 'page');
    compare(collection('banners').fields, shapeOf(bannerSchema)!, 'banner');
  });
  it('homepage collection matches its schema and the committed content parses', () => {
    const file = collection('home').files[0];
    expect(file.file).toBe('src/content/home/home.json');
    compare(file.fields, shapeOf(homeSchema)!, 'home');
    expect(homeSchema.safeParse(homeJson).success).toBe(true);
  });
  it('writes each city into its own folder with a fixed city value', () => {
    expect(page.folder).toBe('src/content/pages/maple-meadows');
    // Images go through Astro's pipeline: stored as media/<city>/<file>, relative to src/assets.
    expect(page.media_folder).toBe('/src/assets/media/maple-meadows');
    expect(page.public_folder).toBe('media/maple-meadows');
    expect(page.fields.find((f: Field) => f.name === 'city')).toMatchObject({
      widget: 'hidden',
      default: 'maple-meadows',
    });
    expect(config.collections.map((c: any) => c.name)).toEqual([
      'home',
      'banners',
      'pages-site',
      'pages-maple-meadows',
      'stories-maple-meadows',
      'cities',
      'links',
      'editions',
      'site-data',
      'team',
    ]);
  });
});

describe('CMS workflow and admin build', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  it('publishes only through reviewed pull requests with conventional commits', () => {
    expect(config.publish_mode).toEqual({ type: 'editorial_workflow', direct_publish: false });
    expect(config.backend.auth_methods).toEqual(['token']);
    for (const msg of Object.values(config.backend.commit_messages) as string[])
      expect(msg).toMatch(/^content\(cms\): /);
  });
  it('emits a config that parses back unchanged', () => {
    const text = configYaml(config);
    expect(JSON.parse(text.slice(text.indexOf('\n') + 1))).toEqual(config);
  });
  it('names no third-party origin: the only other origin is the GitHub API backend', () => {
    const origins = (s: string) => [...new Set(s.match(/https?:\/\/[^\s;"'<>]+/g) ?? [])];
    expect(origins(INDEX_HTML)).toEqual([]);
    expect(origins(CMS_CSP)).toEqual(['https://api.github.com']);
    const directive = CMS_CSP.split('; ').find((d) => d.includes('api.github.com'));
    expect(directive).toMatch(/^connect-src /);
    expect(origins(HTACCESS)).toEqual([
      'https://api.github.com',
      'https://%{HTTP_HOST}%{REQUEST_URI}',
    ]);
  });
  it('keeps the admin off search engines, off CDNs and in its own CSP', () => {
    expect(INDEX_HTML).toContain('noindex');
    expect(INDEX_HTML).not.toMatch(/unpkg|jsdelivr|https:\/\//);
    expect(CMS_CSP).toContain("script-src 'self'");
    expect(CMS_CSP).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline|\*/);
    expect(CMS_CSP).toContain("frame-ancestors 'none'");
    expect(HTACCESS).toContain('X-Robots-Tag "noindex, nofollow"');
  });
  it('refuses a tarball that does not match the pinned integrity', () => {
    expect(() => verifyIntegrity(Buffer.from('not the bundle'))).toThrow(/integrity mismatch/);
  });
  it('pins one version, its registry tarball and a sha512 in cms/sveltia.lock.json', () => {
    const lock = JSON.parse(readFileSync('cms/sveltia.lock.json', 'utf8'));
    expect(lock).toEqual(SVELTIA);
    expect(Object.keys(lock).sort()).toEqual([
      'brand_fonts',
      'fonts',
      'integrity',
      'url',
      'version',
    ]);
    for (const font of [...lock.fonts, ...lock.brand_fonts]) {
      expect(font.url).toBe(
        `https://registry.npmjs.org/${font.package}/-/${font.package.split('/')[1]}-${font.version}.tgz`,
      );
      expect(font.integrity).toMatch(/^sha512-[A-Za-z0-9+/]{86}==$/);
    }
    expect(lock.url).toBe(`https://registry.npmjs.org/@sveltia/cms/-/cms-${lock.version}.tgz`);
    expect(lock.integrity).toMatch(/^sha512-[A-Za-z0-9+/]{86}==$/);
  });
  it('brands the admin and its preview from the site tokens, with no colours of its own (D21)', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    const shell = brandCss(tokens);
    const preview = previewCss(tokens);
    for (const css of [shell, preview]) {
      expect(css).toContain(tokens); // whatever theme main has, so no merge-order dependency
      const own = css.replace(tokens, '');
      expect(own, 'colours come from tokens.css only').not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
      expect(own).not.toMatch(/https?:\/\//);
      expect(own).toContain("font-family:'Source Serif 4'");
      expect(own).toContain("font-family:'DM Sans'");
    }
    expect(shell).toMatch(
      /html:root\[data-theme=light\] \{[^}]*--sui-primary-accent-color: var\(--color-action\)/,
    );
    expect(shell).toContain('--sui-font-family-default: var(--font-ui');
    expect(preview).toMatch(/body \{[^}]*font-family: var\(--font-body\)/);
    expect(INDEX_HTML).toContain('<link rel="stylesheet" href="./brand.css" />');
    expect(INDEX_HTML).toMatch(/sveltia-cms\.js"><\/script>\s*<script src="\.\/brand\.js">/);
    expect(BRAND_JS).toContain("registerPreviewStyle('./preview.css')");
    expect(BRAND_JS).not.toMatch(/https?:\/\//);
  });
  it('shows the SymplyCity mark and name on sign-in, from its own origin (D21)', () => {
    const config = cmsConfig({ cityIds: ['maple-meadows'] });
    expect(config.app_title).toBe('SymplyCity CMS');
    expect(config.logo).toEqual({ src: './symplycity-mark.svg' });
    expect(LOGO).toBe('src/assets/brand/symplycity-mark.svg');
    expect(INDEX_HTML).toContain('<title>SymplyCity CMS</title>');
  });
  it('serves only dist-cms locally: 400 for a URL that does not decode, 404 outside (QA)', () => {
    expect(resolveCmsUrl('/%E0%A4%A')).toEqual({ status: 400 });
    expect(resolveCmsUrl('/%ZZ')).toEqual({ status: 400 });
    for (const dot of ['/.htaccess', '/x/.git/config', '/%2e%2e%2fpackage.json'])
      expect(resolveCmsUrl(dot)).toEqual({ status: 404 });
    // The URL parser folds ../ (and %2e%2e) away first, so these stay inside dist-cms/.
    for (const up of ['/../package.json', '/%2e%2e/package.json', '/a/../../../x'])
      expect(resolveCmsUrl(up).file).toMatch(/^dist-cms[\\/]/);
    expect(resolveCmsUrl('/').file).toMatch(/dist-cms[\\/]index\.html$/);
    expect(resolveCmsUrl('/fonts/dm-sans/x.woff2').file).toMatch(/x\.woff2$/);
  });
  it('fails closed: no network or a bad tarball leaves no dist-cms', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'cms-build-'));
    const out = join(dir, 'dist-cms');
    mkdirSync(out); // an earlier build must not survive a failed one
    const offline = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    await expect(main(out, join(dir, 'cache'))).rejects.toThrow('offline');
    expect(existsSync(out)).toBe(false);
    offline.mockResolvedValue(new Response('not the bundle'));
    await expect(main(out, join(dir, 'cache'))).rejects.toThrow(/integrity mismatch/);
    expect(existsSync(out)).toBe(false);
    expect(existsSync(join(dir, 'cache', `cms-${SVELTIA.version}.tgz`))).toBe(false);
    offline.mockRestore();
    rmSync(dir, { recursive: true, force: true });
  });
  it('stays out of the site build and the deploy workflow', () => {
    expect(readFileSync('astro.config.mjs', 'utf8')).not.toMatch(/build-cms|dist-cms/);
    expect(readFileSync('.github/workflows/deploy.yml', 'utf8')).not.toMatch(/build:cms|dist-cms/);
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(pkg.scripts.build).not.toMatch(/cms/);
  });
});

describe('owner-only site data collections', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const siteData = config.collections.find((c: any) => c.name === 'site-data') as any;
  const file = (n: string) => siteData.files.find((f: any) => f.name === n);
  it('lists every key of site.json and social.json so a CMS save drops nothing', async () => {
    const { readFileSync } = await import('node:fs');
    const site = JSON.parse(readFileSync('src/content/settings/site.json', 'utf8'));
    const cmsKeys = file('settings').fields.map((f: any) => f.name);
    for (const k of Object.keys(site)) expect(cmsKeys).toContain(k); // every key, no exclusions
    expect(site.social).toBeUndefined(); // deprecated: official accounts live in src/data/social.json
    const social = JSON.parse(readFileSync('src/data/social.json', 'utf8'));
    const accountKeys = file('social').fields[0].fields.map((f: any) => f.name);
    for (const k of Object.keys(social.accounts[0])) expect(accountKeys).toContain(k);
  });
  it('is owner-only in the CMS scope check', async () => {
    const { violation } = await import('../../scripts/check-cms-scope.mjs');
    expect(violation('src/content/settings/site.json', 'editor', 'maple-meadows')).toMatch(
      /owner-only/,
    );
    expect(violation('src/content/team/x.json', 'publisher', 'maple-meadows')).toMatch(
      /owner-only/,
    );
    expect(violation('src/data/social.json', 'editor', 'maple-meadows')).toBeDefined();
  });
});

describe('menu and footer data', () => {
  it('every address points at a built page and the CMS lists the same keys', async () => {
    const { readFileSync } = await import('node:fs');
    const nav = JSON.parse(readFileSync('src/data/navigation.json', 'utf8'));
    const urls = JSON.parse(readFileSync('tests/fixtures/urls.json', 'utf8'));
    const known = new Set<string>([
      ...urls.pages.map((p: any) => p.path),
      ...urls.noindex,
      '/stories/',
      '/book/',
    ]);
    for (const e of nav.primary)
      for (const i of [e, ...(e.items ?? [])]) {
        if (i.href === '/media-credits/') {
          expect(i.dev_only).toBe(true);
          expect(readFileSync('src/pages/media-credits.astro', 'utf8')).toBeTruthy();
        } else expect(known, i.href).toContain(i.href.split('#')[0]);
      }
    for (const g of nav.footer)
      for (const i of g.items) expect(known, i.href).toContain(i.href.split('#')[0]);
    const config = cmsConfig({ cityIds: ['maple-meadows'] });
    const siteData = config.collections.find((c: any) => c.name === 'site-data') as any;
    const f = siteData.files.find((x: any) => x.name === 'navigation');
    expect(f.fields.map((x: any) => x.name)).toEqual(Object.keys(nav));
    expect(f.fields[0].fields.map((x: any) => x.name)).toEqual([
      'label',
      'href',
      'items',
      'action',
      'mobile_only',
    ]);
    expect(f.fields[0].fields[2].fields.map((x: any) => x.name)).toEqual([
      'label',
      'href',
      'dev_only',
    ]);
    expect(f.fields[1].fields[1].fields.map((x: any) => x.name)).toEqual([
      'label',
      'href',
      'dev_only',
    ]);
  });
});

describe('Sveltia accepts the config (found by loading it in the real admin)', () => {
  it('has no null defaults and every string default is a string', () => {
    const walk = (node: any, path: string) => {
      if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`));
      if (node && typeof node === 'object') {
        if ('default' in node && node.widget === 'string')
          expect(typeof node.default, `${path} default`).toBe('string');
        expect(node.default, `${path} default`).not.toBeNull();
        for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
      }
    };
    walk(cmsConfig({ cityIds: ['maple-meadows'] }), 'config');
  });
});

describe('cities collection (Head Office only)', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const cities = config.collections.find((c: any) => c.name === 'cities') as any;
  const names: string[] = cities.fields.map((f: any) => f.name);

  it('covers every key of the city schema, so a CMS save drops nothing', async () => {
    const { citySchema } = await import('../../src/lib/schemas');
    expect(names.sort()).toEqual(
      Object.keys(shapeOf(citySchema as any) ?? (citySchema as any)._zod.def.shape).sort(),
    );
  });
  it('cannot be deleted or given another country, locale or currency, and keeps the approved colourway', () => {
    expect(cities.delete).toBe(false);
    const f = (n: string) => cities.fields.find((x: any) => x.name === n);
    expect(f('country')).toMatchObject({ widget: 'hidden', default: 'CA' });
    expect(f('locale')).toMatchObject({ widget: 'hidden', default: 'en-CA' });
    expect(f('currency')).toMatchObject({ widget: 'hidden', default: 'CAD' });
    expect(f('colourway').widget).toBe('hidden');
    expect(f('status').default).toBe('planned');
  });
  it('offers the same regions as the schema and no US region', async () => {
    const { CA_REGIONS } = await import('../../src/lib/schemas');
    const region = cities.fields.find((x: any) => x.name === 'region');
    expect([...region.options].sort()).toEqual(Object.keys(CA_REGIONS).sort());
  });
  it('a city built from the form defaults and required values passes the schema', async () => {
    const { citySchema } = await import('../../src/lib/schemas');
    const d = (n: string) => cities.fields.find((x: any) => x.name === n).default;
    const city = {
      id: 'langley',
      title_name: 'Langley',
      display_title: 'SymplyCity: Langley',
      seo_place_label: 'Langley',
      status: d('status'),
      country: d('country'),
      region: d('region'),
      locale: d('locale'),
      currency: d('currency'),
      timezone: d('timezone'),
      colourway: d('colourway'),
      sales: {},
    };
    const parsed = citySchema.safeParse(city);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
    expect(parsed.data?.cadence).toBeNull(); // an omitted cadence means undecided (decision B1)
  });
  it('only the owner creates a city; a publisher edits only their own three fields', async () => {
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    const violation = mod.violation as (...a: any[]) => string | undefined;
    const file = 'src/content/cities/langley.json';
    expect(violation(file, 'editor', 'langley')).toMatch(/owner-only/);
    expect(
      violation(
        file,
        'publisher',
        'langley',
        () => undefined,
        () => null,
      ),
    ).toMatch(/only the owner adds or removes/);
    expect(
      violation(
        file,
        'publisher',
        'langley',
        () => undefined,
        () => ['status'],
      ),
    ).toMatch(/only publisher/);
    expect(
      violation(
        file,
        'publisher',
        'langley',
        () => undefined,
        () => ['publisher', 'service_area'],
      ),
    ).toBeUndefined();
    expect(
      violation(
        'src/content/cities/maple-meadows.json',
        'publisher',
        'langley',
        () => undefined,
        () => ['publisher'],
      ),
    ).toMatch(/owner-only/);
  });
});

describe('links collection (Head Office only)', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const links = config.collections.find((c: any) => c.name === 'links') as any;
  it('has one file per city covering every key of the register and of a link', async () => {
    const { readFileSync } = await import('node:fs');
    const { linkSchema } = await import('../../src/lib/schemas');
    expect(links.files.map((f: any) => f.file)).toEqual(['src/content/links/maple-meadows.json']);
    const fields = links.files[0].fields;
    expect(fields.map((f: any) => f.name).sort()).toEqual(['city', 'links']);
    const linkFields = fields
      .find((f: any) => f.name === 'links')
      .fields.map((f: any) => f.name)
      .sort();
    expect(linkFields).toEqual(Object.keys((linkSchema as any).shape).sort());
    const sample = JSON.parse(readFileSync('src/content/links/maple-meadows.json', 'utf8'));
    for (const k of Object.keys(sample.links[0])) expect(linkFields).toContain(k);
  });
  it('offers the same kinds and statuses as the schema, and the destination fields', async () => {
    const { linkSchema } = await import('../../src/lib/schemas');
    const f = links.files[0].fields.find((x: any) => x.name === 'links').fields;
    const opts = (n: string) => [...f.find((x: any) => x.name === n).options].sort();
    expect(opts('kind')).toEqual([...(linkSchema as any).shape.kind.options].sort());
    expect(opts('status')).toEqual([...(linkSchema as any).shape.status.options].sort());
    const dest = f.find((x: any) => x.name === 'destination').fields.map((x: any) => x.name);
    expect(dest).toEqual(['type', 'path', 'url']);
  });
  it('is owner-only in the scope check', async () => {
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    expect(
      mod.violation('src/content/links/maple-meadows.json', 'publisher', 'maple-meadows'),
    ).toMatch(/owner-only/);
    expect(
      mod.violation('src/content/links/maple-meadows.json', 'editor', 'maple-meadows'),
    ).toMatch(/owner-only/);
  });
});

describe('search overrides (owner only)', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const siteData = config.collections.find((c: any) => c.name === 'site-data') as any;
  const file = siteData.files.find((f: any) => f.name === 'seo-overrides');
  it('offers exactly the pages in the coded registry and the keys of the file', async () => {
    const { PAGE_KEYS } = await import('../../src/lib/seo');
    const list = file.fields[0];
    const page = list.fields.find((f: any) => f.name === 'page');
    expect([...page.options].sort()).toEqual([...PAGE_KEYS].sort());
    expect(list.fields.map((f: any) => f.name)).toEqual(['page', 'title', 'description']);
    expect(file.file).toBe('src/data/seo-overrides.json');
  });
  it('the committed file parses, and the schema enforces the search limits and one entry per page', async () => {
    const { readFileSync } = await import('node:fs');
    const { seoOverridesSchema, TITLE_MAX, DESCRIPTION_MAX } = await import('../../src/lib/seo');
    expect(
      seoOverridesSchema.safeParse(JSON.parse(readFileSync('src/data/seo-overrides.json', 'utf8')))
        .success,
    ).toBe(true);
    const ok = {
      page: 'about',
      title: 'About SymplyCity | SymplyCity',
      description: 'x'.repeat(60),
    };
    const parse = (o: unknown[]) => seoOverridesSchema.safeParse({ overrides: o }).success;
    expect(parse([ok])).toBe(true);
    expect(parse([{ ...ok, title: 'T'.repeat(TITLE_MAX + 1) }])).toBe(false);
    expect(parse([{ ...ok, description: 'd'.repeat(DESCRIPTION_MAX + 1) }])).toBe(false);
    expect(parse([{ ...ok, page: 'nope' }])).toBe(false);
    expect(parse([ok, ok])).toBe(false);
    expect(parse([{ ...ok, path: '/x/' }])).toBe(false); // the address cannot be changed
  });
  it('is owner-only (src/data is not content, so no editor or publisher can change it)', async () => {
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    expect(mod.violation('src/data/seo-overrides.json', 'editor', 'maple-meadows')).toBeDefined();
    expect(
      mod.violation('src/data/seo-overrides.json', 'publisher', 'maple-meadows'),
    ).toBeDefined();
  });
});

describe('a search override reaches the page registry', () => {
  it('replaces only the title and description of the named page', async () => {
    const { vi } = await import('vitest');
    vi.resetModules();
    vi.doMock('../../src/data/seo-overrides.json', () => ({
      default: {
        overrides: [
          {
            page: 'about',
            title: 'About Our Magazines | SymplyCity',
            description:
              'A synthetic override used only by this test, long enough to pass the fifty character minimum.',
          },
        ],
      },
    }));
    const seo = await import('../../src/lib/seo');
    expect(seo.PAGES.about.title).toBe('About Our Magazines | SymplyCity');
    expect(seo.PAGES.about.path).toBe('/about/');
    expect(seo.PAGES.contact.title).toMatch(/^Contact Us/);
    vi.doUnmock('../../src/data/seo-overrides.json');
    vi.resetModules();
  });
});

describe('editable page text: Mission and vision', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const siteData = config.collections.find((c: any) => c.name === 'site-data') as any;
  const file = siteData.files.find((f: any) => f.name === 'copy-mission-and-vision');
  it('the form lists exactly the keys of the schema, and the committed text parses', async () => {
    const { readFileSync } = await import('node:fs');
    const { missionCopySchema } = await import('../../src/lib/page-copy');
    compare(file.fields, shapeOf(missionCopySchema)!, 'mission');
    const json = JSON.parse(readFileSync(file.file, 'utf8'));
    expect(missionCopySchema.safeParse(json).success).toBe(true);
  });
  it('rejects markup, empty text and the wrong number of promises', async () => {
    const { readFileSync } = await import('node:fs');
    const { missionCopySchema } = await import('../../src/lib/page-copy');
    const base = () =>
      JSON.parse(readFileSync('src/data/page-copy/mission-and-vision.json', 'utf8'));
    const bad = (edit: (j: any) => void) => {
      const j = base();
      edit(j);
      return missionCopySchema.safeParse(j).success;
    };
    expect(bad((j) => (j.vision.body = '<script>alert(1)</script>'))).toBe(false);
    expect(bad((j) => (j.hero.title = ''))).toBe(false);
    expect(bad((j) => j.promise.items.pop())).toBe(false);
    expect(bad((j) => (j.how.principles = []))).toBe(false);
    expect(bad((j) => (j.hero.extra = 'x'))).toBe(false);
  });
  it('is owner-only', async () => {
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    expect(mod.violation(file.file, 'editor', 'maple-meadows')).toBeDefined();
    expect(mod.violation(file.file, 'publisher', 'maple-meadows')).toBeDefined();
  });
});

describe('editable page text: About us', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const siteData = config.collections.find((c: any) => c.name === 'site-data') as any;
  const file = siteData.files.find((f: any) => f.name === 'copy-about');
  it('the form lists exactly the keys of the schema, and the committed text parses', async () => {
    const { readFileSync } = await import('node:fs');
    const { aboutCopySchema } = await import('../../src/lib/page-copy');
    compare(file.fields, shapeOf(aboutCopySchema)!, 'about');
    expect(aboutCopySchema.safeParse(JSON.parse(readFileSync(file.file, 'utf8'))).success).toBe(
      true,
    );
  });
  it('rejects markup and the wrong number of channels', async () => {
    const { readFileSync } = await import('node:fs');
    const { aboutCopySchema } = await import('../../src/lib/page-copy');
    const j = JSON.parse(readFileSync(file.file, 'utf8'));
    j.who.heading = '<b>Hi</b>';
    expect(aboutCopySchema.safeParse(j).success).toBe(false);
    const k = JSON.parse(readFileSync(file.file, 'utf8'));
    k.channels.items.pop();
    expect(aboutCopySchema.safeParse(k).success).toBe(false);
  });
});

describe('editable page text: Contact us', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const siteData = config.collections.find((c: any) => c.name === 'site-data') as any;
  const file = siteData.files.find((f: any) => f.name === 'copy-contact');
  it('the form lists exactly the keys of the schema, the committed text parses, and no form field is editable', async () => {
    const { readFileSync } = await import('node:fs');
    const { contactCopySchema } = await import('../../src/lib/page-copy');
    compare(file.fields, shapeOf(contactCopySchema)!, 'contact');
    const json = JSON.parse(readFileSync(file.file, 'utf8'));
    expect(contactCopySchema.safeParse(json).success).toBe(true);
    expect(JSON.stringify(file.fields)).not.toMatch(/consent|enquiry_type|company_website/);
    json.doors.items[0].text = '<a href=x>x</a>';
    expect(contactCopySchema.safeParse(json).success).toBe(false);
  });
});

describe('file collections carry no ignored options', () => {
  it('drops `extension` from every file collection and keeps each file path', () => {
    const config = cmsConfig({ cityIds: ['maple-meadows'] });
    const withFiles = config.collections.filter((c: any) => c.files);
    expect(withFiles.map((c: any) => c.name)).toEqual(['home', 'links', 'site-data']);
    const paths: string[] = [];
    for (const c of withFiles as any[]) {
      expect(c.extension, c.name).toBeUndefined();
      for (const f of c.files) {
        expect(f.extension, `${c.name}/${f.name}`).toBeUndefined();
        paths.push(f.file);
      }
    }
    expect(paths).toContain('src/content/home/home.json');
    expect(paths).toContain('src/content/links/maple-meadows.json');
    expect(paths).toContain('src/data/navigation.json');
    expect(paths).toContain('src/data/seo-overrides.json');
    expect(paths.every((p) => p.endsWith('.json'))).toBe(true);
  });
});

describe('stories collection (per city)', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows', 'langley'] });
  const col = (c: string) => config.collections.find((x: any) => x.name === `stories-${c}`) as any;
  it('writes each city into its own folder and media folder, so the scope check can hold a publisher to it', () => {
    expect(col('langley').folder).toBe('src/content/stories/langley');
    expect(col('langley').media_folder).toBe('/src/assets/media/langley');
    expect(col('maple-meadows').folder).toBe('src/content/stories/maple-meadows');
  });
  it('matches storySchema field for field', async () => {
    const { storySchema } = await import('../../src/lib/schemas');
    // Lists the schema defaults to [] are left optional in the form (an empty list must save); the schema fills the default.
    const fields = col('langley').fields.map((f: Field) =>
      f.widget === 'list' && Array.isArray(f.default) ? { ...f, required: undefined } : f,
    );
    compare(fields, shapeOf(storySchema)!, 'story');
  });
  it('rejects HTML in the body, an unknown paid status and a free-text paid label', async () => {
    const { storySchema } = await import('../../src/lib/schemas');
    const ok = {
      kind: 'feature',
      title: 'A synthetic story',
      description: 'Synthetic description.',
      byline: 'Staff',
      published_at: '2027-01-05',
      paid: { status: 'none' },
      status: 'draft',
    };
    expect(storySchema.safeParse(ok).success).toBe(true);
    expect(storySchema.safeParse({ ...ok, body: 'Plain **text**.' }).success).toBe(true);
    expect(storySchema.safeParse({ ...ok, body: '<script>x</script>' }).success).toBe(false);
    expect(storySchema.safeParse({ ...ok, paid: { status: 'free-text' } }).success).toBe(false);
    expect(storySchema.safeParse({ ...ok, label: 'Sponsored' }).success).toBe(false);
  });
  it('a publisher may write only their own city, an editor any city, and nobody saves outside src/content', async () => {
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    const v = mod.violation as (...a: any[]) => string | undefined;
    expect(v('src/content/stories/langley/a.json', 'publisher', 'langley')).toBeUndefined();
    expect(v('src/content/stories/maple-meadows/a.json', 'publisher', 'langley')).toBeDefined();
    expect(v('src/content/stories/maple-meadows/a.json', 'editor', 'langley')).toBeUndefined();
  });
});

describe('editable page text: Advertise', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const siteData = config.collections.find((c: any) => c.name === 'site-data') as any;
  const file = siteData.files.find((f: any) => f.name === 'copy-advertise');
  it('the form lists exactly the keys of the schema, and the committed text parses', async () => {
    const { readFileSync } = await import('node:fs');
    const { advertiseCopySchema } = await import('../../src/lib/page-copy');
    compare(file.fields, shapeOf(advertiseCopySchema)!, 'advertise');
    expect(advertiseCopySchema.safeParse(JSON.parse(readFileSync(file.file, 'utf8'))).success).toBe(
      true,
    );
  });
  it('rejects markup, the wrong number of cards or channels, and an unknown key', async () => {
    const { readFileSync } = await import('node:fs');
    const { advertiseCopySchema } = await import('../../src/lib/page-copy');
    const load = () => JSON.parse(readFileSync(file.file, 'utf8'));
    const a = load();
    a.hero.lede = '<b>x</b>';
    expect(advertiseCopySchema.safeParse(a).success).toBe(false);
    const b = load();
    b.steps.cards.pop();
    expect(advertiseCopySchema.safeParse(b).success).toBe(false);
    const c = load();
    c.channels.items.pop();
    expect(advertiseCopySchema.safeParse(c).success).toBe(false);
    const d = load();
    d.rates = '$99';
    expect(advertiseCopySchema.safeParse(d).success).toBe(false);
  });
  it('is owner-only (a data file, not city content) and the brand token resolves', async () => {
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    expect(mod.violation(file.file, 'publisher', 'maple-meadows')).toBeDefined();
    const { withBrand } = await import('../../src/lib/page-copy');
    expect(withBrand('Find your {brand} magazine, {brand}.', 'SymplyCity')).toBe(
      'Find your SymplyCity magazine, SymplyCity.',
    );
  });
});

describe('editable page text: Become a Publisher', () => {
  const config = cmsConfig({ cityIds: ['maple-meadows'] });
  const siteData = config.collections.find((c: any) => c.name === 'site-data') as any;
  const file = siteData.files.find((f: any) => f.name === 'copy-become-a-publisher');
  it('the form lists exactly the keys of the schema, and the committed text parses', async () => {
    const { readFileSync } = await import('node:fs');
    const { publisherCopySchema } = await import('../../src/lib/page-copy');
    compare(file.fields, shapeOf(publisherCopySchema)!, 'publisher');
    expect(publisherCopySchema.safeParse(JSON.parse(readFileSync(file.file, 'utf8'))).success).toBe(
      true,
    );
  });
  it('rejects markup, wrong counts and unknown keys', async () => {
    const { readFileSync } = await import('node:fs');
    const { publisherCopySchema } = await import('../../src/lib/page-copy');
    const load = () => JSON.parse(readFileSync(file.file, 'utf8'));
    const a = load();
    a.role.items[0].text = '<i>x</i>';
    expect(publisherCopySchema.safeParse(a).success).toBe(false);
    const b = load();
    b.start.cards.pop();
    expect(publisherCopySchema.safeParse(b).success).toBe(false);
    const c = load();
    c.fees = '$1';
    expect(publisherCopySchema.safeParse(c).success).toBe(false);
  });
  it('is owner-only', async () => {
    const mod: any = await import('../../scripts/check-cms-scope.mjs');
    expect(mod.violation(file.file, 'publisher', 'maple-meadows')).toBeDefined();
  });
});
