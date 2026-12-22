// Clears everything Sveltia cached in this browser for the admin origin (issue #117): the placeholder user record, its other local
// keys, IndexedDB databases (cached repository files and drafts) and Cache Storage. Loaded by the sign-in page and the admin shell, and
// called on logout, on a refused session, and whenever the sign-in page is shown, so no draft or user state outlives the session.
window.scClearLocal = async () => {
  try {
    for (const k of Object.keys(window.localStorage))
      if (k.startsWith('sveltia-cms') || k === 'decap-cms-user' || k === 'netlify-cms-user')
        window.localStorage.removeItem(k);
  } catch {
    // storage blocked: nothing to clear
  }
  try {
    if (indexedDB.databases)
      for (const d of await indexedDB.databases()) if (d.name) indexedDB.deleteDatabase(d.name);
  } catch {
    // not supported
  }
  try {
    if (window.caches) for (const n of await caches.keys()) await caches.delete(n);
  } catch {
    // not supported
  }
};
