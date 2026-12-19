// Whether the enquiry forms (Contact, Become a Publisher) may send (SC-CONTACT-37 MAIL).
// The handler is public/api/enquiry.php. It has never run on a server (no PHP runtime was available), so a production build shows the
// email address instead of the form until ENQUIRY_HANDLER_VERIFIED=yes is set for that build, which is done only after the staging
// test in docs/runbooks/enquiry-handler-staging-test.md passes and an authorised mailbox has received the test message.
// A preview build shows the form but never posts it (see public/js/enquiry-form.js, data-preview), so it can never submit to a PHP
// file that nothing executes.
import { devOnly } from './dev-only';

export const handlerVerified = (): boolean => process.env.ENQUIRY_HANDLER_VERIFIED === 'yes';

export const formAvailable = (): boolean => devOnly() || handlerVerified();
