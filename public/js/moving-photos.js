// Moving photo bands (About "Take part", Home): starts each slow photo sequence (all CSS), tells the header's Pause motion utility that this page
// moves (html[data-motion], sc:motion-source), obeys it (html[data-motion-paused], sc:motion), and rests while off screen. Reduced motion: never starts.
(function () {
  var bands = [].slice.call(document.querySelectorAll('[data-moving-photos]'));
  if (!bands.length) return;
  var de = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var watch = 'IntersectionObserver' in window;
  function rest() {
    bands.forEach(function (b) {
      b.toggleAttribute('data-resting', b.unseen || de.hasAttribute('data-motion-paused'));
    });
  }
  function source() {
    var on = !reduce.matches;
    var t = (de.getAttribute('data-motion') || '').split(' ').filter(function (x) {
      return x && x !== 'photos';
    });
    if (on) t.push('photos');
    if (t.length) de.setAttribute('data-motion', t.join(' '));
    else de.removeAttribute('data-motion');
    bands.forEach(function (b) {
      b.toggleAttribute('data-moving', on);
    });
    document.dispatchEvent(new CustomEvent('sc:motion-source'));
  }
  bands.forEach(function (b) {
    b.unseen = watch;
    if (watch)
      new IntersectionObserver(function (e) {
        b.unseen = !e[e.length - 1].isIntersecting;
        rest();
      }).observe(b);
  });
  document.addEventListener('sc:motion', rest);
  reduce.addEventListener('change', source);
  rest();
  source();
})();
