# Enquiry handler (Contact Us and Become a Publisher)

`public/api/enquiry.php` takes both forms. Written Dec 17, 2026 on a machine with no PHP, so it is **not runtime-tested**.
Static rules are checked by `tests/unit/enquiry-handler.test.ts` and `tests/unit/phone.test.ts` (same phone expression as the browser).

## How it behaves
- POST only; same-origin only; 16 kB cap; only the listed field names; hidden-field honeypot and more than three links are dropped quietly.
- Server validation lists every problem on a plain page (HTTP 422). Nothing is sent and the page never says thanks.
- Stores one JSON line per enquiry (mode 0600, 12 months) in `~/symplycity-private/enquiries/` (`staging/` unless `config.php` has `'production' => true`), then mails `info@emerxing.com`.
- Redirects to `/enquiry/thanks/` only when the enquiry was stored or mailed. If neither worked it shows an honest error with the email address.
- Shares `~/symplycity-private/config.php` (`salt`) with `lead.php`. Limit 5 per hour per salted IP hash.

## Going live (owner step, not done)
1. On staging, run the forms with test data. Confirm: a stored line, a received email, the thanks page, and the 422 page for bad input.
2. Only then change `src/components/page/EnquiryForm.astro` so production builds render the form (today only the dev preview does; production shows the email address).
3. Add `/api/enquiry.php` to `scripts/smoke-live.mjs` and the `.htaccess` rules as for `lead.php`.
