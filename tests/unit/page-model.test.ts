import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  MAX_COLUMNS,
  ModelError,
  addNode,
  allNodes,
  createNode,
  createPage,
  duplicateNode,
  findNode,
  ID_PATTERN,
  moveNode,
  newId,
  removeNode,
  setHidden,
  updateNode,
  validate,
  BLOCK_TYPES as MODEL_BLOCK_TYPES,
} from '../../src/lib/page-model';
import { BLOCK_TYPES } from '../../src/lib/blocks';
import { parsePageModel } from '../../src/lib/page-schema';

const block = (heading = 'Hello') => createNode('block', { type: 'section-heading', heading });
function sample() {
  let p = createPage({ slug: 'demo', title: 'Demo' });
  const section = createNode('section');
  p = addNode(p, null, section);
  const cols = createNode('columns');
  p = addNode(p, section.id, cols);
  return { p, section, cols, c1: cols.children![0]!, c2: cols.children![1]! };
}

describe('stable ids', () => {
  it('match n_ plus 8 chars and do not repeat', () => {
    const ids = new Set(Array.from({ length: 500 }, () => newId()));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id).toMatch(ID_PATTERN);
  });
  it('do not change when nodes move', () => {
    const { p, c1, c2 } = sample();
    const b = block();
    const p2 = addNode(p, c1.id, b);
    const p3 = moveNode(p2, b.id, c2.id, 0);
    expect(findNode(p3, b.id)!.parent!.id).toBe(c2.id);
    expect(
      allNodes(p3)
        .map((n) => n.id)
        .sort(),
    ).toEqual(
      allNodes(p2)
        .map((n) => n.id)
        .sort(),
    );
  });
  it('the model block list equals the CMS block list', () => {
    expect([...MODEL_BLOCK_TYPES].sort()).toEqual([...BLOCK_TYPES].sort());
  });
});

describe('nesting rules', () => {
  it('columns only in sections, column only in columns, block anywhere sensible', () => {
    const { p, section, cols, c1 } = sample();
    expect(() => addNode(p, null, createNode('columns'))).toThrow(ModelError);
    expect(() => addNode(p, null, createNode('column'))).toThrow(ModelError);
    expect(() => addNode(p, section.id, createNode('column'))).toThrow(ModelError);
    expect(() => addNode(p, cols.id, block())).toThrow(ModelError);
    expect(() => addNode(p, c1.id, createNode('section'))).toThrow(ModelError);
    expect(() => addNode(addNode(p, null, createNode('section')), null, block())).not.toThrow();
  });
  it('allows at most 4 columns', () => {
    const { p, cols } = sample();
    let q = p;
    for (let i = 2; i < MAX_COLUMNS; i++) q = addNode(q, cols.id, createNode('column'));
    expect(findNode(q, cols.id)!.node.children).toHaveLength(MAX_COLUMNS);
    expect(() => addNode(q, cols.id, createNode('column'))).toThrow(/at most 4/);
    expect(() => duplicateNode(q, cols.children![0]!.id)).toThrow(/at most 4/);
  });
  it('rejects unknown block types and duplicate ids', () => {
    expect(() => createNode('block', { type: 'nope' })).toThrow(ModelError);
    const { p, section } = sample();
    expect(() => addNode(p, section.id, { ...block(), id: section.id })).toThrow(/already used/);
  });
});

describe('operations return new models', () => {
  it('add/remove/update/hide do not mutate the input', () => {
    const { p, c1 } = sample();
    const frozen = JSON.stringify(p);
    const b = block('A');
    const added = addNode(p, c1.id, b);
    const upd = updateNode(added, b.id, { heading: 'B', intro: 'x' });
    const hid = setHidden(upd, b.id, true);
    const rem = removeNode(hid, b.id);
    expect(JSON.stringify(p)).toBe(frozen);
    expect(findNode(upd, b.id)!.node.data!.heading).toBe('B');
    expect(findNode(hid, b.id)!.node.hidden).toBe(true);
    expect(findNode(setHidden(hid, b.id, false), b.id)!.node.hidden).toBeUndefined();
    expect(findNode(rem, b.id)).toBeUndefined();
    expect(() => updateNode(added, b.id, { type: 'hero' })).toThrow(/type/);
  });
  it('duplicate gives new ids to the copy and every descendant', () => {
    const { p, section, c1 } = sample();
    const b = block();
    const q = addNode(p, c1.id, b);
    const { page: r, id } = duplicateNode(q, section.id);
    const before = allNodes(q).map((n) => n.id);
    const copyIds = allNodes({ ...r, blocks: [findNode(r, id)!.node] }).map((n) => n.id);
    expect(copyIds).toHaveLength(before.length);
    expect(copyIds.filter((i) => before.includes(i))).toEqual([]);
    expect(new Set(allNodes(r).map((n) => n.id)).size).toBe(allNodes(r).length);
    expect(r.blocks.map((n) => n.id)).toEqual([section.id, id]);
  });
  it('move checks the rules and refuses to move into itself', () => {
    const { p, section, cols, c1 } = sample();
    const b = block();
    const q = addNode(p, c1.id, b);
    expect(() => moveNode(q, b.id, cols.id, 0)).toThrow(ModelError);
    expect(() => moveNode(q, section.id, c1.id, 0)).toThrow(ModelError);
    expect(() => moveNode(q, cols.id, null, 0)).toThrow(ModelError);
    expect(validate(moveNode(q, b.id, section.id, 0))).toEqual([]);
  });
});

describe('validate and schema', () => {
  it('reports problems', () => {
    const { p } = sample();
    expect(validate(p)).toEqual([]);
    expect(validate({ ...p, schema_version: 2 })).toContain('schema_version must be 1');
    expect(validate({ ...p, status: 'live' })[0]).toMatch(/status/);
    const dupe = JSON.parse(JSON.stringify(p));
    dupe.blocks.push(JSON.parse(JSON.stringify(dupe.blocks[0])));
    expect(validate(dupe).join()).toMatch(/duplicate id/);
    const bad = JSON.parse(JSON.stringify(p));
    bad.blocks[0].children[0].children.push({ id: 'n_zzzzzzzz', kind: 'section', children: [] });
    expect(validate(bad).join()).toMatch(/cannot go inside/);
  });
  it('the sample fixture parses and block fields use the CMS schemas', () => {
    const sampleJson = JSON.parse(readFileSync('tests/fixtures/page-model/sample.json', 'utf8'));
    expect(parsePageModel(sampleJson).slug).toBe('sample-advertise');
    sampleJson.blocks[0].data.heading = '';
    expect(() => parsePageModel(sampleJson)).toThrow();
  });
});
