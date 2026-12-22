// Second renderer: portable page model -> semantic HTML string. No Astro, no DOM, no Zod. It exists to prove the
// model is presentation-independent: the Astro components in src/components/blocks/ and this function both
// consume the same JSON. Drafts are never rendered here (publishedOnly), hidden nodes never are either.
// Reuses the blocks.css class names for the block types it knows; unknown fields are ignored, never invented.
import type { PageModel, PageNode } from './page-model';

const esc = (v: unknown): string =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );

/** Only an approved page may leave the draft area. Anything else yields undefined. */
export function publishedOnly(page: PageModel | undefined | null): PageModel | undefined {
  return page && page.status === 'approved' ? page : undefined;
}

type Data = Record<string, unknown>;

function href(target: unknown): string {
  const t = target as { kind?: string; path?: string; code?: string } | undefined;
  if (t?.kind === 'internal' && t.path) return t.path;
  return '#'; // book, email and link targets resolve from Settings and the link registry, not here
}

function cta(c: unknown): string {
  const x = c as { label?: string; target?: unknown } | undefined;
  return x?.label ? `<a class="button" href="${esc(href(x.target))}">${esc(x.label)}</a>` : '';
}

function paragraphs(md: unknown): string {
  return String(md ?? '')
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map((p) => `<p>${esc(p.trim())}</p>`)
    .join('');
}

function block(d: Data): string {
  switch (d.type) {
    case 'hero':
      return `<header class="hero"><h1>${esc(d.heading)}</h1>${d.lede ? `<p>${esc(d.lede)}</p>` : ''}${cta(d.cta)}${cta(d.cta_secondary)}</header>`;
    case 'section-heading':
      return `<header><h2>${esc(d.heading)}</h2>${d.intro ? `<p>${esc(d.intro)}</p>` : ''}</header>`;
    case 'rich-text':
      return `<div class="rich-text">${paragraphs(d.body)}</div>`;
    case 'image': {
      const img = d.image as { src?: string; alt?: string } | undefined;
      return `<figure><img src="/${esc(img?.src)}" alt="${esc(img?.alt)}">${d.caption ? `<figcaption>${esc(d.caption)}</figcaption>` : ''}</figure>`;
    }
    case 'card-grid': {
      const cards = (d.cards as { title?: string; text?: string }[] | undefined) ?? [];
      return `<section>${d.heading ? `<h2>${esc(d.heading)}</h2>` : ''}<ul>${cards.map((c) => `<li><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></li>`).join('')}</ul></section>`;
    }
    case 'cta-band':
      return `<aside><h2>${esc(d.heading)}</h2><p>${esc(d.text)}</p>${cta(d.cta)}${cta(d.cta_secondary)}</aside>`;
    case 'banner':
      return `<p role="note">${esc(d.text)}</p>`;
    case 'faq': {
      const items = (d.items as { q?: string; a?: string }[] | undefined) ?? [];
      return `<section>${d.heading ? `<h2>${esc(d.heading)}</h2>` : ''}${items.map((i) => `<details><summary>${esc(i.q)}</summary>${paragraphs(i.a)}</details>`).join('')}</section>`;
    }
    default:
      return `<!-- ${esc(d.type)}: data-driven block, rendered by the site build -->`;
  }
}

function node(n: PageNode): string {
  if (n.hidden) return '';
  const kids = (n.children ?? []).map(node).join('');
  switch (n.kind) {
    case 'section':
      return `<section data-node="${n.id}">${kids}</section>`;
    case 'columns':
      return `<div data-node="${n.id}" style="display:grid;gap:1.5rem;grid-template-columns:repeat(${Math.max(1, (n.children ?? []).filter((c) => !c.hidden).length)},minmax(0,1fr))">${kids}</div>`;
    case 'column':
      return `<div data-node="${n.id}">${kids}</div>`;
    default:
      return n.data
        ? `<section class="block block-${esc(n.data.type)}" data-node="${n.id}"><div class="block-inner measure">${block(n.data)}</div></section>`
        : '';
  }
}

/** Body HTML for the page's visible nodes. Returns '' for anything that is not approved. */
export function renderPlain(page: PageModel): string {
  const ok = publishedOnly(page);
  return ok ? ok.blocks.map(node).join('\n') : '';
}

/** Same, with no draft gate: ONLY for the private local builder's preview. Never wire this to a published route. */
export function renderPreviewBody(page: PageModel): string {
  return page.blocks.map(node).join('\n');
}
