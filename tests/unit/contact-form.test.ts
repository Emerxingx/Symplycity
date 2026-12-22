// The general Contact form (owner, Dec 22, 2026): one form component and one handler with the Advertise form.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import nav from '../../src/data/navigation.json';

const php = readFileSync('public/api/_lead_lib.php', 'utf8');
const form = readFileSync('src/components/advertise/LeadForm.astro', 'utf8');
const pairs = (block: string, re: RegExp) => [...block.matchAll(re)].map((m) => [m[1], m[2]]);

describe('Contact', () => {
  it('has the same subjects in the form and the handler', () => {
    const inPhp = pairs(
      php.match(/CONTACT_TOPICS = \[([\s\S]*?)\];/)![1]!,
      /'(\w+)' => '([^']+)'/g,
    );
    const inForm = pairs(form.match(/const topics = \{([\s\S]*?)\};/)![1]!, /(\w+): '([^']+)'/g);
    expect(inForm.length).toBeGreaterThan(3);
    expect(inPhp).toEqual(inForm);
  });
  it('is a plain link in the top menu, with nothing under it', () => {
    const contact = nav.primary.find((e) => e.label === 'Contact')!;
    expect(contact).toEqual({ label: 'Contact', href: '/contact/', action: true });
  });
});
