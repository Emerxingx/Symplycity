// Albion Life, the magazine EmerXing Media published before SymplyCity: Maple Meadows. Summaries
// and topics are written from the printed editions; no figures, quotes, advertisers or living
// people are named (releases and permissions are pending, handoff Appendix B #9). When the
// Edition collection arrives (R2), this moves to content.
export interface PastEdition {
  /** YYYY-MM of the cover month. */
  month: string;
  name: string;
  summary: string;
  topics: string[];
}

export const ALBION_LIFE = {
  name: 'Albion Life',
  publisher: 'EmerXing Media',
  area: 'the Albion and Kanaka Creek neighbourhoods of Maple Ridge, BC',
  editions: [
    {
      month: '2026-11',
      name: 'Albion Life, November 2026 edition',
      summary:
        "The November issue put the volunteers of the Bell-Irving Hatchery on the cover and followed one season of salmon on Kanaka Creek, from the fish fence to the hatchery and back to sea. It continued the Albion and Kanaka history series with a Japanese Canadian family who farmed Albion land until 1942, and the park that now carries their name. Around them: the neighbourhood's busy run from Halloween to Diwali to the holiday markets, and a month of local events.",
      topics: [
        'Cover story: one season at the Bell-Irving Hatchery and the Kanaka Creek fish fence',
        'History: a Japanese Canadian farming family, the loss of their land in 1942 and the park named in their honour',
        'Our neighbourhood: Halloween displays, Diwali shopping and the first holiday markets',
        'Buying a vehicle at year end: rebates, loans, test drives and inspections',
        "What's on: an events calendar for Albion, Kanaka and Maple Ridge, including Remembrance Day",
        'Sports column: Eugenio Monti and fair play at the 1964 Winter Olympics',
        'A puzzle page, the month in the stars and a call for the next family to feature',
        'Sponsored advisor pages, each labelled as sponsored content',
      ],
    },
    {
      month: '2026-10',
      name: 'Albion Life, October 2026 launch edition',
      summary:
        "The October 2026 issue of Albion Life introduced Albion and Kanaka Creek through their history and the people who live there now. Its cover story told how a family market, serving Albion since 1948, grew from a fisherman's catch into a business run by three generations of one family. Alongside it were a guide to shopping local, a checklist for buying a used car and the start of a new sports column.",
      topics: [
        'Cover story: a family-run Albion market and its three generations, in their own words',
        'History: how Kanaka Creek got its name, how East Haney became Albion, and the days of the Albion Ferry',
        'Kanaka Creek Regional Park, from Cliff Falls to the Fraser River',
        'Markets close to home: summer Fridays at the Albion Community Centre and Saturdays at the Haney Farmers Market',
        'Shopping local: what is changing in Albion and why local spending matters',
        'Buying a used car in B.C.: a short checklist',
        "Sports column: the 1983 America's Cup and Canada's part in it",
        'The month in the stars, a call for the next family to feature and labelled sponsored advisor pages',
      ],
    },
  ] satisfies PastEdition[],
} as const;

/** "November 2026" for a YYYY-MM month (no clock read). */
export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${month}-15T12:00:00Z`));
}

const [newest] = ALBION_LIFE.editions;
if (!newest) throw new Error('past-editions: at least one Albion Life edition is required');
/** The newest edition (editions are listed newest first); the site banner names it. */
export const latestEdition: PastEdition = newest;
