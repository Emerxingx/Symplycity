// DEV-ONLY placeholder media (supplementary directive §02, §04). Placeholders are abstract art and a
// generated loop, stamped "DEV PLACEHOLDER": they are not approved photography or footage. A production
// build that reaches one fails, so a placeholder can never be published by accident.
import { deployTarget } from './deploy-target';

export const PLACEHOLDER_DIR = 'dev-placeholder/';

/** Call wherever a placeholder is chosen. Throws in a production build. */
export function assertNotPlaceholderInProduction(what: string): void {
  if (deployTarget() === 'production') {
    throw new Error(
      `${what} is a placeholder or unapproved preview asset and cannot ship in a production build. Replace or approve it (docs/media/REPLACEMENT-REGISTER.md).`,
    );
  }
}

/** Licensed third-party media used for previews (owner directive, Dec 16): real pictures, not yet
 *  approved for production, so they block a production build exactly like the drawn placeholders. */
export const PREVIEW_STOCK_DIR = 'stock-preview/';

/** Media that may not ship: drawn placeholders and unapproved preview stock. */
export const isPlaceholder = (src: string): boolean =>
  src.includes(PLACEHOLDER_DIR) || src.includes(PREVIEW_STOCK_DIR);
