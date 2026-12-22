import { describe, expect, it } from 'vitest';
import {
  HISTORY_LIMIT,
  canRedo,
  canUndo,
  commit,
  createHistory,
  redo,
  restoreRevision,
  saveRevision,
  undo,
} from '../../src/lib/page-history';
import { createNode, createPage, addNode } from '../../src/lib/page-model';

const base = () => createPage({ slug: 'demo', title: 'Demo' });

describe('undo/redo', () => {
  it('undoes and redoes, and a new edit clears redo', () => {
    let h = createHistory(base());
    h = commit(h, addNode(h.present, null, createNode('section')));
    h = commit(h, addNode(h.present, null, createNode('section')));
    expect(h.present.blocks).toHaveLength(2);
    h = undo(h);
    expect(h.present.blocks).toHaveLength(1);
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present.blocks).toHaveLength(2);
    h = undo(undo(h));
    expect(canUndo(h)).toBe(false);
    h = commit(h, addNode(h.present, null, createNode('section')));
    expect(canRedo(h)).toBe(false);
  });
  it('caps the stack at 100 and ignores no-op commits', () => {
    let h = createHistory(base());
    for (let i = 0; i < 130; i++) h = commit(h, { ...h.present, title: `T${i}` });
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(commit(h, h.present)).toBe(h);
  });
});

describe('revisions', () => {
  it('restore appends a new revision and never rewrites history', () => {
    let page = base();
    let r = saveRevision([], page, '2026-12-21T10:00:00Z', 'first');
    page = { ...r.page, title: 'Changed' };
    r = saveRevision(r.list, page, '2026-12-21T10:05:00Z', 'second');
    const frozen = JSON.stringify(r.list);
    const restored = restoreRevision(r.list, 1, '2026-12-21T10:10:00Z');
    expect(restored.list).toHaveLength(3);
    expect(JSON.stringify(restored.list.slice(0, 2))).toBe(frozen);
    expect(restored.page.title).toBe('Demo');
    expect(restored.page.revision).toBe(3);
    expect(restored.list[2]!.restoredFrom).toBe(1);
    expect(() => restoreRevision(r.list, 9, 'x')).toThrow();
  });
});
