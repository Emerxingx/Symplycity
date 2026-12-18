// D7 lead form enhancement, max 2 kB: see LeadForm.astro.
(() => {
  const form = document.querySelector('[data-lead-form]');
  if (!form) return;
  const $ = (s) => form.querySelector(s);
  const q = new URLSearchParams(location.search);
  const fld = (n) => form.elements.namedItem(n);
  const set = (n, v) => {
    const el = fld(n);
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
        JSON.stringify(Object.fromEntries(KEEP.map((n) => [n, fld(n)?.value ?? '']))),
      );
    } catch {
      /* off */
    }
  });
  const codes = (q.get('errors') ?? '').split(',').filter((c) => /^[a-z_]+(-[a-z]+)?$/.test(c));
  if (!codes.length) return;
  try {
    const saved = JSON.parse(sessionStorage.getItem('lead-form') ?? '{}');
    for (const n of KEEP) if (typeof saved[n] === 'string' && fld(n)) fld(n).value = saved[n];
  } catch {
    /* none */
  }
  const sent = $('#send-error');
  const box = $('#lead-errors');
  const list = box.querySelector('ul');
  for (const id of new Set(codes.map((c) => c.split('-')[0]))) {
    const msg = $(`#${id}-error`);
    const input = $(`#${id}`);
    if (!msg || !input) continue;
    msg.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    const a = document.createElement('a');
    a.href = `#${id}`;
    a.textContent = msg.textContent.trim();
    list.append(document.createElement('li'));
    list.lastChild.append(a);
  }
  if (codes.includes('send')) sent.hidden = false;
  box.hidden = !list.children.length;
  const t = box.hidden ? sent : box;
  const go = () => t.hidden || document.activeElement !== document.body || t.focus();
  for (const e of ['load', 'scroll']) addEventListener(e, go, { once: true });
})();
