// Phone mask (SC-FORM-15): the empty field shows (___) ___-____ and typed, pasted or autofilled North American numbers are
// formatted as (604) 555-0100. A leading 1 or +1 is dropped (an area code never starts with 1). A number that starts with +
// and another country code, or that has more than ten digits, is left exactly as entered: nothing is truncated silently, the
// field's own pattern and the server decide. Without this script the plain field and the server's checks still work.
(() => {
  const digitsOf = (s) => {
    const d = s.replace(/\D/g, '');
    return d[0] === '1' ? d.slice(1) : d;
  };
  const format = (d) =>
    d.length === 0
      ? ''
      : d.length <= 3
        ? `(${d}`
        : d.length <= 6
          ? `(${d.slice(0, 3)}) ${d.slice(3)}`
          : `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  const apply = (el, mode) => {
    const raw = el.value;
    if (/^\s*\+\s*[02-9]/.test(raw)) return; // another country: as typed
    const caret = el.selectionStart ?? raw.length;
    const atEnd = caret >= raw.length;
    let d = digitsOf(raw);
    if (d.length > 10) return; // never cut digits
    let before = digitsOf(raw.slice(0, caret)).length;
    let out = format(d);
    if (mode && out === el.dataset.last) {
      // The browser only removed a bracket, space or hyphen the mask puts straight back: Backspace takes the digit before the
      // caret, forward Delete the digit after it, so deleting always makes progress and the caret keeps its place.
      if (mode === 'back' && before > 0) {
        d = d.slice(0, before - 1) + d.slice(before);
        before -= 1;
      } else if (mode === 'fwd' && before < d.length) {
        d = d.slice(0, before) + d.slice(before + 1);
      }
      out = format(d);
    }
    el.dataset.last = out;
    if (out === raw) return;
    el.value = out;
    let pos = out.length;
    if (!atEnd) {
      let seen = 0;
      pos = 0;
      while (pos < out.length && seen < before) if (/\d/.test(out[pos++])) seen++;
    }
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      /* not supported */
    }
  };
  const isTel = (el) => el instanceof HTMLInputElement && el.type === 'tel';
  document.addEventListener('input', (e) => {
    if (isTel(e.target))
      apply(
        e.target,
        e.inputType === 'deleteContentBackward'
          ? 'back'
          : e.inputType === 'deleteContentForward'
            ? 'fwd'
            : null,
      );
  });
  for (const ev of ['change', 'focusout'])
    document.addEventListener(ev, (e) => {
      if (isTel(e.target)) apply(e.target, null);
    });
  for (const el of document.querySelectorAll('input[type=tel]')) if (el.value) apply(el, null);
})();
