// Thanks pages: the lead reached the handler, so drop the form's saved values (lead-form.js).
try {
  sessionStorage.removeItem('lead-form');
} catch {
  /* storage off: nothing saved */
}
