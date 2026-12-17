// Hero video (supplementary directive §04). The poster/photo underneath is always the first paint (and
// the LCP). This script only starts the loop when it is welcome: no reduced-motion preference, no
// Save-Data, and the browser actually plays it muted and inline. Otherwise the still stays. A visible
// icon button (named Pause video / Play video) pauses and resumes (WCAG 2.2.2); the choice is not stored.
(function () {
  var root = document.querySelector('[data-hero-video]');
  if (!root) return;
  var video = root.querySelector('video');
  var button = root.querySelector('[data-hero-toggle]');
  if (!video || !button) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var conn = navigator.connection;
  if (reduce.matches || (conn && conn.saveData)) return;

  function setState(playing) {
    button.setAttribute('aria-pressed', playing ? 'false' : 'true');
    button.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    root.classList.toggle('is-playing', playing);
  }

  video.preload = 'auto';
  video.load();
  var started = video.play();
  if (started && started.then) {
    started.then(
      function () {
        button.hidden = false;
        setState(true);
      },
      function () {
        /* autoplay refused: the still stays, no control to show */
      },
    );
  }

  button.addEventListener('click', function () {
    if (video.paused) {
      video.play();
      setState(true);
    } else {
      video.pause();
      setState(false);
    }
  });

  reduce.addEventListener('change', function (e) {
    if (e.matches) {
      video.pause();
      setState(false);
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) video.pause();
    else if (button.getAttribute('aria-pressed') === 'false') video.play();
  });
})();
