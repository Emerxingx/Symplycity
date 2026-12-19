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
  if (d.desktop) {
    /* SC-HERO-42 dev preview: the 30 s cut by default, the old loop with ?hero=classic. */
    if (/[?&]hero=classic/.test(location.search)) {
      var c = root.querySelector('.hv-cut');
      if (c) c.remove();
      video.innerHTML =
        '<source src="' +
        d.cWebm +
        '" type="video/webm"><source src="' +
        d.cMp4 +
        '" type="video/mp4">';
    } else video.src = matchMedia('(max-width: 47.99em)').matches ? d.phone : d.desktop;
  }

  video.preload = 'auto';
  video.load();
  var started = video.play();
  if (started && started.then) {
    started.then(
      function () {
        source(true);
        if (userPaused()) video.pause();
        setState(!userPaused());
      },
      function () {
        /* autoplay refused: the still stays, no control to show */
      },
    );
  }

  document.addEventListener('sc:motion', function () {
    if (userPaused() || reduce.matches) video.pause();
    else video.play();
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
    else if (!userPaused() && !reduce.matches) video.play();
  });
})();
