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
