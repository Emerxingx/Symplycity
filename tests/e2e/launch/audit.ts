// In-page checks for the launch matrix (architect's audit.js, ported; QA owns this code). Every
// function here runs inside the page through page.evaluate, so each is self-contained.
import type { Page } from '@playwright/test';

export interface Audit {
  iw: number;
  sw: number;
  h1n: number;
  over: string[];
  taps: string[];
  contrast: string[];
  clipped: string[];
  fontsLoaded: string[];
  fontsWait: string;
}

/** Overflow, h1 count, tap targets, alpha-blended text contrast, clipped h1-h3, loaded fonts. */
export const audit = (page: Page) =>
  page.evaluate(async (): Promise<Audit> => {
    // WebKit settles document.fonts.ready only once the whole document has loaded, so a row that holds
    // a script back on purpose (book-script-not-ready) never got past it. Wait for whichever comes
    // first: ready, no font face still loading, or 10 s. The fontsLoaded check below still decides.
    const start = performance.now();
    const fontsWait = await Promise.race([
      document.fonts.ready.then(() => 'ready'),
      new Promise<string>((done) => {
        const poll = () =>
          // Not before the page has had 2 s to start its font loads, unless it has fully loaded.
          (document.readyState === 'complete' || performance.now() - start > 2000) &&
          document.fonts.status === 'loaded' &&
          !Array.from(document.fonts).some((f) => f.status === 'loading')
            ? done('no face loading')
            : setTimeout(poll, 100);
        poll();
      }),
      new Promise<string>((done) => setTimeout(() => done('10 s timeout'), 10_000)),
    ]).then((w) => `${w} after ${Math.round(performance.now() - start)} ms`);
    const iw = document.documentElement.clientWidth;
    const vis = (el: Element) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return (
        s.display !== 'none' &&
        s.visibility !== 'hidden' &&
        r.width > 0 &&
        r.height > 0 &&
        !el.closest('[hidden], details:not([open]) > :not(summary)')
      );
    };
    const sel = (el: Element) =>
      el.tagName.toLowerCase() +
      (el.id ? `#${el.id}` : '') +
      (typeof el.className === 'string' && el.className.trim()
        ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}`
        : '');
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? ['0', '0', '0', '0']).map(Number);
    const lum = ([r = 0, g = 0, b = 0]: number[]) => {
      const f = (v: number) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = (el: Element): number[] | null => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        const c = rgb(s.backgroundColor);
        if ((c[3] ?? 1) > 0.5) return c;
        if (s.backgroundImage !== 'none') return null; // over an image: not measurable here
      }
      return [255, 255, 255];
    };
    const all = [...document.body.querySelectorAll('*')];
    // An element past the edge counts only if nothing clips it: one inside an ancestor that clips
    // horizontally (overflow-x hidden or clip) and itself ends inside the viewport, such as the
    // edition ticker's track in .ticker-window, can't be scrolled to (architect, run 49716455884).
    const clippedByAncestor = (el: Element) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ox = getComputedStyle(a).overflowX;
        if ((ox === 'hidden' || ox === 'clip') && a.getBoundingClientRect().right <= iw + 1)
          return true;
      }
      return false;
    };
    const over = all.filter(
      (el) =>
        vis(el) &&
        el.getBoundingClientRect().right > iw + 1 &&
        getComputedStyle(el).position !== 'fixed' &&
        !el.closest('iframe') &&
        !clippedByAncestor(el),
    );
    const taps = [
      ...document.querySelectorAll(
        'a.cta, button, summary, input:not([type=hidden]), select, textarea',
      ),
    ]
      .filter(vis)
      .filter((el) => {
        const t = (el as HTMLInputElement).type;
        return el.getBoundingClientRect().height < 44 && t !== 'checkbox' && t !== 'radio';
      });
    const bad: string[] = [];
    for (const el of all) {
      if (!vis(el) || el.closest('svg')) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
      const s = getComputedStyle(el);
      const bg = bgOf(el);
      if (!bg) continue;
      const fg = rgb(s.color);
      const a = fg[3] ?? 1;
      const mix = fg.slice(0, 3).map((v, i) => v * a + (bg[i] ?? 255) * (1 - a));
      const L1 = lum(mix);
      const L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(s.fontSize);
      const large = size >= 24 || (size >= 18.66 && parseInt(s.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5))
        bad.push(`${sel(el)} ${ratio.toFixed(2)} ${s.color} on rgb(${bg.slice(0, 3).join(',')})`);
    }
    const clipped = [...document.querySelectorAll('h1, h2, h3')]
      .filter(vis)
      .filter((h) => h.scrollWidth > h.clientWidth + 1)
      .map(sel);
    // No callback into the page: with JavaScript off, FontFaceSet.forEach's callback can't run.
    const fonts = new Set<string>(
      Array.from(document.fonts)
        .filter((f) => f.status === 'loaded')
        .map((f) => f.family.replace(/"/g, '')),
    );
    return {
      iw,
      sw: document.documentElement.scrollWidth,
      h1n: document.querySelectorAll('h1').length,
      over: over.slice(0, 4).map(sel),
      taps: taps
        .slice(0, 4)
        .map((t) => `${sel(t)} ${Math.round(t.getBoundingClientRect().height)}`),
      contrast: bad.slice(0, 6),
      clipped,
      fontsLoaded: [...fonts],
      fontsWait,
    };
  });

export interface Role {
  selector?: string;
  font_family_first?: string;
  color?: string;
  background?: string;
  border_color?: string;
  min_height_px?: number;
  font_size?: [number, number, number];
  /** Scope note: a role with `applies` is for pages not built at launch, so it is not checked. */
  applies?: string;
  hover_background?: string;
  hover_color?: string;
}

/**
 * D21 roles (docs/design/d21-expected-values.json): every visible element a role's selector matches
 * is checked for background, colour, border colour, first font family and minimum height; font size
 * only where the viewport is one of viewports_exact or at least the last of them (sizes hold from 1280
 * up). Returns the mismatches, the number of assertions made, and one element per hover role, marked
 * with data-qa-hover so the spec can hover it.
 */
export const checkRoles = (page: Page, roles: Record<string, Role>, sizeIndex: number | null) =>
  page.evaluate(
    ({ roles, sizeIndex }) => {
      const vis = (el: Element) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      };
      const sel = (el: Element) =>
        el.tagName.toLowerCase() +
        (el.id ? `#${el.id}` : '') +
        (typeof el.className === 'string' && el.className.trim()
          ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}`
          : '');
      const bad: string[] = [];
      let checks = 0;
      const hover: string[] = [];
      for (const [name, role] of Object.entries(roles)) {
        if (!role.selector || role.applies) continue;
        const els = [...document.querySelectorAll(role.selector)].filter(vis);
        for (const el of els) {
          const s = getComputedStyle(el);
          const want: [string, string | undefined, string][] = [
            ['background', role.background, s.backgroundColor],
            ['color', role.color, s.color],
            ['border_color', role.border_color, s.borderTopColor],
            [
              'font_family_first',
              role.font_family_first,
              (s.fontFamily.split(',')[0] ?? '').replace(/["']/g, '').trim(),
            ],
          ];
          // A field in its error state (aria-invalid) has the error border, not the role's.
          const invalid = el.getAttribute('aria-invalid') === 'true';
          for (const [k, exp, got] of want) {
            if (exp === undefined || (invalid && k === 'border_color')) continue;
            checks++;
            if (got !== exp) bad.push(`${name} ${sel(el)} ${k} ${got} (want ${exp})`);
          }
          if (role.min_height_px !== undefined) {
            checks++;
            const h = el.getBoundingClientRect().height;
            if (h < role.min_height_px - 0.5)
              bad.push(`${name} ${sel(el)} height ${h.toFixed(1)} (want >= ${role.min_height_px})`);
          }
          if (role.font_size && sizeIndex !== null) {
            checks++;
            const px = parseFloat(s.fontSize);
            const exp = role.font_size[sizeIndex] ?? NaN;
            if (!(Math.abs(px - exp) <= 0.5))
              bad.push(`${name} ${sel(el)} font-size ${px} (want ${exp})`);
          }
        }
        if ((role.hover_background || role.hover_color) && els[0]) {
          els[0].setAttribute('data-qa-hover', name);
          hover.push(name);
        }
      }
      return { bad, checks, hover };
    },
    { roles, sizeIndex },
  );

/** The computed background and colour of the element marked for a hover role. */
export const hoverState = (page: Page, name: string) =>
  page.locator(`[data-qa-hover="${name}"]`).evaluate((el) => {
    const s = getComputedStyle(el);
    return { background: s.backgroundColor, color: s.color };
  });
