// Site search: filters /search-index.json in the browser. No third party, no tracking, nothing stored.
(function () {
  var form = document.querySelector('[data-search-form]');
  if (!form) return;
  var input = form.querySelector('input');
  var out = document.querySelector('[data-search-results]');
  var status = document.querySelector('[data-search-status]');
  var index = null;
  var words = function (q) {
    return q.toLowerCase().split(/\s+/).filter(Boolean);
  };
  // Text with the brand's first y accented: built from text nodes and one span (never innerHTML), so the content stays escaped and the accessible name is the plain text.
  var brandText = function (el, text) {
    text.split('SymplyCity').forEach(function (part, i) {
      if (i > 0) {
        var y = document.createElement('span');
        y.className = 'brand-y';
        y.textContent = 'y';
        el.append('S', y, 'mplyCity');
      }
      if (part) el.append(part);
    });
    return el;
  };
  var link = function (href, text) {
    var a = document.createElement('a');
    a.href = href;
    a.textContent = text;
    return a;
  };
  // Status text plus real links (and a retry button when the index could not be loaded).
  var say = function (text, retry) {
    status.textContent = text + ' ';
    if (retry) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Try again';
      b.addEventListener('click', retry);
      status.append(b, ' · ');
    }
    status.append(
      link('/magazines/', 'Browse the magazines'),
      ' · ',
      link('/communities/', 'Find your community'),
    );
  };
  var run = function (q) {
    var w = words(q);
    out.textContent = '';
    if (!w.length) {
      status.textContent = '';
      return;
    }
    var hits = index
      .map(function (e) {
        var t = e.title.toLowerCase();
        var s = 0;
        var all = w.every(function (x) {
          var inT = t.indexOf(x) > -1;
          var inX = (e.text || '').toLowerCase().indexOf(x) > -1;
          s += inT ? 3 : inX ? 1 : 0;
          return inT || inX;
        });
        return all ? { e: e, s: s } : null;
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return b.s - a.s;
      });
    // One result per destination: the best match stands for entries that share a URL.
    var seen = {};
    hits = hits.filter(function (h) {
      return seen[h.e.href] ? false : (seen[h.e.href] = true);
    });
    if (hits.length)
      status.textContent =
        hits.length + (hits.length === 1 ? ' result' : ' results') + ' for “' + q + '”';
    else say('No results for “' + q + '”. Try another word, or:');
    hits.forEach(function (h) {
      var li = document.createElement('li');
      var k = document.createElement('span');
      k.className = 'kind';
      k.textContent = h.e.kind;
      var a = document.createElement('a');
      a.href = h.e.href;
      brandText(a, h.e.title);
      var p = document.createElement('p');
      brandText(p, h.e.text || '');
      li.append(k, a, p);
      out.append(li);
    });
  };
  var load = function () {
    return index
      ? Promise.resolve()
      : fetch(form.getAttribute('data-index') || '/search-index.json')
          .then(function (r) {
            if (!r.ok) throw new Error('index');
            return r.json();
          })
          .then(function (j) {
            if (!Array.isArray(j)) throw new Error('index');
            index = j;
          });
  };
  var go = function (q) {
    status.textContent = '';
    load().then(
      function () {
        run(q);
      },
      function () {
        out.textContent = '';
        say('Search is unavailable right now.', function () {
          go(q);
        });
      },
    );
  };
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    history.replaceState(null, '', q ? '?q=' + encodeURIComponent(q) : location.pathname);
    go(q);
  });
  var q0 = new URLSearchParams(location.search).get('q');
  if (q0) {
    input.value = q0;
    go(q0);
  }
})();
