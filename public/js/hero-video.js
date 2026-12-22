// Hero video (supplementary directive §04). The poster/photo underneath is always the first paint (and
// the LCP). This script only starts the loop when it is welcome: no reduced-motion preference, no
// Save-Data, and the browser actually plays it muted and inline. Otherwise the still stays. Pause and resume
// are the header's Pause motion / Resume motion utility (nav.js, WCAG 2.2.2); the choice is not stored.
(function () {
  var root = document.querySelector('[data-hero-video]');
  if (!root) return;
  var video = root.querySelector('video');
  if (!video) return;
  var de = document.documentElement;
  var source = function (on) {
    var t = (de.getAttribute('data-motion') || '').split(' ').filter(Boolean);
    t = t.filter(function (x) {
      return x !== 'video';
    });
    if (on) t.push('video');
    if (t.length) de.setAttribute('data-motion', t.join(' '));
    else de.removeAttribute('data-motion');
    document.dispatchEvent(new CustomEvent('sc:motion-source'));
  };
  var userPaused = function () {
    return de.hasAttribute('data-motion-paused');
  };

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var conn = navigator.connection;
  if (reduce.matches || (conn && conn.saveData)) return;

  function setState(playing) {
    root.classList.toggle('is-playing', playing);
  }

  var d = video.dataset;
  if (d.water) {
    /* P05 "By the Water" (SC-LIVE-92): on a tall frame the reading shot keeps the reader in view. */
    var frame = function () {
      var t = video.currentTime;
      var tall = innerWidth / innerHeight < 1.4;
      var position = '';
      if (tall && t >= 14.5 && t < 19.5) {
        position = innerWidth / innerHeight < 0.6 ? '62% 50%' : '74% 50%';
      }
      if (video.style.objectPosition !== position) video.style.objectPosition = position;
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(frame);
    };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(frame);
    else video.addEventListener('timeupdate', frame);
  }

  video.muted = true; // Safari checks the property, not only the attribute, before it allows autoplay
  video.preload = 'auto';
  video.load();
  var play = function () {
    var started = video.play();
    // Autoplay refused, or the tab was left while it loaded: the still stays until it does play.
    if (started && started.catch) started.catch(function () {});
  };
  // Safari on a Mac or iPhone refuses autoplay in Low Power Mode or when its Auto-Play setting is off, but allows a start inside
  // the visitor's own click, tap or key press. So try again when the video is ready, when the page is restored, and on the first one.
  var retry = function () {
    if (video.paused && !document.hidden && !userPaused() && !reduce.matches) play();
  };
  var gestures = ['click', 'touchend', 'keydown'];
  var listen = function (on) {
    gestures.forEach(function (g) {
      document[on ? 'addEventListener' : 'removeEventListener'](g, retry, {
        capture: true,
        passive: true,
      });
    });
  };
  // Every real start shows the video, including one that comes later (a tab opened in the background).
  video.addEventListener('playing', function () {
    listen(false);
    source(true);
    if (userPaused() || reduce.matches) video.pause();
    setState(!video.paused);
  });
  listen(true);
  video.addEventListener('canplay', retry);
  window.addEventListener('pageshow', retry);
  play();

  document.addEventListener('sc:motion', function () {
    if (userPaused() || reduce.matches) video.pause();
    else play();
    setState(!video.paused);
  });

  reduce.addEventListener('change', function (e) {
    if (e.matches) {
      video.pause();
      setState(false);
      source(false);
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) video.pause();
    else if (!userPaused() && !reduce.matches) play();
  });
})();
