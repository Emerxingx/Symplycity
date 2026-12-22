// Portable page model, schema_version 1 (SC-CMS-BUILDER-DECISION-01). Pure data and pure operations:
// no Astro, no Zod, no DOM, no clock, no imports, so Node, the browser builder and tests all load it as is
// (erasable TypeScript only: the local builder server strips the types, nothing is compiled).
// Block fields are the existing CMS block types from src/lib/blocks.ts; src/lib/page-schema.ts checks them with Zod.

export const SCHEMA_VERSION = 1;
export const PAGE_STATUSES = ['draft', 'review', 'approved'] as const;
export type PageStatus = (typeof PAGE_STATUSES)[number];
export type NodeKind = 'section' | 'columns' | 'column' | 'block';

export const MAX_COLUMNS = 4;
/** page > section > columns > column > block is the deepest legal chain: 4 levels of nodes. */
export const MAX_DEPTH = 4;

/** The block `type` values of src/lib/blocks.ts (a test keeps this list equal to BLOCK_TYPES). */
export const BLOCK_TYPES = [
  'hero',
  'section-heading',
  'rich-text',
  'image',
  'card-grid',
  'cta-band',
  'banner',
  'edition-showcase',
  'key-dates',
  'rates-ask-us',
  'team-list',
  'faq',
  'nominate-cta',
] as const;

export interface BlockData {
  type: string;
  [field: string]: unknown;
}
export interface PageNode {
  /** Stable for the life of the node, never position-based: 'n_' + 8 chars. */
  id: string;
  kind: NodeKind;
  /** Hidden nodes stay in the model and the editor, and are omitted from every published rendering. */
  hidden?: boolean;
  /** Editor-only name for a section, columns or column. */
  label?: string;
  /** kind 'block' only: the CMS block's fields, including its `type`. */
  data?: BlockData;
  /** section, columns and column only. */
  children?: PageNode[];
}
export interface PageModel {
  schema_version: number;
  id: string;
  slug: string;
  title: string;
  status: PageStatus;
  revision: number;
  blocks: PageNode[];
}

export class ModelError extends Error {}

const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** A fresh stable id. `random` is injectable for tests; the default is crypto, never a position or a counter alone. */
export function newId(random?: (n: number) => number): string {
  let out = 'n_';
  if (random) {
    for (let i = 0; i < 8; i++) out += ID_ALPHABET[random(ID_ALPHABET.length) % ID_ALPHABET.length];
    return out;
  }
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(8));
  for (const b of bytes) out += ID_ALPHABET[b % ID_ALPHABET.length];
  return out;
}

export const ID_PATTERN = /^n_[a-z0-9]{8}$/;

/** What each parent may hold ('page' is the top level). */
const ALLOWED: Record<NodeKind | 'page', NodeKind[]> = {
  page: ['section', 'block'],
  section: ['columns', 'block'],
  columns: ['column'],
  column: ['block'],
  block: [],
};

export function canContain(parent: NodeKind | 'page', child: NodeKind): boolean {
  return ALLOWED[parent].includes(child);
}

const clone = <T>(v: T): T => structuredClone(v);

export function createPage(init: { slug: string; title: string; id?: string }): PageModel {
  return {
    schema_version: SCHEMA_VERSION,
    id: init.id ?? newId(),
    slug: init.slug,
    title: init.title,
    status: 'draft',
    revision: 1,
    blocks: [],
  };
}

export function createNode(kind: NodeKind, data?: BlockData): PageNode {
  if (kind === 'block') {
    if (!data || !BLOCK_TYPES.includes(data.type as (typeof BLOCK_TYPES)[number]))
      throw new ModelError(`unknown block type "${String(data?.type)}"`);
    return { id: newId(), kind, data: clone(data) };
  }
  if (kind === 'columns') {
    return {
      id: newId(),
      kind,
      children: [
        { id: newId(), kind: 'column', children: [] },
        { id: newId(), kind: 'column', children: [] },
      ],
    };
  }
  return { id: newId(), kind, children: [] };
}

export interface Found {
  node: PageNode;
  /** null = top level. */
  parent: PageNode | null;
  index: number;
  /** 1 for a top-level node. */
  depth: number;
}

export function findNode(page: PageModel, id: string): Found | undefined {
  const walk = (list: PageNode[], parent: PageNode | null, depth: number): Found | undefined => {
    for (let i = 0; i < list.length; i++) {
      const node = list[i] as PageNode;
      if (node.id === id) return { node, parent, index: i, depth };
      const hit = node.children && walk(node.children, node, depth + 1);
      if (hit) return hit;
    }
    return undefined;
  };
  return walk(page.blocks, null, 1);
}

/** Every node, parents before children, in document order. */
export function allNodes(page: PageModel): PageNode[] {
  const out: PageNode[] = [];
  const walk = (list: PageNode[]) =>
    list.forEach((n) => {
      out.push(n);
      if (n.children) walk(n.children);
    });
  walk(page.blocks);
  return out;
}

function subtreeHeight(node: PageNode): number {
  return 1 + Math.max(0, ...(node.children ?? []).map(subtreeHeight));
}

function need(page: PageModel, id: string): Found {
  const f = findNode(page, id);
  if (!f) throw new ModelError(`no node with id ${id}`);
  return f;
}

/** Throws when `node` may not sit in `parent` (null = top level) under the nesting rules. */
function checkPlacement(
  parent: PageNode | null,
  parentDepth: number,
  node: PageNode,
  replacing?: PageNode,
) {
  const parentKind = parent ? parent.kind : 'page';
  if (!canContain(parentKind, node.kind))
    throw new ModelError(
      `a ${node.kind} cannot go inside ${parent ? `a ${parentKind}` : 'the page'}`,
    );
  if (parentDepth + subtreeHeight(node) > MAX_DEPTH)
    throw new ModelError(`nesting is limited to ${MAX_DEPTH} levels`);
  if (parent?.kind === 'columns') {
    const count = (parent.children ?? []).filter((c) => c !== replacing).length;
    if (count + 1 > MAX_COLUMNS)
      throw new ModelError(`columns holds at most ${MAX_COLUMNS} columns`);
  }
}

/** Returns a new page with `node` added under `parentId` (null = top level) at `index` (default: end). */
export function addNode(
  page: PageModel,
  parentId: string | null,
  node: PageNode,
  index?: number,
): PageModel {
  const next = clone(page);
  const incoming = clone(node);
  const taken = new Set(allNodes(next).map((n) => n.id));
  for (const n of allNodes({ ...next, blocks: [incoming] })) {
    if (taken.has(n.id)) throw new ModelError(`id ${n.id} is already used`);
  }
  let list: PageNode[];
  if (parentId === null) {
    checkPlacement(null, 0, incoming);
    list = next.blocks;
  } else {
    const p = need(next, parentId);
    checkPlacement(p.node, p.depth, incoming);
    list = p.node.children ??= [];
  }
  const at = index === undefined ? list.length : Math.max(0, Math.min(index, list.length));
  list.splice(at, 0, incoming);
  return next;
}

export function removeNode(page: PageModel, id: string): PageModel {
  const next = clone(page);
  const f = need(next, id);
  (f.parent ? (f.parent.children as PageNode[]) : next.blocks).splice(f.index, 1);
  return next;
}

function freshIds(node: PageNode): PageNode {
  const copy = clone(node);
  const walk = (n: PageNode) => {
    n.id = newId();
    n.children?.forEach(walk);
  };
  walk(copy);
  return copy;
}

/** Copies a node and all descendants with new ids, directly after the original. Returns the new page and the copy's id. */
export function duplicateNode(page: PageModel, id: string): { page: PageModel; id: string } {
  const f = need(page, id);
  if (f.parent?.kind === 'columns' && (f.parent.children?.length ?? 0) >= MAX_COLUMNS)
    throw new ModelError(`columns holds at most ${MAX_COLUMNS} columns`);
  const copy = freshIds(f.node);
  return { page: addNode(page, f.parent ? f.parent.id : null, copy, f.index + 1), id: copy.id };
}

export function setHidden(page: PageModel, id: string, hidden: boolean): PageModel {
  const next = clone(page);
  const f = need(next, id);
  if (hidden) f.node.hidden = true;
  else delete f.node.hidden;
  return next;
}

/** Moves a node to `index` under `parentId` (null = top level), after checking the nesting rules. */
export function moveNode(
  page: PageModel,
  id: string,
  parentId: string | null,
  index: number,
): PageModel {
  const next = clone(page);
  const f = need(next, id);
  if (parentId === id || (parentId !== null && findNode({ ...next, blocks: [f.node] }, parentId)))
    throw new ModelError('a node cannot move into itself');
  const fromList = f.parent ? (f.parent.children as PageNode[]) : next.blocks;
  fromList.splice(f.index, 1);
  let toParent: PageNode | null = null;
  let parentDepth = 0;
  if (parentId !== null) {
    const p = need(next, parentId);
    toParent = p.node;
    parentDepth = p.depth;
  }
  checkPlacement(toParent, parentDepth, f.node);
  const toList = toParent ? (toParent.children ??= []) : next.blocks;
  toList.splice(Math.max(0, Math.min(index, toList.length)), 0, f.node);
  return next;
}

/** Updates a block's fields (shallow merge, `type` cannot change; a key set to undefined is removed) or a container's label. */
export function updateNode(page: PageModel, id: string, patch: Record<string, unknown>): PageModel {
  const next = clone(page);
  const f = need(next, id);
  if (f.node.kind === 'block') {
    if ('type' in patch && patch.type !== f.node.data?.type)
      throw new ModelError('a block cannot change its type');
    const data = f.node.data as BlockData;
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete data[k];
      else data[k] = clone(v);
    }
  } else {
    const keys = Object.keys(patch);
    if (keys.some((k) => k !== 'label'))
      throw new ModelError('only the label of a container can be edited');
    if (typeof patch.label === 'string' && patch.label !== '') f.node.label = patch.label;
    else delete f.node.label;
  }
  return next;
}

/** Changes page-level fields (title, slug, status); never the id, schema_version or revision. */
export function updatePage(
  page: PageModel,
  patch: Partial<Pick<PageModel, 'title' | 'slug' | 'status'>>,
): PageModel {
  return { ...clone(page), ...patch };
}

/** Plain-language problems, empty when the page is sound. Block fields are checked by page-schema.ts (Zod). */
export function validate(page: unknown): string[] {
  const problems: string[] = [];
  const p = page as Partial<PageModel> | null;
  if (!p || typeof p !== 'object') return ['the page is not an object'];
  if (p.schema_version !== SCHEMA_VERSION)
    problems.push(`schema_version must be ${SCHEMA_VERSION}`);
  if (typeof p.id !== 'string' || !ID_PATTERN.test(p.id))
    problems.push('page id must look like n_ plus 8 characters');
  if (typeof p.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug))
    problems.push('slug must be lowercase a-z, 0-9 and dashes');
  if (typeof p.title !== 'string' || p.title.trim() === '') problems.push('title is required');
  if (!PAGE_STATUSES.includes(p.status as PageStatus))
    problems.push('status must be draft, review or approved');
  if (!Number.isInteger(p.revision) || (p.revision as number) < 1)
    problems.push('revision must be a whole number from 1');
  if (!Array.isArray(p.blocks)) return [...problems, 'blocks must be a list'];
  const seen = new Set<string>();
  const walk = (list: PageNode[], parentKind: NodeKind | 'page', depth: number) => {
    for (const n of list) {
      if (!n || typeof n.id !== 'string' || !ID_PATTERN.test(n.id)) {
        problems.push('a node has a missing or malformed id');
        continue;
      }
      if (seen.has(n.id)) problems.push(`duplicate id ${n.id}`);
      seen.add(n.id);
      if (!(n.kind in ALLOWED)) {
        problems.push(`${n.id}: unknown kind "${String(n.kind)}"`);
        continue;
      }
      if (!canContain(parentKind, n.kind))
        problems.push(
          `${n.id}: a ${n.kind} cannot go inside ${parentKind === 'page' ? 'the page' : `a ${parentKind}`}`,
        );
      if (depth > MAX_DEPTH) problems.push(`${n.id}: nested deeper than ${MAX_DEPTH} levels`);
      if (n.kind === 'block') {
        if (!n.data || !BLOCK_TYPES.includes(n.data.type as (typeof BLOCK_TYPES)[number]))
          problems.push(`${n.id}: unknown block type`);
        if (n.children) problems.push(`${n.id}: a block cannot have children`);
      } else {
        if (n.data) problems.push(`${n.id}: only a block carries data`);
        if (!Array.isArray(n.children)) problems.push(`${n.id}: ${n.kind} needs a children list`);
        else {
          if (n.kind === 'columns' && n.children.length > MAX_COLUMNS)
            problems.push(`${n.id}: more than ${MAX_COLUMNS} columns`);
          walk(n.children, n.kind, depth + 1);
        }
      }
    }
  };
  walk(p.blocks, 'page', 1);
  return problems;
}
