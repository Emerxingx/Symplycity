// SC-FORM-14C: every public enquiry notification has ONE trusted server-side recipient, info@emerxing.com. This is a
// static contract on the handler source (PHP is not installed in this environment, so nothing here sends or runs mail):
// it proves what the CODE does, not that hosting mail transport works or that an inbox received anything.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const lib = readFileSync('public/api/_lead_lib.php', 'utf8');
const lead = readFileSync('public/api/lead.php', 'utf8');
const enquiry = readFileSync('public/api/enquiry.php', 'utf8');
const fn = (src: string, name: string) => {
  const i = src.indexOf(`function ${name}(`);
  expect(i, name).toBeGreaterThan(-1);
  return src.slice(i, src.indexOf('\n}\n', i) + 3);
};

describe('SC-FORM-14C recipient contract', () => {
  it('the head-office address is a constant and lead_hq ignores the route table', () => {
    expect(lib).toMatch(/const LEAD_HQ_EMAIL = 'info@emerxing\.com';/);
    expect(fn(lib, 'lead_hq')).toMatch(/return LEAD_HQ_EMAIL;/);
    expect(fn(lib, 'lead_hq')).not.toMatch(/\$routes\[/);
  });
  it('lead_mail sends to the head-office address only: no publisher recipient, Cc or Bcc, no request-controlled address', () => {
    const m = fn(lib, 'lead_mail');
    expect(m).toMatch(/\$to = \$hq;/);
    expect(m).not.toMatch(/\$route\['email'\]/);
    expect(m).not.toMatch(/'Cc'|'Bcc'|Cc:|Bcc:/);
    expect(m).not.toMatch(/\$clean\['email'\](?!\))[^\n]*\$to|\$to[^\n]*\$clean/);
    expect(m).not.toMatch(/Marketing consent/);
  });
  it('lead.php passes the head-office address and uses the returned recipient only', () => {
    expect(lead).toMatch(/lead_mail\(.*lead_hq\(\$routes\)\)/);
    expect(lead).not.toMatch(/\$route\['email'\]|\$_POST\['(to|cc|bcc|recipient|email_to)'\]/);
  });
  it('the contact and publisher enquiry handler mails the same constant, never a request value', () => {
    expect(enquiry).toMatch(/const ENQ_HQ_EMAIL = 'info@emerxing\.com';/);
    // Delivery goes through enq_deliver, which takes no recipient argument and always mails the constant (SC-CONTACT-37 MAIL).
    expect(enquiry).toMatch(/mail\(ENQ_HQ_EMAIL,/);
    expect(enquiry).not.toMatch(/function enq_deliver\([^)]*\$to/);
    expect(enquiry).not.toMatch(/mail\(\$/);
  });
  it('a stored lead whose mail failed still gets the thanks page, and nothing is stored AND unmailed only on the send-error path (so receipt copy must not claim delivery)', () => {
    expect(lead).toMatch(
      /if \(!\$sent\) \{[\s\S]*?if \(!\$stored\) \{[\s\S]*?errors=send[\s\S]*?\}\s*\}\s*if \(\$stored\) \{\s*lead_stored\(lead_thanks_path\(\$route\)[^;]*;\s*\}\s*lead_redirect\(lead_thanks_path\(\$route\)\);/,
    );
  });
  it('no marketing permission is stored for a lead', () => {
    expect(fn(lib, 'lead_record')).toMatch(/unset\([^)]*'consent'[^)]*'consent_v'/);
  });
});
