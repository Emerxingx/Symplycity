// Hero video (supplementary directive §04). The poster/photo underneath is always the first paint (and
// the LCP). This script starts the loop by itself only when it is welcome: no reduced-motion preference, no
// Save-Data, and the browser plays it muted and inline. Otherwise the still stays and a "Play video" button
// appears, so the visitor can always start it (owner, Dec 22). Pause and resume are the header's Pause motion /
// Resume motion utility (nav.js, WCAG 2.2.2); the choice is not stored.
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
  var button = document.querySelector('[data-hero-play]');
  var asked = false; // the visitor pressed Play video: their own choice outranks the device settings
  var stopped = false; // and then Pause video
  var held = function () {
    return stopped || (!asked && (reduce.matches || !!(conn && conn.saveData)));
  };
  var offer = function (on) {
    if (button) button.hidden = !on;
  };

  function setState(playing) {
    root.classList.toggle('is-playing', playing);
    if (!button) return;
    button.textContent = playing ? 'Pause video' : 'Play video';
    button.classList.toggle('is-pause', playing);
    if (playing || asked) button.hidden = !asked; // stays for the visitor who used it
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
  var play = function () {
    var started = video.play();
    // The tab was left while it loaded: the still stays until it does play. Autoplay refused: the button too.
    if (started && started.catch)
      started.catch(function (e) {
        if (e.name === 'NotAllowedError') offer(true);
      });
  };
  // Safari on a Mac or iPhone refuses autoplay in Low Power Mode or when its Auto-Play setting is off, but allows a start inside
  // the visitor's own click, tap or key press. So try again when the video is ready, when the page is restored, and on the first one.
  var retry = function () {
    if (video.paused && !document.hidden && !userPaused() && !held()) play();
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
    if (userPaused() || held()) video.pause();
    setState(!video.paused);
  });
  if (button)
    button.addEventListener('click', function () {
      asked = true;
      stopped = !video.paused;
      if (stopped) {
        video.pause();
        setState(false);
        return;
      }
      video.preload = 'auto';
      if (userPaused()) document.querySelector('[data-motion-toggle]').click();
      else play();
    });
  video.addEventListener('canplay', retry);
  window.addEventListener('pageshow', retry);
  if (held()) offer(true);
  else {
    listen(true);
    video.preload = 'auto';
    video.load();
    play();
  }

  document.addEventListener('sc:motion', function () {
    if (userPaused() || held()) video.pause();
    else play();
    setState(!video.paused);
  });

  reduce.addEventListener('change', function (e) {
    if (e.matches) {
      asked = false;
      video.pause();
      setState(false);
      source(false);
      offer(true);
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) video.pause();
    else if (!userPaused() && !held() && video.preload === 'auto') play();
  });
})();
