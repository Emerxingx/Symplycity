// Owner, Dec 22, 2026: a photograph belongs to one page only. Magazine covers and inside pages may appear on several.
import { existsSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import urls from '../fixtures/urls.json' with { type: 'json' };

const names = ['original-photos', 'licensed-photos']
  .map((d) => `src/assets/${d}`)
  .filter((d) => existsSync(d))
  .flatMap((d) => readdirSync(d))
  .map((f) => f.replace(/\.\w+$/, ''));

test('no photograph is used twice, on one page or across pages', async ({ request }) => {
  const seen = new Map<string, string[]>();
  for (const { path } of urls.pages) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    for (const [picture] of (await res.text()).matchAll(/<picture[\s\S]*?<\/picture>/g)) {
      const name = names.find((n) => picture.includes(`/${n}.`));
      if (name) seen.set(name, [...(seen.get(name) ?? []), path]);
    }
  }
  expect(seen.size).toBeGreaterThan(10);
  expect([...seen].filter(([, pages]) => pages.length > 1)).toEqual([]);
});
