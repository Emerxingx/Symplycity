import { beforeEach, describe, expect, it } from 'vitest';
import {
  assign,
  decide,
  exportAll,
  list,
  newStore,
  revoke,
  type Actor,
  type Store,
} from '../../src/lib/portal/publication-access';

// Policy-MODEL tests with synthetic data. They prove the rules a backend must enforce; they do not prove
// server-side enforcement, persistence or an operating portal (OP01 and OP-T12 stay open).
const hq: Actor = { id: 'hq-1', role: 'hq_admin' };
const pub: Actor = { id: 'pub-1', role: 'publisher' };
let s: Store;

beforeEach(() => {
  s = newStore();
  // Two publications in ONE community.
  s.publications.push({ id: 'A', community: 'shared' }, { id: 'B', community: 'shared' });
  s.records.push(
    { id: 'issue-a', kind: 'issue', publicationId: 'A' },
    { id: 'issue-b', kind: 'issue', publicationId: 'B' },
    { id: 'story-a', kind: 'story', publicationId: 'A' },
    { id: 'story-b', kind: 'story', publicationId: 'B' },
  );
  s.files.push(
    { id: 'cover-a.pdf', recordId: 'issue-a' },
    { id: 'cover-b.pdf', recordId: 'issue-b' },
  );
});

describe('publisher with no assignment', () => {
  it('sees and changes nothing, even in the same community', () => {
    for (const id of ['issue-a', 'issue-b', 'cover-a.pdf'])
      for (const act of ['read', 'update', 'delete', 'download'] as const)
        expect(decide(s, pub, act, id), `${act} ${id}`).toBe(false);
    expect(list(s, pub, 'issue')).toEqual([]);
    expect(exportAll(s, pub)).toEqual({ records: [], files: [] });
  });
});

describe('two publications sharing one community, access to A only', () => {
  beforeEach(() => {
    expect(assign(s, hq, pub.id, 'A')).toBe(true);
  });
  it('allows record reads, updates and file downloads on A', () => {
    expect(decide(s, pub, 'read', 'issue-a')).toBe(true);
    expect(decide(s, pub, 'update', 'story-a')).toBe(true);
    expect(decide(s, pub, 'download', 'cover-a.pdf')).toBe(true);
  });
  it('denies every action on B records and files', () => {
    for (const act of ['read', 'update', 'delete', 'download'] as const) {
      expect(decide(s, pub, act, 'issue-b')).toBe(false);
      expect(decide(s, pub, act, 'story-b')).toBe(false);
      expect(decide(s, pub, act, 'cover-b.pdf')).toBe(false);
    }
  });
  it('lists only A', () => {
    expect(list(s, pub, 'issue').map((r) => r.id)).toEqual(['issue-a']);
    expect(list(s, pub, 'story').map((r) => r.id)).toEqual(['story-a']);
  });
  it('exports only A, including only A files', () => {
    expect(exportAll(s, pub)).toEqual({ records: ['issue-a', 'story-a'], files: ['cover-a.pdf'] });
  });
  it('resolves the publication from the stored record, not from anything the caller says', () => {
    // A record cannot be re-pointed by the caller: there is no publication argument to decide().
    expect(decide.length).toBe(4);
    s.records.find((r) => r.id === 'issue-b')!.publicationId = 'B';
    expect(decide(s, pub, 'read', 'issue-b')).toBe(false);
  });
  it('a publisher cannot assign themselves to B', () => {
    expect(assign(s, pub, pub.id, 'B')).toBe(false);
    expect(decide(s, pub, 'read', 'issue-b')).toBe(false);
  });
  it('denies unknown records and cannot assign to a publication that does not exist', () => {
    expect(decide(s, pub, 'read', 'nope')).toBe(false);
    expect(assign(s, hq, pub.id, 'Z')).toBe(false);
  });
});

describe('revocation', () => {
  it('denies A immediately after revoking, in every path', () => {
    assign(s, hq, pub.id, 'A');
    expect(decide(s, pub, 'read', 'issue-a')).toBe(true);
    expect(revoke(s, hq, pub.id, 'A')).toBe(true);
    expect(decide(s, pub, 'read', 'issue-a')).toBe(false);
    expect(decide(s, pub, 'download', 'cover-a.pdf')).toBe(false);
    expect(list(s, pub, 'issue')).toEqual([]);
    expect(exportAll(s, pub)).toEqual({ records: [], files: [] });
  });
  it('a publisher cannot revoke or restore anything', () => {
    assign(s, hq, pub.id, 'A');
    expect(revoke(s, pub, pub.id, 'A')).toBe(false);
    expect(decide(s, pub, 'read', 'issue-a')).toBe(true);
  });
});

describe('Head Office and audit', () => {
  it('Head Office reaches both publications', () => {
    expect(list(s, hq, 'issue')).toHaveLength(2);
    expect(decide(s, hq, 'update', 'issue-b')).toBe(true);
    expect(exportAll(s, hq).files).toEqual(['cover-a.pdf', 'cover-b.pdf']);
  });
  it('records allow and deny decisions, assignments and revocations in order with reasons', () => {
    assign(s, hq, pub.id, 'A');
    decide(s, pub, 'read', 'issue-a');
    decide(s, pub, 'read', 'issue-b');
    revoke(s, hq, pub.id, 'A');
    decide(s, pub, 'read', 'issue-a');
    expect(s.audit.map((e) => `${e.seq}:${e.actor}:${e.target}:${e.outcome}`)).toEqual([
      '1:hq-1:assign:pub-1:A:allow',
      '2:pub-1:issue-a:allow',
      '3:pub-1:issue-b:deny',
      '4:hq-1:revoke:pub-1:A:allow',
      '5:pub-1:issue-a:deny',
    ]);
    expect(s.audit[2]).toMatchObject({
      publicationId: 'B',
      reason: 'not assigned to this publication',
    });
    expect(s.audit.every((e) => e.reason.length > 0)).toBe(true);
  });
});
