// D22 routing (architect's review): once a city's publisher has a calendar, every Book a call in that
// city's context reaches /<city>/book/: the header and menu, block CTAs (Hero, CtaBand, cards, banners)
// and the city thanks page. Site pages and calendar-less cities keep /book/.
import { describe, expect, it } from 'vitest';
import cityJson from '../../src/content/cities/maple-meadows.json';
import { bookingPath, cities, cityContact, cityForPath } from '../../src/lib/cities';
import { BOOK_HREF, headerBookHref } from '../../src/lib/nav';
import { citySchema } from '../../src/lib/schemas';
import { cityBookPage, DESCRIPTION_MAX, PAGES, TITLE_MAX } from '../../src/lib/seo';
import { targetHref } from '../../src/lib/targets';

const withCalendar = citySchema.parse({
  ...cityJson,
  status: 'selling',
  publisher: {
    display_name: 'Test Publisher Media',
    lead_email: 'ads@test-publisher.example',
    booking_url: 'https://calendly.com/test-publisher/intro',
  },
});
const fixture = [withCalendar];
const cityBook = '/maple-meadows/book/';
const blockCta = (path: string, list = fixture) =>
  targetHref({ kind: 'book' }, [], cityForPath(path, list));

describe('Book a call with a publisher calendar (D22)', () => {
  it('the header and menu use the city booking page in city context only', () => {
    for (const path of ['/', '/maple-meadows/', '/maple-meadows/advertise/', '/albion-life/'])
      expect(headerBookHref(path, fixture), path).toBe(cityBook);
    for (const path of ['/advertise/', '/about/', '/contact/', '/book/'])
      expect(headerBookHref(path, fixture), path).toBe(BOOK_HREF);
  });

  it('a block CTA (CtaBand, Hero) on a city page reaches the city booking page', () => {
    expect(blockCta('/maple-meadows/advertise/')).toBe(cityBook);
    expect(blockCta('/maple-meadows/some-cms-page/')).toBe(cityBook);
    expect(blockCta('/advertise/')).toBe(BOOK_HREF);
    expect(blockCta('/about/')).toBe(BOOK_HREF);
  });

  it('the city thanks page books with the city', () => {
    expect(cityContact(withCalendar).bookingUrl).toBe(cityBook);
    expect(bookingPath(withCalendar)).toBe(cityBook);
  });

  it('keeps the city booking title and description within limits, with the v4.1 fallbacks', () => {
    const page = cityBookPage(withCalendar);
    expect(page.title).toBe('Book a Call in Maple Meadows | SymplyCity.com');
    expect(page.description).toContain('Test Publisher Media');
    const long = citySchema.parse({
      ...withCalendar,
      title_name: 'T'.repeat(40),
      publisher: { ...withCalendar.publisher, display_name: 'P'.repeat(80) },
    });
    const fallback = cityBookPage(long);
    expect(fallback.title).toBe(PAGES.book.title);
    expect(fallback.title.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(fallback.description).toMatch(
      /^Book a Founding Partner call with your local SymplyCity/,
    );
    expect(fallback.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it('without a publisher calendar, every source falls back to /book/', () => {
    const mm = cities.find((c) => c.id === 'maple-meadows')!;
    expect(mm.publisher?.booking_url).toBeUndefined();
    expect(headerBookHref('/maple-meadows/')).toBe(BOOK_HREF);
    expect(blockCta('/maple-meadows/advertise/', cities)).toBe(BOOK_HREF);
    expect(cityContact(mm).bookingUrl).toBe(BOOK_HREF);
  });
});
