import { describe, expect, it } from 'vitest';
import { can, visible, type Resource, type User } from '../../src/lib/portal/authz';
import { ProofError, apply, submitArtwork } from '../../src/lib/portal/proofs';

const hq: User = { id: 'hq', role: 'hq_admin', communities: [] };
const pubMM: User = { id: 'p-mm', role: 'publisher', communities: ['maple-meadows'] };
const pubLG: User = { id: 'p-lg', role: 'publisher', communities: ['langley'] };
const advA: User = {
  id: 'a-a',
  role: 'advertiser',
  communities: ['maple-meadows'],
  advertiserId: 'adv-a',
};
const advB: User = {
  id: 'a-b',
  role: 'advertiser',
  communities: ['maple-meadows'],
  advertiserId: 'adv-b',
};
const art = (advertiserId: string, community = 'maple-meadows'): Resource => ({
  kind: 'artwork',
  community,
  advertiserId,
});
const T = (n: number) => `2027-01-0${n}T10:00:00Z`;

describe('portal authorisation', () => {
  it('head office can do anything', () => {
    expect(can(hq, 'delete', art('adv-a'))).toBe(true);
    expect(can(hq, 'update', { kind: 'user', community: 'x' })).toBe(true);
  });

  it('a publisher sees only their own communities', () => {
    expect(can(pubMM, 'read', art('adv-a'))).toBe(true);
    expect(can(pubLG, 'read', art('adv-a'))).toBe(false);
    expect(can(pubLG, 'update', { kind: 'issue', community: 'maple-meadows' })).toBe(false);
  });

  it('a publisher cannot administer users or approve for an advertiser', () => {
    expect(can(pubMM, 'update', { kind: 'user', community: 'maple-meadows' })).toBe(false);
    expect(can(pubMM, 'approve', art('adv-a'))).toBe(false);
  });

  it('advertiser accounts are separate from each other', () => {
    expect(can(advA, 'read', art('adv-a'))).toBe(true);
    expect(can(advA, 'read', art('adv-b'))).toBe(false);
    expect(can(advB, 'approve', art('adv-a'))).toBe(false);
  });

  it('an advertiser cannot reach another community, publisher data or edit campaigns', () => {
    expect(can(advA, 'read', art('adv-a', 'langley'))).toBe(false);
    expect(
      can(advA, 'read', { kind: 'story', community: 'maple-meadows', advertiserId: 'adv-a' }),
    ).toBe(false);
    expect(
      can(advA, 'update', { kind: 'campaign', community: 'maple-meadows', advertiserId: 'adv-a' }),
    ).toBe(false);
    expect(
      can(advA, 'read', { kind: 'campaign', community: 'maple-meadows', advertiserId: 'adv-a' }),
    ).toBe(true);
  });

  it('denies an advertiser account with no advertiser id, and unknown roles', () => {
    const broken: User = { id: 'x', role: 'advertiser', communities: ['maple-meadows'] };
    expect(can(broken, 'read', { kind: 'artwork', community: 'maple-meadows' })).toBe(false);
    expect(can({ id: 'y', role: 'editor' as never, communities: [] }, 'read', art('adv-a'))).toBe(
      false,
    );
  });

  it('list endpoints filter with visible()', () => {
    const all = [art('adv-a'), art('adv-b'), art('adv-a', 'langley')];
    expect(visible(advA, all)).toHaveLength(1);
    expect(visible(pubMM, all)).toHaveLength(2);
    expect(visible(hq, all)).toHaveLength(3);
  });
});

describe('proof workflow', () => {
  const start = () => submitArtwork('w1', advA, 'maple-meadows', T(1));

  it('goes submit, proof, approve with a full audit trail', () => {
    let p = start();
    p = apply(p, 'send_proof', pubMM, T(2));
    expect(p.proofVersion).toBe(1);
    p = apply(p, 'approve', advA, T(3), { version: 1 });
    expect(p.state).toBe('approved');
    expect(p.history.map((h) => [h.seq, h.actor, h.from, h.to])).toEqual([
      [1, 'a-a', null, 'artwork_submitted'],
      [2, 'p-mm', 'artwork_submitted', 'proof_sent'],
      [3, 'a-a', 'proof_sent', 'approved'],
    ]);
  });

  it('a revision makes a new version and the old proof cannot be approved', () => {
    let p = apply(start(), 'send_proof', pubMM, T(2));
    p = apply(p, 'request_revision', advA, T(3), { note: 'logo too small' });
    p = apply(p, 'submit_revision', advA, T(4));
    expect(p.version).toBe(2);
    expect(() => apply(p, 'approve', advA, T(5), { version: 1 })).toThrow(ProofError);
    p = apply(p, 'send_proof', pubMM, T(5));
    expect(() => apply(p, 'approve', advA, T(6), { version: 1 })).toThrowError(/current proof/);
    expect(apply(p, 'approve', advA, T(6), { version: 2 }).state).toBe('approved');
  });

  it('refuses approval without a named version, or before a proof is sent', () => {
    expect(() => apply(start(), 'approve', advA, T(2), { version: 1 })).toThrowError(
      /cannot approve/,
    );
    const sent = apply(start(), 'send_proof', pubMM, T(2));
    expect(() => apply(sent, 'approve', advA, T(3))).toThrowError(/current proof/);
  });

  it('only the owning advertiser approves; publishers and other advertisers cannot', () => {
    const sent = apply(start(), 'send_proof', pubMM, T(2));
    for (const who of [pubMM, advB]) {
      expect(() => apply(sent, 'approve', who, T(3), { version: 1 })).toThrowError(ProofError);
    }
    expect(apply(sent, 'approve', hq, T(3), { version: 1 }).state).toBe('approved');
  });

  it('an advertiser cannot send their own proof; another publisher cannot either', () => {
    expect(() => apply(start(), 'send_proof', advA, T(2))).toThrowError(/publisher or head office/);
    expect(() => apply(start(), 'send_proof', pubLG, T(2))).toThrowError(ProofError);
  });

  it('an advertiser cannot submit into another advertiser or community, or after the deadline', () => {
    expect(() => submitArtwork('w', advA, 'langley', T(1))).toThrowError(/not allowed/);
    expect(() => submitArtwork('w', advA, 'maple-meadows', T(5), T(3))).toThrowError(/deadline/);
    const p = apply(apply(start(), 'send_proof', pubMM, T(2)), 'request_revision', advA, T(3));
    expect(() => apply(p, 'submit_revision', advA, T(6), { deadline: T(4) })).toThrowError(
      /deadline/,
    );
  });

  it('keeps history append-only and the items frozen', () => {
    const p = start();
    const q = apply(p, 'send_proof', pubMM, T(2));
    expect(p.history).toHaveLength(1);
    expect(q.history).toHaveLength(2);
    expect(Object.isFrozen(q)).toBe(true);
    expect(Object.isFrozen(q.history)).toBe(true);
    expect(() => (q.history as unknown[]).push({})).toThrow();
  });

  it('an approved or withdrawn item is final', () => {
    const approved = apply(apply(start(), 'send_proof', pubMM, T(2)), 'approve', advA, T(3), {
      version: 1,
    });
    expect(() => apply(approved, 'withdraw', advA, T(4))).toThrowError(ProofError);
    const w = apply(start(), 'withdraw', advA, T(2));
    expect(w.state).toBe('withdrawn');
    expect(() => apply(w, 'send_proof', pubMM, T(3))).toThrowError(ProofError);
  });

  it('rejects a malformed time', () => {
    expect(() => submitArtwork('w', advA, 'maple-meadows', 'tomorrow')).toThrowError(/ISO/);
  });
});
