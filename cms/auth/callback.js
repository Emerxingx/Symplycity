/* global window, document */
// The popup's half of Sveltia's handshake (Decap/Netlify protocol): announce 'authorizing:github', wait for the opener's
// echo from the exact CMS origin, then post the message the server put in the page, again to that exact origin only.
(function () {
  var ORIGIN = 'https://cms.symplycity.com';
  var el = document.getElementById('sc-auth');
  var message = el && el.getAttribute('data-message');
  var opener = window.opener;
  if (!message || !opener) return;
  window.addEventListener('message', function (event) {
    if (event.origin !== ORIGIN || event.source !== opener || event.data !== 'authorizing:github')
      return;
    opener.postMessage(message, ORIGIN);
    window.close();
  });
  opener.postMessage('authorizing:github', ORIGIN);
})();
