// The phone number on the advertiser and publisher forms is mandatory and checked before it is sent (owner, Dec 17;
// SC-Q1-2027-C, Dec 18). "Checked" means a valid structure, in the browser (the pattern attribute) and again on the
// server (public/api/_lead_lib.php and enquiry.php, the same expression). It does NOT prove the person owns the number:
// that needs a code sent by text message, which needs a paid provider (an owner decision). No verification service is used.
//
// Accepted, typed or pasted, with spaces, dots, hyphens and one pair of brackets around the area code:
//   * North American: an optional "1" or "+1", a 3-digit area code and a 7-digit number. Area code and exchange must start
//     with 2-9 and may not be an N11 service code (211, 311 ... 911). Not limited to BC.
//   * Another country: "+" and a country code starting 2-9, 8 to 15 digits in all (E.164). A number that begins +1 is
//     NEVER read as international: it goes through the North American rules, so "+1 555 0100" and "+1--------" fail.
// Normalised form (normalizePhone): "+1" and ten digits for North America, "+" and the digits otherwise.
// PHONE_PATTERN is used as the HTML pattern attribute and, character for character, in both PHP handlers (a unit test
// checks they are identical). It is written for the `v` flag and for PCRE.
const SEP = '[ .\\-]*';
// 3 digits, first 2-9, and not N11: second digit 1 needs a third digit other than 1.
const NXX = '[2-9](?:[02-9][0-9]|1[02-9])';
const NANP = `(?:\\+?1${SEP})?(?:\\(${SEP}${NXX}${SEP}\\)|${NXX})${SEP}${NXX}${SEP}[0-9]{4}`;
// 8 to 15 digits (counted ignoring separators and brackets), first digit 2-9, brackets only as a pair around digits.
const INTL = `\\+(?=(?:[ .\\-\\(\\)]*[0-9]){8,15}[ .\\-\\(\\)]*$)${SEP}[2-9](?:${SEP}[0-9]|${SEP}\\(${SEP}[0-9]+${SEP}\\))*${SEP}`;

export const PHONE_PATTERN = `^(?:${NANP}|${INTL})$`;

/** The inline error, shown only when the number is invalid. */
export const PHONE_ERROR =
  'Include the area code for a 10-digit number, or start an international number with + and the country code.';
export const PHONE_EXAMPLE = '(604) 555-0100';

export function isValidPhone(raw: string): boolean {
  return new RegExp(PHONE_PATTERN, 'v').test(raw.trim());
}

/** "+16045550100" for a valid North American number, "+442079460958" for another country, null when invalid.
 *  A "(0)" trunk-prefix group in an international number is dropped. */
export function normalizePhone(raw: string): string | null {
  const t = raw.trim();
  if (!isValidPhone(t)) return null;
  const plus = t.startsWith('+');
  const digits = (plus ? t.replace(/\(\s*0\s*\)/, '') : t).replace(/\D/g, '');
  if (!plus) return digits.length === 11 ? `+${digits}` : `+1${digits}`;
  return `+${digits}`;
}
