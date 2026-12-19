// Masthead hide on scroll down, reveal on scroll up (SC-NAV-43). Without this script the header is simply always visible.
// Accumulated deliberate movement only: 24 px down hides, 12 px up reveals, the top always shows. It never hides while a menu or
// panel is open or focus is inside the header, and it reveals before keyboard focus can enter (Tab) and on focus.
(function () {
  var h = document.querySelector('.site-header');
  if (!h) return;
  var last = window.scrollY;
  var acc = 0;
  var queued = false;
  var until = 0; // movement is deliberate only shortly after input; scroll anchoring from late images is not a reversal
  var up = null; // direction the last input asked for: true up, false down, null unknown (scrollbar, pointer)
  var ty = 0;
  var intent = function (ms, dir) {
    return function (e) {
      until = performance.now() + ms;
      up = dir ? dir(e) : null;
    };
  };
  var show = function () {
    h.removeAttribute('data-hidden');
    acc = 0;
  };
  var busy = function () {
    return (
      h.hasAttribute('data-menu-open') ||
      h.contains(document.activeElement) ||
      h.querySelector('[aria-expanded="true"]')
    );
  };
  var paint = function () {
    queued = false;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var y = Math.max(0, Math.min(window.scrollY, max));
    var d = y - last;
    last = y;
    if (y <= h.offsetHeight || busy()) return show();
    if (d < 0 && (performance.now() > until || up === false)) return;
    acc = d * acc < 0 ? d : acc + d;
    if (acc > 24) h.setAttribute('data-hidden', '');
    else if (acc < -12) show();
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
  var on = function (t, ms, dir) {
    window.addEventListener(t, intent(ms, dir), { passive: true });
  };
  on('wheel', 350, function (e) {
    return e.deltaY < 0;
  });
  on('keydown', 350, function (e) {
    return /^(ArrowUp|PageUp|Home)$/.test(e.key)
      ? true
      : /^(ArrowDown|PageDown|End| )$/.test(e.key)
        ? false
        : null;
  });
  on('touchmove', 350, function (e) {
    var y = e.touches[0].clientY;
    var r = y > ty;
    ty = y;
    return r;
  });
  on('touchstart', 350, function (e) {
    ty = e.touches[0].clientY;
    return null;
  });
  on('touchend', 1200, function () {
    return up;
  });
  on('pointerdown', 350);
  on('pointermove', 350);
  h.addEventListener('focusin', show);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') show();
  });
  var wide = innerWidth;
  window.addEventListener('resize', function () {
    /* A phone's address bar sliding away resizes only the height; that must not re-reveal the bar. A width change (rotation, window) does. */
    if (innerWidth !== wide) show();
    wide = innerWidth;
    last = window.scrollY;
  });
})();
