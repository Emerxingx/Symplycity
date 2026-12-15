// Markdown in rich-text and FAQ blocks, rendered at build time with Astro's own Markdown processor
// (a dependency of astro, so nothing new is installed). The block schema already refuses raw HTML and
// h1/h2; this also refuses any link that leaves the site (outside URLs go through a link block target
// and the register, G7) and any tag or attribute outside the Markdown allowlist below, so the HTML that
// Markdown.astro inserts can only be plain Markdown output. A failure names the file and block.
import { createSatteriMarkdownProcessor } from '@astrojs/markdown-satteri';

let processor: ReturnType<typeof createSatteriMarkdownProcessor> | undefined;

/** Hrefs Markdown may use: site paths and same-page anchors. */
const ALLOWED_HREF = /^(?:\/(?!\/)|#)/;

/** The only elements and attributes Markdown output may contain. */
const ALLOWED: Record<string, readonly string[]> = {
  ...Object.fromEntries(
    ['p', 'ul', 'li', 'em', 'strong', 'code', 'pre', 'blockquote', 'hr', 'br', 'del'].map((t) => [
      t,
      [],
    ]),
  ),
  ...Object.fromEntries(['h3', 'h4', 'h5', 'h6'].map((t) => [t, ['id']])),
  ol: ['start'],
  a: ['href'],
};

/** Tags or attributes in rendered Markdown that the allowlist does not permit. */
export function disallowedMarkup(html: string): string[] {
  const found: string[] = [];
  for (const [, name, attrs] of html.matchAll(/<\/?([a-z][a-z0-9]*)\b([^>]*)>/gi)) {
    const allowed = ALLOWED[name!.toLowerCase()];
    if (!allowed) {
      found.push(`<${name}>`);
      continue;
    }
    for (const [, attr] of attrs!.matchAll(
      /\s([^\s=/>]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g,
    )) {
      if (!allowed.includes(attr!.toLowerCase())) found.push(`${attr} on <${name}>`);
    }
  }
  return found;
}

export function unsafeMarkdownLinks(html: string): string[] {
  return [...html.matchAll(/\s(?:href|src)="([^"]*)"/g)]
    .map((m) => m[1]!)
    .filter((href) => !ALLOWED_HREF.test(href));
}

export async function renderMarkdown(source: string, where: string): Promise<string> {
  processor ??= createSatteriMarkdownProcessor();
  const { code } = await (await processor).render(source);
  const bad = unsafeMarkdownLinks(code);
  if (bad.length) {
    throw new Error(
      `${where}: Markdown links must be site paths like /about/ (found ${bad.join(', ')}). Use a link target for outside sites.`,
    );
  }
  const markup = disallowedMarkup(code);
  if (markup.length) {
    throw new Error(
      `${where}: Markdown may not contain HTML or images (found ${markup.join(', ')}). Use blocks for images and layout.`,
    );
  }
  return code;
}
