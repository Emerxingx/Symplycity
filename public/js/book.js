// /book/ and /<city>/book/ (M7, D24): shows "Show the calendar" and, on click, inserts the Calendly
// iframe, so nothing loads from Calendly before the visitor asks. The URL keeps the visit's first-touch
// UTMs (sessionStorage), so a booking keeps its source. Without JS a <noscript> stylesheet hides the box.
(function () {
  var box = document.getElementById('booking-frame');
  if (!box) return;
  var keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var q = new URLSearchParams(location.search);
  var utm = {};
  try {
    utm = JSON.parse(sessionStorage.getItem('utm') || '{}');
  } catch {
    utm = {};
  }
  if (!Object.keys(utm).length) {
    keys.forEach(function (k) {
      var v = q.get(k);
      if (v) utm[k] = v.slice(0, 100);
    });
    try {
      sessionStorage.setItem('utm', JSON.stringify(utm));
    } catch {
      // storage blocked: use this page's UTMs only
    }
  }
  // The button ships disabled, so a tap before this script runs (slow phones) is visibly ignored
  // rather than silently doing nothing. Enabled here, in the same step that wires the click.
  var btn = box.querySelector('button');
  btn.disabled = false;
  btn.addEventListener('click', function () {
    var u = new URL(box.getAttribute('data-src'));
    keys.forEach(function (k) {
      if (typeof utm[k] === 'string') u.searchParams.set(k, utm[k]);
    });
    var f = document.createElement('iframe');
    f.className = 'booking-iframe';
    f.src = u.href;
    f.title = box.getAttribute('data-title');
    box.replaceWith(f);
    f.focus();
  });
})();
