import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// SC-1600-1443: the search results show the brand's first y accented, built from text nodes and one span (never innerHTML), keeping the text escaped
// and the accessible name identical. A minimal fake DOM records what public/js/search.js appends.
type N = string | El;
interface El {
  tag: string;
  className: string;
  href: string;
  children: N[];
  textContent: string;
  append: (...n: N[]) => void;
  addEventListener: () => void;
  querySelector: () => El | null;
  getAttribute: (n: string) => string | null;
  value: string;
  type: string;
}
const mk = (tag: string): El => {
  const el: El = {
    tag,
    className: '',
    href: '',
    children: [],
    value: '',
    type: '',
    append: (...n) => void el.children.push(...n),
    addEventListener: () => {},
    querySelector: () => null,
    getAttribute: () => null,
    set textContent(t: string) {
      el.children = t ? [t] : [];
    },
    get textContent() {
      return el.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join('');
    },
  } as El;
  return el;
};
const ser = (n: N): string =>
  typeof n === 'string'
    ? n
    : `<${n.tag}${n.className ? '.' + n.className : ''}>${n.children.map(ser).join('')}</${n.tag}>`;

async function search(entries: unknown[], q: string, dataIndex?: string, urls: string[] = []) {
  const out = mk('ul');
  const status = mk('p');
  const input = mk('input');
  const form = mk('form');
  form.querySelector = () => input;
  if (dataIndex) form.getAttribute = (n) => (n === 'data-index' ? dataIndex : null);
  const doc = {
    querySelector: (s: string) =>
      s === '[data-search-form]' ? form : s === '[data-search-results]' ? out : status,
    createElement: mk,
  };
  const fetchStub = (u: string) => {
    urls.push(u);
    return Promise.resolve({ ok: true, json: () => Promise.resolve(entries) });
  };
  new Function(
    'document',
    'location',
    'history',
    'fetch',
    'URLSearchParams',
    readFileSync('public/js/search.js', 'utf8'),
  )(
    doc,
    { search: `?q=${q}`, pathname: '/search/' },
    { replaceState: () => {} },
    fetchStub,
    URLSearchParams,
  );
  await new Promise((r) => setTimeout(r, 10));
  return out.children.map(ser);
}

describe('search results brand accent', () => {
  it('accents only the first y of SymplyCity in the title and the excerpt, keeping the plain text', async () => {
    const r = await search(
      [
        {
          title: 'SymplyCity: Maple Meadows',
          href: '/maple-meadows/',
          kind: 'Magazine',
          text: 'The SymplyCity magazine for Maple Meadows.',
        },
      ],
      'maple',
    );
    expect(r).toHaveLength(1);
    expect(r[0]).toContain('<a>S<span.brand-y>y</span>mplyCity: Maple Meadows</a>');
    expect(r[0]).toContain(
      '<p>The S<span.brand-y>y</span>mplyCity magazine for Maple Meadows.</p>',
    );
  });
  it('keeps hostile text as plain text (no markup is created from the index)', async () => {
    const r = await search(
      [
        {
          title: '<img src=x onerror=alert(1)> maple',
          href: '/x/',
          kind: 'Page',
          text: '<script>alert(1)</script> maple SymplyCity',
        },
      ],
      'maple',
    );
    expect(r[0]).toContain('<a><img src=x onerror=alert(1)> maple</a>');
    expect(r[0]).toContain(
      '<p><script>alert(1)</script> maple S<span.brand-y>y</span>mplyCity</p>',
    );
    expect(r[0]).not.toContain('<img.'); // a real element would serialise with a dot or a closing tag of its own
  });
  it('leaves text without the brand untouched', async () => {
    const r = await search(
      [{ title: 'Standards', href: '/s/', kind: 'Page', text: 'maple rules' }],
      'maple',
    );
    expect(r[0]).toContain('<a>Standards</a>');
    expect(r[0]).not.toContain('brand-y');
  });
});

describe('search index source', () => {
  it('fetches /search-index.json by default and the form data-index when it has one (release candidate)', async () => {
    const a: string[] = [];
    await search([], 'x', undefined, a);
    expect(a).toEqual(['/search-index.json']);
    const b: string[] = [];
    await search([], 'x', '/search-index-release.json', b);
    expect(b).toEqual(['/search-index-release.json']);
  });
});
