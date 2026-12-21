// Lead form enhancement, D7 rev. max 2 kB: see LeadForm.astro.
(() => {
  const form = document.querySelector('[data-lead-form]');
  if (!form) return;
  const q = new URLSearchParams(location.search);
  const field = (n) => form.elements.namedItem(n);
  const set = (n, v) => {
    const el = field(n);
    if (el instanceof HTMLInputElement) el.value = v;
  };
  set('t', String(Date.now()));
  for (const k of ['source', 'medium', 'campaign', 'content'])
    set(`utm_${k}`, (q.get(`utm_${k}`) ?? '').slice(0, 100));
  const KEEP = ['name', 'business', 'email', 'phone', 'postal', 'city', 'message'];
  form.addEventListener('submit', () => {
    try {
      sessionStorage.setItem(
        'lead-form',
        JSON.stringify(Object.fromEntries(KEEP.map((n) => [n, field(n)?.value ?? '']))),
      );
      // Marks that this tab just sent the form; the thanks page clears the saved values only when it finds it.
      sessionStorage.setItem('lead-form-sent', '1');
    } catch {
      /* off */
    }
  });
  const codes = (q.get('errors') ?? '').split(',').filter((c) => /^[a-z_]+(-[a-z]+)?$/.test(c));
  if (codes.length) {
    // The handler sent the visitor back with errors: nothing was accepted, so the saved values stay for the retry.
    try {
      sessionStorage.removeItem('lead-form-sent');
    } catch {
      /* off */
    }
  }
  if (!codes.length) return;
  try {
    const saved = JSON.parse(sessionStorage.getItem('lead-form') ?? '{}');
    for (const n of KEEP) if (typeof saved[n] === 'string' && field(n)) field(n).value = saved[n];
  } catch {
    /* none */
  }
  const sendError = form.querySelector('#send-error');
  const summary = form.querySelector('#lead-errors');
  const list = summary.querySelector('ul');
  const open = (el) => {
    const d = el.closest('details');
    if (d) d.open = true;
  };
  if (field('message')?.value) open(field('message'));
  const flagged = new Set();
  const flag = (id) => {
    const msg = form.querySelector(`#${id}-error`);
    const input = form.querySelector(`#${id}`);
    if (!msg || !input) return;
    flagged.add(id);
    open(input);
    summary.hidden = false; // a returning error brings the summary back even after it emptied
    msg.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    if (summary.querySelector(`a[href="#${id}"]`)) return;
    const a = document.createElement('a');
    a.href = `#${id}`;
    a.textContent = msg.textContent.trim();
    list.append(document.createElement('li'));
    list.lastChild.append(a);
  };
  for (const id of new Set(codes.map((c) => c.split('-')[0]))) flag(id);
  // Revalidate flagged fields: a corrected value clears only its own error (message, aria-invalid, summary item);
  // leaving a flagged field invalid again restores it. Values, consent and the other errors are untouched.
  const sync = (e, leaving) => {
    const el = e.target;
    if (!flagged.has(el.id)) return;
    if (!el.validity.valid) return leaving ? flag(el.id) : undefined;
    form.querySelector(`#${el.id}-error`).hidden = true;
    el.removeAttribute('aria-invalid');
    summary.querySelector(`a[href="#${el.id}"]`)?.parentNode.remove();
    summary.hidden = !list.children.length;
  };
  form.addEventListener('input', (e) => sync(e, false));
  form.addEventListener('change', (e) => sync(e, false));
  form.addEventListener('focusout', (e) => sync(e, true));
  if (codes.includes('send')) sendError.hidden = false;
  summary.hidden = !list.children.length;
  const t = summary.hidden ? sendError : summary;
  if (!t.hidden) addEventListener('load', () => requestAnimationFrame(() => t.focus()));
})();
