// Avi (Dec 16): every "y" of SymplyCity is brand red in headings and logos. brandParts splits a heading's
// text so that only those letters are wrapped (BrandText.astro); every other letter, the text, its
// accessible name and a copy-paste stay as written. "SymplyCity" is covered, being the name plus ".com".

export type BrandPart = { text: string; y: boolean };

const NAME = 'SymplyCity';

/** firstOnly: the SC-IDENTITY-01-A signature, in which only the first lowercase y of the name is accented (the lockup). */
export function brandParts(text: string, firstOnly = false): BrandPart[] {
  const parts: BrandPart[] = [];
  const push = (t: string, y = false) => {
    const last = parts[parts.length - 1];
    if (!y && last && !last.y) last.text += t;
    else if (t) parts.push({ text: t, y });
  };
  let rest = text;
  for (let at = rest.indexOf(NAME); at >= 0; at = rest.indexOf(NAME)) {
    push(rest.slice(0, at));
    let accented = false;
    for (const ch of NAME) {
      const y = ch === 'y' && !(firstOnly && accented);
      if (y) accented = true;
      push(ch, y);
    }
    rest = rest.slice(at + NAME.length);
  }
  push(rest);
  return parts;
}

const Y_SPAN = 'S<span class="brand-y">y</span>mplyCity';

/**
 * SC-BRAND-Y-AGENT-01: accent the first y of every SymplyCity in the text nodes of trusted, already-escaped HTML
 * (Markdown output, FAQ strings). Tags and attribute values are left alone, so a URL or aria-label keeps its spelling.
 * Scoped styles do not reach set:html output, so the colour comes from the global `.brand-y` rule in page.css.
 */
export function brandHtml(html: string): string {
  return html
    .split(/(<[^>]*>)/)
    .map((part) => (part.startsWith('<') ? part : part.split(NAME).join(Y_SPAN)))
    .join('');
}
