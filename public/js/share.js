// Share bar enhancement: Copy link and device Share appear only when the browser can do them.
(function () {
  document.querySelectorAll('[data-share]').forEach(function (box) {
    var url = box.getAttribute('data-share-url');
    var title = box.getAttribute('data-share-title');
    var status = box.querySelector('[data-share-status]');
    var say = function (t) {
      if (status) status.textContent = t;
    };
    var copy = box.querySelector('[data-share-copy]');
    var native = box.querySelector('[data-share-native]');
    if (copy && navigator.clipboard && navigator.clipboard.writeText) {
      copy.hidden = false;
      copy.addEventListener('click', function () {
        navigator.clipboard.writeText(url).then(
          function () {
            say('Link copied.');
          },
          function () {
            say('Could not copy the link. Copy it from the address bar.');
          },
        );
      });
    }
    if (native && navigator.share) {
      native.hidden = false;
      native.addEventListener('click', function () {
        navigator.share({ title: title, url: url }).catch(function () {});
      });
    }
  });
})();
