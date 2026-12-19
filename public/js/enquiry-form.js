// Enquiry forms (Contact, Become a Publisher): error summary, focus, pending and duplicate-submit handling.
// Plain same-origin file, no tracking. Without it the browser's own validation and the server still work.
(() => {
  const form = document.getElementById('enquiry-form');
  if (!form) return;
  form.noValidate = true;
  const box = document.getElementById('enquiry-errors');
  const btn = form.querySelector('button[type=submit]');
  const label = btn.textContent;
  const reset = () => {
    delete form.dataset.sending;
    btn.removeAttribute('aria-disabled');
    btn.textContent = label;
    form.removeAttribute('aria-busy');
  };
  addEventListener('pageshow', reset);
  form.addEventListener('submit', (e) => {
    if (form.dataset.sending) return e.preventDefault();
    const bad = [...form.elements].filter((c) => c.willValidate && !c.validity.valid);
    form.querySelectorAll('[aria-invalid]').forEach((c) => c.removeAttribute('aria-invalid'));
    if (bad.length) {
      e.preventDefault();
      const ul = box.querySelector('ul');
      ul.replaceChildren(
        ...bad.map((c) => {
          c.setAttribute('aria-invalid', 'true');
          const a = document.createElement('a');
          a.href = '#' + c.id;
          a.textContent =
            c.type === 'checkbox'
              ? 'Please agree to the privacy statement'
              : `${form.querySelector(`label[for="${c.id}"]`).textContent.replace(' (optional)', '')}: ${c.validity.patternMismatch && c.title ? c.title : c.validationMessage}`;
          a.onclick = (ev) => (
            ev.preventDefault(),
            c.closest('details')?.setAttribute('open', ''),
            c.focus()
          );
          const li = document.createElement('li');
          li.append(a);
          return li;
        }),
      );
      box.hidden = false;
      box.focus();
      return;
    }
    box.hidden = true;
    if (form.hasAttribute('data-preview')) {
      // A preview is not connected to the mail handler: never post, say so plainly.
      e.preventDefault();
      const n = document.getElementById('enquiry-preview-note');
      n.hidden = false;
      n.focus();
      return;
    }
    form.dataset.sending = '1';
    btn.setAttribute('aria-disabled', 'true');
    btn.textContent = 'Sending…';
    form.setAttribute('aria-busy', 'true');
  });
})();
