// Undo/redo and revisions for the portable page model. Pure: states in, states out, the caller supplies
// timestamps (nothing here reads the clock). Imports types only, so the local builder loads it as is.
import type { PageModel } from './page-model';

export const HISTORY_LIMIT = 100;

export interface History {
  past: PageModel[];
  present: PageModel;
  future: PageModel[];
}

const clone = <T>(v: T): T => structuredClone(v);

export function createHistory(page: PageModel): History {
  return { past: [], present: clone(page), future: [] };
}

/** A new edit: the old state goes to the undo stack (capped at 100), redo is cleared. */
export function commit(h: History, next: PageModel): History {
  if (JSON.stringify(next) === JSON.stringify(h.present)) return h;
  return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: clone(next), future: [] };
}

export const canUndo = (h: History) => h.past.length > 0;
export const canRedo = (h: History) => h.future.length > 0;

export function undo(h: History): History {
  const prev = h.past[h.past.length - 1];
  if (!prev) return h;
  return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future] };
}

export function redo(h: History): History {
  const [next, ...rest] = h.future;
  if (!next) return h;
  return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: next, future: rest };
}

export interface Revision {
  revision: number;
  savedAt: string;
  note: string;
  /** Set when this revision was made by restoring an earlier one. */
  restoredFrom?: number;
  page: PageModel;
}

/** Appends a revision. The page's own `revision` field is set to the new number; earlier entries are never touched. */
export function saveRevision(
  list: Revision[],
  page: PageModel,
  savedAt: string,
  note = '',
): { list: Revision[]; page: PageModel } {
  const revision = (list[list.length - 1]?.revision ?? 0) + 1;
  const stamped: PageModel = { ...clone(page), revision };
  return { list: [...list, { revision, savedAt, note, page: clone(stamped) }], page: stamped };
}

/** Restore = a NEW revision whose content is the old one. History is never rewritten or dropped. */
export function restoreRevision(
  list: Revision[],
  revision: number,
  savedAt: string,
): { list: Revision[]; page: PageModel } {
  const old = list.find((r) => r.revision === revision);
  if (!old) throw new Error(`no revision ${revision}`);
  const out = saveRevision(list, old.page, savedAt, `Restored revision ${revision}`);
  const last = out.list[out.list.length - 1] as Revision;
  last.restoredFrom = revision;
  return out;
}
