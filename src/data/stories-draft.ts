// Stories index data for the development draft (SC-EDITORIAL-02). Everything here comes from the verified homepage
// story list (src/content/home/home.json): a real edition headline, its source edition and edition month. Nothing is
// invented. What does not exist yet is marked `pending` so a template can show the slot honestly: bylines, publish
// days, credited photographers and approved photographs for the stock-preview stories.
import { home } from '../lib/home';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const monthLabel = (ym: string): string => {
  const [y, m] = ym.split('-');
  return `${MONTHS[Number(m) - 1] ?? ''} ${y}`;
};

/** Photographs we own and may show (docs/media/register.csv, source "owned"). Attribution is as the register states it. */
const OWNED_CREDIT = 'SymplyCity and EmerXing Media (photographer to be confirmed)';
const OWNED_PLACE: Record<string, string> = {
  'original-photos/kanaka-creek-wetland.jpg': 'Kanaka Creek',
  'original-photos/fraser-river-boats-bridge.jpg': 'Fraser River waterfront',
};

export interface DraftStory {
  headline: string;
  topic: string;
  /** Place the story is about, only where the register or headline states it. */
  place: string | undefined;
  source: string;
  edition: string;
  href: string;
  /** Present only for a photograph we own; stock-preview photographs are never used here. */
  photo: { src: string; alt: string; credit: string } | undefined;
}

export const draftStories: DraftStory[] = home.stories.map((s) => {
  const owned = s.image.src.startsWith('original-photos/');
  return {
    headline: s.headline,
    topic: s.category,
    place: owned ? OWNED_PLACE[s.image.src] : undefined,
    source: s.source,
    edition: monthLabel(s.month),
    href: s.href,
    photo: owned ? { src: s.image.src, alt: s.image.alt, credit: OWNED_CREDIT } : undefined,
  };
});

export const leadStory = draftStories[0]!;
export const supportingStories = draftStories.slice(1, 3);
export const moreStories = draftStories.slice(3);

/** Two layout samples for the article proof. Layout text only: no person, business, quote or fact. */
export const SAMPLES = [
  {
    slug: 'dev-layout-sample',
    photo: draftStories[0]!.photo!,
    next: 'dev-layout-sample-2',
  },
  {
    slug: 'dev-layout-sample-2',
    photo: draftStories[1]!.photo!,
    next: 'dev-layout-sample',
  },
] as const;
