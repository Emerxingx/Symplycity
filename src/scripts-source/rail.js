// Magazine showcase. Native horizontal scrolling with scroll-snap (swipe, trackpad, wheel) and arrow keys on
// the focused list, plus two optional behaviours (the only control is one discreet play/pause icon):
//  - static mode with 6+ issues: the original stepped drift (Pause button; stops on hover and focus).
//  - marquee mode: at every width (phone and tablet too, owner Dec 22), with motion welcome, the cards glide right to left at a
//    fixed speed (data-speed, px/s) through ONE extra copy of the cards, aria-hidden and not tabbable, so
//    the loop has no gap and no duplicate content for assistive technology. Pauses on hover, keyboard focus,
//    touch, an off-screen gallery and a hidden tab; the play/pause icon is the visitor's own choice and is
//    never overridden. Arrow keys, a horizontal wheel or trackpad, and swipes (with a short glide) move it by hand, then it carries on.
//    Reduced motion keeps the plain swipeable row.
(function () {
  var qs = new URLSearchParams(location.search);
  document.querySelectorAll('[data-rail]').forEach(function (rail) {
    var track = rail.querySelector('[data-rail-track]');
    var de = document.documentElement;
    var paused = function () {
      return de.hasAttribute('data-motion-paused');
    };
    // Tell the header's Pause motion utility whether this part of the page has motion (SC-HOME-10, SC-HOME-10-RM).
    var source = function (on) {
      var t = (de.getAttribute('data-motion') || '').split(' ').filter(Boolean);
      t = t.filter(function (x) {
        return x !== 'rail';
      });
      if (on) t.push('rail');
      if (t.length) de.setAttribute('data-motion', t.join(' '));
      else de.removeAttribute('data-motion');
      document.dispatchEvent(new CustomEvent('sc:motion-source'));
    };
    if (!track) return;
    // One text action, shown only while the rail is paused because keyboard focus entered it (not by the header's Pause motion, not by reduced motion).
    var resumeBtn = document.querySelector('[data-rail-resume]');
    var onResume = null;
    var showResume = function (on) {
      if (resumeBtn) resumeBtn.hidden = !on;
    };
    var resuming = false; // focus returned to the list by the action must not pause it again
    if (resumeBtn)
      resumeBtn.addEventListener('click', function () {
        showResume(false);
        if (!onResume) return;
        resuming = true;
        onResume();
        track.focus({ preventScroll: true });
        resuming = false;
      });
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var mode = rail.getAttribute('data-mode');
    var speed = +rail.getAttribute('data-speed') || 15;
    if (rail.hasAttribute('data-rail-preview')) {
      var m = qs.get('rail');
      if (m === 'static' || m === 'marquee' || m === 'carousel') mode = m;
      var sp = +qs.get('speed');
      if (sp === 10 || sp === 15 || sp === 25) speed = sp;
      var count = track.querySelectorAll('li').length;
      rail.setAttribute('data-mode', mode);
      if (mode === 'static') rail.removeAttribute('data-layout');
      else rail.setAttribute('data-layout', 'row');
      rail.classList.toggle('is-few', mode === 'static' && count <= 4);
      // The static grid drifts from six cards up, as when static is the build default (SC-RAIL-STATIC-01).
      rail.toggleAttribute('data-rail-drift', mode === 'static' && count >= 6);
    }
    var live = false; // the marquee is running its machinery
    var step = function () {
      var item = track.querySelector('li');
      return item
        ? item.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 16)
        : 300;
    };
    var behavior = function () {
      return reduce.matches ? 'auto' : 'smooth';
    };
    var scrollMove = function (dir) {
      track.scrollBy({ left: dir * step(), behavior: behavior() });
    };

    // ---- marquee ------------------------------------------------------------------------------
    var offset = 0;
    var pending = 0; // distance still to glide for previous/next and swipes
    var setW = 0;
    var leadW = 0; // width of the leading copy that fills the page margin to the left of the first card (full-bleed rail)
    var userPaused = false;
    var hold = false; // hover, focus or touch
    var inView = true;
    var raf = 0;
    var last = 0;
    var clones = [];
    var moveBy = function (dir) {
      if (live) {
        pending += dir * step();
        kick();
      } else scrollMove(dir);
    };
    var paint = function () {
      track.style.transform = 'translate3d(' + -(offset + leadW) + 'px,0,0)';
    };
    var running = function () {
      return live && !userPaused && !hold && inView && !document.hidden;
    };
    var frame = function (t) {
      raf = 0;
      var dt = Math.min(last ? t - last : 16, 100);
      last = t;
      var d = 0;
      if (running()) d += (speed * dt) / 1000;
      if (pending) {
        var part = pending * (1 - Math.exp(-dt / 140));
        if (Math.abs(pending) < 0.5) part = pending;
        pending -= part;
        d += part;
      }
      if (d) {
        offset = (((offset + d) % setW) + setW) % setW;
        paint();
      }
      if (running() || pending) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    var kick = function () {
      if (live && !raf && (running() || pending)) raf = requestAnimationFrame(frame);
    };
    var label = function () {
      rail.setAttribute('data-state', running() ? 'playing' : 'paused');
    };
    var measure = function () {
      var first = track.querySelector('li:not([data-clone])');
      var c = track.querySelector('li:not([data-clone]) ~ li[data-clone]');
      var lead = track.querySelector('li[data-lead]');
      setW = c ? c.offsetLeft - first.offsetLeft : 0;
      leadW = lead ? first.offsetLeft - lead.offsetLeft : 0;
    };
    var start = function () {
      if (live) return;
      var items = Array.prototype.slice.call(track.querySelectorAll('li'));
      if (!items.length) return;
      live = true;
      rail.classList.add('is-marquee');
      track.scrollLeft = 0;
      // Four cards fill the row, so one extra copy loops seamlessly; fewer cards need more copies.
      var sets = Math.ceil(4 / items.length) + 1;
      for (var s = 1; s < sets; s++)
        items.forEach(function (li) {
          var c = li.cloneNode(true);
          c.setAttribute('aria-hidden', 'true');
          c.setAttribute('data-clone', '');
          c.querySelectorAll('[id]').forEach(function (e) {
            e.removeAttribute('id');
          });
          c.querySelectorAll('a,button').forEach(function (a) {
            a.setAttribute('tabindex', '-1');
          });
          track.appendChild(c);
          clones.push(c);
        });
      // One copy before the first card too, so the page margin to its left shows the end of the row and the loop is seamless edge to edge.
      if (rail.hasAttribute('data-lead'))
        items.forEach(function (li) {
          var c = li.cloneNode(true);
          c.setAttribute('aria-hidden', 'true');
          c.setAttribute('data-clone', '');
          c.setAttribute('data-lead', '');
          c.querySelectorAll('[id]').forEach(function (e) {
            e.removeAttribute('id');
          });
          c.querySelectorAll('a,button').forEach(function (a) {
            a.setAttribute('tabindex', '-1');
          });
          track.insertBefore(c, items[0]);
          clones.push(c);
        });
      measure();
      paint();
      source(true);
      label();
      kick();
    };
    var stop = function () {
      if (!live) return;
      live = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      clones.forEach(function (c) {
        c.remove();
      });
      clones = [];
      track.style.transform = '';
      rail.classList.remove('is-marquee');
      source(false);
      offset = 0;
      leadW = 0;
      pending = 0;
    };
    var evaluate = function () {
      if (mode === 'marquee' && !reduce.matches) start();
      else stop();
    };

    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') {
        moveBy(1);
        e.preventDefault();
      } else if (e.key === 'ArrowLeft') {
        moveBy(-1);
        e.preventDefault();
      }
    });
    window.addEventListener('resize', function () {
      if (!live) return;
      measure();
      offset %= setW || 1;
      paint();
    });

    if (mode === 'marquee') {
      var hint = function (on) {
        hold = on;
        label();
        kick();
      };
      var hovering = false; // a real pointer is over the rail
      var touch = false; // the last press was a finger or pen: its tap must not leave the rail held
      rail.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        hovering = true;
        hint(true);
      });
      rail.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'mouse') return;
        hovering = false;
        hint(false);
      });
      var keepRunning = false; // the visitor pressed Resume: the rail keeps moving only while focus stays on the list itself
      rail.addEventListener('focusin', function (e) {
        if (touch && !e.target.matches(':focus-visible')) return;
        // focus entering a card ends it: the card must stay still and fully visible with its ring
        if (keepRunning && e.target !== track) keepRunning = false;
        if (!keepRunning) hint(true);
        // keyboard use stops the movement until the visitor presses Resume (WCAG 2.2.2, directive Dec 17)
        if (
          !resuming &&
          !keepRunning &&
          !userPaused &&
          live &&
          e.target.matches &&
          e.target.matches(':focus-visible')
        ) {
          userPaused = true;
          label();
          if (!paused()) showResume(true);
        }
        // overflow is clipped, so bring a tabbed-to card into view by gliding the row.
        var li = live && e.target.closest ? e.target.closest('li') : null;
        if (!li) return;
        var a = li.getBoundingClientRect();
        var b = rail.getBoundingClientRect();
        var room = 8; // for the focus ring
        if (a.left < b.left + room) pending -= b.left + room - a.left;
        else if (a.right > b.right - room) pending += a.right - (b.right - room);
        kick();
      });
      rail.addEventListener('focusout', function (e) {
        if (!rail.contains(e.relatedTarget)) {
          keepRunning = false;
          hint(false);
        }
      });
      // The header's Pause motion utility is outside the rail: it sets the shared state, which this follows.
      document.addEventListener('sc:motion', function () {
        userPaused = paused();
        showResume(false);
        label();
        kick();
      });
      onResume = function () {
        userPaused = false;
        keepRunning = true;
        hold = hovering; // a pointer already over the rail still holds it
        label();
        kick();
      };
      // Touch and pen: drag the row by hand. The pointer is held while the finger is down.
      var drag = null;
      var moved = false;
      rail.addEventListener('pointerdown', function (e) {
        touch = e.pointerType !== 'mouse';
        if (!live || !touch || !e.isPrimary) return;
        drag = { x: e.clientX, o: offset, px: e.clientX, t: e.timeStamp, v: 0 };
        moved = false;
        hint(true);
        pending = 0;
      });
      rail.addEventListener('pointermove', function (e) {
        if (!drag || !e.isPrimary) return;
        var dx = drag.x - e.clientX;
        var dt = e.timeStamp - drag.t;
        if (dt > 0) {
          drag.v = 0.6 * ((drag.px - e.clientX) / dt) + 0.4 * drag.v;
          drag.px = e.clientX;
          drag.t = e.timeStamp;
        }
        if (Math.abs(dx) > 6) moved = true;
        offset = (((drag.o + dx) % setW) + setW) % setW;
        paint();
      });
      var release = function (e) {
        if (!drag || !e.isPrimary) return;
        // A flick glides on, two cards at most; a finger that rested first, or a vertical page scroll, does not.
        if (moved && e.type === 'pointerup' && e.timeStamp - drag.t < 80) {
          var far = 2 * step();
          pending = Math.max(-far, Math.min(far, drag.v * 220));
        }
        drag = null;
        hint(false);
      };
      rail.addEventListener('pointerup', release);
      rail.addEventListener('pointercancel', release);
      rail.addEventListener(
        'click',
        function (e) {
          if (moved) {
            e.preventDefault();
            e.stopPropagation();
            moved = false;
          }
        },
        true,
      );
      rail.addEventListener(
        'wheel',
        function (e) {
          if (!live || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
          e.preventDefault();
          pending += e.deltaX;
          kick();
        },
        { passive: false },
      );
      document.addEventListener('visibilitychange', function () {
        label();
        kick();
      });
      if ('IntersectionObserver' in window)
        new IntersectionObserver(function (entries) {
          inView = entries[0].isIntersecting;
          label();
          kick();
        }).observe(rail);
      reduce.addEventListener('change', evaluate);
      evaluate();
    }

    // Original stepped drift (static mode, 6+ issues): unchanged behaviour, but it now follows reduced motion live, in both directions.
    if (rail.hasAttribute('data-rail-drift')) {
      var timer = null;
      var going = false;
      var tick = function () {
        var max = track.scrollWidth - track.clientWidth;
        if (track.scrollLeft >= max - 2) track.scrollTo({ left: 0, behavior: 'smooth' });
        else scrollMove(1);
      };
      var setRun = function (on) {
        going = on && !reduce.matches;
        if (timer) clearInterval(timer);
        timer = going ? setInterval(tick, 4000) : null;
        // halt a glide already under way
        if (!going && reduce.matches) track.scrollTo({ left: track.scrollLeft, behavior: 'auto' });
      };
      var follow = function () {
        source(!reduce.matches);
        showResume(false);
        setRun(!paused());
      };
      document.addEventListener('sc:motion', follow);
      reduce.addEventListener('change', follow);
      rail.addEventListener('mouseenter', function () {
        if (going) setRun(false);
      });
      rail.addEventListener('focusin', function (e) {
        if (resuming) return;
        if (going && e.target.matches && e.target.matches(':focus-visible')) {
          setRun(false);
          showResume(true);
        } else if (going) setRun(false);
      });
      onResume = function () {
        setRun(!paused());
      };
      follow();
    }

    // Native track (static grid, drift, carousel, reduced motion, no marquee): a tabbed-to card is revealed whole, start-aligned so it
    // agrees with scroll-snap, never left half clipped with its label and focus ring cut off (SC-RAIL-FOCUS-01). The live marquee has its
    // own handler above. The browser's own focus scroll and the snap settle AFTER the focus event, so the check runs again once they
    // have; it is idempotent, so a card already in view is never moved.
    var reveal = function (li) {
      var a = li.getBoundingClientRect();
      var b = track.getBoundingClientRect();
      var room = 8; // for the focus ring
      if (a.left < b.left + room || a.right > b.right - room)
        track.scrollBy({ left: a.left - b.left - room, behavior: 'auto' });
    };
    track.addEventListener('focusin', function (e) {
      if (live) return;
      var li = e.target.closest ? e.target.closest('li') : null;
      if (!li || li.hasAttribute('data-clone')) return;
      requestAnimationFrame(function () {
        reveal(li);
      });
      setTimeout(function () {
        if (li.contains(document.activeElement)) reveal(li);
      }, 150);
    });
  });
})();
