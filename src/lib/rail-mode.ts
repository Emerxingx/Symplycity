// Presentation of the homepage magazine showcase (owner experiment, Dec 17, 2026). Internal configuration
// only: there is no public control. Three modes share one card (MagazineCard), so switching never needs a
// structural redesign:
//   static   MODE A  the approved static grid (the fallback; never remove).
//   marquee  MODE B  slow, seamless, right-to-left movement (the local preview).
//   carousel MODE C  the interactive horizontal carousel (swipe, arrows, previous/next).
// The marquee is an EXPERIMENT awaiting owner approval, so a production build keeps MODE A. Outside
// production, `?rail=static|marquee|carousel` and `?speed=10|15|25` switch the preview in the browser
// (the markup carries data-rail-preview there); a production page ignores both.
import { devOnly } from './dev-only';

export type RailMode = 'static' | 'marquee' | 'carousel';

/** Marquee speeds in CSS pixels per second. */
export const RAIL_SPEEDS = { 'very-slow': 10, slow: 15, moderate: 25 } as const;
export const RAIL_SPEED: keyof typeof RAIL_SPEEDS = 'slow';

/** The mode a build ships: the marquee for local evaluation, the approved static grid in production. */
export const railMode = (): RailMode => (devOnly() ? 'marquee' : 'static');
