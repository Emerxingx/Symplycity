// RC10: the only place that reads the clock. SYMPLY_NOW (an ISO date or date-time) freezes it so
// Jan 4, Feb 12, offer expiry etc. can be tested ahead of time. G9 fails a production build that sets it.
export function now(): Date {
  const frozen = process.env.SYMPLY_NOW;
  if (!frozen) return new Date();
  const date = new Date(frozen);
  if (Number.isNaN(date.getTime())) throw new Error(`SYMPLY_NOW is not a valid date: "${frozen}"`);
  return date;
}

/** Today as YYYY-MM-DD in the given IANA time zone (content dates are plain local dates). */
export function today(timeZone = 'America/Vancouver'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now());
}
