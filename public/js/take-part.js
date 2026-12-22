// The About page's "Take part" band: starts its slow photo sequence (all CSS), tells the header's Pause motion utility that this page moves
// (html[data-motion], sc:motion-source), obeys it (html[data-motion-paused], sc:motion), and rests while off screen. Reduced motion: never starts.
(function () {
  var band = document.querySelector('[data-take-part]');
  if (!band) return;
  var de = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var seen = !('IntersectionObserver' in window);
  function rest() {
    band.toggleAttribute('data-resting', !seen || de.hasAttribute('data-motion-paused'));
  }
  function source() {
    var on = !reduce.matches;
    var t = (de.getAttribute('data-motion') || '').split(' ').filter(function (x) {
      return x && x !== 'take-part';
    });
    if (on) t.push('take-part');
    if (t.length) de.setAttribute('data-motion', t.join(' '));
    else de.removeAttribute('data-motion');
    band.toggleAttribute('data-moving', on);
    document.dispatchEvent(new CustomEvent('sc:motion-source'));
  }
  if (!seen)
    new IntersectionObserver(function (e) {
      seen = e[e.length - 1].isIntersecting;
      rest();
    }).observe(band);
  document.addEventListener('sc:motion', rest);
  reduce.addEventListener('change', source);
  rest();
  source();
})();
