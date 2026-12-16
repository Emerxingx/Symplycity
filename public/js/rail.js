// Magazine rail (supplementary directive §05): native horizontal scrolling with scroll-snap (touch
// swipe, trackpad, wheel), plus previous/next buttons, arrow keys on the focused list, and an optional
// automatic drift that only runs with enough issues, no reduced-motion preference and a Pause button.
(function () {
  document.querySelectorAll('[data-rail]').forEach(function (rail) {
    var track = rail.querySelector('[data-rail-track]');
    // The controls sit in the section header, above the rail element.
    var scope = rail.closest('section') || rail;
    var prev = scope.querySelector('[data-rail-prev]');
    var next = scope.querySelector('[data-rail-next]');
    var auto = scope.querySelector('[data-rail-auto]');
    if (!track) return;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var step = function () {
      var item = track.querySelector('li');
      return item ? item.getBoundingClientRect().width + 16 : 300;
    };
    var behavior = function () {
      return reduce.matches ? 'auto' : 'smooth';
    };
    var move = function (dir) {
      track.scrollBy({ left: dir * step(), behavior: behavior() });
    };
    var update = function () {
      var max = track.scrollWidth - track.clientWidth;
      var scrolls = max > 4;
      rail.classList.toggle('is-scrollable', scrolls);
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max - 2;
    };
    if (prev)
      prev.addEventListener('click', function () {
        move(-1);
      });
    if (next)
      next.addEventListener('click', function () {
        move(1);
      });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') {
        move(1);
        e.preventDefault();
      } else if (e.key === 'ArrowLeft') {
        move(-1);
        e.preventDefault();
      }
    });
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    // Automatic movement: only when the server marked the rail (6+ issues) and motion is welcome.
    if (auto && rail.hasAttribute('data-rail-drift') && !reduce.matches) {
      var timer = null;
      var running = false;
      var tick = function () {
        var max = track.scrollWidth - track.clientWidth;
        if (track.scrollLeft >= max - 2) track.scrollTo({ left: 0, behavior: 'smooth' });
        else move(1);
      };
      var setRun = function (on) {
        running = on;
        auto.setAttribute('aria-pressed', on ? 'false' : 'true');
        auto.textContent = on ? 'Pause scrolling' : 'Resume scrolling';
        if (timer) clearInterval(timer);
        timer = on ? setInterval(tick, 4000) : null;
      };
      auto.hidden = false;
      auto.addEventListener('click', function () {
        setRun(!running);
      });
      // Never move under the pointer or the keyboard.
      rail.addEventListener('mouseenter', function () {
        if (running) setRun(false);
      });
      rail.addEventListener('focusin', function () {
        if (running) setRun(false);
      });
      setRun(true);
    }
  });
})();
