// Portal authorisation core (master directive §15-16). Host-neutral and pure: whatever serves the portals
// (PHP, a Node service) must enforce exactly this table, and these tests pin it. Deny by default.
// Nothing here is wired to a public page: no portal is live.

export type Role = 'hq_admin' | 'publisher' | 'advertiser';

export interface User {
  id: string;
  role: Role;
  /** Publisher: the communities they run. Advertiser: the one community they advertise in. */
  communities: readonly string[];
  /** Advertiser only: their own business account. */
  advertiserId?: string;
}

export interface Resource {
  kind:
    | 'publication'
    | 'issue'
    | 'story'
    | 'media'
    | 'advertiser'
    | 'campaign'
    | 'artwork'
    | 'report'
    | 'user';
  community: string;
  /** The advertiser account that owns it, when it belongs to one. */
  advertiserId?: string;
}

export type Action = 'read' | 'create' | 'update' | 'delete' | 'approve' | 'comment';

const PUBLISHER_KINDS: Resource['kind'][] = [
  'publication',
  'issue',
  'story',
  'media',
  'advertiser',
  'campaign',
  'artwork',
  'report',
];

export function can(user: User, action: Action, res: Resource): boolean {
  if (user.role === 'hq_admin') return true;

  if (user.role === 'publisher') {
    // Only their own communities, never user administration, and never an advertiser's approval.
    if (!user.communities.includes(res.community)) return false;
    if (!PUBLISHER_KINDS.includes(res.kind)) return false;
    if (action === 'approve') return false;
    return true;
  }

  if (user.role === 'advertiser') {
    if (!user.advertiserId || res.advertiserId !== user.advertiserId) return false;
    if (!user.communities.includes(res.community)) return false;
    switch (res.kind) {
      case 'artwork':
        return (
          action === 'read' || action === 'create' || action === 'approve' || action === 'comment'
        );
      case 'campaign':
      case 'report':
      case 'advertiser':
        return action === 'read';
      default:
        return false;
    }
  }
  return false;
}

/** Filters a list down to what a user may read: the one place list endpoints must go through. */
export function visible<T extends Resource>(user: User, items: readonly T[]): T[] {
  return items.filter((i) => can(user, 'read', i));
}
