// SC-VISION-27 V1/V3: corporate entities and pages are city-neutral; local records keep their accurate place names.
import { describe, expect, it } from 'vitest';
import { PAGES, organization, periodical, albionLifePeriodical } from '../../src/lib/seo';
import home from '../../src/content/home/home.json';

const LOCAL = /Maple Ridge|Pitt Meadows|Albion|Kanaka/i;

describe('corporate scope', () => {
  it('the Organization carries no geographic scope', () => {
    expect(organization()).not.toHaveProperty('areaServed');
    expect(JSON.stringify(organization())).not.toMatch(LOCAL);
  });
  it('local publications keep their verified coverage', () => {
    expect(JSON.stringify(periodical())).toMatch(/Maple Ridge/);
    expect(JSON.stringify(albionLifePeriodical())).toMatch(/Albion/);
  });
  it('home and About titles, descriptions and the hero are not tied to one city', () => {
    for (const p of [PAGES.home, PAGES.about, PAGES.magazines, PAGES.communities, PAGES.faq])
      expect(`${p.title} ${p.description}`).not.toMatch(LOCAL);
    expect(PAGES.home.title).toBe('SymplyCity | Community Magazines and Local Stories');
    expect(home.hero.heading).toBe('One City. Many Communities. Countless Stories.'); // HOME-V1-10 approved copy
    expect(Object.keys(home.hero)).not.toEqual(expect.arrayContaining(['eyebrow']));
    for (const k of ['eyebrow', 'support', 'cta_primary', 'cta_secondary'])
      expect(home.hero).not.toHaveProperty(k);
  });
});
