// Magazine card wording, generated from publication metadata (owner directive Dec 16). One place decides the
// label, title and edition line, so no template hard-codes "First edition", "SymplyCity:" or a city.
import type { Home } from './home';

export type RailEdition = Home['rail']['editions'][number];

const monthName = (m: string) =>
  new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-CA', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export interface CardText {
  /** Top label: the communities or geography covered (all edition types). */
  label: string;
  /** The publication's own title. */
  title: string;
  geography: string;
  /** Edition line, as text. */
  edition: string;
  /** The machine-readable date for <time>. */
  datetime: string;
  /** Whether the card is for a title not yet published. */
  upcoming: boolean;
  annual: boolean;
}

export function cardText(e: RailEdition): CardText {
  const year = e.month.slice(0, 4);
  const annual = e.edition_type === 'annual';
  return {
    label: e.community,
    title: e.title,
    geography: '',
    edition: annual ? `Annual City Edition: ${year}` : monthName(e.month),
    datetime: annual ? year : e.month,
    upcoming: e.status === 'upcoming',
    annual,
  };
}
