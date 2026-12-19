// Script-capable before paint; keeps a Menu tap made before nav.js runs.
document.documentElement.classList.add('js');
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-menu-toggle]')) window.scMenu = 1;
});
