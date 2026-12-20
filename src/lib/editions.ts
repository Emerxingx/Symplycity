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
  /** "Coming Q1 2027" as its own line when the edition line already names the edition type; otherwise null. */
  coming: string | null;
  /** A provisional stand-in image is shown. */
  preview: boolean;
}

export function cardText(e: RailEdition): CardText {
  if (e.quarter) {
    const coming = `Coming Q${e.quarter.quarter} ${e.quarter.year}`;
    const annual = e.edition_type === 'annual';
    return {
      label: e.community,
      title: e.title,
      geography: '',
      // The owner confirmed these are Annual City Editions, so the edition line says so; the quarter is the next line.
      edition: annual ? `Annual City Edition ${e.quarter.year}` : coming,
      datetime: null,
      upcoming: true,
      annual: false,
      coming: annual ? coming : null,
      preview: e.preview === true,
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
    coming: null,
    preview: e.preview === true,
  };
}

/** The whole item as one accessible name: nothing the Home caption no longer shows visibly is lost (community, edition, availability, preview status). */
export function cardAccessibleDetail(e: RailEdition): string {
  const t = cardText(e);
  const parts = [t.label, t.edition];
  if (t.coming) parts.push(t.coming);
  else if (t.upcoming) parts.push('Coming soon');
  if (t.preview) parts.push('Preview artwork');
  return parts.join('. ');
}
