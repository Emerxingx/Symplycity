// DEV-ONLY placeholder media (supplementary directive §02, §04). Placeholders are abstract art and a
// generated loop, stamped "DEV PLACEHOLDER": they are not approved photography or footage. A production
// build that reaches one fails, so a placeholder can never be published by accident.
import { deployTarget } from './deploy-target';

export const PLACEHOLDER_DIR = 'dev-placeholder/';

/** Call wherever a placeholder is chosen. Throws in a production build. */
export function assertNotPlaceholderInProduction(what: string): void {
  if (deployTarget() === 'production') {
    throw new Error(
      `${what} is a dev placeholder and cannot ship in a production build. Replace it with cleared media (docs/media/REPLACEMENT-REGISTER.md).`,
    );
  }
}

export const isPlaceholder = (src: string): boolean => src.includes(PLACEHOLDER_DIR);
