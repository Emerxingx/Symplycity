# Bridge: maplemeadows.emerxingmedia.com (P-01)

`maplemeadows.emerxingmedia.com` is printed on launch material and currently dead. Until P-08 (Dec 23)
adds it as an alias on the main project, this redirect-only Netlify project answers every path with a
**302** to the B2 Calendly event, tagged `utm_source=print&utm_medium=vanity-url&utm_campaign=mm-founders-2027`.

- Only `public/_redirects` is published.
- Destination is decision 1's default (`calendly.com/tyagi-avinash/advertiser-conversation`). If B2 renames
  the event, change the one line in `_redirects` through a PR.
- Staging after this: Dec 23 302 → holding page (P-08); Jan 4 302 → `/maple-meadows/advertise/`;
  Feb 13 301 → `/maple-meadows/`.

## Checks (RC9, by hand)
```bash
curl -sI https://maplemeadows.emerxingmedia.com/ | grep -iE '^(HTTP|location)'
curl -sI https://maplemeadows.emerxingmedia.com/any/printed/path | grep -iE '^(HTTP|location)'
# Expect: HTTP/2 302 and the Calendly location with the three UTMs; valid TLS (curl exits 0).
```
