// FAQ: a link to #question opens that answer on load and when the hash changes, and moves focus to its question unless the visitor already
// put focus somewhere. No storage, no third party. A malformed fragment is ignored.
(function () {
  var open = function () {
    var id;
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    if (!id) return;
    var d = document.getElementById(id);
    if (!d || d.tagName !== 'DETAILS') return;
    d.open = true;
    var s = d.querySelector('summary');
    var a = document.activeElement;
    if (s && (!a || a === document.body || a === document.documentElement)) {
      s.scrollIntoView({ block: 'center' });
      s.focus({ preventScroll: true });
    }
  };
  window.addEventListener('hashchange', open);
  // The browser's own fragment navigation runs after the document loads and can reset focus: apply again once it has finished.
  open();
  if (document.readyState !== 'complete')
    window.addEventListener('load', function () {
      setTimeout(open, 0);
    });
  else setTimeout(open, 0);
})();
