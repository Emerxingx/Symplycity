// Launch-time site constants for the holding page. P-05 moves these into
// src/content/settings (Zod-validated) and this module then reads from there.
// Name style is decision 14 (B5, due Mon Dec 21); default "SymplyCity".
export const site = {
  name: 'SymplyCity',
  title: 'SymplyCity : Maple Meadows',
  placeLabel: 'Maple Ridge & Pitt Meadows',
  tagline: 'Your City. Your Community. Your Story.',
  publisherLine: 'A SymplyCity publication by EmerXing Media.',
  contact: {
    email: 'info@emerxing.com',
    phoneDisplay: '778-887-8465',
    phoneHref: 'tel:+17788878465',
  },
  booking: { url: 'https://calendly.com/emerxing' },
} as const;
