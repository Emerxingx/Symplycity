import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Owner priority (SC-1600-1330): a direct visit to a thanks page must not wipe an unsent draft; the saved values clear only after this tab sent the form.
function run(store: Record<string, string>) {
  const sessionStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  };
  new Function('sessionStorage', readFileSync('public/js/lead-thanks.js', 'utf8'))(sessionStorage);
  return store;
}

describe('lead-thanks.js', () => {
  it('keeps the saved draft on a direct visit', () => {
    expect(run({ 'lead-form': '{"name":"x"}' })).toEqual({ 'lead-form': '{"name":"x"}' });
  });
  it('clears the draft and the marker after this tab sent the form', () => {
    expect(run({ 'lead-form': '{"name":"x"}', 'lead-form-sent': '1' })).toEqual({});
  });
  it('does not throw when storage is off', () => {
    expect(() =>
      new Function('sessionStorage', readFileSync('public/js/lead-thanks.js', 'utf8'))({
        getItem: () => {
          throw new Error('off');
        },
      }),
    ).not.toThrow();
  });
  it('lead-form.js sets the marker on submit and drops it on an error return', () => {
    const src = readFileSync('public/js/lead-form.js', 'utf8');
    expect(src).toContain("sessionStorage.setItem('lead-form-sent', '1')");
    expect(src).toContain("sessionStorage.removeItem('lead-form-sent')");
  });
});
