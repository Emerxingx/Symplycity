// Pages that exist for owner review only (drafts waiting on facts or legal review, portal prototypes).
// They build outside production and never in a production dist: every route using this returns no
// static paths there, and tests/fixtures/urls.json lists them under devOnly so the dist audit fails a
// production build that contains one.
import { deployTarget } from './deploy-target';

export const devOnly = (): boolean => deployTarget() !== 'production';

export const DRAFT_SLUGS = ['advisor-pages', 'become-a-publisher', 'privacy', 'terms'] as const;

export const STORY_CATS = [
  ['people', 'People', 'Local families and neighbours, in their own words.'],
  ['places', 'Places', 'The parks, streets and landmarks that make a community.'],
  ['businesses', 'Businesses', 'The local businesses behind the neighbourhood.'],
] as const;
