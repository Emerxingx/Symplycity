// Pause motion button (SC-HOME-10) and the masthead menu (SC-NAV-28). Nothing depends on hover.
// Motion utility (owner directive SC-HOME-10): one "Pause motion / Resume motion" button in the Services panel stops and restarts the
// hero video and the magazine rail together (WCAG 2.2.2). It appears only when a page has motion (hero-video.js and rail.js mark
// <html data-motion> when theirs is running). State lives in <html data-motion-paused> and is announced as a 'sc:motion' event.
(function () {
  var root = document.documentElement;
  var btn = document.querySelector('[data-motion-toggle]');
  if (btn) {
    var item = btn.parentNode;
    var show = function () {
      item.hidden = !root.hasAttribute('data-motion');
    };
    var paint = function () {
      var p = root.hasAttribute('data-motion-paused');
      btn.setAttribute('aria-pressed', p ? 'true' : 'false');
      btn.textContent = p ? 'Resume motion' : 'Pause motion';
    };
    show();
    paint();
    document.addEventListener('sc:motion-source', show);
    btn.addEventListener('click', function () {
      root.toggleAttribute('data-motion-paused');
      paint();
      document.dispatchEvent(new CustomEvent('sc:motion'));
    });
  }
})();
(function () {
  // Phone menu and secondary panels (owner directive SC-NAV-28). The labels are real links; each secondary list opens from its own
  // adjacent button. One panel open at a time, Escape closes and returns focus to the control that opened it, a click outside or
  // focus leaving closes it, choosing a link closes it, and nothing depends on hover. Without this script the phone panel is open.
  var header = document.querySelector('.site-header');
  var nav = header && header.querySelector('.primary-nav');
  if (!nav) return;
  var toggle = header.querySelector('[data-menu-toggle]');
  var mores = Array.prototype.slice.call(nav.querySelectorAll('[data-more]'));
  var panelOf = function (b) {
    return document.getElementById(b.getAttribute('aria-controls'));
  };
  var setMore = function (b, open) {
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    var p = panelOf(b);
    if (open) p.setAttribute('data-open', '');
    else p.removeAttribute('data-open');
  };
  var closeMores = function (except) {
    mores.forEach(function (b) {
      if (b !== except && b.getAttribute('aria-expanded') === 'true') setMore(b, false);
    });
  };
  var setMenu = function (open) {
    if (!toggle) return;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      header.setAttribute('data-menu-open', '');
      measure();
    } else {
      header.removeAttribute('data-menu-open');
      closeMores();
    }
  };
  // Where the open phone panel starts, measured from the top of the masthead (the brand row can wrap taller with enlarged text), plus the
  // masthead's own bottom padding, so the panel's max-height is exactly the rest of the screen.
  var measure = function () {
    if (!header.hasAttribute('data-menu-open')) return;
    var top = nav.getBoundingClientRect().top - header.getBoundingClientRect().top;
    header.style.setProperty('--nav-top', Math.ceil(top + 16) + 'px');
    nav.style.removeProperty('max-height');
  };
  // After a resize or rotation the panel is re-measured; the focused item stays where it is in the tab order and the panel's own scroll
  // moves just enough to keep it fully inside the panel (the page and the focus do not move).
  var reveal = function () {
    var a = document.activeElement;
    if (!a || !nav.contains(a) || !header.hasAttribute('data-menu-open')) return;
    var n = nav.getBoundingClientRect();
    var q = a.getBoundingClientRect();
    if (q.bottom > n.bottom) nav.scrollTop += q.bottom - n.bottom + 8;
    else if (q.top < n.top) nav.scrollTop -= n.top - q.top + 8;
  };
  var remeasure = function () {
    measure();
    requestAnimationFrame(function () {
      requestAnimationFrame(reveal);
    });
  };
  var menuOpen = function () {
    return toggle && toggle.getAttribute('aria-expanded') === 'true';
  };
  if (toggle)
    toggle.addEventListener('click', function () {
      setMenu(!menuOpen());
    });
  if (window.scMenu) setMenu(true); // a tap made before this script ran
  mores.forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') !== 'true';
      closeMores(b);
      setMore(b, open);
    });
    panelOf(b)
      .querySelectorAll('a')
      .forEach(function (a) {
        a.addEventListener('click', function () {
          setMore(b, false);
        });
      });
  });
  // Choosing any link closes the phone menu, so a same-page anchor is not left under an open panel.
  nav.addEventListener('click', function (e) {
    if (!e.defaultPrevented && e.target.closest && e.target.closest('a')) setMenu(false);
  });
  var openMore = function () {
    return mores.filter(function (b) {
      return b.getAttribute('aria-expanded') === 'true';
    })[0];
  };
  // Wide screens (HOME-1411-MIXED, HOME-1354-TOUCH): a panel also opens when a mouse or pen rests on its item, and from a first tap on its label on a touch
  // screen (the second tap follows the label's own link). It is the same single panel state as the keyboard button: one open at a time, aria-expanded kept in
  // step, Escape closes it, and a hover-opened panel closes when the pointer leaves (a keyboard- or tap-opened one stays until Escape, a tap elsewhere or focus leaves).
  var wide = window.matchMedia('(min-width: 76em)');
  var leaveTimer = 0;
  var by = function (b, how) {
    if (how) b.setAttribute('data-by', how);
    else b.removeAttribute('data-by');
  };
  var lastPointer = '';
  mores.forEach(function (b) {
    var item = b.closest('.pn-item');
    item.addEventListener('pointerenter', function (e) {
      if (!wide.matches || e.pointerType === 'touch') return;
      clearTimeout(leaveTimer);
      if (b.getAttribute('aria-expanded') === 'true') return;
      closeMores(b);
      setMore(b, true);
      by(b, 'hover');
    });
    item.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'touch' || b.getAttribute('data-by') !== 'hover') return;
      leaveTimer = setTimeout(function () {
        if (b.getAttribute('data-by') === 'hover') {
          setMore(b, false);
          by(b, '');
        }
      }, 140);
    });
    var top = item.querySelector('.pn-top');
    top.addEventListener('pointerdown', function (e) {
      lastPointer = e.pointerType;
    });
    top.addEventListener('click', function (e) {
      if (!wide.matches || lastPointer !== 'touch') return;
      lastPointer = '';
      if (b.getAttribute('aria-expanded') === 'true') return; // second tap: follow the link
      e.preventDefault();
      closeMores(b);
      setMore(b, true);
      by(b, 'tap');
    });
    b.addEventListener('click', function () {
      by(b, 'key');
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var b = openMore();
    if (b) {
      e.preventDefault();
      setMore(b, false);
      /* one Escape closes the one open panel (opened by keyboard, pointer or touch); focus goes back to its button only when it was inside that item */
      if (b.closest('.pn-item').contains(document.activeElement)) b.focus();
    } else if (menuOpen()) {
      e.preventDefault();
      setMenu(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', function (e) {
    if (header.contains(e.target)) return;
    closeMores();
    setMenu(false);
  });
  // A press must not collapse a panel under the pointer (the layout would move before the click).
  var pressing = false;
  header.addEventListener('pointerdown', function () {
    pressing = true;
  });
  // Touch moves focus after pointerup but before the click: the press lasts until the click.
  var release = function () {
    pressing = false;
  };
  document.addEventListener('pointerup', function () {
    setTimeout(release, 400);
  });
  document.addEventListener('click', function () {
    setTimeout(release, 0);
  });
  header.addEventListener('focusout', function (e) {
    var to = e.relatedTarget;
    if (!to || pressing) return;
    var b = openMore();
    // Focus leaving the open panel and its button closes it (no keyboard trap, nothing left hanging open).
    if (b && !b.closest('.pn-item').contains(to)) setMore(b, false);
    if (!header.contains(to) && toggle && getComputedStyle(toggle).display !== 'none') {
      var wasOpen = menuOpen();
      setMenu(false);
      // Home only (HOME-0543, the live homepage path only). Closing the open phone panel changes the layout after the browser has scrolled the new focus target into view, which can
      // leave it below the fold. Once the layout has settled, that same target (if it still has focus) is brought in; ordinary focus exits do nothing.
      if (wasOpen && location.pathname === '/')
        setTimeout(function () {
          if (document.activeElement !== to || !to.scrollIntoView) return;
          var r = to.getBoundingClientRect();
          if (r.bottom > window.innerHeight || r.top < 0)
            to.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }, 120);
    }
  });
  // A breakpoint can hide the control that has focus (the desktop row at the phone width, the phone panel at the desktop width). Focus is
  // then handed to the visible equivalent instead of being dropped to the page: the Menu button on the phone, the matching disclosure or
  // top link on the desktop. A control that stays visible (Search) and focus anywhere else on the page are left alone.
  var shown = function (el) {
    return !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  };
  var handoff = function (held) {
    var now = document.activeElement;
    if (!held || shown(held) || (now && now !== document.body && now !== held)) return;
    var panel = held.closest('.pn-panel');
    var item = held.closest('.pn-item');
    var next = null;
    if (held === toggle) {
      // The Menu button itself disappearing at the desktop width: the first visible desktop control takes focus.
      next = nav.querySelector('.pn-top');
    } else {
      if (panel) next = document.querySelector('[aria-controls="' + panel.id + '"]');
      if (!shown(next) && item) next = item.querySelector('.pn-top');
      if (!shown(next)) next = toggle;
    }
    if (shown(next)) next.focus({ preventScroll: true });
  };
  // The masthead control that last had focus: the browser may already have dropped focus to the page by the time the resize is handled.
  var lastNav = null;
  document.addEventListener('focusin', function (e) {
    lastNav = nav.contains(e.target) || e.target === toggle ? e.target : null;
  });
  document.addEventListener('pointerdown', function (e) {
    if (!nav.contains(e.target) && e.target !== toggle && !(toggle && toggle.contains(e.target)))
      lastNav = null;
  });
  window.addEventListener('resize', function () {
    var active = document.activeElement;
    var held = nav.contains(active) || active === toggle ? active : lastNav;
    if (toggle && getComputedStyle(toggle).display === 'none') setMenu(false);
    else remeasure();
    // The new layout can land a few frames after the event (zoom, emulation, slow devices): try for about a third of a second.
    var tries = 0;
    var step = function () {
      handoff(held);
      if (++tries < 20) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  window.addEventListener('orientationchange', remeasure);
  nav.addEventListener('focusin', measure);
})();
(function () {
  // The sticky masthead's real height, for scroll clearance: a focused or targeted element is never left under it (enlarged text wraps the
  // masthead much taller than its nominal size).
  var h = document.querySelector('.site-header');
  if (!h) return;
  var set = function () {
    var px = Math.ceil(h.getBoundingClientRect().height) + 'px';
    var root = document.documentElement.style;
    root.setProperty('--header-h', px);
    // The full (not compact) height is what the Home hero clears; it is not updated while compact or with the menu open, so scrolling never moves the hero text.
    if (!h.hasAttribute('data-compact') && !h.hasAttribute('data-menu-open'))
      root.setProperty('--header-full', px);
  };
  set();
  if (window.ResizeObserver) new ResizeObserver(set).observe(h);
  window.addEventListener('resize', set);
})();
(function () {
  // Desktop compact state (SC-UX-23): the sticky masthead tightens after the first screenful of scrolling, with a little hysteresis.
  var h = document.querySelector('.site-header');
  if (!h) return;
  var queued = false;
  var paint = function () {
    queued = false;
    var y = window.scrollY;
    if (y > 64) h.setAttribute('data-compact', '');
    else if (y < 24) h.removeAttribute('data-compact');
  };
  window.addEventListener(
    'scroll',
    function () {
      if (!queued) {
        queued = true;
        requestAnimationFrame(paint);
      }
    },
    { passive: true },
  );
  paint();
})();
