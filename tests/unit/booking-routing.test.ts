// D22 routing (architect's review): once a city's publisher has a calendar, every Book a call in that
// city's context reaches /<city>/book/: the header and menu, block CTAs (Hero, CtaBand, cards, banners)
// and the city thanks page. Site pages and calendar-less cities keep /book/.
import { describe, expect, it } from 'vitest';
import cityJson from '../../src/content/cities/maple-meadows.json';
import { bookingPath, cities, cityContact, cityForPath } from '../../src/lib/cities';
import {
  ADVERTISE_HREF,
  BOOK_HREF,
  headerBookHref,
  headerCity,
  navAdvertiseHref,
} from '../../src/lib/nav';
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

describe('two cities (architect, ux-spec 07): the header follows the page city', () => {
  const cityB = citySchema.parse({
    ...withCalendar,
    id: 'city-b',
    title_name: 'City B',
    display_title: 'SymplyCity: City B',
    publisher: { ...withCalendar.publisher, booking_url: 'https://calendly.com/city-b/intro' },
  });
  const two = [withCalendar, cityB];

  it('/city-b/ pages book with city-b and the city line names it', () => {
    for (const path of ['/city-b/', '/city-b/advertise/', '/city-b/advertise/thanks/']) {
      expect(headerBookHref(path, two), path).toBe('/city-b/book/');
      expect(headerCity(path, two), path).toBe('City B');
      expect(blockCta(path, two), path).toBe('/city-b/book/');
    }
  });

  it('the launch city keeps its own pages and the Albion Life archive', () => {
    for (const path of ['/maple-meadows/', '/maple-meadows/advertise/', '/albion-life/']) {
      expect(headerBookHref(path, two), path).toBe(cityBook);
      expect(headerCity(path, two), path).toBe('Maple Meadows');
    }
  });

  it('Home names a city only while exactly one city is launched (P13)', () => {
    expect(headerCity('/', two)).toBeUndefined();
    expect(headerBookHref('/', two)).toBe(BOOK_HREF);
    expect(headerCity('/', fixture)).toBe('Maple Meadows');
    expect(headerBookHref('/', fixture)).toBe(cityBook);
    const planned = citySchema.parse({ ...cityB, status: 'planned' });
    expect(headerCity('/', [withCalendar, planned])).toBe('Maple Meadows');
  });

  it('Advertise in the nav follows the page city where it has a page (D7-03, DEF-ARCH-6)', () => {
    const mm = '/maple-meadows/advertise/';
    for (const path of ['/maple-meadows/', '/maple-meadows/book/', '/albion-life/'])
      expect(navAdvertiseHref(path, two), path).toBe(mm);
    expect(navAdvertiseHref('/', fixture)).toBe(mm);
    expect(navAdvertiseHref('/', two)).toBe(ADVERTISE_HREF);
    for (const path of ['/about/', '/contact/', '/book/', '/advertise/'])
      expect(navAdvertiseHref(path, two), path).toBe(ADVERTISE_HREF);
    // City B has no Advertise page of its own yet: /advertise/ finds it, never a dead link.
    expect(navAdvertiseHref('/city-b/', two)).toBe(ADVERTISE_HREF);
  });

  it('site pages keep /book/ and no city line', () => {
    for (const path of ['/advertise/', '/about/', '/contact/', '/book/']) {
      expect(headerBookHref(path, two), path).toBe(BOOK_HREF);
      expect(headerCity(path, two), path).toBeUndefined();
    }
  });
});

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
    expect(page.title).toBe('Book a Meeting in Maple Meadows | SymplyCity.com');
    expect(page.description).toContain('Maple Meadows');
    // No publisher is named before the portals launch (Avi, Dec 18).
    expect(page.description).not.toContain('Test Publisher Media');
    const long = citySchema.parse({
      ...withCalendar,
      title_name: 'T'.repeat(40),
      publisher: { ...withCalendar.publisher, display_name: 'P'.repeat(80) },
    });
    const fallback = cityBookPage(long);
    expect(fallback.title).toBe(PAGES.book.title);
    expect(fallback.title.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(fallback.description).not.toContain('PPPP');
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
