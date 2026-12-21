// Thanks pages: drop the form's saved values (lead-form.js) only when the handler CONFIRMED it STORED this tab's submission. The handler echoes the
// random token the form sent (field "sub") in a two-minute cookie (lead_ok); it must equal the token this tab kept. A direct visit, a failed or
// throttled request, another tab's cookie or a made-up cookie never matches, so an unsent draft stays.
try {
  const m = /(?:^|;\s*)lead_ok=([a-f0-9]{16,32})(?:;|$)/.exec(document.cookie);
  const mine = sessionStorage.getItem('lead-form-sub');
  if (m && mine && m[1] === mine) {
    sessionStorage.removeItem('lead-form');
    sessionStorage.removeItem('lead-form-sub');
    document.cookie = 'lead_ok=; Max-Age=0; Path=/; SameSite=Lax';
  }
} catch {
  /* storage off: nothing saved */
}
