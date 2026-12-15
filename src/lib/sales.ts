// Whether a city still takes Founding Partner bookings (architect review of M6b). Plain dates
// (YYYY-MM-DD) in the city's time zone; the deadline day itself is still open. Pages pass
// today(city.timezone) from now.ts, the only clock, so SYMPLY_NOW can test either side.
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function bookingOpen(deadline: string, today: string): boolean {
  if (!ISO_DATE.test(deadline) || !ISO_DATE.test(today)) {
    throw new Error(`bookingOpen needs YYYY-MM-DD dates, got "${deadline}" and "${today}"`);
  }
  return today <= deadline;
}
