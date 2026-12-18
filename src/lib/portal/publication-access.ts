// Publication-scoped access policy MODEL (ITD-07 OP04-A, directive §09). Pure and host-neutral, synthetic data only.
//
// WHAT THIS IS: the contract a backend must enforce. A publisher gets access to a publication only through an
// explicit assignment; sharing a community grants nothing. Each record's publication is RESOLVED FROM THE STORE
// (the record's stored relationship), never from a value the caller passes. Lists, direct reads, updates, files and
// exports all go through `decide`, every decision is written to an audit log, and revoking an assignment denies
// at once.
//
// WHAT THIS IS NOT: server-side enforcement, persistence, authentication or an operating portal. Nothing here is
// wired to a public page, a database or a request. Passing these tests proves the rules, not OP01 or OP-T12.
// OP01 stays open until a real backend enforces them and a restart keeps the data.

export type Kind = 'issue' | 'story' | 'media' | 'campaign';
export type Action = 'read' | 'list' | 'create' | 'update' | 'delete' | 'download' | 'export';

export interface Publication {
  id: string;
  community: string;
}
export interface RecordRow {
  id: string;
  kind: Kind;
  /** The stored relationship: the only source of a record's publication. */
  publicationId: string;
}
export interface FileRow {
  id: string;
  /** A file belongs to a record and inherits its publication. */
  recordId: string;
}
export interface Actor {
  id: string;
  role: 'hq_admin' | 'publisher';
}
export interface Assignment {
  userId: string;
  publicationId: string;
  /** Sequence number of the revocation; absent while active. */
  revokedAt?: number;
}
export interface AuditEvent {
  seq: number;
  actor: string;
  action: Action;
  target: string;
  publicationId: string | null;
  outcome: 'allow' | 'deny';
  reason: string;
}

export interface Store {
  publications: Publication[];
  records: RecordRow[];
  files: FileRow[];
  assignments: Assignment[];
  audit: AuditEvent[];
  seq: number;
}

export const newStore = (): Store => ({
  publications: [],
  records: [],
  files: [],
  assignments: [],
  audit: [],
  seq: 0,
});

const log = (
  s: Store,
  actor: Actor,
  action: Action,
  target: string,
  publicationId: string | null,
  outcome: 'allow' | 'deny',
  reason: string,
) => {
  s.audit.push({ seq: ++s.seq, actor: actor.id, action, target, publicationId, outcome, reason });
  return outcome === 'allow';
};

/** Only Head Office assigns or revokes. Returns false (and audits) for anyone else. */
export function assign(s: Store, by: Actor, userId: string, publicationId: string): boolean {
  if (by.role !== 'hq_admin' || !s.publications.some((p) => p.id === publicationId))
    return log(
      s,
      by,
      'update',
      `assign:${userId}:${publicationId}`,
      publicationId,
      'deny',
      'only Head Office assigns, to a real publication',
    );
  s.assignments.push({ userId, publicationId });
  return log(
    s,
    by,
    'update',
    `assign:${userId}:${publicationId}`,
    publicationId,
    'allow',
    'assignment created',
  );
}

export function revoke(s: Store, by: Actor, userId: string, publicationId: string): boolean {
  if (by.role !== 'hq_admin')
    return log(
      s,
      by,
      'update',
      `revoke:${userId}:${publicationId}`,
      publicationId,
      'deny',
      'only Head Office revokes',
    );
  for (const a of s.assignments)
    if (a.userId === userId && a.publicationId === publicationId && a.revokedAt === undefined)
      a.revokedAt = s.seq + 1;
  return log(
    s,
    by,
    'update',
    `revoke:${userId}:${publicationId}`,
    publicationId,
    'allow',
    'assignment revoked',
  );
}

const assigned = (s: Store, a: Actor, publicationId: string) =>
  s.assignments.some(
    (x) => x.userId === a.id && x.publicationId === publicationId && x.revokedAt === undefined,
  );

/** Decides one action on one record or file id. The publication always comes from the store. */
export function decide(s: Store, a: Actor, action: Action, targetId: string): boolean {
  const file = s.files.find((f) => f.id === targetId);
  const rec = s.records.find((r) => r.id === (file ? file.recordId : targetId));
  if (!rec) return log(s, a, action, targetId, null, 'deny', 'no such record');
  if (a.role === 'hq_admin')
    return log(s, a, action, targetId, rec.publicationId, 'allow', 'Head Office');
  if (action === 'export' || action === 'list')
    return log(
      s,
      a,
      action,
      targetId,
      rec.publicationId,
      'deny',
      `${action} is done through the collection functions`,
    );
  return assigned(s, a, rec.publicationId)
    ? log(s, a, action, targetId, rec.publicationId, 'allow', 'assigned publication')
    : log(s, a, action, targetId, rec.publicationId, 'deny', 'not assigned to this publication');
}

/** A list endpoint: only records in publications the actor is assigned to (Head Office sees all). */
export function list(s: Store, a: Actor, kind: Kind): RecordRow[] {
  const rows = s.records.filter(
    (r) => r.kind === kind && (a.role === 'hq_admin' || assigned(s, a, r.publicationId)),
  );
  log(s, a, 'list', kind, null, 'allow', `${rows.length} visible`);
  return rows;
}

/** An export: the same filter as a list, over every record kind, plus file ids. Never wider than `list`. */
export function exportAll(s: Store, a: Actor): { records: string[]; files: string[] } {
  const recs = s.records.filter((r) => a.role === 'hq_admin' || assigned(s, a, r.publicationId));
  const ids = new Set(recs.map((r) => r.id));
  const files = s.files.filter((f) => ids.has(f.recordId)).map((f) => f.id);
  log(s, a, 'export', 'all', null, 'allow', `${recs.length} records, ${files.length} files`);
  return { records: recs.map((r) => r.id), files };
}
