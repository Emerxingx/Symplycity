// RC10: the only place that reads the clock. SYMPLY_NOW (an ISO date or date-time) freezes it so
// Jan 4, Feb 12, offer expiry etc. can be tested ahead of time. G9 fails a production build that sets it.
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function now(): Date {
  const frozen = process.env.SYMPLY_NOW;
  if (!frozen) return new Date();
  // A bare date means noon UTC that day, so it is the same calendar day in every Canadian/US zone.
  const date = new Date(DATE_ONLY.test(frozen) ? `${frozen}T12:00:00Z` : frozen);
  if (Number.isNaN(date.getTime())) throw new Error(`SYMPLY_NOW is not a valid date: "${frozen}"`);
  return date;
}

/** Today as YYYY-MM-DD in the given IANA time zone (content dates are plain local dates). */
export function today(timeZone = 'America/Vancouver'): string {
  const frozen = process.env.SYMPLY_NOW;
  if (frozen && DATE_ONLY.test(frozen)) return frozen;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now());
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
