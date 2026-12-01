/* One state bus for the mockup.
 *
 * Before this file the studio kept `state` in studio.js and the OS layer kept
 * its own `state` in os.js, so the same facts (which screen is showing, which
 * app is open, which accent is applied) existed twice and could disagree. Both
 * now publish the shared facts here and read them back, so a change made on one
 * surface is visible to the other without a reload.
 *
 * The studio's layout state (offsets, hidden layers, selection) stays local on
 * purpose: it is editor state, not phone state, and the phone must not see it.
 */
(() => {
  const listeners = new Set();
  const store = {
    state: {
      view: "home", // home | lock | shade | app
      app: null,
      recents: [],
      accent: null,
      mode: "dark",
      favourites: [],
      shadeProgress: 0, // 0 closed, 1 fully open; driven by the drag
    },
    get(key) {
      return key === undefined ? { ...this.state } : this.state[key];
    },
    set(key, value) {
      if (this.state[key] === value) return value;
      this.state[key] = value;
      this.emit();
      return value;
    },
    patch(next) {
      let changed = false;
      for (const [key, value] of Object.entries(next)) {
        if (this.state[key] === value) continue;
        this.state[key] = value;
        changed = true;
      }
      if (changed) this.emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    emit() {
      for (const listener of listeners) {
        try {
          listener(this.state);
        } catch {
          /* A broken subscriber must not stop the others. */
        }
      }
    },
  };

  window.LumenStore = store;
})();
