// Avi (Dec 16): every "y" of SymplyCity is brand red in headings and logos. brandParts splits a heading's
// text so that only those letters are wrapped (BrandText.astro); every other letter, the text, its
// accessible name and a copy-paste stay as written. "SymplyCity.com" is covered, being the name plus ".com".

export type BrandPart = { text: string; y: boolean };

const NAME = 'SymplyCity';

export function brandParts(text: string): BrandPart[] {
  const parts: BrandPart[] = [];
  const push = (t: string, y = false) => {
    const last = parts[parts.length - 1];
    if (!y && last && !last.y) last.text += t;
    else if (t) parts.push({ text: t, y });
  };
  let rest = text;
  for (let at = rest.indexOf(NAME); at >= 0; at = rest.indexOf(NAME)) {
    push(rest.slice(0, at));
    for (const ch of NAME) push(ch, ch === 'y');
    rest = rest.slice(at + NAME.length);
  }
  push(rest);
  return parts;
}
