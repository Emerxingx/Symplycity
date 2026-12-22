import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formAvailable, handlerVerified } from '../../src/lib/enquiry-gate';

// SC-CONTACT-37 MAIL. PHP is not installed here, so the handler and the retry script are checked as text and the gate as code. No mail
// is sent and no PHP runs; a real isolated run (transport 'file' and 'fail') is still required on the staging server.
const php = readFileSync('public/api/enquiry.php', 'utf8');
const retry = readFileSync('server/enquiry-retry.php', 'utf8');

describe('delivery states are distinguished', () => {
  it('saved, mail accepted and mail refused go to different pages; thanks only when the mail system accepted it', () => {
    expect(php).toContain("enq_redirect($sent ? '/enquiry/thanks/' : '/enquiry/saved/')");
  });
  it('a stored but unmailed enquiry is queued durably, mode 0600, with the same reference', () => {
    expect(php).toContain('$data/outbox/$id.json');
    expect(php).toContain('chmod("$data/outbox/$id.json", 0600)');
    expect(php).toContain("'Message-ID' => '<' . $id . '@enquiry.symplycity.com>'");
    expect(php).toContain("'Reference: ' . $id");
  });
  it('the saved page says the email to the team did not go out and offers the address', () => {
    const page = readFileSync('src/pages/enquiry/saved/index.astro', 'utf8').replace(/\s+/g, ' ');
    expect(page).toContain('did not go out');
    expect(page).toContain('site.contact.email');
  });
});

describe('isolated test transport', () => {
  it('only the server config can choose it, never the request', () => {
    expect(php).toContain("$config['mail_transport']");
    expect(php).not.toMatch(/\$_(POST|GET|REQUEST)\[['"]mail_transport/);
    expect(php).toContain("$transport === 'fail'");
    expect(php).toContain("$transport === 'file'");
  });
  it('the recipient stays the single fixed address', () => {
    expect(php).toContain("const ENQ_HQ_EMAIL = 'info@emerxing.com'");
    expect(php).toContain('return mail(ENQ_HQ_EMAIL,');
    expect(php).toContain('enq_deliver($transport, $data, $id, mb_encode');
  });
});

describe('retry script (server/enquiry-retry.php)', () => {
  it('lives outside public/, runs from the command line only, and never deletes a message', () => {
    expect(existsSync('public/api/enquiry-retry.php')).toBe(false);
    expect(retry).toContain("PHP_SAPI !== 'cli'");
    expect(retry).not.toMatch(/\bunlink\(/);
  });
  it('mails only the fixed constant, never a value read from the queue file', () => {
    expect(retry).toContain("const ENQ_HQ_EMAIL = 'info@emerxing.com'");
    expect(retry).toContain('mail(ENQ_HQ_EMAIL, ');
    expect(retry).not.toContain("$job['to']");
  });
  it('marks a delivered message so it is never sent twice, and keeps exhausted ones for a person', () => {
    expect(retry).toContain('rename($file, "$data/outbox/$id.sent")');
    expect(retry).toContain('$id.failed');
    expect(retry).toContain('ENQ_MAX_ATTEMPTS');
  });
});

describe('the form gate', () => {
  it('a production build shows the email address, not the form, unless the handler is marked verified', () => {
    const was = process.env.ENQUIRY_HANDLER_VERIFIED;
    delete process.env.ENQUIRY_HANDLER_VERIFIED;
    expect(handlerVerified()).toBe(false);
    process.env.ENQUIRY_HANDLER_VERIFIED = 'yes';
    expect(handlerVerified()).toBe(true);
    expect(formAvailable()).toBe(true);
    if (was === undefined) delete process.env.ENQUIRY_HANDLER_VERIFIED;
    else process.env.ENQUIRY_HANDLER_VERIFIED = was;
  });
  it('an unverified preview form never posts to the PHP file', () => {
    const form = readFileSync('src/components/page/EnquiryForm.astro', 'utf8');
    expect(form).toContain("action={handlerVerified() ? '/api/enquiry.php' : returnPath}");
    const js = readFileSync('public/js/enquiry-form.js', 'utf8');
    expect(js).toContain("form.hasAttribute('data-preview')");
  });
});
