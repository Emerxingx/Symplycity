import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// SC-1600-1330 / 1342: a thanks page may drop the saved form values ONLY when the handler confirmed it accepted the lead (cookie lead_ok=1, set by
// public/api/lead.php just before the redirect). A direct visit, a failed send or a stale client flag never clears an unsent draft.
function run(store: Record<string, string>, cookie: string) {
  const doc = { cookie };
  const sessionStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  };
  new Function('sessionStorage', 'document', readFileSync('public/js/lead-thanks.js', 'utf8'))(
    sessionStorage,
    doc,
  );
  return { store, cookie: doc.cookie };
}
const DRAFT = { 'lead-form': '{"name":"x"}' };

describe('lead-thanks.js', () => {
  it('keeps the saved draft on a direct visit (no cookie)', () => {
    expect(run({ ...DRAFT }, '').store).toEqual(DRAFT);
  });
  it('keeps the draft after a failed send followed by a direct visit, even with a stale client flag', () => {
    // network failure: the form saved its values on submit, the handler never answered, so no lead_ok cookie exists
    expect(run({ ...DRAFT, 'lead-form-sent': '1' }, 'theme=dark').store).toEqual({
      ...DRAFT,
      'lead-form-sent': '1',
    });
  });
  it('ignores look-alike cookies', () => {
    expect(run({ ...DRAFT }, 'not_lead_ok=1; lead_ok=0').store).toEqual(DRAFT);
  });
  it('clears the draft and expires the cookie when the handler confirmed acceptance', () => {
    const r = run({ ...DRAFT }, 'a=1; lead_ok=1');
    expect(r.store).toEqual({});
    expect(r.cookie).toContain('lead_ok=; Max-Age=0');
  });
  it('does not throw when storage is off', () => {
    expect(() =>
      new Function('sessionStorage', 'document', readFileSync('public/js/lead-thanks.js', 'utf8'))(
        {
          removeItem: () => {
            throw new Error('off');
          },
        },
        { cookie: 'lead_ok=1' },
      ),
    ).not.toThrow();
  });
  it('the handler sets lead_ok only on accepted paths (source check; PHP is not installed to run it)', () => {
    const php = readFileSync('public/api/lead.php', 'utf8');
    expect(php).toContain("setcookie('lead_ok', '1'");
    expect(php).toContain("'samesite' => 'Lax'");
    // accepted: the duplicate/throttled branch and the final success; never the honeypot or the validation-error redirect
    expect(php).toMatch(/lead_throttled\([^)]*\)\) \{\s*lead_accepted\(/);
    expect(php.trim().endsWith('lead_accepted(lead_thanks_path($route));')).toBe(true);
    expect(php).toMatch(/company_website[\s\S]{0,200}lead_redirect\('\/advertise\/thanks\/'\)/);
    expect(php).toMatch(/\$errors\) \{[\s\S]{0,300}lead_redirect\(\$back \. '\?errors='/);
    expect(php.match(/lead_accepted\(/g)?.length).toBe(3); // definition + two call sites
  });
  it('lead-form.js no longer sets a client-side success marker', () => {
    expect(readFileSync('public/js/lead-form.js', 'utf8')).not.toContain('lead-form-sent');
  });
});
