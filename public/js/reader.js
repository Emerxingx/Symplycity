// Digital reader (see Reader.astro): one page at a time, zoom, thumbnails, fullscreen, swipe, deep
// links (#p=3). Without this script the pages stay a plain scrolling list. No analytics.
(function () {
  var root = document.querySelector('[data-reader]');
  if (!root) return;
  var stage = root.querySelector('[data-rd-stage]');
  var pages = Array.prototype.slice.call(root.querySelectorAll('[data-rd-page]'));
  var tools = root.querySelector('[data-rd-tools]');
  var status = root.querySelector('[data-rd-status]');
  var thumbs = root.querySelector('[data-rd-thumbs-list]');
  var prev = root.querySelector('[data-rd-prev]');
  var next = root.querySelector('[data-rd-next]');
  var zin = root.querySelector('[data-rd-zoom-in]');
  var zout = root.querySelector('[data-rd-zoom-out]');
  var thumbBtn = root.querySelector('[data-rd-thumbs]');
  var fullBtn = root.querySelector('[data-rd-full]');
  var current = 1;
  var zoom = 1;

  root.classList.add('is-enhanced');
  tools.hidden = false;

  function clamp(n) {
    return Math.max(1, Math.min(pages.length, n));
  }
  function show(n, push) {
    current = clamp(n);
    pages.forEach(function (p, i) {
      p.hidden = i !== current - 1;
    });
    status.textContent = 'Page ' + current + ' of ' + pages.length;
    prev.disabled = current === 1;
    next.disabled = current === pages.length;
    if (thumbs)
      Array.prototype.forEach.call(thumbs.querySelectorAll('button'), function (b) {
        b.setAttribute(
          'aria-current',
          Number(b.getAttribute('data-rd-goto')) === current ? 'true' : 'false',
        );
      });
    if (push !== false && history.replaceState) history.replaceState(null, '', '#p=' + current);
    setZoom(1);
    stage.scrollTo({ left: 0, top: 0, behavior: 'auto' });
  }
  function setZoom(z) {
    zoom = Math.max(1, Math.min(3, Math.round(z * 4) / 4));
    root.style.setProperty('--rd-zoom', String(zoom));
    stage.classList.toggle('is-zoomed', zoom > 1);
    zout.disabled = zoom <= 1;
    zin.disabled = zoom >= 3;
  }

  prev.addEventListener('click', function () {
    show(current - 1);
  });
  next.addEventListener('click', function () {
    show(current + 1);
  });
  zin.addEventListener('click', function () {
    setZoom(zoom + 0.5);
  });
  zout.addEventListener('click', function () {
    setZoom(zoom - 0.5);
  });

  thumbBtn.addEventListener('click', function () {
    var open = thumbs.hidden;
    thumbs.hidden = !open;
    thumbBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
  });
  thumbs.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rd-goto]');
    if (b) show(Number(b.getAttribute('data-rd-goto')));
  });

  fullBtn.addEventListener('click', function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (root.requestFullscreen) root.requestFullscreen();
  });
  if (!root.requestFullscreen) fullBtn.hidden = true;
  document.addEventListener('fullscreenchange', function () {
    fullBtn.setAttribute('aria-pressed', document.fullscreenElement ? 'true' : 'false');
    fullBtn.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  });

  stage.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' && zoom === 1) {
      show(current + 1);
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && zoom === 1) {
      show(current - 1);
      e.preventDefault();
    } else if (e.key === '+' || e.key === '=') {
      setZoom(zoom + 0.5);
      e.preventDefault();
    } else if (e.key === '-') {
      setZoom(zoom - 0.5);
      e.preventDefault();
    } else if (e.key === '0') {
      setZoom(1);
      e.preventDefault();
    }
  });

  // Swipe (only unzoomed: zoomed, a drag scrolls the page).
  var sx = null;
  stage.addEventListener('pointerdown', function (e) {
    sx = zoom === 1 && e.pointerType === 'touch' ? e.clientX : null;
  });
  stage.addEventListener('pointerup', function (e) {
    if (sx === null) return;
    var dx = e.clientX - sx;
    sx = null;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
  });

  // In-issue search: go to the next page (after this one, wrapping) whose text has the words.
  var search = root.querySelector('[data-rd-search]');
  if (search) {
    var found = search.querySelector('[data-rd-found]');
    search.hidden = false;
    search.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = search.elements.q.value.trim().toLowerCase();
      if (!q) return;
      var hits = [];
      pages.forEach(function (p, i) {
        if ((p.getAttribute('data-text') || '').toLowerCase().indexOf(q) !== -1) hits.push(i + 1);
      });
      if (!hits.length) {
        found.textContent = 'No pages found';
        return;
      }
      var to =
        hits.filter(function (n) {
          return n > current;
        })[0] || hits[0];
      show(to);
      found.textContent = 'Found on ' + (hits.length === 1 ? 'page ' : 'pages ') + hits.join(', ');
    });
  }

  var m = /#p=(\d+)/.exec(location.hash);
  show(m ? Number(m[1]) : 1, false);
  window.addEventListener('hashchange', function () {
    var h = /#p=(\d+)/.exec(location.hash);
    if (h) show(Number(h[1]), false);
  });
})();
