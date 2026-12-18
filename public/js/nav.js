// Primary navigation dropdowns (owner directive SC-NAV-01). Each dropdown is a native <details>, so it works without JS; this adds:
// one panel open at a time, aria-expanded kept in step on the trigger, Escape closes it and returns focus to the trigger,
// a click outside or focus leaving closes it, and choosing a link inside closes it (same-page fragments). Nothing depends on hover.
(function () {
  var nav = document.querySelector('.site-header .primary-nav');
  if (!nav) return;
  var all = Array.prototype.slice.call(nav.querySelectorAll('details.pn-dd'));
  var trigger = function (d) {
    return d.querySelector('summary');
  };
  var sync = function (d) {
    trigger(d).setAttribute('aria-expanded', d.open ? 'true' : 'false');
  };
  all.forEach(function (d) {
    sync(d);
    d.addEventListener('toggle', function () {
      if (d.open)
        all.forEach(function (o) {
          if (o !== d && o.open) o.open = false;
        });
      sync(d);
    });
    d.querySelectorAll('.pn-panel a').forEach(function (a) {
      a.addEventListener('click', function () {
        d.open = false;
      });
    });
  });
  var openOne = function () {
    return all.filter(function (d) {
      return d.open;
    })[0];
  };
  document.addEventListener('keydown', function (e) {
    var d = openOne();
    if (e.key === 'Escape' && d) {
      e.preventDefault();
      d.open = false;
      trigger(d).focus();
    }
  });
  document.addEventListener('click', function (e) {
    all.forEach(function (d) {
      if (d.open && !d.contains(e.target)) d.open = false;
    });
  });
  nav.addEventListener('focusout', function (e) {
    var d = openOne();
    if (d && e.relatedTarget && !d.contains(e.relatedTarget)) d.open = false;
  });
})();
