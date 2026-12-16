// Artwork and proof workflow (master directive §15-16): an auditable revision and approval history, and
// only an eligible CURRENT version can be approved. Pure functions: the caller supplies the time (the repo
// reads the clock only in src/lib/now.ts), and every transition returns a new frozen object.
import { can, type Resource, type User } from './authz';

export type ProofState =
  'artwork_submitted' | 'proof_sent' | 'revision_requested' | 'approved' | 'withdrawn';

export type ProofAction =
  'send_proof' | 'request_revision' | 'submit_revision' | 'approve' | 'withdraw';

export interface HistoryEntry {
  readonly seq: number;
  readonly at: string;
  readonly actor: string;
  readonly action: ProofAction | 'submit';
  readonly version: number;
  readonly from: ProofState | null;
  readonly to: ProofState;
  readonly note?: string;
}

export interface ProofItem {
  readonly id: string;
  readonly community: string;
  readonly advertiserId: string;
  readonly state: ProofState;
  /** Monotonic: 1 on first submission, +1 for every new artwork file. */
  readonly version: number;
  /** The version the publisher last sent as a proof (only this one may be approved). */
  readonly proofVersion: number | null;
  readonly history: readonly HistoryEntry[];
}

export class ProofError extends Error {
  constructor(
    readonly code: 'forbidden' | 'bad_state' | 'stale_version' | 'past_deadline' | 'bad_time',
    message: string,
  ) {
    super(message);
  }
}

const resource = (p: ProofItem): Resource => ({
  kind: 'artwork',
  community: p.community,
  advertiserId: p.advertiserId,
});

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

function step(
  p: ProofItem,
  entry: Omit<HistoryEntry, 'seq' | 'from'>,
  patch: Partial<Pick<ProofItem, 'version' | 'proofVersion'>>,
): ProofItem {
  if (!ISO.test(entry.at)) throw new ProofError('bad_time', 'time must be an ISO UTC timestamp');
  const next: HistoryEntry = Object.freeze({ ...entry, seq: p.history.length + 1, from: p.state });
  return Object.freeze({
    ...p,
    ...patch,
    state: entry.to,
    history: Object.freeze([...p.history, next]),
  });
}

export function submitArtwork(
  id: string,
  advertiser: User,
  community: string,
  at: string,
  deadline?: string,
): ProofItem {
  const base: ProofItem = {
    id,
    community,
    advertiserId: advertiser.advertiserId ?? '',
    state: 'artwork_submitted',
    version: 1,
    proofVersion: null,
    history: [],
  };
  if (!can(advertiser, 'create', resource(base)))
    throw new ProofError('forbidden', 'not allowed to submit artwork here');
  if (deadline && at > deadline)
    throw new ProofError('past_deadline', 'the artwork deadline has passed');
  if (!ISO.test(at)) throw new ProofError('bad_time', 'time must be an ISO UTC timestamp');
  const first: HistoryEntry = Object.freeze({
    seq: 1,
    at,
    actor: advertiser.id,
    action: 'submit',
    version: 1,
    from: null,
    to: 'artwork_submitted',
  });
  return Object.freeze({ ...base, history: Object.freeze([first]) });
}

export function apply(
  p: ProofItem,
  action: ProofAction,
  actor: User,
  at: string,
  opts: { version?: number; note?: string; deadline?: string } = {},
): ProofItem {
  const res = resource(p);
  const entry = (to: ProofState, version = p.version) => ({
    at,
    actor: actor.id,
    action,
    version,
    to,
    ...(opts.note ? { note: opts.note } : {}),
  });

  switch (action) {
    case 'send_proof': {
      if (actor.role === 'advertiser' || !can(actor, 'update', res))
        throw new ProofError('forbidden', 'only the publisher or head office sends proofs');
      if (p.state !== 'artwork_submitted')
        throw new ProofError('bad_state', `cannot send a proof from ${p.state}`);
      return step(p, entry('proof_sent'), { proofVersion: p.version });
    }
    case 'request_revision': {
      if (!can(actor, 'comment', res)) throw new ProofError('forbidden', 'not allowed');
      if (p.state !== 'proof_sent')
        throw new ProofError('bad_state', `cannot request a revision from ${p.state}`);
      if (opts.version !== undefined && opts.version !== p.proofVersion)
        throw new ProofError('stale_version', 'that is not the current proof');
      return step(p, entry('revision_requested'), {});
    }
    case 'submit_revision': {
      if (!can(actor, 'update', res) && !can(actor, 'create', res))
        throw new ProofError('forbidden', 'not allowed');
      if (p.state !== 'revision_requested')
        throw new ProofError('bad_state', `cannot submit a revision from ${p.state}`);
      if (opts.deadline && at > opts.deadline)
        throw new ProofError('past_deadline', 'the artwork deadline has passed');
      const version = p.version + 1;
      return step(p, entry('artwork_submitted', version), { version, proofVersion: null });
    }
    case 'approve': {
      if (actor.role !== 'advertiser' && actor.role !== 'hq_admin')
        throw new ProofError('forbidden', 'only the advertiser approves their own proof');
      if (!can(actor, 'approve', res)) throw new ProofError('forbidden', 'not allowed');
      if (p.state !== 'proof_sent')
        throw new ProofError('bad_state', `cannot approve from ${p.state}`);
      // The approver must name the version they saw, and it must be the proof now on the table.
      if (
        opts.version === undefined ||
        opts.version !== p.proofVersion ||
        p.proofVersion !== p.version
      )
        throw new ProofError('stale_version', 'that version is not the current proof');
      return step(p, entry('approved', p.proofVersion), {});
    }
    case 'withdraw': {
      if (!can(actor, 'delete', res) && actor.role !== 'advertiser')
        throw new ProofError('forbidden', 'not allowed');
      if (actor.role === 'advertiser' && !can(actor, 'read', res))
        throw new ProofError('forbidden', 'not allowed');
      if (p.state === 'approved' || p.state === 'withdrawn')
        throw new ProofError('bad_state', `cannot withdraw from ${p.state}`);
      return step(p, entry('withdrawn'), {});
    }
  }
}
