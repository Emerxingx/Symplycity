// Same-origin pre-init for Sveltia CMS 5.8.0 (issue #117). Loaded by the admin shell BEFORE the bundle, and only useful when the PHP
// front door served the page (it puts this session's CSRF token in a meta tag). It holds no secret: the "token" below is a fixed
// placeholder that Sveltia sends as its Authorization header and the server proxy ignores; the real session is an HttpOnly cookie.
(() => {
  const meta = document.querySelector('meta[name="sc-csrf"]');
  const csrf = meta ? meta.getAttribute('content') || '' : '';
  if (!/^[a-f0-9]{64}$/.test(csrf)) return; // not served by the PHP front door (for example local-repository mode): do nothing

  const KEY = 'sveltia-cms.user';
  const PLACEHOLDER = { backendName: 'github', token: 'sc-session' };
  const ls = window.localStorage;

  // 1. A signed-in editor starts Sveltia as signed in, so its own sign-in screen is never shown.
  try {
    const cur = JSON.parse(ls.getItem(KEY) || 'null');
    if (!cur || cur.backendName !== 'github' || !cur.token)
      ls.setItem(KEY, JSON.stringify(PLACEHOLDER));
  } catch {
    ls.setItem(KEY, JSON.stringify(PLACEHOLDER));
  }

  const nativeFetch = window.fetch.bind(window);
  const clear = () => (window.scClearLocal ? window.scClearLocal() : Promise.resolve());
  const backToFrontDoor = () => clear().finally(() => window.location.replace('/'));

  // 2. Sveltia's sign-out (and its reaction to a refused session) clears the user record: end the server session and go back to the sign-in page.
  const nativeSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (this === ls && key === KEY) {
      let user = null;
      try {
        user = JSON.parse(value);
      } catch {
        // treated as cleared
      }
      if (!user || !user.token) {
        nativeFetch('/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'X-CSRF-Token': csrf },
          redirect: 'manual',
        }).finally(backToFrontDoor);
        return;
      }
    }
    return nativeSetItem.call(this, key, value);
  };

  // 3. Calls to the same-origin GitHub proxy carry the CSRF header when they change state; a 401 means the session ended.
  window.fetch = (input, init) => {
    let url;
    try {
      url = new URL(
        typeof input === 'string' ? input : input instanceof Request ? input.url : String(input),
        window.location.href,
      );
    } catch {
      return nativeFetch(input, init);
    }
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/'))
      return nativeFetch(input, init);
    const method = String(
      (init && init.method) || (input instanceof Request ? input.method : 'GET'),
    ).toUpperCase();
    const headers = new Headers(
      (init && init.headers) || (input instanceof Request ? input.headers : undefined),
    );
    if (method !== 'GET' && method !== 'HEAD') headers.set('X-CSRF-Token', csrf);
    const next = { ...init, headers, credentials: 'same-origin' };
    const request = input instanceof Request ? new Request(input, next) : input;
    return nativeFetch(request, input instanceof Request ? undefined : next).then((res) => {
      if (res.status === 401) backToFrontDoor();
      return res;
    });
  };
})();
