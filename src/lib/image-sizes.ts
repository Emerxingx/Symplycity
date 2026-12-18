// `sizes` for images that sit in a layout grid, derived from the CSS rather than guessed, so the browser picks a
// file at least as wide as the slot (D19). Keep these in step with tokens.css (--page-margin, --gutter, --container)
// and page.css (.pg-covers). tests/unit/image-sizes.test.ts recomputes the slot from the same numbers.
//
// Breakpoints and values (rem): width >= 90em: margin 2.5, gutter 2; >= 64em: margin 2.5, gutter 1.5;
// >= 48em: margin 1.5, gutter 1.25; below: margin 1, gutter 1. The page wrap is capped at 87.5rem and its padding is
// inside that cap (border-box), so a slot's width is (min(100vw, 87.5rem) - 2 x margin - gutters) / columns.
// 100vw includes any scrollbar, so the slot is read at most about 1% wide, which only ever picks a larger file.

/** The cover row (.pg-covers): 2 columns below 56em, 4 fluid columns from 56em, each capped at 17.5rem (280 px). */
export const COVER_GRID_SIZES = [
  '(width >= 90em) min(17.5rem, (min(100vw, 87.5rem) - 5rem - 6rem) / 4)', // 3 gutters of 2rem
  '(width >= 64em) min(17.5rem, (min(100vw, 87.5rem) - 5rem - 4.5rem) / 4)', // 3 gutters of 1.5rem
  '(width >= 56em) min(17.5rem, (100vw - 3rem - 3.75rem) / 4)', // margin 1.5rem, 3 gutters of 1.25rem
  '(width >= 48em) min(17.5rem, (100vw - 3rem - 1.25rem) / 2)',
  'min(17.5rem, (100vw - 2rem - 1rem) / 2)',
].join(', ');

/** The same slot in CSS pixels, for tests. `rem` is 16 px. */
export function coverSlotPx(viewportPx: number): number {
  const em = viewportPx / 16;
  const wrap = Math.min(viewportPx, 87.5 * 16);
  const cap = 280;
  if (em >= 90) return Math.min(cap, (wrap - 80 - 96) / 4);
  if (em >= 64) return Math.min(cap, (wrap - 80 - 72) / 4);
  if (em >= 56) return Math.min(cap, (viewportPx - 48 - 60) / 4);
  if (em >= 48) return Math.min(cap, (viewportPx - 48 - 20) / 2);
  return Math.min(cap, (viewportPx - 32 - 16) / 2);
}

/** The six-cover galleries (.pg-covers with a fifth item): 3 columns from 56em, still capped at 17.5rem, 2 columns below (SC-VR-05-SIZES). */
export const COVER_GRID_SIZES_6 = [
  '(width >= 64em) min(17.5rem, (min(100vw, 87.5rem) - 5rem - 4rem) / 3)', // 2 gutters of 2rem
  '(width >= 56em) min(17.5rem, (100vw - 3rem - 4rem) / 3)',
  '(width >= 48em) min(17.5rem, (100vw - 3rem - 1.25rem) / 2)',
  'min(17.5rem, (100vw - 2rem - 1rem) / 2)',
].join(', ');

export function coverSlot6Px(viewportPx: number): number {
  const em = viewportPx / 16;
  const wrap = Math.min(viewportPx, 87.5 * 16);
  if (em >= 64) return Math.min(280, (wrap - 80 - 64) / 3);
  if (em >= 56) return Math.min(280, (viewportPx - 48 - 64) / 3);
  return coverSlotPx(viewportPx);
}
