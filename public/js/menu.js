// Menu enhancement: Escape closes the open menu and returns focus to the Menu button; focus leaving the
// menu or a click outside it closes it too. Without JS the native <details> still opens and closes.
(function () {
  var menu = document.querySelector('.site-header .menu');
  if (!menu) return;
  var button = menu.querySelector('summary');
  var close = function (returnFocus) {
    if (!menu.open) return;
    menu.open = false;
    if (returnFocus && button) button.focus();
  };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.open) {
      e.preventDefault();
      close(true);
    }
  });
  document.addEventListener('click', function (e) {
    if (menu.open && !menu.contains(e.target)) close(false);
  });
  menu.addEventListener('focusout', function (e) {
    if (menu.open && e.relatedTarget && !menu.contains(e.relatedTarget)) close(false);
  });
})();
