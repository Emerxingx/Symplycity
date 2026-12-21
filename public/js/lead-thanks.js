// Thanks pages: drop the form's saved values (lead-form.js) only when the handler has CONFIRMED it accepted the lead. The handler sets a two-minute
// cookie (lead_ok) just before redirecting here; a direct visit, a bookmark, a back-and-forward or a failed send never has it, so an unsent draft stays.
try {
  if (/(?:^|;\s*)lead_ok=1(?:;|$)/.test(document.cookie)) {
    sessionStorage.removeItem('lead-form');
    document.cookie = 'lead_ok=; Max-Age=0; Path=/; SameSite=Lax';
  }
} catch {
  /* storage off: nothing saved */
}
