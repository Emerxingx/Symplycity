import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// SC-1600-1358: a thanks page may drop the saved form values ONLY when the handler confirmed it STORED this tab's own submission. The form sends a random
// token ("sub"); lead.php echoes it in the lead_ok cookie only on the stored path; lead-thanks.js clears only when the cookie token equals the token this
// tab kept. Unrelated drafts, other tabs, failed or throttled requests, and made-up cookies never clear anything.
const TOKEN = 'a1b2c3d4e5f60718293a4b5c';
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
  it('keeps an unrelated draft on a direct visit', () => {
    expect(run({ ...DRAFT }, '').store).toEqual(DRAFT);
  });
  it('keeps an unrelated draft when a shared constant lead_ok=1 cookie exists', () => {
    expect(run({ ...DRAFT }, 'lead_ok=1').store).toEqual(DRAFT);
  });
  it('keeps a draft when the cookie token belongs to another tab or submission', () => {
    const mine = { ...DRAFT, 'lead-form-sub': TOKEN };
    expect(run({ ...mine }, 'lead_ok=ffffffffffffffffffffffff').store).toEqual(mine);
  });
  it('keeps the draft after a failed request (token kept, no cookie from the handler)', () => {
    const mine = { ...DRAFT, 'lead-form-sub': TOKEN };
    expect(run({ ...mine }, 'theme=dark').store).toEqual(mine);
  });
  it('keeps the draft when throttled (the handler sets no cookie for throttled requests)', () => {
    const mine = { ...DRAFT, 'lead-form-sub': TOKEN };
    expect(run({ ...mine }, '').store).toEqual(mine);
  });
  it('ignores a stale legacy marker', () => {
    const s = { ...DRAFT, 'lead-form-sent': '1' };
    expect(run({ ...s }, 'lead_ok=1').store).toEqual(s);
  });
  it('clears the draft, the token and the cookie when the cookie echoes this tab’s token', () => {
    const r = run({ ...DRAFT, 'lead-form-sub': TOKEN }, `a=1; lead_ok=${TOKEN}`);
    expect(r.store).toEqual({});
    expect(r.cookie).toContain('lead_ok=; Max-Age=0');
  });
  it('does not throw when storage is off', () => {
    expect(() =>
      new Function('sessionStorage', 'document', readFileSync('public/js/lead-thanks.js', 'utf8'))(
        {
          getItem: () => {
            throw new Error('off');
          },
        },
        { cookie: `lead_ok=${TOKEN}` },
      ),
    ).not.toThrow();
  });
});

describe('lead.php and the form (source checks; PHP is not installed to run them)', () => {
  const php = readFileSync('public/api/lead.php', 'utf8');
  const lib = readFileSync('public/api/_lead_lib.php', 'utf8');
  it('the cookie carries the submission token, never a constant, and only on the stored path', () => {
    expect(php).toContain("setcookie('lead_ok', $token");
    expect(php).not.toContain("setcookie('lead_ok', '1'");
    expect(php).toContain("'samesite' => 'Lax'");
    expect(php).toMatch(/if \(\$stored\) \{\s*lead_stored\(/);
    expect(php.match(/lead_stored\(/g)?.length).toBe(2); // definition + the one stored call
  });
  it('throttled or duplicate, honeypot and validation answers never set the cookie', () => {
    expect(php).toMatch(/lead_throttled\([^)]*\)\) \{\s*lead_redirect\(/);
    expect(php).toMatch(/company_website[\s\S]{0,200}lead_redirect\('\/advertise\/thanks\/'\)/);
    expect(php).toMatch(/\$errors\) \{[\s\S]{0,300}lead_redirect\(\$back \. '\?errors='/);
  });
  it('the token is validated as 16 to 32 hex characters and the field is allowed', () => {
    expect(lib).toContain("preg_match('/^[a-f0-9]{16,32}$/', $raw) === 1");
    expect(lib).toContain("'sub' => [40, false]");
  });
  it('the form generates a random token per submit and posts it', () => {
    const js = readFileSync('public/js/lead-form.js', 'utf8');
    expect(js).toContain('crypto.getRandomValues');
    expect(js).toContain("set('sub', sub)");
    expect(readFileSync('src/components/advertise/LeadForm.astro', 'utf8')).toContain('name="sub"');
    expect(js).not.toContain('lead-form-sent');
  });
});
