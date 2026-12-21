// Thanks pages: clear the form's saved values (lead-form.js) only when this tab has just sent the form (the marker lead-form.js sets on submit).
// A direct visit to a thanks page, or a retry after errors, leaves an unsent draft untouched.
try {
  if (sessionStorage.getItem('lead-form-sent') === '1') {
    sessionStorage.removeItem('lead-form');
    sessionStorage.removeItem('lead-form-sent');
  }
} catch {
  /* storage off: nothing saved */
}
