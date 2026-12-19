# Enquiry recipient and form copy (owner decisions, Dec 18, SC-FORM-14)

**One recipient.** Every public enquiry notification goes to `info@emerxing.com`: advertise (national and city), become a publisher, contact. It is a constant in
`public/api/_lead_lib.php` (`LEAD_HQ_EMAIL`, returned by `lead_hq()`) and `public/api/enquiry.php` (`ENQ_HQ_EMAIL`). It is never read from the route
table, the settings, a city or publisher entry, or the request. There is no Cc or Bcc. The city a visitor chose stays in the subject, the body ("City context") and the thanks page.
`scripts/write-lead-routes.mjs` still writes publisher addresses into `_routes.php`; the handler no longer uses them (dormant data, flagged for removal when the portals arrive).

**What is proven.** `tests/unit/recipient-contract.test.ts` checks the handler source (code only). `scripts/security/lead-handler.test.mjs` asserts head-office-only
delivery, no Cc, no consent record, but it needs PHP and was NOT RUN here (PHP is not installed). Not proven: hosting mail transport, delivery, an inbox receipt.

**Form copy.** Every public submission button says exactly "Submit". Removed everywhere: the "We use these details only..." sharing paragraph, the "Yes, SymplyCity (EmerXing Media)..." marketing checkbox,
the unsubscribe paragraph, the publisher short-note introduction, the long "Preview: the enquiry handler is not connected" notice (now one compact line). No marketing permission is
collected or stored, and nobody is added to a mailing list. The Contact and Publisher forms keep their required "may use these details to reply to my enquiry" checkbox (not a marketing opt-in).

**Open owner points.** (1) There is no privacy page to link; one is needed for the "minimal privacy link" (not invented here). (2) In production builds the Contact and Publisher forms still show the email address
instead of the form until `/api/enquiry.php` is deployed and tested: a flagged blocker, not a decision made here.

## Required fields and phone format (owner decision, Dec 18, SC-FORM-15)

Every business form requires Name, Email, Phone and Postal Code, in the browser and in both PHP handlers: Advertise (national and city, `lead.php`), Become a Publisher and
Contact (`enquiry.php`). There are no CMS-generated form blocks in this codebase. Postal uses `src/lib/postal.ts` (browser pattern) and `lead_postal()` / `enq_postal()` (server):
case and spacing normalised to `V2X 1A1`, stored and mailed in that form. Phone is a `tel` input with `autocomplete="tel"` and the placeholder `(___) ___-____`;
`public/js/phone-mask.js` formats typed, pasted and autofilled North American numbers as `(604) 555-0100`, drops a leading 1 or +1, and leaves other `+` numbers and numbers
with more than ten digits exactly as entered (no silent truncation). The server still normalises to `+16045550100`. Without JavaScript the plain field and the server checks work.
Search, reader controls and CMS logins collect no contact details.

## Readiness checklist for the first isolated handler run (dependency: PHP is not installed in this environment)

1. Run `scripts/security/lead-handler.test.mjs` where PHP 8 is available (CI ubuntu-latest ships it): covers storage, mail spool, head-office-only recipient, no Cc, no consent record, blank and normalised postal, send-error path.
2. Walk `docs/runbooks/enquiry-handler-staging-test.md` against a staging host with the mail spool or a test inbox: storage, mail failure with storage (thanks page, "mail() failed (stored)"), both failing (HTTP 500 email page, never thanks).
3. Production enablement is separate: deploy `api/enquiry.php`, then flip the Contact and Publisher pages from the email-only fallback to the form (`devOnly()` in `EnquiryForm.astro`). Until then production shows the address, not the form.
4. Receipt is a fourth, separate fact: a real inbox at `info@emerxing.com` receiving a staging message. Nothing here claims it.
