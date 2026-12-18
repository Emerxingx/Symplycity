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
  /** The machine-readable date for <time>; null when the card has no month (a quarter-only preview). */
  datetime: string | null;
  /** Whether the card is for a title not yet published. */
  upcoming: boolean;
  annual: boolean;
}

export function cardText(e: RailEdition): CardText {
  if (e.quarter) {
    return {
      label: e.community,
      title: e.title,
      geography: '',
      edition: `Coming Q${e.quarter.quarter} ${e.quarter.year}`,
      datetime: null,
      upcoming: true,
      annual: false,
    };
  }
  const month = e.month!; // the schema guarantees a month when there is no quarter
  const year = month.slice(0, 4);
  const annual = e.edition_type === 'annual';
  return {
    label: e.community,
    title: e.title,
    geography: '',
    edition: annual ? `Annual City Edition: ${year}` : monthName(month),
    datetime: annual ? year : month,
    upcoming: e.status === 'upcoming',
    annual,
  };
}
