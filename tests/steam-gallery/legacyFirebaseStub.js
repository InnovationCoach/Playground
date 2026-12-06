// Classic-script stand-in for the Firebase compat SDK so index.html's legacy activity code can run offline.
(function () {
  function deep() {
    const fn = function () { return proxy; };
    const proxy = new Proxy(fn, {
      get(t, p) {
        if (p === 'then') return undefined;
        if (p === Symbol.toPrimitive) return () => '';
        if (p === 'exists') return false;
        if (p === 'docs') return [];
        if (p === 'currentUser') return null;
        if (p === 'onAuthStateChanged' || p === 'onSnapshot') return () => () => {};
        if (['get', 'set', 'update', 'add', 'delete', 'setPersistence', 'signOut', 'commit'].includes(p)) return () => Promise.resolve(proxy);
        return proxy;
      },
      apply() { return proxy; }
    });
    return proxy;
  }
  const d = deep();
  window.firebase = { apps: [], initializeApp() { this.apps.push({}); }, auth: Object.assign(() => d, { Auth: { Persistence: {} }, GoogleAuthProvider: function () {}, OAuthProvider: function () {} }), firestore: Object.assign(() => d, { FieldValue: d, Timestamp: d }), storage: () => d };
})();
