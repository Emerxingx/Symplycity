// Phone number format check for the advertiser and publisher forms (owner, Dec 17: the phone is a mandatory
// field and must be verified before the form is submitted). "Verified" here means a valid format, checked in the
// browser (the pattern attribute) and again on the server (public/api/_lead_lib.php, same expression). It does NOT
// prove the person owns the number: that needs a code sent by text message, which needs an SMS provider (an owner
// decision; no paid service is used). Keep PHONE_PATTERN identical in _lead_lib.php (a unit test checks it).
// Accepted: a North American number (10 digits, optional +1 or 1, optional separators and brackets), or an
// international number starting with + and 8 to 19 digits, spaces, dots, dashes or brackets.
export const PHONE_PATTERN =
  '^(\\+?1[ .\\-]?)?\\(?[2-9][0-9]{2}\\)?[ .\\-]?[2-9][0-9]{2}[ .\\-]?[0-9]{4}$|^\\+[0-9][0-9 .\\-\\(\\)]{7,18}$';

export const PHONE_ERROR = 'Please enter a phone number like 604 555 0100, or +44 20 7946 0958.';

export function isValidPhone(raw: string): boolean {
  return new RegExp(PHONE_PATTERN, 'v').test(raw.trim());
}
