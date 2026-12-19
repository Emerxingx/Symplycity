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
  var intent = function (ms) {
    return function () {
      until = performance.now() + ms;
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
    if (d < 0 && performance.now() > until) return;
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
  ['wheel', 'touchmove', 'keydown', 'pointerdown', 'pointermove'].forEach(function (t) {
    window.addEventListener(t, intent(350), { passive: true });
  });
  window.addEventListener('touchend', intent(1200), { passive: true });
  h.addEventListener('focusin', show);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') show();
  });
  window.addEventListener('resize', show);
})();
