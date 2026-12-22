// The one source of truth for official social accounts and sharing (owner directive Dec 17). Accounts live
// in src/data/social.json; nothing else in the code names a profile URL. Only accounts that are
// active AND verified are ever shown or put in structured data: no placeholders, no platform home pages,
// no invented handles. A city's accounts carry that city's id; corporate pages show the corporate accounts.
import { z } from 'zod';
import raw from '../data/social.json';
import { ICON_PATHS } from './social-icons';

export const PLATFORMS = {
  x: { label: 'X', hosts: ['x.com', 'www.x.com'] },
  whatsapp: { label: 'WhatsApp', hosts: ['wa.me', 'www.whatsapp.com', 'whatsapp.com'] },
  facebook: { label: 'Facebook', hosts: ['www.facebook.com', 'facebook.com'] },
  instagram: { label: 'Instagram', hosts: ['www.instagram.com', 'instagram.com'] },
  linkedin: { label: 'LinkedIn', hosts: ['www.linkedin.com', 'linkedin.com'] },
  youtube: { label: 'YouTube', hosts: ['www.youtube.com', 'youtube.com'] },
  tiktok: { label: 'TikTok', hosts: ['www.tiktok.com', 'tiktok.com'] },
  threads: { label: 'Threads', hosts: ['www.threads.net', 'threads.net', 'www.threads.com'] },
  pinterest: { label: 'Pinterest', hosts: ['www.pinterest.com', 'pinterest.com', 'pinterest.ca'] },
} as const;
export type Platform = keyof typeof PLATFORMS;

const account = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    platform: z.enum(Object.keys(PLATFORMS) as [Platform, ...Platform[]]),
    url: z.string().url().startsWith('https://'),
    name: z.string().min(3).max(80),
    /** corporate = SymplyCity; publication = one title or city. */
    owner: z.enum(['corporate', 'publication']),
    /** City id for a publication's account (cities/<id>.json); null for corporate. */
    city: z.string().nullable(),
    status: z.enum(['active', 'inactive']),
    /** Confirmed by the owner as an official account. Unverified accounts are never shown. */
    verified: z.boolean(),
    order: z.number().int(),
    source: z.string().min(5),
  })
  .strict()
  .superRefine((a, ctx) => {
    const host = new URL(a.url).hostname;
    if (!(PLATFORMS[a.platform].hosts as readonly string[]).includes(host))
      ctx.addIssue({ code: 'custom', message: `${a.id}: ${host} is not a ${a.platform} host` });
    if (new URL(a.url).pathname.replace(/\//g, '') === '')
      ctx.addIssue({ code: 'custom', message: `${a.id}: a platform home page is not a profile` });
    if ((a.owner === 'publication') !== (a.city !== null))
      ctx.addIssue({
        code: 'custom',
        message: `${a.id}: a city is required for, and only for, a publication account`,
      });
  });

export const socialSchema = z.object({ accounts: z.array(account) }).strict();
export type SocialAccount = z.infer<typeof account>;

const all = socialSchema.parse(raw).accounts;
const shown = (a: SocialAccount) => a.status === 'active' && a.verified;
const byOrder = (a: SocialAccount, b: SocialAccount) => a.order - b.order;

export const allAccounts = (): SocialAccount[] => all;
export const corporateAccounts = (): SocialAccount[] =>
  all.filter((a) => a.owner === 'corporate' && shown(a)).sort(byOrder);
export const cityAccounts = (cityId: string): SocialAccount[] =>
  all.filter((a) => a.owner === 'publication' && a.city === cityId && shown(a)).sort(byOrder);
/** Organization structured data: only the corporate, verified, active profiles. */
export const sameAs = (): string[] => corporateAccounts().map((a) => a.url);
export const iconPath = (platform: string): string => ICON_PATHS[platform] ?? '';

/** Share-intent links for public content. Instagram has no web share URL, so it is deliberately absent. */
export function shareTargets(url: string, title: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  return [
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${t}%20${u}` },
    { id: 'email', label: 'Email', href: `mailto:?subject=${t}&body=${u}` },
  ];
}
