// /book/ only (M7): adds the visit's first-touch UTMs to the Calendly iframe, so a booking keeps its
// source. The first set seen this session wins (sessionStorage). Without JS the iframe loads as is.
(function () {
  var f = document.getElementById('booking-frame');
  if (!f) return;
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
  var u = new URL(f.src);
  keys.forEach(function (k) {
    if (typeof utm[k] === 'string') u.searchParams.set(k, utm[k]);
  });
  if (u.href !== f.src) f.src = u.href;
})();
