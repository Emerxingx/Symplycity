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
    status.textContent = hits.length
      ? hits.length + (hits.length === 1 ? ' result' : ' results') + ' for “' + q + '”'
      : 'No results for “' + q + '”. Try another word, or browse the magazines.';
    hits.forEach(function (h) {
      var li = document.createElement('li');
      var k = document.createElement('span');
      k.className = 'kind';
      k.textContent = h.e.kind;
      var a = document.createElement('a');
      a.href = h.e.href;
      a.textContent = h.e.title;
      var p = document.createElement('p');
      p.textContent = h.e.text || '';
      li.append(k, a, p);
      out.append(li);
    });
  };
  var load = function () {
    return index
      ? Promise.resolve()
      : fetch('/search-index.json')
          .then(function (r) {
            return r.json();
          })
          .then(function (j) {
            index = j;
          });
  };
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    history.replaceState(null, '', q ? '?q=' + encodeURIComponent(q) : location.pathname);
    load().then(function () {
      run(q);
    });
  });
  var q0 = new URLSearchParams(location.search).get('q');
  if (q0) {
    input.value = q0;
    load().then(function () {
      run(q0);
    });
  }
})();
