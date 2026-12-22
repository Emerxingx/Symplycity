// SC-BOOK-MEETING-01: the booking action is named exactly "Book a Meeting" everywhere the public sees it.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const files = ['src', 'public']
  .flatMap((d) =>
    readdirSync(d, { recursive: true }).map((f) => `${d}/${String(f).replaceAll('\\', '/')}`),
  )
  .filter((f) => /\.(astro|ts|json|js|md)$/.test(f) && !f.startsWith('src/assets'));

describe('booking label', () => {
  it('never names the booking action "Book a Founding Partner call" (any casing)', () => {
    const hits = files.filter((f) =>
      /book a founding partner (call|meeting)/i.test(readFileSync(f, 'utf8')),
    );
    expect(hits).toEqual([]);
  });
});
