// Presentation of the homepage magazine showcase (owner experiment, Dec 17, 2026). Internal configuration
// only: there is no public control. Three modes share one card (MagazineCard), so switching never needs a
// structural redesign:
//   static   MODE A  the approved static grid (the fallback; never remove).
//   marquee  MODE B  slow, seamless, right-to-left movement (the local preview).
//   carousel MODE C  the interactive horizontal carousel (swipe, arrows, previous/next).
// The owner APPROVED the marquee for production (Dec 17, 2026); MODE A stays as the reversible fallback:
// change RAIL_DEFAULT below. Outside production, `?rail=static|marquee|carousel` and `?speed=10|15|25`
// switch the preview in the browser (the markup carries data-rail-preview there); production ignores both.
export type RailMode = 'static' | 'marquee' | 'carousel';

/** Marquee speeds in CSS pixels per second. */
export const RAIL_SPEEDS = { 'very-slow': 10, slow: 15, moderate: 25 } as const;
export const RAIL_SPEED: keyof typeof RAIL_SPEEDS = 'slow';

/** The mode every build ships. Set to 'static' to fall back to the approved grid. */
export const RAIL_DEFAULT: RailMode = 'marquee';
export const railMode = (): RailMode => RAIL_DEFAULT;

/** Which editions the /magazines/ rail shows (SC-CLOSE-01).
 *  preview  every edition in src/content/home/home.json, including preview-only covers (the owner's local review).
 *  release  only editions whose cover is cleared (not a placeholder, stock-preview or magazine-preview asset) or that have no cover:
 *           today the two 2027 promo covers (Maple Meadows, Langley). Production builds are always release; elsewhere set RAIL_VIEW=release
 *           to build the candidate output. The preview inventory stays in home.json untouched. */
export type RailView = 'preview' | 'release';
export const railView = (env: Record<string, string | undefined> = process.env): RailView =>
  env['DEPLOY_TARGET'] === 'production' ||
  env['CONTEXT'] === 'production' ||
  env['RAIL_VIEW'] === 'release'
    ? 'release'
    : 'preview';
