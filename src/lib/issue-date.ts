// The date line under a magazine cover: "December 2026", or "Annual City Edition 2027" for an annual.
import type { Home } from './home';

type Edition = Home['rail']['editions'][number];

export function issueDate(e: Edition): string {
  const [y, m] = (e.month ?? '').split('-').map(Number);
  if (!y || !m) return '';
  if (e.edition_type === 'annual') return `Annual City Edition ${y}`;
  return new Intl.DateTimeFormat('en-CA', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}
