# Staging test checklist: `enquiry.php` (and `lead.php`)

For whoever has a PHP-capable staging site (PHP 8.1 or newer; the handler uses `never` return types and `str_starts_with`).
Nothing here touches production. Use only made-up test data and the staging mailbox. Do not use real people's details.
Neither handler has ever been run; this checklist is the first runtime test. Record the result of each step (pass, fail, what you saw).

## 0. Set-up (once)
1. Upload `dist/` for a staging build. The forms only render in a dev-style build, so for the browser steps use the dev preview build or POST by hand (section 2).
2. In the staging account home folder create `symplycity-private/` (mode 0700) with `config.php`:
   `<?php return ['salt' => '<at least 16 random characters>'];` and **no** `'production'` key. Without the key every enquiry goes to `staging/` and the email subject starts with `[STAGING]`.
3. Confirm `info@emerxing.com` (or a staging mailbox you swap in for the test) can receive mail from the staging host. Check spam too.

## 1. Fail-closed checks (before any good request)
| # | Action | Expected |
|---|--------|----------|
| 1 | Remove `config.php`, POST a valid contact enquiry | HTTP 500 page that names the email address. No thanks page. Server log has "refused; config.php is missing". Restore `config.php` afterwards. |
| 2 | Open `/api/enquiry.php` in a browser (GET) | HTTP 405, `Allow: POST`. |
| 3 | POST with a different `Origin` header | HTTP 403. |

## 2. Hand-made requests (replace `HOST` with the staging host)
Contact, valid:
```
curl -i -X POST https://HOST/api/enquiry.php -H "Origin: https://HOST" \
  --data-urlencode kind=contact --data-urlencode return=/contact/ \
  --data-urlencode full_name="Test Person" --data-urlencode email=test@example.com \
  --data-urlencode "phone=604 555 0100" --data-urlencode "postal=v2x1a1" \
  --data-urlencode "enquiry_type=General enquiry" --data-urlencode "message=Test message, please ignore." \
  --data-urlencode privacy=yes
```
| # | Variation | Expected |
|---|-----------|----------|
| 4 | As above | `302` to `/enquiry/thanks/`. One new line in `symplycity-private/staging/enquiries/`. One email with a `[STAGING] Contact enquiry:` subject. |
| 5 | Publisher valid (`kind=publisher`, `full_name`, `phone=604 555 0100`, `postal`, `city`, `email`, `privacy`) | Same as 4 with `Publisher enquiry:`. |
| 6 | Publisher with `phone=12345` | HTTP 422 page listing the phone problem. Nothing stored, nothing mailed, no redirect. |
| 6a | Contact or Publisher with `postal` empty or spaces, or `postal=D2X 1A1` | HTTP 422 listing the postal problem (required, SC-FORM-15). Nothing stored or mailed. |
| 6b | Valid `postal=v2x1a1` | Stored and mailed as `V2X 1A1`. |
| 6c | Every successful enquiry, whatever the page or city | The only recipient is `info@emerxing.com`; no Cc or Bcc (SC-FORM-14C). |
| 7 | Contact with empty `message` | HTTP 422 listing the problem. Nothing stored or mailed. |
| 8 | Add `--data-urlencode company_website=x` (honeypot) | HTTP 422 "Nothing was sent". Nothing stored or mailed. |
| 9 | Message containing four `https://example.com` links | HTTP 422 "too many web links". Nothing stored or mailed. |
| 10 | Add an unlisted field, for example `--data-urlencode admin=1` | Refused. Nothing stored or mailed. |
| 11 | Body larger than 16 kB | HTTP 413. |
| 12 | `return=https://evil.example/` | Valid enquiry still redirects only to `/enquiry/thanks/`; the 422 "Back to the form" link only ever points at `/contact/` or `/become-a-publisher/`. |
| 13 | Send step 4 six times within an hour from one address | The sixth is HTTP 429 with `Retry-After`; "Nothing was sent". |
| 14 | Make `mail()` fail (for example point the sendmail path at a missing binary) but leave storage working | Redirect to thanks is acceptable (stored). Log line says "mail() failed (stored)". |
| 15 | Make both fail (read-only `staging/enquiries/` and failing mail) | HTTP 500 page with the email address. **Never** a redirect to thanks. This is the most important case. |

## 3. Stored data
- Each enquiry is one JSON line appended to `symplycity-private/staging/enquiries/YYYY-MM.jsonl` (file mode 0600; folders 0700). The folder is in the home folder, outside the web root; confirm `https://HOST/symplycity-private/` is 404.
- No raw IP address in any stored line or rate-limit file name (salted hash only).
- Email headers: `Reply-To` is the sender's address, `From` is the site's own sender address, and a newline injected into `subject` or `email` does not add headers.
- Known comment mismatch to tidy later: the code comment above the rate limit says "answered like a success", but the code returns HTTP 429 "Nothing was sent". The code is what counts.

## 4. Browser pass (dev-style build only)
Fill the Contact and Become a Publisher forms by hand with test data. Check the in-page phone message, the thanks page ("Your message was received", no delivery or reply promise), and that the thanks page is `noindex`.

## 5. Advertiser handler (`lead.php`)
Repeat steps 1, 4, 6, 8, 13 and 15 against `/api/lead.php` using the advertiser form fields. Its phone rule must give the same answers as the browser (unit tests already keep the expressions identical).

## 6. Sign-off
When every row above passes, tell the orchestrator. The orchestrator then:
1. Changes `src/components/page/EnquiryForm.astro` so production builds render the form.
2. Adds `/api/enquiry.php` to `scripts/smoke-live.mjs` and the `.htaccess` rules.
3. Asks the owner to set `'production' => true` in the live `config.php` only after a last review.
Any failed row stays a blocker. Do not enable the forms in production with a failing row.
