// FAQ: a link to #question opens that answer on load and when the hash changes, and moves focus to its question. No storage, no third party.
(function () {
  var open = function () {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var d = document.getElementById(id);
    if (!d || d.tagName !== 'DETAILS') return;
    d.open = true;
    var s = d.querySelector('summary');
    if (s) {
      s.scrollIntoView({ block: 'center' });
      s.focus({ preventScroll: true });
    }
  };
  window.addEventListener('hashchange', open);
  open();
})();
