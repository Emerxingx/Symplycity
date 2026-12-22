// The postal code on every public enquiry form is mandatory (owner, Dec 18, SC-FORM-15). The browser checks the structure
// with this pattern (the HTML `pattern` attribute) and both PHP handlers check the same shape again and normalise case and
// spacing to "V2X 1A1" (lead_postal() in public/api/_lead_lib.php, enq_postal() in public/api/enquiry.php). A unit test keeps
// the three in step. Canadian format first; a 5-digit code is accepted too, as the lead form has always done.
export const POSTAL_PATTERN =
  '[ABCEGHJ-NPRSTVXYabceghj-nprstvxy][0-9][ABCEGHJ-NPRSTV-Zabceghj-nprstv-z] ?[0-9][ABCEGHJ-NPRSTV-Zabceghj-nprstv-z][0-9]|[0-9]{5}(-[0-9]{4})?';
export const POSTAL_ERROR = 'Please enter a postal code, for example V2X 1A1.';
export const POSTAL_EXAMPLE = 'V2X 1A1';

/** "V2X 1A1" for a valid Canadian code (any case, with or without the space), the digits for a 5-digit code, else null. */
export function normalizePostal(raw: string): string | null {
  const p = raw.replace(/\s+/g, '').toUpperCase();
  if (/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/.test(p))
    return `${p.slice(0, 3)} ${p.slice(3)}`;
  if (/^\d{5}(-\d{4})?$/.test(p)) return p;
  return null;
}
