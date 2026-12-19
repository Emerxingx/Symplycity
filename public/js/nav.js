// Primary navigation dropdowns (owner directive SC-NAV-01). Each dropdown is a native <details>, so it works without JS; this adds:
// one panel open at a time, aria-expanded kept in step on the trigger, Escape closes it and returns focus to the trigger,
// a click outside or focus leaving closes it, and choosing a link inside closes it (same-page fragments). Nothing depends on hover.
// Motion utility (owner directive SC-HOME-10): one "Pause motion / Resume motion" button in the Services panel stops and restarts the
// hero video and the magazine rail together (WCAG 2.2.2). It appears only when a page has motion (hero-video.js and rail.js mark
// <html data-motion> when theirs is running). State lives in <html data-motion-paused> and is announced as a 'sc:motion' event.
(function () {
  var root = document.documentElement;
  var btn = document.querySelector('[data-motion-toggle]');
  if (btn) {
    var item = btn.parentNode;
    var show = function () {
      item.hidden = !root.hasAttribute('data-motion');
    };
    var paint = function () {
      var p = root.hasAttribute('data-motion-paused');
      btn.setAttribute('aria-pressed', p ? 'true' : 'false');
      btn.textContent = p ? 'Resume motion' : 'Pause motion';
    };
    show();
    paint();
    document.addEventListener('sc:motion-source', show);
    btn.addEventListener('click', function () {
      root.toggleAttribute('data-motion-paused');
      paint();
      document.dispatchEvent(new CustomEvent('sc:motion'));
    });
  }
})();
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
(function () {
  // Desktop compact state (SC-UX-23): the sticky masthead tightens after the first screenful of scrolling, with a little hysteresis.
  var h = document.querySelector('.site-header');
  if (!h) return;
  var queued = false;
  var paint = function () {
    queued = false;
    var y = window.scrollY;
    if (y > 64) h.setAttribute('data-compact', '');
    else if (y < 24) h.removeAttribute('data-compact');
  };
  window.addEventListener(
    'scroll',
    function () {
      if (!queued) {
        queued = true;
        requestAnimationFrame(paint);
      }
    },
    { passive: true },
  );
  paint();
})();
