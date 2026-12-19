# Enquiry handler (Contact Us and Become a Publisher)

`public/api/enquiry.php` takes both forms. Written Dec 17, 2026 on a machine with no PHP, so it is **not runtime-tested**.
Static rules are checked by `tests/unit/enquiry-handler.test.ts` and `tests/unit/phone.test.ts` (same phone expression as the browser).

## How it behaves
- POST only; same-origin only; 16 kB cap; only the listed field names (anything else: HTTP 400). A filled hidden honeypot field, or more than three links, is refused with HTTP 422 and a page saying nothing was sent. Never a thanks page.
- Server validation lists every problem on a plain page (HTTP 422). Nothing is sent and the page never says thanks.
- Stores one JSON line per enquiry (mode 0600, 12 months) in `~/symplycity-private/enquiries/` (`staging/` unless `config.php` has `'production' => true`), then mails `info@emerxing.com`.
- Redirects to `/enquiry/thanks/` only when the enquiry was stored or mailed. If neither worked it shows an honest error with the email address.
- Shares `~/symplycity-private/config.php` (`salt`) with `lead.php`. Limit 5 per hour per salted IP hash: the sixth is refused with HTTP 429, a `Retry-After: 3600` header and a page saying nothing was sent.

## Going live (owner step, not done)
1. On staging, run the forms with test data. Confirm: a stored line, a received email, the thanks page, and the 422 page for bad input.
2. Only then change `src/components/page/EnquiryForm.astro` so production builds render the form (today only the dev preview does; production shows the email address).
3. Add `/api/enquiry.php` to `scripts/smoke-live.mjs` and the `.htaccess` rules as for `lead.php`.

## Delivery states, queue and retry (SC-CONTACT-37 MAIL, Dec 19)

Three outcomes, never conflated. **Saved and handed to the mail system** (`mail()` returned true): `/enquiry/thanks/`. This means the
server's mail system accepted it, not that an inbox received it; inbox receipt is only ever confirmed by the authorised mailbox check.
**Saved but the mail system refused it**: the visitor sees `/enquiry/saved/` ("the email to our team has not gone out yet and will be
tried again"), and a queue file `<data>/outbox/<id>.json` (mode 0600, same reference and Message-ID) is written. **Neither stored nor
sent**: an error page; never thanks.

- Retry: `server/enquiry-retry.php` (CLI only, not under `public/`; copy it to `~/symplycity-private/bin/` and run it from cron every
  15 minutes, `--staging` for the staging folder). A delivered job is renamed `<id>.sent` and is never sent twice; after 10 attempts it
  becomes `<id>.failed` and the script exits 1 so cron mail alerts a person. Nothing is deleted.
- Isolated test transport: set `'mail_transport' => 'file'` in the server's `config.php` to write `<data>/mailtest/<id>.eml` and send
  nothing, or `'fail'` to refuse every message and exercise the queue. A request can never choose it. Remove the line for real mail.
- Production form gate: a production build shows the email address instead of the form until `ENQUIRY_HANDLER_VERIFIED=yes` is set for
  that build (`src/lib/enquiry-gate.ts`). Set it only after staging steps 1 to 12 of `enquiry-handler-staging-test.md` pass, the `file`
  and `fail` transports have been exercised, and an authorised mailbox has received a staging message.
- Preview: an unverified build shows the form but never posts it (the form's action is its own page, and `enquiry-form.js` stops a valid
  submit and says "Preview only ... nothing was sent"), so the preview cannot submit to a PHP file nothing executes.
- Blocker: no PHP runtime on the build machine, so none of the above has run. Unit tests check the source text only.
